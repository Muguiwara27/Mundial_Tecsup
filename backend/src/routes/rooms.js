const express = require('express');
const { query } = require('../config/database');
const { authenticate } = require('../middleware/auth');
const { nanoid } = require('nanoid');

const router = express.Router();

// GET /api/rooms - List public rooms + rooms the user belongs to
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT r.*, 
        u.username as creator_name, u.avatar_color as creator_color,
        COUNT(rm.id) as member_count,
        SUM(CASE WHEN rm.user_id = $1 THEN 1 ELSE 0 END) as is_member
       FROM rooms r
       JOIN users u ON u.id = r.created_by
       LEFT JOIN room_members rm ON rm.room_id = r.id
       WHERE r.is_public = true OR r.id IN (
         SELECT room_id FROM room_members WHERE user_id = $1
       )
       GROUP BY r.id, u.username, u.avatar_color
       ORDER BY member_count DESC, r.created_at DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// POST /api/rooms - Create room
router.post('/', authenticate, async (req, res, next) => {
  try {
    const { name, description, is_public, max_members } = req.body;
    if (!name || name.trim().length < 3) {
      return res.status(400).json({ error: 'Room name must be at least 3 characters' });
    }

    const invite_code = nanoid(10).toUpperCase();

    const { rows } = await query(
      `INSERT INTO rooms (name, description, invite_code, created_by, is_public, max_members)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [name.trim(), description || '', invite_code, req.user.id, is_public || false, max_members || 50]
    );

    // Creator auto-joins
    await query(
      'INSERT INTO room_members (room_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [rows[0].id, req.user.id]
    );

    res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

// GET /api/rooms/:id - Room detail with leaderboard
router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const { rows: roomRows } = await query(
      `SELECT r.*, u.username as creator_name,
        COUNT(rm.id) as member_count
       FROM rooms r
       JOIN users u ON u.id = r.created_by
       LEFT JOIN room_members rm ON rm.room_id = r.id
       WHERE r.id = $1
       GROUP BY r.id, u.username`,
      [req.params.id]
    );
    if (!roomRows.length) return res.status(404).json({ error: 'Room not found' });
    const room = roomRows[0];

    // Check membership
    const { rows: memberCheck } = await query(
      'SELECT id FROM room_members WHERE room_id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );
    if (!memberCheck.length && !room.is_public) {
      return res.status(403).json({ error: 'You must be a member to view this room' });
    }

    // Get leaderboard
    const { rows: leaderboard } = await query(
      `SELECT u.id, u.username, u.avatar_color, u.total_points,
        rm.total_points as room_points, rm.joined_at,
        u.correct_predictions, u.predictions_count, u.current_streak, u.best_streak,
        RANK() OVER (ORDER BY rm.total_points DESC) as rank
       FROM room_members rm
       JOIN users u ON u.id = rm.user_id
       WHERE rm.room_id = $1
       ORDER BY rm.total_points DESC`,
      [req.params.id]
    );

    res.json({ room, leaderboard, is_member: memberCheck.length > 0 });
  } catch (err) {
    next(err);
  }
});

// POST /api/rooms/join/:inviteCode - Join room by invite code
router.post('/join/:inviteCode', authenticate, async (req, res, next) => {
  try {
    const { rows: roomRows } = await query(
      'SELECT * FROM rooms WHERE invite_code = $1',
      [req.params.inviteCode.toUpperCase()]
    );
    if (!roomRows.length) return res.status(404).json({ error: 'Invalid invite code' });
    const room = roomRows[0];

    // Check member count
    const { rows: countRows } = await query(
      'SELECT COUNT(*) as cnt FROM room_members WHERE room_id = $1',
      [room.id]
    );
    if (parseInt(countRows[0].cnt) >= room.max_members) {
      return res.status(400).json({ error: 'Room is full' });
    }

    await query(
      'INSERT INTO room_members (room_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [room.id, req.user.id]
    );

    // Sync user's accumulated points into room
    await query(
      `UPDATE room_members rm
       SET total_points = (
         SELECT COALESCE(SUM(p.points_earned), 0)
         FROM predictions p
         JOIN matches m ON m.id = p.match_id
         WHERE p.user_id = rm.user_id AND p.is_scored = true
       )
       WHERE rm.room_id = $1 AND rm.user_id = $2`,
      [room.id, req.user.id]
    );

    res.json({ message: 'Joined room successfully', room });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/rooms/:id/leave - Leave room
router.delete('/:id/leave', authenticate, async (req, res, next) => {
  try {
    // Can't leave if you're the creator
    const { rows } = await query('SELECT created_by FROM rooms WHERE id = $1', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Room not found' });
    if (rows[0].created_by === req.user.id) {
      return res.status(400).json({ error: 'Room creator cannot leave. Delete the room instead.' });
    }

    await query('DELETE FROM room_members WHERE room_id = $1 AND user_id = $2', [req.params.id, req.user.id]);
    res.json({ message: 'Left room successfully' });
  } catch (err) {
    next(err);
  }
});

// GET /api/rooms/invite/:code - Validate invite code preview
router.get('/invite/:code', authenticate, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT r.id, r.name, r.description, r.is_public,
        COUNT(rm.id) as member_count,
        u.username as creator_name
       FROM rooms r
       JOIN users u ON u.id = r.created_by
       LEFT JOIN room_members rm ON rm.room_id = r.id
       WHERE r.invite_code = $1
       GROUP BY r.id, u.username`,
      [req.params.code.toUpperCase()]
    );
    if (!rows.length) return res.status(404).json({ error: 'Invalid invite code' });
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

module.exports = router;

const express = require('express');
const { query } = require('../config/database');
const { authenticate } = require('../middleware/auth');
const { cacheDel } = require('../config/redis');

const router = express.Router();

// GET /api/predictions - My predictions
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT p.*, 
        m.home_team, m.away_team, m.home_flag, m.away_flag,
        m.home_score, m.away_score, m.match_date, m.status, m.stage, m.group_name,
        m.venue, m.city,
        sh.rule_details, sh.points_exact, sh.points_winner, sh.points_diff, sh.points_streak, sh.points_early
       FROM predictions p
       JOIN matches m ON m.id = p.match_id
       LEFT JOIN score_history sh ON sh.prediction_id = p.id
       WHERE p.user_id = $1
       ORDER BY m.match_date DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// POST /api/predictions - Create or update prediction
router.post('/', authenticate, async (req, res, next) => {
  try {
    const { match_id, pred_home, pred_away } = req.body;

    if (!match_id || pred_home === undefined || pred_away === undefined) {
      return res.status(400).json({ error: 'match_id, pred_home, and pred_away are required' });
    }
    if (pred_home < 0 || pred_away < 0 || !Number.isInteger(pred_home) || !Number.isInteger(pred_away)) {
      return res.status(400).json({ error: 'Scores must be non-negative integers' });
    }

    // Check match exists and is not finished
    const { rows: matchRows } = await query(
      'SELECT id, match_date, status FROM matches WHERE id = $1',
      [match_id]
    );
    if (!matchRows.length) return res.status(404).json({ error: 'Match not found' });
    const match = matchRows[0];

    if (match.status === 'finished') {
      return res.status(400).json({ error: 'Match has already finished. Cannot place prediction.' });
    }

    // Check if prediction is within 10 minutes of match start
    const now = new Date();
    const matchDate = new Date(match.match_date);
    const minutesBeforeMatch = (matchDate - now) / (1000 * 60);

    if (minutesBeforeMatch < -10) {
      return res.status(400).json({ error: 'Match has already started. Predictions closed.' });
    }

    // Upsert prediction
    const { rows } = await query(
      `INSERT INTO predictions (user_id, match_id, pred_home, pred_away, submitted_at)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT (user_id, match_id)
       DO UPDATE SET pred_home = $3, pred_away = $4, submitted_at = NOW()
       RETURNING *`,
      [req.user.id, match_id, pred_home, pred_away]
    );

    await cacheDel(`matches:all:all:all`);
    res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

// GET /api/predictions/match/:matchId - Predictions for a specific match (room context)
router.get('/match/:matchId', authenticate, async (req, res, next) => {
  try {
    const { room_id } = req.query;
    let sql = `
      SELECT p.pred_home, p.pred_away, p.points_earned, p.is_scored,
        u.username, u.avatar_color, u.id as user_id
      FROM predictions p
      JOIN users u ON u.id = p.user_id
      WHERE p.match_id = $1
    `;
    const params = [req.params.matchId];

    if (room_id) {
      sql += ` AND u.id IN (SELECT user_id FROM room_members WHERE room_id = $2)`;
      params.push(room_id);
    }

    sql += ' ORDER BY p.submitted_at ASC';

    const { rows } = await query(sql, params);
    
    // Hide scores if match not finished
    const { rows: matchRows } = await query('SELECT status FROM matches WHERE id = $1', [req.params.matchId]);
    const isFinished = matchRows[0]?.status === 'finished';
    
    const sanitized = rows.map(r => ({
      ...r,
      pred_home: isFinished || r.user_id === req.user.id ? r.pred_home : null,
      pred_away: isFinished || r.user_id === req.user.id ? r.pred_away : null,
    }));

    res.json(sanitized);
  } catch (err) {
    next(err);
  }
});

module.exports = router;

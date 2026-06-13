const express = require('express');
const { query } = require('../config/database');
const { authenticate } = require('../middleware/auth');
const { cacheGet, cacheSet } = require('../config/redis');

const router = express.Router();

// GET /api/leaderboard/global - Global leaderboard
router.get('/global', authenticate, async (req, res, next) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const offset = (page - 1) * limit;
    const cacheKey = `leaderboard:global:${page}:${limit}`;

    const cached = await cacheGet(cacheKey);
    if (cached) return res.json(JSON.parse(cached));

    const { rows } = await query(
      `SELECT 
        u.id, u.username, u.avatar_color,
        u.total_points, u.predictions_count, u.correct_predictions,
        u.current_streak, u.best_streak,
        ROUND(CASE WHEN u.predictions_count > 0 
          THEN (u.correct_predictions::DECIMAL / u.predictions_count * 100) 
          ELSE 0 END, 1) AS accuracy_pct,
        RANK() OVER (ORDER BY u.total_points DESC, u.correct_predictions DESC) AS rank
       FROM users u
       WHERE u.role = 'user'
       ORDER BY u.total_points DESC, u.correct_predictions DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );

    const { rows: countRows } = await query("SELECT COUNT(*) as total FROM users WHERE role = 'user'");
    const result = { data: rows, total: parseInt(countRows[0].total), page: parseInt(page) };

    await cacheSet(cacheKey, JSON.stringify(result), 30);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// GET /api/leaderboard/room/:roomId - Room leaderboard
router.get('/room/:roomId', authenticate, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT 
        u.id, u.username, u.avatar_color,
        rm.total_points as points,
        u.current_streak, u.best_streak,
        u.predictions_count, u.correct_predictions,
        ROUND(CASE WHEN u.predictions_count > 0
          THEN (u.correct_predictions::DECIMAL / u.predictions_count * 100)
          ELSE 0 END, 1) AS accuracy_pct,
        RANK() OVER (ORDER BY rm.total_points DESC) AS rank,
        rm.joined_at
       FROM room_members rm
       JOIN users u ON u.id = rm.user_id
       WHERE rm.room_id = $1
       ORDER BY rm.total_points DESC`,
      [req.params.roomId]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// GET /api/leaderboard/stats - Overall stats for homepage
router.get('/stats', authenticate, async (req, res, next) => {
  try {
    const cached = await cacheGet('leaderboard:stats');
    if (cached) return res.json(JSON.parse(cached));

    const { rows: generalStats } = await query(`
      SELECT
        (SELECT COUNT(*) FROM users WHERE role = 'user') AS total_users,
        (SELECT COUNT(*) FROM predictions) AS total_predictions,
        (SELECT COUNT(*) FROM matches WHERE status = 'finished') AS finished_matches,
        (SELECT COUNT(*) FROM matches WHERE status = 'scheduled') AS upcoming_matches,
        (SELECT COUNT(*) FROM rooms) AS total_rooms
    `);

    // Top 3 for podium
    const { rows: podium } = await query(
      `SELECT u.id, u.username, u.avatar_color, u.total_points, u.current_streak,
        RANK() OVER (ORDER BY u.total_points DESC) AS rank
       FROM users u WHERE u.role = 'user'
       ORDER BY u.total_points DESC LIMIT 3`
    );

    const result = { ...generalStats[0], podium };
    await cacheSet('leaderboard:stats', JSON.stringify(result), 60);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

module.exports = router;

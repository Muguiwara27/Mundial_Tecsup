const express = require('express');
const { query } = require('../config/database');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { cacheGet, cacheSet, cacheDel } = require('../config/redis');

const router = express.Router();

// GET /api/matches - List all matches
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { status, group, stage } = req.query;
    const cacheKey = `matches:${status || 'all'}:${group || 'all'}:${stage || 'all'}`;
    
    const cached = await cacheGet(cacheKey);
    if (cached) return res.json(JSON.parse(cached));

    let sql = `
      SELECT m.*,
        COUNT(p.id) AS prediction_count,
        SUM(CASE WHEN p.user_id = $1 THEN 1 ELSE 0 END) AS user_has_prediction
      FROM matches m
      LEFT JOIN predictions p ON p.match_id = m.id
    `;
    const params = [req.user.id];
    const conditions = [];
    let paramIdx = 2;

    if (status) { conditions.push(`m.status = $${paramIdx++}`); params.push(status); }
    if (group) { conditions.push(`m.group_name = $${paramIdx++}`); params.push(group); }
    if (stage) { conditions.push(`m.stage = $${paramIdx++}`); params.push(stage); }

    if (conditions.length) sql += ' WHERE ' + conditions.join(' AND ');
    sql += ' GROUP BY m.id ORDER BY m.match_date ASC';

    const { rows } = await query(sql, params);
    await cacheSet(cacheKey, JSON.stringify(rows), 30);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// GET /api/matches/:id - Get single match with user prediction
router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT m.*, 
        p.pred_home, p.pred_away, p.points_earned, p.submitted_at, p.id as prediction_id
       FROM matches m
       LEFT JOIN predictions p ON p.match_id = m.id AND p.user_id = $2
       WHERE m.id = $1`,
      [req.params.id, req.user.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Match not found' });
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

// PUT /api/matches/:id/score - Admin: update match score and trigger scoring
router.put('/:id/score', authenticate, requireAdmin, async (req, res, next) => {
  try {
    const { home_score, away_score, status } = req.body;
    if (home_score === undefined || away_score === undefined) {
      return res.status(400).json({ error: 'home_score and away_score required' });
    }

    const { rows } = await query(
      `UPDATE matches SET home_score = $1, away_score = $2, status = $3, updated_at = NOW()
       WHERE id = $4 RETURNING *`,
      [home_score, away_score, status || 'finished', req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Match not found' });

    // Invalidate cache
    await cacheDel(`matches:all:all:all`);
    await cacheDel(`matches:finished:all:all`);
    await cacheDel(`matches:scheduled:all:all`);

    // Trigger scoring for all predictions on this match
    const { scorePredictions } = require('../services/scoringService');
    const scored = await scorePredictions(req.params.id, home_score, away_score);

    res.json({ match: rows[0], predictions_scored: scored });
  } catch (err) {
    next(err);
  }
});

// POST /api/matches - Admin: create match
router.post('/', authenticate, requireAdmin, async (req, res, next) => {
  try {
    const { home_team, away_team, home_flag, away_flag, match_date, venue, city, stage, group_name } = req.body;
    const { rows } = await query(
      `INSERT INTO matches (home_team, away_team, home_flag, away_flag, match_date, venue, city, stage, group_name)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
      [home_team, away_team, home_flag || '🏳️', away_flag || '🏳️', match_date, venue, city, stage || 'Group Stage', group_name]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

module.exports = router;

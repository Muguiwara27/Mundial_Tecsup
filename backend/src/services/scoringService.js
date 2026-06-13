/**
 * Scoring Service - World Cup Prediction App
 * Implements all 5 scoring rules:
 * 1. Exact result: 5 points
 * 2. Correct winner: 3 points
 * 3. Correct goal difference: 2 points (additional, on top of winner)
 * 4. Streak bonus: +2 pts every 3 consecutive correct winner predictions
 * 5. Early prediction bonus: +1 pt if submitted > 24h before match
 */

const { query, getClient } = require('../config/database');

/**
 * Determine the winner sign: 1 = home wins, -1 = away wins, 0 = draw
 */
function getWinnerSign(home, away) {
  if (home > away) return 1;
  if (away > home) return -1;
  return 0;
}

/**
 * Calculate points for a single prediction
 */
function calculatePoints(predHome, predAway, actualHome, actualAway, submittedAt, matchDate) {
  const result = {
    points_exact: 0,
    points_winner: 0,
    points_diff: 0,
    points_streak: 0,
    points_early: 0,
    total: 0,
    correct_winner: false,
    rule_details: []
  };

  const actualWinner = getWinnerSign(actualHome, actualAway);
  const predWinner = getWinnerSign(predHome, predAway);
  const actualDiff = Math.abs(actualHome - actualAway);
  const predDiff = Math.abs(predHome - predAway);
  const isExact = predHome === actualHome && predAway === actualAway;
  const isCorrectWinner = predWinner === actualWinner;
  const isCorrectDiff = predDiff === actualDiff && isCorrectWinner;

  // Rule 1: Exact result (5 pts) — highest priority
  if (isExact) {
    result.points_exact = 5;
    result.correct_winner = true;
    result.rule_details.push('✅ Resultado exacto (+5)');
  } else if (isCorrectWinner) {
    // Rule 2: Correct winner (3 pts)
    result.points_winner = 3;
    result.correct_winner = true;
    result.rule_details.push('✅ Ganador correcto (+3)');

    // Rule 3: Correct goal difference (2 additional pts, NOT combined with exact)
    if (isCorrectDiff) {
      result.points_diff = 2;
      result.rule_details.push('✅ Diferencia de goles correcta (+2)');
    }
  }

  // Rule 5: Early prediction bonus (+1 pt if submitted > 24h before match)
  if (submittedAt && matchDate) {
    const hoursBeforeMatch = (new Date(matchDate) - new Date(submittedAt)) / (1000 * 60 * 60);
    if (hoursBeforeMatch > 24) {
      result.points_early = 1;
      result.rule_details.push('⏰ Predicción anticipada +24h (+1)');
    }
  }

  result.total = result.points_exact + result.points_winner + result.points_diff + result.points_early;
  return result;
}

/**
 * Calculate streak bonus for a user
 * Checks their last N predictions that are scored and counts consecutive correct winners
 */
async function calculateStreakBonus(userId, currentMatchId, isCurrentCorrect) {
  // Get last 30 scored predictions for this user ordered by match date
  const { rows } = await query(
    `SELECT p.id, p.points_earned, p.is_scored, p.match_id,
            sh.points_winner, sh.points_exact, m.match_date
     FROM predictions p
     JOIN matches m ON m.id = p.match_id
     LEFT JOIN score_history sh ON sh.prediction_id = p.id
     WHERE p.user_id = $1 AND p.is_scored = true
     ORDER BY m.match_date ASC`,
    [userId]
  );

  // Simulate adding the current prediction result to check streak
  let streak = 0;
  let bonusPoints = 0;
  let prevCorrect = true;

  for (const pred of rows) {
    const wasCorrect = (pred.points_winner > 0 || pred.points_exact > 0);
    if (wasCorrect) {
      streak++;
      if (streak % 3 === 0) bonusPoints += 2;
    } else {
      streak = 0;
    }
  }

  // Now add the current prediction
  if (isCurrentCorrect) {
    streak++;
    if (streak % 3 === 0) bonusPoints += 2;
  } else {
    streak = 0;
  }

  return { streak, bonusPoints: isCurrentCorrect && streak % 3 === 0 ? 2 : 0, totalStreak: streak };
}

/**
 * Score all unscored predictions for a finished match
 */
async function scorePredictions(matchId, homeScore, awayScore) {
  const client = await getClient();
  let scoredCount = 0;

  try {
    await client.query('BEGIN');

    // Get match details
    const { rows: matchRows } = await client.query(
      'SELECT * FROM matches WHERE id = $1',
      [matchId]
    );
    if (!matchRows.length) throw new Error('Match not found');
    const match = matchRows[0];

    // Get all unscored predictions for this match
    const { rows: preds } = await client.query(
      `SELECT p.*, u.current_streak FROM predictions p
       JOIN users u ON u.id = p.user_id
       WHERE p.match_id = $1 AND p.is_scored = false`,
      [matchId]
    );

    for (const pred of preds) {
      const scoring = calculatePoints(
        pred.pred_home, pred.pred_away,
        homeScore, awayScore,
        pred.submitted_at, match.match_date
      );

      // Calculate streak bonus
      const streakResult = await calculateStreakBonus(pred.user_id, matchId, scoring.correct_winner);
      scoring.points_streak = streakResult.bonusPoints;
      if (streakResult.bonusPoints > 0) {
        scoring.rule_details.push(`🔥 Bonus racha x${streakResult.totalStreak} (+${streakResult.bonusPoints})`);
      }
      scoring.total += streakResult.bonusPoints;

      // Update prediction
      await client.query(
        'UPDATE predictions SET points_earned = $1, is_scored = true WHERE id = $2',
        [scoring.total, pred.id]
      );

      // Insert score history
      await client.query(
        `INSERT INTO score_history (user_id, prediction_id, match_id, points_exact, points_winner, points_diff, points_streak, points_early, total_points, rule_details)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [pred.user_id, pred.id, matchId, scoring.points_exact, scoring.points_winner,
         scoring.points_diff, scoring.points_streak, scoring.points_early, scoring.total,
         JSON.stringify(scoring.rule_details)]
      );

      // Update user totals
      const newStreak = scoring.correct_winner ? streakResult.totalStreak : 0;
      await client.query(
        `UPDATE users SET
          total_points = total_points + $1,
          predictions_count = predictions_count + 1,
          correct_predictions = correct_predictions + $2,
          current_streak = $3,
          best_streak = GREATEST(best_streak, $3),
          updated_at = NOW()
         WHERE id = $4`,
        [scoring.total, scoring.correct_winner ? 1 : 0, newStreak, pred.user_id]
      );

      // Update room_members points
      await client.query(
        `UPDATE room_members rm
         SET total_points = total_points + $1
         FROM rooms r
         WHERE rm.room_id = r.id AND rm.user_id = $2`,
        [scoring.total, pred.user_id]
      );

      scoredCount++;
    }

    await client.query('COMMIT');
    return scoredCount;
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Scoring error:', err);
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { calculatePoints, scorePredictions };

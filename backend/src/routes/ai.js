const express = require('express');
const { authenticate } = require('../middleware/auth');
const { cacheGet, cacheSet } = require('../config/redis');

const router = express.Router();

// Team stats database (historical World Cup data)
const teamStats = {
  'Brazil': { titles: 5, appearances: 22, bestResult: 'Champions (1958,1962,1970,1994,2002)', style: 'Samba football, high-scoring offense' },
  'Germany': { titles: 4, appearances: 20, bestResult: 'Champions (1954,1974,1990,2014)', style: 'Disciplined, tactical, efficient' },
  'Argentina': { titles: 3, appearances: 18, bestResult: 'Champions (1978,1986,2022)', style: 'Creative flair, Messi-era dominance' },
  'France': { titles: 2, appearances: 16, bestResult: 'Champions (1998,2018)', style: 'Physical and technical balance' },
  'Spain': { titles: 1, appearances: 16, bestResult: 'Champions (2010)', style: 'Tiki-taka possession football' },
  'England': { titles: 1, appearances: 16, bestResult: 'Champions (1966)', style: 'High press, wing play' },
  'Italy': { titles: 4, appearances: 18, bestResult: 'Champions (1934,1938,1982,2006)', style: 'Defensive structure, counter-attack' },
  'Uruguay': { titles: 2, appearances: 14, bestResult: 'Champions (1930,1950)', style: 'Grit, physicality, South American flair' },
  'Netherlands': { titles: 0, appearances: 11, bestResult: 'Runner-up (1974,1978,2010)', style: 'Total Football legacy, technical skill' },
  'Portugal': { titles: 0, appearances: 9, bestResult: '3rd Place (1966)', style: 'Ronaldo era, balanced squad' },
  'Mexico': { titles: 0, appearances: 17, bestResult: 'Quarterfinals (1970,1986)', style: 'Passionate, tactically evolved' },
  'USA': { titles: 0, appearances: 11, bestResult: 'Semifinals (1930)', style: 'Athletic, energetic, improving' },
  'Japan': { titles: 0, appearances: 7, bestResult: 'Round of 16', style: 'Disciplined, counter-pressing' },
  'South Korea': { titles: 0, appearances: 11, bestResult: 'Semifinals (2002)', style: 'High intensity, work rate' },
  'Morocco': { titles: 0, appearances: 6, bestResult: 'Semifinals (2022)', style: 'Strong defense, fast transitions' },
  'Senegal': { titles: 0, appearances: 3, bestResult: 'Quarterfinals (2002)', style: 'Physical, dynamic African football' },
};

function getTeamAnalysis(team) {
  const stats = teamStats[team];
  if (!stats) {
    return {
      insight: `${team} es un competidor determinado en el Mundial 2026. Los equipos emergentes a menudo sorprenden en cada torneo.`,
      strength: 'Determinación y hambre de victoria',
      weakness: 'Experiencia limitada en mundiales',
      prediction_tip: 'Apuesta por el corazón, pueden sorprender'
    };
  }
  return {
    insight: `${team} tiene ${stats.titles} título(s) mundialista(s) en ${stats.appearances} participaciones. Su mejor resultado: ${stats.bestResult}.`,
    strength: stats.style,
    weakness: stats.titles === 0 ? 'Busca su primer título' : 'Mantener el nivel en torneos mayores',
    prediction_tip: stats.titles >= 3 ? 'Favorito clásico, apoya con confianza' : 'Equipo competitivo, evalúa el contexto del partido'
  };
}

function generateMatchInsight(homeTeam, awayTeam) {
  const homeStats = teamStats[homeTeam] || {};
  const awayStats = teamStats[awayTeam] || {};

  const homeTitles = homeStats.titles || 0;
  const awayTitles = awayStats.titles || 0;

  let favoriteTeam, favoriteStrength, prediction, confidence;

  if (homeTitles > awayTitles + 1) {
    favoriteTeam = homeTeam;
    favoriteStrength = 70;
    prediction = `${homeTeam} entra como favorito con ventaja histórica significativa.`;
    confidence = 'Alta';
  } else if (awayTitles > homeTitles + 1) {
    favoriteTeam = awayTeam;
    favoriteStrength = 65;
    prediction = `${awayTeam} tiene un historial superior pero deberá superar la inercia visitante.`;
    confidence = 'Moderada';
  } else {
    favoriteTeam = 'Igualado';
    favoriteStrength = 50;
    prediction = `Partido muy parejo. Cualquiera puede ganar. El empate es una opción real.`;
    confidence = 'Baja (partido abierto)';
  }

  const funFacts = [
    `📊 ${homeTeam} vs ${awayTeam} promete ser un enfrentamiento épico en el Mundial 2026.`,
    `⚽ Los goles en el primer tiempo cambian la dinámica — presta atención a los primeros 45 minutos.`,
    `🔥 Los equipos con racha positiva ganan un 67% más de sus encuentros en fase de grupos.`,
    `📈 Las predicciones exactas son raras (solo ~8% de probabilidad promedio) — ¡valen 5 puntos!`,
    `🌍 El Mundial 2026 es el primero con 48 equipos — más partidos, más sorpresas garantizadas.`,
  ];

  return {
    match: `${homeTeam} vs ${awayTeam}`,
    favorite: favoriteTeam,
    favorite_win_probability: `${favoriteStrength}%`,
    confidence_level: confidence,
    ai_prediction: prediction,
    home_analysis: getTeamAnalysis(homeTeam),
    away_analysis: getTeamAnalysis(awayTeam),
    fun_facts: funFacts,
    scoring_tip: '💡 Tip: Predice con más de 24h de anticipación para ganar 1 punto extra automáticamente.',
    generated_at: new Date().toISOString(),
    powered_by: 'WorldCup Intelligence Engine'
  };
}

// GET /api/ai/match/:id - AI analysis for a specific match
router.get('/match/:id', authenticate, async (req, res, next) => {
  try {
    const { query: dbQuery } = require('../config/database');
    const cacheKey = `ai:match:${req.params.id}`;

    const cached = await cacheGet(cacheKey);
    if (cached) return res.json(JSON.parse(cached));

    const { rows } = await dbQuery('SELECT home_team, away_team, stage, group_name FROM matches WHERE id = $1', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Match not found' });

    const { home_team, away_team, stage, group_name } = rows[0];
    const analysis = generateMatchInsight(home_team, away_team);
    analysis.stage = stage;
    analysis.group = group_name;

    await cacheSet(cacheKey, JSON.stringify(analysis), 3600); // cache 1 hour
    res.json(analysis);
  } catch (err) {
    next(err);
  }
});

// GET /api/ai/tips - General tips and insights
router.get('/tips', authenticate, async (req, res, next) => {
  try {
    const tips = {
      scoring_guide: [
        { rule: '🎯 Resultado Exacto', points: 5, description: 'Aciertas el marcador exacto (ej. 2-1 → 2-1)' },
        { rule: '🏆 Ganador Correcto', points: 3, description: 'Aciertas quién gana o si empatan' },
        { rule: '📐 Diferencia Correcta', points: 2, description: 'Aciertas el margen de victoria (ej. 3-1 → 2-0, ambos +2)' },
        { rule: '🔥 Bonus de Racha', points: '+2', description: 'Cada 3 predicciones consecutivas correctas de ganador' },
        { rule: '⏰ Predicción Anticipada', points: '+1', description: 'Si predices con más de 24h de anticipación' },
      ],
      strategy_tips: [
        '📅 Realiza todas tus predicciones con anticipación para asegurar el +1 punto por pronóstico temprano.',
        '🔥 Mantener una racha de 3 victorias seguidas te da +2 puntos extra — sé consistente.',
        '⚽ En partidos parejos, el marcador 1-0 históricamente es el más común en mundiales.',
        '📊 Los equipos top (Brasil, Alemania, Argentina) ganan el 70%+ de sus partidos de grupo.',
        '🎲 Los empates representan ~25% de resultados en fase de grupos — no los ignores.',
        '💡 La diferencia de goles es casi tan valiosa como acertar el marcador — prioriza el contexto táctico.',
      ],
      world_cup_2026_facts: [
        '🌎 El Mundial 2026 es el primer torneo con 48 selecciones (fue de 32 hasta 2022).',
        '🏟️ Se jugará en 16 estadios de USA, México y Canadá.',
        '⚽ Habrá 104 partidos en total, el doble que en torneos anteriores.',
        '📅 La fase de grupos tiene 12 grupos de 4 equipos — los 2 mejores más los 8 terceros pasan.',
        '🏆 La gran final se jugará el 19 de julio de 2026 en el MetLife Stadium, Nueva York.',
      ],
      generated_at: new Date().toISOString()
    };
    res.json(tips);
  } catch (err) {
    next(err);
  }
});

module.exports = router;

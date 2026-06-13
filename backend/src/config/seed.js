require('dotenv').config();
const { pool } = require('./database');
const bcrypt = require('bcryptjs');

// World Cup 2026 - Complete Group Stage Fixtures
// 48 teams, 12 groups (A-L), 3 teams per group... actually 48 teams in 12 groups of 4 = wait
// FIFA 2026: 48 teams, 12 groups of 4 teams each = 48 teams, 6 games per group = 72 group stage matches
// Plus knockout: Round of 32 (16), Round of 16 (8), QF (4), SF (2), 3rd place (1), Final (1) = 32 more = 104 total

const groups = {
  'A': ['USA', 'Panama', 'Bolivia', 'Morocco'],
  'B': ['Mexico', 'Canada', 'Ecuador', 'Belgium'],
  'C': ['Argentina', 'Chile', 'Peru', 'Australia'],
  'D': ['Brazil', 'Colombia', 'Paraguay', 'Japan'],
  'E': ['France', 'Spain', 'Algeria', 'New Zealand'],
  'F': ['England', 'Netherlands', 'Senegal', 'Tunisia'],
  'G': ['Germany', 'Portugal', 'Costa Rica', 'Kenya'],
  'H': ['Italy', 'Croatia', 'South Korea', 'Ivory Coast'],
  'I': ['Uruguay', 'Venezuela', 'Honduras', 'South Africa'],
  'J': ['Switzerland', 'Serbia', 'Cameroon', 'El Salvador'],
  'K': ['Denmark', 'Poland', 'Nigeria', 'Guatemala'],
  'L': ['Turkey', 'Czech Republic', 'Qatar', 'Trinidad and Tobago']
};

const flags = {
  'USA': '🇺🇸', 'Panama': '🇵🇦', 'Bolivia': '🇧🇴', 'Morocco': '🇲🇦',
  'Mexico': '🇲🇽', 'Canada': '🇨🇦', 'Ecuador': '🇪🇨', 'Belgium': '🇧🇪',
  'Argentina': '🇦🇷', 'Chile': '🇨🇱', 'Peru': '🇵🇪', 'Australia': '🇦🇺',
  'Brazil': '🇧🇷', 'Colombia': '🇨🇴', 'Paraguay': '🇵🇾', 'Japan': '🇯🇵',
  'France': '🇫🇷', 'Spain': '🇪🇸', 'Algeria': '🇩🇿', 'New Zealand': '🇳🇿',
  'England': '🏴󠁧󠁢󠁥󠁮󠁧󠁿', 'Netherlands': '🇳🇱', 'Senegal': '🇸🇳', 'Tunisia': '🇹🇳',
  'Germany': '🇩🇪', 'Portugal': '🇵🇹', 'Costa Rica': '🇨🇷', 'Kenya': '🇰🇪',
  'Italy': '🇮🇹', 'Croatia': '🇭🇷', 'South Korea': '🇰🇷', 'Ivory Coast': '🇨🇮',
  'Uruguay': '🇺🇾', 'Venezuela': '🇻🇪', 'Honduras': '🇭🇳', 'South Africa': '🇿🇦',
  'Switzerland': '🇨🇭', 'Serbia': '🇷🇸', 'Cameroon': '🇨🇲', 'El Salvador': '🇸🇻',
  'Denmark': '🇩🇰', 'Poland': '🇵🇱', 'Nigeria': '🇳🇬', 'Guatemala': '🇬🇹',
  'Turkey': '🇹🇷', 'Czech Republic': '🇨🇿', 'Qatar': '🇶🇦', 'Trinidad and Tobago': '🇹🇹'
};

const venues = {
  'A': { venue: 'SoFi Stadium', city: 'Los Angeles' },
  'B': { venue: 'Azteca Stadium', city: 'Mexico City' },
  'C': { venue: 'MetLife Stadium', city: 'New York' },
  'D': { venue: 'AT&T Stadium', city: 'Dallas' },
  'E': { venue: 'BC Place', city: 'Vancouver' },
  'F': { venue: 'Arrowhead Stadium', city: 'Kansas City' },
  'G': { venue: 'Levi\'s Stadium', city: 'San Francisco' },
  'H': { venue: 'Hard Rock Stadium', city: 'Miami' },
  'I': { venue: 'Lincoln Financial Field', city: 'Philadelphia' },
  'J': { venue: 'Estadio Akron', city: 'Guadalajara' },
  'K': { venue: 'Rose Bowl', city: 'Pasadena' },
  'L': { venue: 'BMO Field', city: 'Toronto' }
};

function generateGroupMatches() {
  const matches = [];
  // Tournament starts June 11, 2026
  const startDate = new Date('2026-06-11T16:00:00Z');
  let dayOffset = 0;

  Object.entries(groups).forEach(([groupName, teams], groupIndex) => {
    const matchups = [
      [0, 1], [2, 3],  // Matchday 1
      [0, 2], [1, 3],  // Matchday 2
      [0, 3], [1, 2]   // Matchday 3
    ];

    matchups.forEach((pair, matchIndex) => {
      const matchDay = Math.floor(matchIndex / 2);
      const matchDate = new Date(startDate);
      matchDate.setDate(matchDate.getDate() + (groupIndex % 4) + matchDay * 4);
      matchDate.setHours(matchDate.getHours() + (matchIndex % 2) * 3);

      const isFinished = matchDate < new Date('2026-06-13T00:00:00Z');
      const isScheduled = matchDate > new Date('2026-06-13T00:00:00Z');

      matches.push({
        home_team: teams[pair[0]],
        away_team: teams[pair[1]],
        home_flag: flags[teams[pair[0]]] || '🏳️',
        away_flag: flags[teams[pair[1]]] || '🏳️',
        home_score: isFinished ? Math.floor(Math.random() * 4) : null,
        away_score: isFinished ? Math.floor(Math.random() * 3) : null,
        match_date: matchDate.toISOString(),
        venue: venues[groupName].venue,
        city: venues[groupName].city,
        stage: 'Group Stage',
        group_name: groupName,
        status: isFinished ? 'finished' : 'scheduled'
      });
    });
  });

  return matches;
}

async function seed() {
  console.log('🌱 Seeding database...');
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Clear existing data
    await client.query('TRUNCATE score_history, room_members, rooms, predictions, matches, users RESTART IDENTITY CASCADE');

    // Create admin user
    const adminHash = await bcrypt.hash('Admin2026!', 12);
    await client.query(
      `INSERT INTO users (username, email, password_hash, role, avatar_color, total_points)
       VALUES ($1, $2, $3, 'admin', '#f59e0b', 0)`,
      ['admin', 'admin@worldcup2026.com', adminHash]
    );

    // Create demo users
    const demoUsers = [
      { username: 'leo_predictor', email: 'leo@demo.com', color: '#6366f1' },
      { username: 'ronaldo_fan', email: 'ronaldo@demo.com', color: '#10b981' },
      { username: 'mbappe_watcher', email: 'mbappe@demo.com', color: '#f43f5e' },
      { username: 'futbol_pro', email: 'pro@demo.com', color: '#8b5cf6' },
      { username: 'gol_maestro', email: 'gol@demo.com', color: '#0ea5e9' },
    ];

    for (const u of demoUsers) {
      const hash = await bcrypt.hash('Demo2026!', 12);
      await client.query(
        `INSERT INTO users (username, email, password_hash, role, avatar_color)
         VALUES ($1, $2, $3, 'user', $4)`,
        [u.username, u.email, hash, u.color]
      );
    }

    // Seed matches
    const matches = generateGroupMatches();
    for (const m of matches) {
      await client.query(
        `INSERT INTO matches (home_team, away_team, home_flag, away_flag, home_score, away_score, match_date, venue, city, stage, group_name, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [m.home_team, m.away_team, m.home_flag, m.away_flag, m.home_score, m.away_score, m.match_date, m.venue, m.city, m.stage, m.group_name, m.status]
      );
    }

    // Create a demo public room
    const { nanoid } = require('nanoid');
    const { rows: adminRow } = await client.query("SELECT id FROM users WHERE username='admin'");
    const adminId = adminRow[0].id;

    await client.query(
      `INSERT INTO rooms (name, description, invite_code, created_by, is_public)
       VALUES ($1, $2, $3, $4, true)`,
      ['🌎 Sala Mundial 2026', 'La sala oficial del Mundial. ¡Todos son bienvenidos!', 'MUNDIAL2026', adminId]
    );

    await client.query('COMMIT');
    console.log(`✅ Seeded ${matches.length} matches, 6 users, 1 public room`);
    console.log('📋 Admin credentials: admin@worldcup2026.com / Admin2026!');
    console.log('📋 Demo user: leo@demo.com / Demo2026!');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Seed failed:', err);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

seed();

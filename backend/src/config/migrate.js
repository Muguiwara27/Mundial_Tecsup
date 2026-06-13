require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { pool } = require('./database');

async function migrate() {
  console.log('🔄 Running database migrations...');
  try {
    const sql = fs.readFileSync(
      path.join(__dirname, '../../migrations/001_initial_schema.sql'),
      'utf8'
    );
    await pool.query(sql);
    console.log('✅ Migrations completed successfully');
  } catch (err) {
    console.error('❌ Migration failed:', err.message);
    throw err;
  } finally {
    await pool.end();
  }
}

migrate();

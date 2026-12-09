import { readdir, readFile } from 'node:fs/promises';
import { pool } from '../src/config/database.js';

const sqlDir = new URL('../sql/', import.meta.url);
const files = (await readdir(sqlDir)).filter((name) => name.endsWith('.sql')).sort();

try {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  for (const file of files) {
    const applied = await pool.query('SELECT 1 FROM schema_migrations WHERE id=$1', [file]);
    if (applied.rowCount) {
      console.log(`Skipped ${file} (already applied)`);
      continue;
    }

    const sql = await readFile(new URL(file, sqlDir), 'utf8');
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations(id) VALUES($1) ON CONFLICT DO NOTHING', [file]);
      await client.query('COMMIT');
      console.log(`Applied ${file}`);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
  console.log('Schema ready');
} finally {
  await pool.end();
}

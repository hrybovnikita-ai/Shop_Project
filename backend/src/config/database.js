import 'dotenv/config';
import pg from 'pg';
import { AppError } from '../utils/AppError.js';
export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000, max: 10 });
export async function query(text, values) {
 if (!process.env.DATABASE_URL) throw new AppError('Database not configured',503,'DATABASE_UNAVAILABLE');
 return pool.query(text, values);
}
export async function transaction(work) {
 const client = await pool.connect();
 try { await client.query('BEGIN'); const result = await work(client); await client.query('COMMIT'); return result; }
 catch(error) { await client.query('ROLLBACK'); throw error; }
 finally { client.release(); }
}

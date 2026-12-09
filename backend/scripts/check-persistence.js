import 'dotenv/config';
import { pool } from '../src/config/database.js';

const { rows } = await pool.query(`
  SELECT
    (SELECT COUNT(*)::int FROM users) AS users,
    (SELECT COUNT(*)::int FROM products) AS products,
    (SELECT COUNT(*)::int FROM categories) AS categories,
    (SELECT COUNT(*)::int FROM orders) AS orders,
    (SELECT COUNT(*)::int FROM schema_migrations) AS migrations
`);
console.log(rows[0]);
await pool.end();

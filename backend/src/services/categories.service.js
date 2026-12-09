import { query } from '../config/database.js';
import { text, fail } from '../utils/validation.js';

export async function execute(op, { params = {}, body = {}, user } = {}) {
  if (op === 'list') return (await query('SELECT name FROM categories ORDER BY name')).rows;

  if (op === 'get') {
    const row = (await query('SELECT name FROM categories WHERE name=$1', [params.id])).rows[0];
    if (!row) fail('Category not found', 404, 'NOT_FOUND');
    return row;
  }

  if (!user || user.role !== 'admin') fail('Administrator access required', 403, 'FORBIDDEN');

  if (op === 'create') {
    return (await query(
      'INSERT INTO categories(name) VALUES($1) ON CONFLICT(name) DO UPDATE SET name=EXCLUDED.name RETURNING *',
      [text(body.name, 'Name', 80)],
    )).rows[0];
  }

  if (op === 'update') {
    const current = text(params.id, 'Category', 80);
    const next = text(body.name, 'Name', 80);
    const row = (await query(
      'UPDATE categories SET name=$1 WHERE name=$2 RETURNING *',
      [next, current],
    )).rows[0];
    if (!row) fail('Category not found', 404, 'NOT_FOUND');
    await query('UPDATE products SET category=$1 WHERE category=$2', [next, current]);
    return row;
  }

  if (op === 'delete') {
    const name = text(params.id, 'Category', 80);
    const inUse = await query('SELECT 1 FROM products WHERE category=$1 LIMIT 1', [name]);
    if (inUse.rowCount) fail('Category is in use by products', 409, 'CONFLICT');
    const row = await query('DELETE FROM categories WHERE name=$1 RETURNING name', [name]);
    if (!row.rowCount) fail('Category not found', 404, 'NOT_FOUND');
    return row.rows[0];
  }

  fail('Unknown category operation', 500, 'INTERNAL');
}

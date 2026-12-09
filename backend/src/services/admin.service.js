import { query, transaction } from '../config/database.js';
import { id, text, integer, fail } from '../utils/validation.js';
import { present as presentProduct } from './products.service.js';
import { restoreStock } from './orders.service.js';
import { presentUser } from '../utils/userPresent.js';

const STATUSES = new Set(['placed', 'processing', 'shipped', 'delivered', 'cancelled']);

function presentOrder(row) {
  if (!row) return row;
  return {
    ...row,
    total: Number(row.total),
    item_count: row.item_count == null ? undefined : Number(row.item_count),
  };
}

export async function execute(op, { params = {}, body = {}, user } = {}) {
  if (!user || user.role !== 'admin') fail('Administrator access required', 403, 'FORBIDDEN');

  if (op === 'stats') {
    const [products, orders, users, revenue] = await Promise.all([
      query('SELECT COUNT(*)::int AS count FROM products WHERE active=true'),
      query("SELECT COUNT(*)::int AS count FROM orders WHERE status <> 'cancelled'"),
      query('SELECT COUNT(*)::int AS count FROM users'),
      query("SELECT COALESCE(SUM(total),0)::float AS total FROM orders WHERE status <> 'cancelled'"),
    ]);
    const byStatus = (await query('SELECT status, COUNT(*)::int AS count FROM orders GROUP BY status ORDER BY status')).rows;
    const lowStock = (await query(
      'SELECT id,name,stock FROM products WHERE active=true AND stock <= 5 ORDER BY stock ASC, id ASC LIMIT 20',
    )).rows;
    return {
      products: products.rows[0].count,
      orders: orders.rows[0].count,
      users: users.rows[0].count,
      revenue: Number(revenue.rows[0].total),
      ordersByStatus: byStatus,
      lowStock,
    };
  }

  if (op === 'products') {
    return (await query('SELECT * FROM products ORDER BY id')).rows.map(presentProduct);
  }

  if (op === 'users') {
    return (await query(
      `SELECT id,email,name,role,phone,avatar_url,preferences,created_at,updated_at,google_sub,auth_provider
       FROM users ORDER BY id DESC LIMIT 200`,
    )).rows.map(presentUser);
  }

  if (op === 'orders') {
    return (await query(`
      SELECT o.*, u.email AS customer_email, u.name AS customer_name,
             (SELECT COUNT(*)::int FROM order_items oi WHERE oi.order_id=o.id) AS item_count
      FROM orders o
      JOIN users u ON u.id=o.user_id
      ORDER BY o.id DESC
      LIMIT 200
    `)).rows.map(presentOrder);
  }

  if (op === 'order') {
    const order = (await query(`
      SELECT o.*, u.email AS customer_email, u.name AS customer_name
      FROM orders o JOIN users u ON u.id=o.user_id WHERE o.id=$1
    `, [id(params.id)])).rows[0];
    if (!order) fail('Order not found', 404, 'NOT_FOUND');
    const items = (await query('SELECT * FROM order_items WHERE order_id=$1 ORDER BY id', [order.id])).rows.map((item) => ({
      ...item,
      price: Number(item.price),
    }));
    return { ...presentOrder(order), items };
  }

  if (op === 'updateOrder') {
    const status = text(body.status, 'Status', 32).toLowerCase();
    if (!STATUSES.has(status)) fail('Invalid order status');

    return transaction(async (db) => {
      const current = (await db.query('SELECT * FROM orders WHERE id=$1 FOR UPDATE', [id(params.id)])).rows[0];
      if (!current) fail('Order not found', 404, 'NOT_FOUND');
      if (current.status === status) return presentOrder(current);

      if (status === 'cancelled' && current.status !== 'cancelled') {
        await restoreStock(db, current.id);
      }
      if (current.status === 'cancelled' && status !== 'cancelled') {
        fail('Cancelled orders cannot be reopened', 409, 'INVALID_STATUS');
      }

      const order = (await db.query(
        'UPDATE orders SET status=$1 WHERE id=$2 RETURNING *',
        [status, current.id],
      )).rows[0];
      return presentOrder(order);
    });
  }

  if (op === 'adjustStock') {
    const productId = id(params.id);
    const stock = integer(body.stock, 'Stock', 0);
    const row = (await query(
      'UPDATE products SET stock=$1, updated_at=NOW() WHERE id=$2 RETURNING *',
      [stock, productId],
    )).rows[0];
    if (!row) fail('Product not found', 404, 'NOT_FOUND');
    return presentProduct(row);
  }

  if (op === 'restoreProduct') {
    const row = (await query(
      'UPDATE products SET active=true, updated_at=NOW() WHERE id=$1 RETURNING *',
      [id(params.id)],
    )).rows[0];
    if (!row) fail('Product not found', 404, 'NOT_FOUND');
    return presentProduct(row);
  }

  fail('Unknown admin operation', 500, 'INTERNAL');
}

import { query, transaction } from '../config/database.js';
import { id, text, fail } from '../utils/validation.js';

function optionalText(value, name, max = 200) {
  if (value == null || value === '') return null;
  return text(String(value), name, max);
}

function present(order) {
  if (!order) return order;
  return { ...order, total: Number(order.total) };
}

function presentItem(item) {
  return { ...item, price: Number(item.price) };
}

async function restoreStock(db, orderId) {
  const items = (await db.query('SELECT product_id, quantity FROM order_items WHERE order_id=$1', [orderId])).rows;
  for (const item of items) {
    await db.query('UPDATE products SET stock=stock+$1, updated_at=NOW() WHERE id=$2', [item.quantity, item.product_id]);
  }
}

export async function execute(op, { user, params = {}, body = {} }) {
  if (op === 'list') {
    return (await query('SELECT * FROM orders WHERE user_id=$1 ORDER BY id DESC', [user.id])).rows.map(present);
  }

  if (op === 'get') {
    const order = (await query('SELECT * FROM orders WHERE id=$1 AND user_id=$2', [id(params.id), user.id])).rows[0];
    if (!order) fail('Order not found', 404, 'NOT_FOUND');
    const items = (await query('SELECT * FROM order_items WHERE order_id=$1 ORDER BY id', [order.id])).rows.map(presentItem);
    return { ...present(order), items };
  }

  if (op === 'cancel') {
    return transaction(async (db) => {
      const order = (await db.query(
        'SELECT * FROM orders WHERE id=$1 AND user_id=$2 FOR UPDATE',
        [id(params.id), user.id],
      )).rows[0];
      if (!order) fail('Order not found', 404, 'NOT_FOUND');
      if (order.status !== 'placed') fail('Only newly placed orders can be cancelled', 409, 'INVALID_STATUS');
      await restoreStock(db, order.id);
      const updated = (await db.query(
        "UPDATE orders SET status='cancelled' WHERE id=$1 RETURNING *",
        [order.id],
      )).rows[0];
      return present(updated);
    });
  }

  const shippingName = optionalText(body.shippingName, 'Shipping name', 100);
  const shippingAddress = optionalText(body.shippingAddress, 'Shipping address', 300);
  const shippingCity = optionalText(body.shippingCity, 'Shipping city', 100);
  const shippingPhone = optionalText(body.shippingPhone, 'Shipping phone', 40);
  const note = optionalText(body.note, 'Note', 500);

  return transaction(async (db) => {
    await db.query('SELECT id FROM users WHERE id=$1 FOR UPDATE', [user.id]);
    const items = (await db.query(
      `SELECT c.*, p.name, p.price, p.stock, p.active
       FROM cart_items c JOIN products p ON p.id=c.product_id
       WHERE c.user_id=$1 ORDER BY p.id, c.id FOR UPDATE OF c, p`,
      [user.id],
    )).rows;
    if (!items.length) fail('Your cart is empty');

    let total = 0;
    const quantities = new Map();
    for (const item of items) {
      quantities.set(item.product_id, (quantities.get(item.product_id) || 0) + item.quantity);
      if (!item.active || quantities.get(item.product_id) > item.stock) fail('Insufficient stock', 409, 'OUT_OF_STOCK');
      total += Math.round(Number(item.price) * 100) * item.quantity;
    }

    const order = (await db.query(
      `INSERT INTO orders(user_id, total, shipping_name, shipping_address, shipping_city, shipping_phone, note)
       VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [user.id, total / 100, shippingName, shippingAddress, shippingCity, shippingPhone, note],
    )).rows[0];

    for (const item of items) {
      await db.query(
        'INSERT INTO order_items(order_id, product_id, name, price, size, color, quantity) VALUES($1,$2,$3,$4,$5,$6,$7)',
        [order.id, item.product_id, item.name, item.price, item.size, item.color, item.quantity],
      );
      await db.query('UPDATE products SET stock=stock-$1, updated_at=NOW() WHERE id=$2', [item.quantity, item.product_id]);
    }

    await db.query('DELETE FROM cart_items WHERE user_id=$1', [user.id]);
    return present(order);
  });
}

export { restoreStock };

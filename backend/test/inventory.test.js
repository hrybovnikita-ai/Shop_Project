import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool } from '../src/config/database.js';

const email = `inventory-${Date.now()}@example.com`;
let userId;
let productId;
let originalStock;

after(async () => {
  if (userId) {
    await pool.query('DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE user_id=$1)', [userId]);
    await pool.query('DELETE FROM orders WHERE user_id=$1', [userId]);
    await pool.query('DELETE FROM users WHERE id=$1', [userId]);
  }
  if (productId != null && originalStock != null) {
    await pool.query('UPDATE products SET stock=$1 WHERE id=$2', [originalStock, productId]);
  }
  await pool.end();
});

test('checkout decrements stock and cancel restores inventory', async () => {
  const reg = await request(app).post('/api/v1/auth/register').send({
    name: 'Inventory User',
    email,
    password: 'test-password-123',
  }).expect(200);
  userId = reg.body.data.user.id;
  const auth = { Authorization: `Bearer ${reg.body.data.token}` };

  const catalog = await request(app).get('/api/v1/products').expect(200);
  const product = catalog.body.data[0];
  productId = product.id;
  originalStock = (await pool.query('SELECT stock FROM products WHERE id=$1', [productId])).rows[0].stock;

  await request(app).post('/api/v1/cart/items').set(auth).send({
    productId,
    size: product.sizes[0],
    color: product.colors[0],
    quantity: 1,
  }).expect(200);

  const order = await request(app).post('/api/v1/orders').set(auth).send({
    shippingName: 'Inventory User',
    shippingAddress: '1 Stock Street',
    shippingCity: 'Kyiv',
    shippingPhone: '+380501112233',
  }).expect(200);

  const afterCheckout = (await pool.query('SELECT stock FROM products WHERE id=$1', [productId])).rows[0].stock;
  assert.equal(afterCheckout, originalStock - 1);

  await request(app).post(`/api/v1/orders/${order.body.data.id}/cancel`).set(auth).expect(200);
  const afterCancel = (await pool.query('SELECT stock FROM products WHERE id=$1', [productId])).rows[0].stock;
  assert.equal(afterCancel, originalStock);
  originalStock = afterCancel;
});

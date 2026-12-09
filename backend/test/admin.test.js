import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool } from '../src/config/database.js';

const email = `admin-test-${Date.now()}@example.com`;
let userId;

after(async () => {
  if (userId) {
    await pool.query('DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE user_id=$1)', [userId]);
    await pool.query('DELETE FROM orders WHERE user_id=$1', [userId]);
    await pool.query('DELETE FROM users WHERE id=$1', [userId]);
  }
  await pool.end();
});

test('admin dashboard APIs require admin role and manage orders', async () => {
  const reg = await request(app).post('/api/v1/auth/register').send({
    name: 'Admin Candidate',
    email,
    password: 'test-password-123',
  }).expect(200);
  userId = reg.body.data.user.id;
  const token = reg.body.data.token;
  const auth = { Authorization: `Bearer ${token}` };

  await request(app).get('/api/v1/admin/stats').set(auth).expect(403);

  await pool.query("UPDATE users SET role='admin' WHERE id=$1", [userId]);
  const login = await request(app).post('/api/v1/auth/login').send({
    email,
    password: 'test-password-123',
  }).expect(200);
  const adminAuth = { Authorization: `Bearer ${login.body.data.token}` };

  const stats = await request(app).get('/api/v1/admin/stats').set(adminAuth).expect(200);
  assert.ok(typeof stats.body.data.products === 'number');
  assert.ok(typeof stats.body.data.orders === 'number');
  assert.ok(typeof stats.body.data.users === 'number');
  assert.ok(typeof stats.body.data.revenue === 'number');

  const products = await request(app).get('/api/v1/admin/products').set(adminAuth).expect(200);
  assert.ok(Array.isArray(products.body.data));
  assert.ok(products.body.data.length >= 1);

  const catalog = await request(app).get('/api/v1/products').expect(200);
  const p = catalog.body.data[0];
  await request(app).post('/api/v1/cart/items').set(adminAuth).send({
    productId: p.id,
    size: p.sizes[0],
    color: p.colors[0],
    quantity: 1,
  }).expect(200);

  const order = await request(app).post('/api/v1/orders').set(adminAuth).send({
    shippingName: 'Admin Test',
    shippingAddress: '1 Demo Street',
    shippingCity: 'Kyiv',
    shippingPhone: '+380000000000',
    note: 'Handle with care',
  }).expect(200);
  assert.equal(order.body.data.shipping_name, 'Admin Test');
  assert.equal(order.body.data.status, 'placed');

  const detail = await request(app).get(`/api/v1/admin/orders/${order.body.data.id}`).set(adminAuth).expect(200);
  assert.equal(detail.body.data.items.length, 1);
  assert.equal(detail.body.data.customer_email, email);

  const updated = await request(app).patch(`/api/v1/admin/orders/${order.body.data.id}`)
    .set(adminAuth)
    .send({ status: 'processing' })
    .expect(200);
  assert.equal(updated.body.data.status, 'processing');

  await request(app).patch(`/api/v1/admin/orders/${order.body.data.id}`)
    .set(adminAuth)
    .send({ status: 'bogus' })
    .expect(400);

  await pool.query('UPDATE products SET stock=stock+1 WHERE id=$1', [p.id]);
});

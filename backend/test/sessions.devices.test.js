import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool } from '../src/config/database.js';

const stamp = Date.now();
const email = `devices-${stamp}@nexshop.test`;
const password = 'DevicePass123';
let userId;

after(async () => {
  if (userId) await pool.query('DELETE FROM users WHERE id=$1', [userId]);
  await pool.end();
});

test('multiple devices can share one account and sync cart data', async () => {
  const desktop = request.agent(app);
  const mobile = request.agent(app);

  const reg = await desktop
    .post('/api/v1/auth/register')
    .set('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)')
    .send({ email, password, name: 'Device User', remember: true })
    .expect(200);
  userId = reg.body.data.user.id;

  await mobile
    .post('/api/v1/auth/login')
    .set('User-Agent', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)')
    .send({ email, password, remember: true })
    .expect(200);

  const sessions = await desktop.get('/api/v1/users/me/sessions').expect(200);
  assert.ok(sessions.body.data.sessions.length >= 2);
  assert.equal(sessions.body.data.sessions.filter((s) => s.current).length, 1);
  assert.ok(sessions.body.data.sessions.some((s) => /iPhone|Windows|Web browser/i.test(s.deviceName)));

  const products = await desktop.get('/api/v1/products').expect(200);
  const product = products.body.data[0];
  assert.ok(product?.id);

  await desktop
    .post('/api/v1/cart/items')
    .send({
      productId: product.id,
      size: product.sizes[0],
      color: product.colors[0],
      quantity: 1,
    })
    .expect(200);

  const mobileCart = await mobile.get('/api/v1/cart').expect(200);
  assert.ok(mobileCart.body.data.some((item) => item.product_id === product.id));

  await desktop
    .post('/api/v1/favorites/items')
    .send({ productId: product.id })
    .expect(200);
  const mobileFavorites = await mobile.get('/api/v1/favorites').expect(200);
  assert.ok(mobileFavorites.body.data.some((item) => item.product_id === product.id));
});

test('device revoke and logout-all work without deleting the user', async () => {
  const a = request.agent(app);
  const b = request.agent(app);

  await a.post('/api/v1/auth/login').send({ email, password, remember: true }).expect(200);
  await b.post('/api/v1/auth/login').send({ email, password, remember: true }).expect(200);

  const listed = await a.get('/api/v1/users/me/sessions').expect(200);
  const other = listed.body.data.sessions.find((s) => !s.current);
  assert.ok(other?.id);

  await a.delete(`/api/v1/users/me/sessions/${other.id}`).expect(200);
  await b.get('/api/v1/auth/me').expect(401);

  await b.post('/api/v1/auth/login').send({ email, password, remember: true }).expect(200);
  await a.post('/api/v1/users/me/sessions/revoke-all').expect(200);
  await a.get('/api/v1/auth/me').expect(401);
  await b.get('/api/v1/auth/me').expect(401);

  const stillThere = await pool.query('SELECT id, email FROM users WHERE id=$1', [userId]);
  assert.equal(stillThere.rows[0]?.email, email);
});

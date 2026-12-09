import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool } from '../src/config/database.js';

const email = `google-${Date.now()}@example.com`;
const sub = `google-sub-${Date.now()}`;
let userId;

function testToken(payload) {
  return `test.${Buffer.from(JSON.stringify(payload)).toString('base64url')}`;
}

after(async () => {
  if (userId) await pool.query('DELETE FROM users WHERE id=$1', [userId]);
  await pool.end();
});

test('google oauth config and sign-in create a persistent session', async () => {
  const config = await request(app).get('/api/v1/auth/google/config').expect(200);
  assert.equal(typeof config.body.data.enabled, 'boolean');
  assert.equal(typeof config.body.data.configured, 'boolean');
  assert.ok(!JSON.stringify(config.body).toLowerCase().includes('gocspx'));
  assert.ok(!Object.prototype.hasOwnProperty.call(config.body.data, 'clientSecret'));

  const auth = await request(app).post('/api/v1/auth/google').send({
    idToken: testToken({ sub, email, name: 'Google Shopper', picture: 'https://example.com/a.png' }),
  }).expect(200);

  userId = auth.body.data.user.id;
  assert.equal(auth.body.data.user.email, email);
  assert.equal(auth.body.data.user.authProvider, 'google');
  assert.ok(auth.body.data.token);

  const me = await request(app)
    .get('/api/v1/auth/me')
    .set({ Authorization: `Bearer ${auth.body.data.token}` })
    .expect(200);
  assert.equal(me.body.data.email, email);

  const again = await request(app).post('/api/v1/auth/google').send({
    idToken: testToken({ sub, email, name: 'Google Shopper' }),
  }).expect(200);
  assert.equal(again.body.data.user.id, userId);

  await request(app).post('/api/v1/auth/login').send({
    email,
    password: 'does-not-matter',
  }).expect(401);
});

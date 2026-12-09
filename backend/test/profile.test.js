import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool } from '../src/config/database.js';

const email = `profile-${Date.now()}@example.com`;
let userId;

after(async () => {
  if (userId) {
    await pool.query('DELETE FROM users WHERE id=$1', [userId]);
  }
  await pool.end();
});

test('profile update, preferences and password change', async () => {
  const reg = await request(app).post('/api/v1/auth/register').send({
    name: 'Profile User',
    email,
    password: 'test-password-123',
  }).expect(200);
  userId = reg.body.data.user.id;
  const auth = { Authorization: `Bearer ${reg.body.data.token}` };

  assert.equal(reg.body.data.user.password_hash, undefined);
  assert.ok(reg.body.data.user.preferences);

  const updated = await request(app).patch('/api/v1/users/me').set(auth).send({
    name: 'Profile Updated',
    phone: '+380501112233',
    preferences: { emailOrders: true, emailPromos: true, savePaymentHints: false },
    avatarUrl: 'https://example.com/avatar.png',
  }).expect(200);

  assert.equal(updated.body.data.name, 'Profile Updated');
  assert.equal(updated.body.data.phone, '+380501112233');
  assert.equal(updated.body.data.avatarUrl, 'https://example.com/avatar.png');
  assert.equal(updated.body.data.preferences.emailPromos, true);

  await request(app).patch('/api/v1/users/me/password').set(auth).send({
    currentPassword: 'test-password-123',
    newPassword: 'new-password-456',
    logoutOtherSessions: false,
  }).expect(200);

  await request(app).post('/api/v1/auth/login').send({
    email,
    password: 'new-password-456',
  }).expect(200);
});

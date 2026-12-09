import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool } from '../src/config/database.js';

const stamp = Date.now();
const email = `google-pw-${stamp}@example.com`;
const sub = `google-pw-sub-${stamp}`;
let userId;

function testToken(payload) {
  return `test.${Buffer.from(JSON.stringify(payload)).toString('base64url')}`;
}

after(async () => {
  if (userId) await pool.query('DELETE FROM users WHERE id=$1', [userId]);
  await pool.end();
});

test('google accounts can set a password and then use email login', async () => {
  const google = await request(app)
    .post('/api/v1/auth/google')
    .send({ idToken: testToken({ sub, email, name: 'Google Password User' }) })
    .expect(200);

  userId = google.body.data.user.id;
  assert.equal(google.body.data.user.hasPassword, false);
  assert.equal(google.body.data.user.authProvider, 'google');

  const blocked = await request(app)
    .post('/api/v1/auth/login')
    .send({ email, password: 'not-set-yet1' })
    .expect(401);
  assert.equal(blocked.body.error.code, 'GOOGLE_ONLY');

  const auth = { Authorization: `Bearer ${google.body.data.token}` };
  await request(app)
    .patch('/api/v1/users/me/password')
    .set(auth)
    .send({ newPassword: 'LinkedPass123' })
    .expect(200);

  const me = await request(app).get('/api/v1/users/me').set(auth).expect(200);
  assert.equal(me.body.data.hasPassword, true);
  assert.equal(me.body.data.authProvider, 'local+google');

  const login = await request(app)
    .post('/api/v1/auth/login')
    .send({ email, password: 'LinkedPass123', remember: true })
    .expect(200);
  assert.equal(login.body.data.user.email, email);
  assert.ok(login.headers['set-cookie']?.some((c) => /HttpOnly/i.test(c)));

  // Google sign-in still works after password is linked.
  await request(app)
    .post('/api/v1/auth/google')
    .send({ idToken: testToken({ sub, email, name: 'Google Password User' }) })
    .expect(200);
});

test('forgot-password can set first password for google-only accounts', async () => {
  const email2 = `google-forgot-${stamp}@example.com`;
  const sub2 = `google-forgot-sub-${stamp}`;
  const created = await request(app)
    .post('/api/v1/auth/google')
    .send({ idToken: testToken({ sub: sub2, email: email2, name: 'Forgot User' }) })
    .expect(200);
  const id = created.body.data.user.id;

  const forgot = await request(app).post('/api/v1/auth/forgot-password').send({ email: email2 }).expect(200);
  assert.ok(forgot.body.data.resetToken);

  await request(app)
    .post('/api/v1/auth/reset-password')
    .send({ token: forgot.body.data.resetToken, password: 'ForgotPass123' })
    .expect(200);

  await request(app)
    .post('/api/v1/auth/login')
    .send({ email: email2, password: 'ForgotPass123' })
    .expect(200);

  await pool.query('DELETE FROM users WHERE id=$1', [id]);
});

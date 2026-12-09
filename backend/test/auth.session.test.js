import test from 'node:test';
import assert from 'node:assert/strict';
import { after } from 'node:test';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool } from '../src/config/database.js';

const agent = request.agent(app);
const stamp = Date.now();
const email = `cookie.user.${stamp}@nexshop.test`;
const password = 'SecurePass123';

after(async () => {
  await pool.query('DELETE FROM users WHERE email=$1', [email]);
  await pool.end();
});

test('register sets HttpOnly session cookie and /me works with cookie', async () => {
  const register = await agent
    .post('/api/v1/auth/register')
    .send({ email, password, name: 'Cookie User', remember: true })
    .expect(200);

  assert.ok(register.body.data.token);
  assert.equal(register.body.data.user.email, email);
  const setCookie = register.headers['set-cookie'];
  assert.ok(setCookie?.some((c) => c.startsWith('nex_session=') && /HttpOnly/i.test(c)));

  const me = await agent.get('/api/v1/auth/me').expect(200);
  assert.equal(me.body.data.email, email);
});

test('login rejects invalid credentials', async () => {
  const bad = await request(app)
    .post('/api/v1/auth/login')
    .send({ email, password: 'wrong-password' })
    .expect(401);
  assert.equal(bad.body.error.code, 'INVALID_CREDENTIALS');
});

test('login accepts existing user and cookie authenticates private routes', async () => {
  const loginAgent = request.agent(app);
  const login = await loginAgent
    .post('/api/v1/auth/login')
    .send({ email, password, remember: true })
    .expect(200);

  assert.equal(login.body.data.user.email, email);

  await loginAgent.get('/api/v1/cart').expect(200);
  await loginAgent.get('/api/v1/favorites').expect(200);
});

test('password recovery issues token in non-production and resets password', async () => {
  const forgot = await request(app)
    .post('/api/v1/auth/forgot-password')
    .send({ email })
    .expect(200);

  assert.equal(forgot.body.data.sent, true);
  assert.ok(forgot.body.data.resetToken);

  const nextPassword = 'NewSecurePass456';
  await request(app)
    .post('/api/v1/auth/reset-password')
    .send({ token: forgot.body.data.resetToken, password: nextPassword })
    .expect(200);

  await request(app)
    .post('/api/v1/auth/login')
    .send({ email, password })
    .expect(401);

  const login = await request(app)
    .post('/api/v1/auth/login')
    .send({ email, password: nextPassword })
    .expect(200);

  assert.equal(login.body.data.user.email, email);
});

test('logout clears cookie session', async () => {
  const logoutAgent = request.agent(app);
  await logoutAgent
    .post('/api/v1/auth/login')
    .send({ email, password: 'NewSecurePass456', remember: true })
    .expect(200);

  const logout = await logoutAgent.post('/api/v1/auth/logout').expect(200);
  assert.equal(logout.body.data.loggedOut, true);
  assert.ok(logout.headers['set-cookie']?.some((c) => /nex_session=;/i.test(c) || /Max-Age=0/i.test(c)));

  await logoutAgent.get('/api/v1/auth/me').expect(401);
});

test('short passwords never bypass validation', async () => {
  await request(app)
    .post('/api/v1/auth/register')
    .send({ email: `short.${stamp}@nexshop.test`, password: 'short', name: 'Nope' })
    .expect(400);
});

/**
 * Smoke-test auth flows against the running API. Never prints secrets.
 */
import http from 'node:http';

const host = '127.0.0.1';
const port = Number(process.env.PORT || 3002);
const stamp = Date.now();
const email = `smoke-${stamp}@nexshop.test`;
const password = 'SmokeTestPass123';

function request(method, path, { body, cookie } = {}) {
  const payload = body ? JSON.stringify(body) : null;
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: host,
        port,
        path: `/api/v1${path}`,
        method,
        headers: {
          ...(payload
            ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }
            : {}),
          ...(cookie ? { Cookie: cookie } : {}),
        },
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => {
          raw += chunk;
        });
        res.on('end', () => {
          let json = null;
          try {
            json = raw ? JSON.parse(raw) : null;
          } catch {
            json = { parseError: true, raw: raw.slice(0, 120) };
          }
          resolve({
            status: res.statusCode,
            setCookie: res.headers['set-cookie'] || [],
            json,
          });
        });
      },
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function cookieHeader(setCookie) {
  return setCookie.map((c) => c.split(';')[0]).join('; ');
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function testToken(payload) {
  return `test.${Buffer.from(JSON.stringify(payload)).toString('base64url')}`;
}

const results = [];

try {
  const health = await request('GET', '/health');
  assert(health.status === 200, `health expected 200 got ${health.status}`);
  results.push('health ok');

  const googleConfig = await request('GET', '/auth/google/config');
  assert(googleConfig.status === 200, 'google config failed');
  assert(googleConfig.json?.data?.configured === true, 'GOOGLE_CLIENT_ID not loaded');
  assert(Boolean(googleConfig.json?.data?.clientId), 'clientId missing from config');
  assert(!JSON.stringify(googleConfig.json).includes('GOCSPX'), 'client secret leaked in config');
  results.push('google config ok (client id present, secret not exposed)');

  const register = await request('POST', '/auth/register', {
    body: { email, password, name: 'Smoke User', remember: true },
  });
  assert(register.status === 200, `register expected 200 got ${register.status}`);
  assert(register.setCookie.some((c) => c.startsWith('nex_session=') && /HttpOnly/i.test(c)), 'register missing HttpOnly cookie');
  const regCookie = cookieHeader(register.setCookie);
  results.push('register + HttpOnly session ok');

  const me1 = await request('GET', '/auth/me', { cookie: regCookie });
  assert(me1.status === 200 && me1.json?.data?.email === email, 'register session /me failed');
  results.push('session /me after register ok');

  const logout = await request('POST', '/auth/logout', { cookie: regCookie });
  assert(logout.status === 200, `logout expected 200 got ${logout.status}`);
  const meAfterLogout = await request('GET', '/auth/me', { cookie: regCookie });
  assert(meAfterLogout.status === 401, 'session should be invalid after logout');
  results.push('logout ok');

  const login = await request('POST', '/auth/login', {
    body: { email, password, remember: true },
  });
  assert(login.status === 200, `login expected 200 got ${login.status}: ${login.json?.error?.message || ''}`);
  assert(login.setCookie.some((c) => c.startsWith('nex_session=')), 'login missing session cookie');
  const loginCookie = cookieHeader(login.setCookie);
  const me2 = await request('GET', '/auth/me', { cookie: loginCookie });
  assert(me2.status === 200 && me2.json?.data?.email === email, 'login session /me failed');
  results.push('login + session ok');

  await request('POST', '/auth/logout', { cookie: loginCookie });

  const googleEmail = `google-smoke-${stamp}@example.com`;
  const google = await request('POST', '/auth/google', {
    body: {
      idToken: testToken({
        sub: `smoke-sub-${stamp}`,
        email: googleEmail,
        name: 'Google Smoke',
        email_verified: true,
      }),
      remember: true,
    },
  });
  assert(google.status === 200, `google auth expected 200 got ${google.status}: ${google.json?.error?.message || ''}`);
  assert(google.json?.data?.user?.email === googleEmail, 'google user email mismatch');
  assert(google.json?.data?.user?.authProvider === 'google', 'google authProvider mismatch');
  assert(google.setCookie.some((c) => /HttpOnly/i.test(c)), 'google missing HttpOnly cookie');
  const gCookie = cookieHeader(google.setCookie);
  const me3 = await request('GET', '/auth/me', { cookie: gCookie });
  assert(me3.status === 200 && me3.json?.data?.email === googleEmail, 'google session /me failed');
  results.push('google sign-in (verified test token) + Postgres user + session ok');

  const badLogin = await request('POST', '/auth/login', {
    body: { email, password: 'wrong-password-999' },
  });
  assert(badLogin.status === 401, 'invalid credentials should 401');
  results.push('invalid login rejected');

  console.log('SMOKE AUTH PASS');
  for (const line of results) console.log(`- ${line}`);
  process.exit(0);
} catch (error) {
  console.error('SMOKE AUTH FAIL:', error.message);
  for (const line of results) console.error(`- ${line}`);
  process.exit(1);
}

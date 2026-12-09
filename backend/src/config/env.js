import 'dotenv/config';

const port = Number(process.env.PORT || 3001);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be a valid TCP port');

const env = process.env.NODE_ENV || 'development';
const rememberDays = Number(process.env.SESSION_REMEMBER_DAYS || 30);
const sessionDays = Number(process.env.SESSION_DAYS || 1);
const sameSiteRaw = (process.env.COOKIE_SAMESITE || (env === 'production' ? 'lax' : 'lax')).toLowerCase();
const sameSite = ['lax', 'strict', 'none'].includes(sameSiteRaw) ? sameSiteRaw : 'lax';
const cookieSecure =
  process.env.COOKIE_SECURE === 'true' ||
  env === 'production' ||
  sameSite === 'none';

export const config = Object.freeze({
  env,
  host: process.env.HOST || '127.0.0.1',
  port,
  origins: (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  jsonLimit: process.env.JSON_LIMIT || '500kb',
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  googleOAuthTestMode: process.env.GOOGLE_OAUTH_TEST_MODE === 'true' || process.env.NODE_ENV === 'test',
  logLevel: process.env.LOG_LEVEL || 'info',
  publicUrl: process.env.PUBLIC_URL || '',
  cookie: Object.freeze({
    sameSite,
    secure: cookieSecure,
    domain: process.env.COOKIE_DOMAIN || undefined,
    rememberMs: (Number.isFinite(rememberDays) && rememberDays > 0 ? rememberDays : 30) * 24 * 60 * 60 * 1000,
    sessionMs: (Number.isFinite(sessionDays) && sessionDays > 0 ? sessionDays : 1) * 24 * 60 * 60 * 1000,
    rememberDays: Number.isFinite(rememberDays) && rememberDays > 0 ? rememberDays : 30,
    sessionDays: Number.isFinite(sessionDays) && sessionDays > 0 ? sessionDays : 1,
  }),
});

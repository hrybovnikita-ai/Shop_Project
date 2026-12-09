import { createHash, randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import { query } from '../config/database.js';
import { config } from '../config/env.js';
import { text, fail } from '../utils/validation.js';
import { presentUser } from '../utils/userPresent.js';
import { logger } from '../utils/logger.js';

export const hash = (token) => createHash('sha256').update(token).digest('hex');

const USER_FIELDS = `id,email,name,role,phone,avatar_url,preferences,created_at,updated_at,google_sub,auth_provider,
  (password_hash IS NOT NULL) AS has_password`;
const googleClient = config.googleClientId
  ? new OAuth2Client(config.googleClientId, config.googleClientSecret || undefined)
  : null;

async function issueSession(account, meta = {}) {
  const sessionToken = randomBytes(32).toString('hex');
  const sessionId = randomUUID();
  const remember = meta.remember !== false;
  const days = remember ? config.cookie.rememberDays : config.cookie.sessionDays;
  await query(
    `INSERT INTO sessions(
       token_hash, user_id, expires_at, session_id, user_agent, ip, device_name, remember, created_at, last_seen_at
     ) VALUES (
       $1, $2, NOW() + ($3::text || ' days')::interval, $4, $5, $6, $7, $8, NOW(), NOW()
     )`,
    [
      hash(sessionToken),
      account.id,
      String(days),
      sessionId,
      meta.userAgent || null,
      meta.ip || null,
      meta.deviceName || 'Web browser',
      remember,
    ],
  );
  return {
    token: sessionToken,
    sessionId,
    user: presentUser(account),
  };
}

function requirePassword(password) {
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) {
    fail('Password must be 8 to 72 bytes');
  }
  return password;
}

function requireEmail(raw) {
  const email = text(raw, 'Email', 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('Invalid email');
  return email;
}

async function verifyGoogleIdToken(idToken) {
  if (typeof idToken !== 'string' || !idToken.trim()) fail('Google ID token is required');

  if (idToken.startsWith('test.')) {
    if (config.env === 'production') fail('Google test tokens are disabled in production', 403, 'FORBIDDEN');
    try {
      const payload = JSON.parse(Buffer.from(idToken.slice(5), 'base64url').toString('utf8'));
      if (!payload.sub || !payload.email) fail('Invalid test Google token');
      return {
        sub: String(payload.sub),
        email: String(payload.email).toLowerCase(),
        name: String(payload.name || payload.email.split('@')[0]).slice(0, 100),
        picture: payload.picture || null,
        email_verified: payload.email_verified !== false,
      };
    } catch {
      fail('Invalid test Google token');
    }
  }

  if (!googleClient || !config.googleClientId) {
    fail('Google sign-in is not configured', 503, 'OAUTH_UNAVAILABLE');
  }

  try {
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: config.googleClientId,
    });
    const payload = ticket.getPayload();
    if (!payload?.sub || !payload.email) fail('Invalid Google token', 401, 'INVALID_CREDENTIALS');
    if (payload.email_verified === false) fail('Google email is not verified', 401, 'INVALID_CREDENTIALS');
    return {
      sub: payload.sub,
      email: String(payload.email).toLowerCase(),
      name: String(payload.name || payload.email.split('@')[0]).slice(0, 100),
      picture: payload.picture || null,
      email_verified: payload.email_verified !== false,
    };
  } catch (error) {
    logger.warn('google_token_verify_failed', { error: error.message });
    fail('Invalid Google token', 401, 'INVALID_CREDENTIALS');
  }
}

export async function execute(operation, { body = {}, token, user, meta = {} } = {}) {
  if (operation === 'logout') {
    if (token) await query('DELETE FROM sessions WHERE token_hash=$1', [hash(token)]);
    return { loggedOut: true };
  }

  if (operation === 'me') return user;

  if (operation === 'googleConfig') {
    // Client ID is public (GIS). Never expose GOOGLE_CLIENT_SECRET.
    return {
      enabled: Boolean(config.googleClientId) || config.googleOAuthTestMode,
      clientId: config.googleClientId || null,
      configured: Boolean(config.googleClientId),
    };
  }

  if (operation === 'forgotPassword') {
    const email = requireEmail(body.email);
    const account = (
      await query(
        `SELECT id, password_hash, google_sub FROM users WHERE lower(email)=$1 LIMIT 1`,
        [email],
      )
    ).rows[0];

    // Always return the same shape — never reveal whether the email exists.
    const response = {
      sent: true,
      message: 'If an account exists for that email, a reset link has been prepared.',
    };

    if (!account) {
      logger.info('password_reset_skipped', { reason: 'unknown_email', email });
      return response;
    }

    // Google-only accounts can use this flow to set their first password.
    const rawToken = randomBytes(32).toString('hex');
    await query('DELETE FROM password_reset_tokens WHERE user_id=$1 OR expires_at < NOW()', [account.id]);
    await query(
      "INSERT INTO password_reset_tokens(token_hash,user_id,expires_at) VALUES($1,$2,NOW()+INTERVAL '1 hour')",
      [hash(rawToken), account.id],
    );

    logger.info('password_reset_issued', {
      userId: account.id,
      email,
      firstPassword: !account.password_hash,
    });

    // In non-production, return the token so the UI/tests can complete the flow without email.
    if (config.env !== 'production') {
      return { ...response, resetToken: rawToken };
    }
    return response;
  }

  if (operation === 'resetPassword') {
    const rawToken = typeof body.token === 'string' ? body.token.trim() : '';
    if (!/^[a-f0-9]{64}$/.test(rawToken)) fail('Invalid or expired reset token', 400, 'INVALID_TOKEN');
    const password = requirePassword(body.password);

    const row = (
      await query(
        `SELECT prt.user_id, u.google_sub, u.auth_provider
         FROM password_reset_tokens prt
         JOIN users u ON u.id = prt.user_id
         WHERE prt.token_hash=$1 AND prt.used_at IS NULL AND prt.expires_at > NOW()
         LIMIT 1`,
        [hash(rawToken)],
      )
    ).rows[0];
    if (!row) fail('Invalid or expired reset token', 400, 'INVALID_TOKEN');

    const passwordHash = await bcrypt.hash(password, 12);
    const provider = row.google_sub ? 'local+google' : 'local';
    await query(
      'UPDATE users SET password_hash=$1, auth_provider=$2, updated_at=NOW() WHERE id=$3',
      [passwordHash, provider, row.user_id],
    );
    await query('UPDATE password_reset_tokens SET used_at=NOW() WHERE token_hash=$1', [hash(rawToken)]);
    await query('DELETE FROM sessions WHERE user_id=$1', [row.user_id]);

    logger.info('password_reset_completed', { userId: row.user_id });
    return { reset: true, message: 'Password updated. You can sign in with your new password.' };
  }

  if (operation === 'google') {
    const profile = await verifyGoogleIdToken(body.idToken);
    let account = (
      await query(
        `SELECT ${USER_FIELDS} FROM users WHERE google_sub=$1 OR lower(email)=$2 LIMIT 1`,
        [profile.sub, profile.email],
      )
    ).rows[0];

    if (!account) {
      account = (
        await query(
          `INSERT INTO users(email,name,password_hash,google_sub,auth_provider,avatar_url)
           VALUES($1,$2,NULL,$3,'google',$4)
           RETURNING ${USER_FIELDS}`,
          [profile.email, profile.name, profile.sub, profile.picture],
        )
      ).rows[0];
      logger.info('google_user_created', { userId: account.id, email: account.email });
    } else {
      const provider =
        account.auth_provider === 'local' || account.auth_provider === 'local+google'
          ? 'local+google'
          : 'google';
      account = (
        await query(
          `UPDATE users
           SET google_sub=COALESCE(google_sub,$1),
               auth_provider=$2,
               avatar_url=COALESCE(avatar_url,$3),
               updated_at=NOW()
           WHERE id=$4
           RETURNING ${USER_FIELDS}`,
          [profile.sub, provider, profile.picture, account.id],
        )
      ).rows[0];
    }

    return issueSession(account, meta);
  }

  const email = requireEmail(body.email);
  const password = requirePassword(body.password);

  let account;
  if (operation === 'register') {
    const name = text(body.name, 'Name', 100);
    const passwordHash = await bcrypt.hash(password, 12);
    try {
      account = (
        await query(
          `INSERT INTO users(email,name,password_hash,auth_provider)
           VALUES($1,$2,$3,'local')
           RETURNING ${USER_FIELDS}`,
          [email, name, passwordHash],
        )
      ).rows[0];
    } catch (e) {
      if (e.code === '23505') fail('Email already registered', 409, 'CONFLICT');
      throw e;
    }
  } else if (operation === 'login') {
    account = (
      await query(
        `SELECT ${USER_FIELDS}, password_hash FROM users WHERE lower(email)=$1`,
        [email],
      )
    ).rows[0];
    if (!account?.password_hash) {
      fail(
        account?.google_sub
          ? 'This account uses Google sign-in. Continue with Google, or set a password from Security / Forgot password.'
          : 'Invalid email or password',
        401,
        account?.google_sub ? 'GOOGLE_ONLY' : 'INVALID_CREDENTIALS',
      );
    }
    if (!(await bcrypt.compare(password, account.password_hash))) {
      fail('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }
    delete account.password_hash;
  } else {
    fail('Unsupported auth operation', 400);
  }

  return issueSession(account, meta);
}

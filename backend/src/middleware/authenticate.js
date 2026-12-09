import { query } from '../config/database.js';
import { hash } from '../services/auth.service.js';
import { AppError } from '../utils/AppError.js';
import { presentUser } from '../utils/userPresent.js';
import { readSessionToken } from '../utils/sessionCookie.js';

export async function authenticate(req, res, next) {
  const token = readSessionToken(req);
  if (!token) throw new AppError('Sign in required', 401, 'AUTH_REQUIRED');

  const tokenHash = hash(token);
  const row = (
    await query(
      `SELECT u.id,u.email,u.name,u.role,u.phone,u.avatar_url,u.preferences,u.created_at,u.updated_at,u.google_sub,u.auth_provider,
              (u.password_hash IS NOT NULL) AS has_password,
              s.session_id
       FROM sessions s JOIN users u ON u.id=s.user_id
       WHERE s.token_hash=$1 AND s.expires_at>NOW()`,
      [tokenHash],
    )
  ).rows[0];

  if (!row) throw new AppError('Session expired', 401, 'AUTH_REQUIRED');

  // Touch last_seen occasionally for Active Devices without writing on every request.
  query(
    `UPDATE sessions
     SET last_seen_at=NOW()
     WHERE token_hash=$1
       AND (last_seen_at IS NULL OR last_seen_at < NOW() - INTERVAL '2 minutes')`,
    [tokenHash],
  ).catch(() => {});

  req.user = presentUser(row);
  req.token = token;
  req.sessionId = row.session_id;
  next();
}

export function admin(req, res, next) {
  if (req.user.role !== 'admin') throw new AppError('Administrator access required', 403, 'FORBIDDEN');
  next();
}

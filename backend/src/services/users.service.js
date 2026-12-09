import bcrypt from 'bcryptjs';
import { query } from '../config/database.js';
import { text, fail } from '../utils/validation.js';
import { hash } from './auth.service.js';
import { presentUser, DEFAULT_PREFERENCES } from '../utils/userPresent.js';

export { presentUser };

const PROFILE_FIELDS = `id,email,name,role,phone,avatar_url,preferences,created_at,updated_at,google_sub,auth_provider,
  (password_hash IS NOT NULL) AS has_password`;

function optionalPhone(value) {
  if (value == null || value === '') return null;
  const phone = text(String(value), 'Phone', 40);
  if (!/^[+\d][\d\s().-]{5,39}$/.test(phone)) fail('Invalid phone number');
  return phone;
}

function optionalAvatar(value) {
  if (value == null || value === '') return null;
  if (typeof value !== 'string') fail('Invalid avatar');
  const avatar = value.trim();
  if (avatar.length > 350000) fail('Avatar image is too large');
  if (/^(https?:\/\/|\/)/.test(avatar)) return avatar;
  if (/^data:image\/(png|jpe?g|webp);base64,/i.test(avatar)) return avatar;
  fail('Avatar must be an image URL or image data');
}

function normalizePreferences(input = {}) {
  return {
    emailOrders: Boolean(input.emailOrders),
    emailPromos: Boolean(input.emailPromos),
    savePaymentHints: Boolean(input.savePaymentHints),
  };
}

function presentSession(row, currentTokenHash) {
  return {
    id: row.session_id,
    deviceName: row.device_name || 'Web browser',
    userAgent: row.user_agent || '',
    ip: row.ip || null,
    remember: Boolean(row.remember),
    current: row.token_hash === currentTokenHash,
    createdAt: row.created_at,
    lastSeenAt: row.last_seen_at,
    expiresAt: row.expires_at,
  };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function execute(op, { user, body = {}, token, params = {} } = {}) {
  if (op === 'getProfile') {
    const row = (await query(`SELECT ${PROFILE_FIELDS} FROM users WHERE id=$1`, [user.id])).rows[0];
    if (!row) fail('User not found', 404, 'NOT_FOUND');
    return presentUser(row);
  }

  if (op === 'updateProfile') {
    const current = (await query(`SELECT ${PROFILE_FIELDS} FROM users WHERE id=$1`, [user.id])).rows[0];
    if (!current) fail('User not found', 404, 'NOT_FOUND');

    const name = body.name == null ? current.name : text(body.name, 'Name', 100);
    const phone = body.phone === undefined ? current.phone : optionalPhone(body.phone);
    const avatarUrl = body.avatarUrl === undefined ? current.avatar_url : optionalAvatar(body.avatarUrl);
    const preferences = body.preferences == null
      ? (current.preferences || DEFAULT_PREFERENCES)
      : normalizePreferences({ ...DEFAULT_PREFERENCES, ...current.preferences, ...body.preferences });

    const row = (await query(
      `UPDATE users
       SET name=$1, phone=$2, avatar_url=$3, preferences=$4::jsonb, updated_at=NOW()
       WHERE id=$5
       RETURNING ${PROFILE_FIELDS}`,
      [name, phone, avatarUrl, JSON.stringify(preferences), user.id],
    )).rows[0];
    return presentUser(row);
  }

  if (op === 'changePassword') {
    const newPassword = body.newPassword;
    if (typeof newPassword !== 'string') fail('New password is required');
    if (newPassword.length < 8 || Buffer.byteLength(newPassword) > 72) fail('Password must be 8 to 72 bytes');

    const account = (
      await query('SELECT password_hash, google_sub, auth_provider FROM users WHERE id=$1', [user.id])
    ).rows[0];
    if (!account) fail('User not found', 404, 'NOT_FOUND');

    // Google-only accounts may set a first password without a current password.
    if (!account.password_hash) {
      const passwordHash = await bcrypt.hash(newPassword, 12);
      const provider = account.google_sub ? 'local+google' : 'local';
      await query(
        'UPDATE users SET password_hash=$1, auth_provider=$2, updated_at=NOW() WHERE id=$3',
        [passwordHash, provider, user.id],
      );
      return { changed: true, set: true };
    }

    const currentPassword = body.currentPassword;
    if (typeof currentPassword !== 'string') fail('Current and new passwords are required');
    if (currentPassword === newPassword) fail('New password must be different');
    if (!(await bcrypt.compare(currentPassword, account.password_hash))) {
      fail('Current password is incorrect', 401, 'INVALID_CREDENTIALS');
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    const provider = account.google_sub
      ? 'local+google'
      : (account.auth_provider || 'local');
    await query(
      'UPDATE users SET password_hash=$1, auth_provider=$2, updated_at=NOW() WHERE id=$3',
      [passwordHash, provider, user.id],
    );

    if (body.logoutOtherSessions) {
      await query('DELETE FROM sessions WHERE user_id=$1 AND token_hash<>$2', [user.id, hash(token)]);
    }

    return { changed: true, set: false };
  }

  if (op === 'listSessions') {
    const currentHash = hash(token);
    const rows = (
      await query(
        `SELECT session_id, token_hash, user_agent, ip, device_name, remember, created_at, last_seen_at, expires_at
         FROM sessions
         WHERE user_id=$1 AND expires_at > NOW()
         ORDER BY (token_hash = $2) DESC, last_seen_at DESC`,
        [user.id, currentHash],
      )
    ).rows;
    return { sessions: rows.map((row) => presentSession(row, currentHash)) };
  }

  if (op === 'revokeSession') {
    const sessionId = String(params.sessionId || '').trim();
    if (!UUID_RE.test(sessionId)) fail('Invalid session id', 400, 'VALIDATION_ERROR');
    const currentHash = hash(token);
    const row = (
      await query(
        `DELETE FROM sessions
         WHERE session_id=$1 AND user_id=$2
         RETURNING session_id, token_hash`,
        [sessionId, user.id],
      )
    ).rows[0];
    if (!row) fail('Session not found', 404, 'NOT_FOUND');
    return {
      revoked: true,
      sessionId: row.session_id,
      revokedCurrent: row.token_hash === currentHash,
    };
  }

  if (op === 'revokeOtherSessions') {
    const result = await query(
      'DELETE FROM sessions WHERE user_id=$1 AND token_hash<>$2',
      [user.id, hash(token)],
    );
    return { revoked: true, count: result.rowCount || 0 };
  }

  if (op === 'revokeAllSessions') {
    const result = await query('DELETE FROM sessions WHERE user_id=$1', [user.id]);
    return { revoked: true, count: result.rowCount || 0, revokedCurrent: true };
  }

  fail('Unknown user operation', 500, 'INTERNAL');
}

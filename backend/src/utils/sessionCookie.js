import { config } from '../config/env.js';

export const SESSION_COOKIE = 'nex_session';

function cookieOptions(maxAge) {
  const options = {
    httpOnly: true,
    secure: config.cookie.secure,
    sameSite: config.cookie.sameSite,
    path: '/',
  };
  if (config.cookie.domain) options.domain = config.cookie.domain;
  if (maxAge != null) options.maxAge = maxAge;
  return options;
}

export function setSessionCookie(res, token, remember = true) {
  const maxAge = remember ? config.cookie.rememberMs : config.cookie.sessionMs;
  res.cookie(SESSION_COOKIE, token, cookieOptions(maxAge));
}

export function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE, cookieOptions());
}

export function readSessionToken(req) {
  const bearer = req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if (bearer) return bearer;
  const cookie = req.cookies?.[SESSION_COOKIE];
  if (typeof cookie === 'string' && /^[a-f0-9]{64}$/.test(cookie)) return cookie;
  return null;
}

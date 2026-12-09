import { execute } from '../services/auth.service.js';
import { respond } from '../utils/respond.js';
import { setSessionCookie, clearSessionCookie } from '../utils/sessionCookie.js';
import { requestSessionMeta } from '../utils/deviceMeta.js';

const SESSION_OPS = new Set(['register', 'login', 'google']);

export const handle = (operation) => async (req, res) => {
  const remember = req.body?.remember !== false && req.body?.remember !== 'false';
  const meta = requestSessionMeta(req, remember);

  const data = await execute(operation, {
    params: req.params,
    query: req.query,
    body: req.body,
    user: req.user,
    token: req.token,
    meta,
  });

  if (SESSION_OPS.has(operation) && data?.token) {
    setSessionCookie(res, data.token, meta.remember);
  }

  if (operation === 'logout') {
    clearSessionCookie(res);
  }

  return respond(res, data);
};

import { execute } from '../services/users.service.js';
import { respond } from '../utils/respond.js';
import { clearSessionCookie } from '../utils/sessionCookie.js';

export const handle = (operation) => async (req, res) => {
  const data = await execute(operation, {
    params: req.params,
    query: req.query,
    body: req.body,
    user: req.user,
    token: req.token,
  });

  if (
    (operation === 'revokeSession' && data?.revokedCurrent) ||
    operation === 'revokeAllSessions'
  ) {
    clearSessionCookie(res);
  }

  return respond(res, data);
};

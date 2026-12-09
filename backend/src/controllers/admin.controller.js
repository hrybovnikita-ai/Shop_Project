import { execute } from '../services/admin.service.js';
import { respond } from '../utils/respond.js';

export const handle = (operation) => async (req, res) =>
  respond(res, await execute(operation, {
    params: req.params,
    query: req.query,
    body: req.body,
    user: req.user,
    token: req.token,
  }));

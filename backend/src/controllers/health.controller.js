import { health } from '../services/health.service.js';
import { respond } from '../utils/respond.js';
export const getHealth = (req, res) => respond(res, health());

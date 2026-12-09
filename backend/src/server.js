import { app } from './app.js';
import { config } from './config/env.js';
const server = app.listen(config.port, config.host, () => console.log(`NEXSHOP API: http://${config.host}:${config.port}/api/v1`));
server.on('error', err => { console.error(err.message); process.exitCode = 1; });
let shuttingDown = false;
function shutdown() {
 if (shuttingDown) return;
 shuttingDown = true;
 server.close(() => process.exit(0));
 setTimeout(() => process.exit(1), 10000).unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

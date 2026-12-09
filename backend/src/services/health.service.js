export const health = () => ({ status: 'ok', service: 'nexshop-backend', uptime: Math.floor(process.uptime()), timestamp: new Date().toISOString() });

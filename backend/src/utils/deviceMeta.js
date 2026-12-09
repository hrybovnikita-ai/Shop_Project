export function clientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim().slice(0, 64);
  }
  return String(req.ip || req.socket?.remoteAddress || '').slice(0, 64) || null;
}

export function deviceNameFromUa(ua = '') {
  const value = String(ua || '');
  if (/iPhone/i.test(value)) return 'iPhone';
  if (/iPad/i.test(value)) return 'iPad';
  if (/Android/i.test(value) && /Mobile/i.test(value)) return 'Android phone';
  if (/Android/i.test(value)) return 'Android tablet';
  if (/Windows Phone/i.test(value)) return 'Windows Phone';
  if (/Windows/i.test(value)) return 'Windows';
  if (/Mac OS|Macintosh/i.test(value)) return 'Mac';
  if (/CrOS/i.test(value)) return 'Chromebook';
  if (/Linux/i.test(value)) return 'Linux';
  if (/Mobile/i.test(value)) return 'Mobile browser';
  return 'Web browser';
}

export function requestSessionMeta(req, remember = true) {
  const userAgent = String(req.get('user-agent') || '').slice(0, 512) || null;
  return {
    userAgent,
    ip: clientIp(req),
    deviceName: deviceNameFromUa(userAgent),
    remember: remember !== false && remember !== 'false',
  };
}

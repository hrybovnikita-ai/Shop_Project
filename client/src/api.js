const STORAGE_KEY = 'nex-session';
const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

// Legacy bearer tokens (pre-HttpOnly) — cleared on boot once cookie sessions are active.
function readLegacyToken() {
  return localStorage.getItem(STORAGE_KEY) || sessionStorage.getItem(STORAGE_KEY) || '';
}

let token = readLegacyToken();
let sessionKnown = Boolean(token);

export function setToken(value, remember = false) {
  token = value || '';
  sessionKnown = Boolean(value);
  localStorage.removeItem(STORAGE_KEY);
  sessionStorage.removeItem(STORAGE_KEY);
  // Prefer HttpOnly cookies. Only mirror a bearer token when explicitly provided for API/tools.
  if (value) {
    const store = remember ? localStorage : sessionStorage;
    store.setItem(STORAGE_KEY, value);
  }
}

export function markAuthenticated() {
  sessionKnown = true;
}

export function clearSession() {
  token = '';
  sessionKnown = false;
  localStorage.removeItem(STORAGE_KEY);
  sessionStorage.removeItem(STORAGE_KEY);
}

export async function api(path, method = 'GET', body) {
  const response = await fetch(`${API_BASE}/api/v1${path}`, {
    method,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error('Backend unavailable. Please try again.');
  }

  if (!response.ok) {
    const keepSession = [
      '/auth/login',
      '/auth/register',
      '/auth/google',
      '/auth/forgot-password',
      '/auth/reset-password',
    ].includes(path);
    if (response.status === 401 && !keepSession) {
      clearSession();
    }
    const error = new Error(result.error?.message || 'Request failed');
    error.code = result.error?.code || null;
    error.status = response.status;
    throw error;
  }

  return result.data;
}

export const hasSession = () => sessionKnown || Boolean(token);
export const getToken = () => token;

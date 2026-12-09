let scriptPromise = null;
let initializedClientId = null;
let credentialHandler = null;

export function setGoogleCredentialHandler(handler) {
  credentialHandler = handler;
}

export function loadGoogleIdentityScript() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-google-gsi]');
    if (existing) {
      if (window.google?.accounts?.id) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load Google sign-in')), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.dataset.googleGsi = 'true';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google sign-in'));
    document.head.appendChild(script);
  }).catch((error) => {
    scriptPromise = null;
    throw error;
  });

  return scriptPromise;
}

export async function ensureGoogleIdentity(clientId, context = 'signin') {
  if (!clientId) throw new Error('Google client ID is missing');
  await loadGoogleIdentityScript();
  if (!window.google?.accounts?.id) throw new Error('Google Identity Services failed to load');

  if (initializedClientId !== clientId) {
    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: (response) => {
        if (typeof credentialHandler === 'function') credentialHandler(response);
      },
      auto_select: false,
      cancel_on_tap_outside: true,
      context,
      itp_support: true,
      use_fedcm_for_prompt: false,
    });
    initializedClientId = clientId;
  }

  return window.google.accounts.id;
}

export function renderGoogleButton(container, options = {}) {
  if (!container || !window.google?.accounts?.id) return;
  container.innerHTML = '';
  const width = Math.max(240, Math.floor(container.getBoundingClientRect().width || 320));
  window.google.accounts.id.renderButton(container, {
    type: 'standard',
    theme: 'filled_black',
    size: 'large',
    text: 'continue_with',
    shape: 'pill',
    logo_alignment: 'left',
    width,
    ...options,
  });
}

export function expectedGoogleOrigins() {
  return [
    'http://localhost',
    'http://localhost:5173',
    'http://127.0.0.1',
    'http://127.0.0.1:5173',
  ];
}

export function originGuidance(origin = window.location.origin) {
  const allowedHint = expectedGoogleOrigins().join(', ');
  if (origin.includes('192.168.') || origin.includes('172.') || origin.includes('10.')) {
    return `Open NEXSHOP at http://localhost:5173 (not ${origin}). Google blocks LAN IPs unless they are listed as Authorized JavaScript origins.`;
  }
  return `In Google Cloud Console → Credentials → your Web client, add Authorized JavaScript origins: ${allowedHint}. Current page origin: ${origin}`;
}

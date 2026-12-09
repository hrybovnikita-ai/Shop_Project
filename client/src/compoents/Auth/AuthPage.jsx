import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, Mail, Lock, Eye, EyeOff, UserRound, KeyRound } from 'lucide-react';
import { api } from '../../api';
import {
  ensureGoogleIdentity,
  originGuidance,
  renderGoogleButton,
  setGoogleCredentialHandler,
} from '../../lib/googleIdentity';
import './AuthPage.css';

export default function AuthPage({ onAuth }) {
  const [mode, setMode] = useState('signin'); // signin | signup | forgot | reset
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [resetToken, setResetToken] = useState('');
  const [googleConfig, setGoogleConfig] = useState({ ready: false, enabled: false, clientId: null });
  const googleBtnRef = useRef(null);
  const rememberRef = useRef(remember);
  const onAuthRef = useRef(onAuth);
  rememberRef.current = remember;
  onAuthRef.current = onAuth;

  const handleGoogleCredential = useCallback(async (response) => {
    setBusy(true);
    setError('');
    setInfo('');
    try {
      if (!response?.credential) throw new Error('Google did not return a credential');
      const result = await api('/auth/google', 'POST', {
        idToken: response.credential,
        remember: rememberRef.current,
      });
      await onAuthRef.current(result, rememberRef.current);
    } catch (err) {
      const message = err.message || 'Google sign-in failed';
      if (/origin|client.?id|403/i.test(message)) {
        setError(originGuidance());
      } else {
        setError(message);
      }
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    setGoogleCredentialHandler(handleGoogleCredential);
    return () => setGoogleCredentialHandler(null);
  }, [handleGoogleCredential]);

  useEffect(() => {
    let alive = true;
    const timer = window.setTimeout(() => {
      api('/auth/google/config')
        .then((config) => {
          if (!alive) return;
          const apiClientId = config.clientId || null;
          const viteClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || null;
          if (apiClientId && viteClientId && apiClientId !== viteClientId) {
            setInfo('Google Client ID mismatch between API and client .env. Using the API value.');
          }
          setGoogleConfig({
            ready: true,
            enabled: Boolean(config.enabled && (apiClientId || viteClientId)),
            clientId: apiClientId || viteClientId,
          });
        })
        .catch(() => {
          if (alive) {
            const viteClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || null;
            setGoogleConfig({
              ready: true,
              enabled: Boolean(viteClientId),
              clientId: viteClientId,
            });
          }
        });
    }, 0);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!googleConfig.enabled || !googleConfig.clientId) return;
    if (mode !== 'signin' && mode !== 'signup') return;

    let cancelled = false;

    const mountButton = async () => {
      try {
        await ensureGoogleIdentity(googleConfig.clientId, mode === 'signup' ? 'signup' : 'signin');
        if (cancelled || !googleBtnRef.current) return;
        renderGoogleButton(googleBtnRef.current);
      } catch (err) {
        if (!cancelled) {
          setError(err.message || originGuidance());
        }
      }
    };

    mountButton();
    return () => {
      cancelled = true;
    };
  }, [googleConfig.enabled, googleConfig.clientId, mode]);

  const switchMode = (next) => {
    setMode(next);
    setError('');
    setInfo('');
    setShowPassword(false);
  };

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setInfo('');
    const body = Object.fromEntries(new FormData(event.currentTarget));
    delete body.remember;

    try {
      if (mode === 'forgot') {
        const result = await api('/auth/forgot-password', 'POST', {
          email: String(body.email || '').trim().toLowerCase(),
        });
        setInfo(result.message || 'If an account exists for that email, reset instructions were sent.');
        if (result.resetToken) {
          setResetToken(result.resetToken);
          setMode('reset');
          setInfo('Reset token ready. Choose a new password to finish recovery.');
        }
        return;
      }

      if (mode === 'reset') {
        await api('/auth/reset-password', 'POST', {
          token: String(body.token || resetToken || '').trim(),
          password: body.password,
        });
        setInfo('Password updated. Sign in with your new password.');
        setResetToken('');
        setMode('signin');
        return;
      }

      const result = await api(mode === 'signup' ? '/auth/register' : '/auth/login', 'POST', {
        ...body,
        email: String(body.email || '').trim().toLowerCase(),
        remember,
      });
      await onAuth(result, remember);
    } catch (err) {
      const message = err.message || 'Authentication failed';
      if (err.code === 'GOOGLE_ONLY' || /uses Google sign-in/i.test(message)) {
        setError(
          'This account uses Google sign-in. Use Continue with Google, or set a password via Forgot password.',
        );
      } else if (/already registered/i.test(message)) {
        setError('Email already registered. Sign in, or continue with Google if you used Google before.');
      } else if (/invalid email or password/i.test(message)) {
        setError('Invalid email or password. Please try again.');
      } else {
        setError(message);
      }
    } finally {
      setBusy(false);
    }
  };

  const title =
    mode === 'signup'
      ? 'Create account'
      : mode === 'forgot'
        ? 'Reset password'
        : mode === 'reset'
          ? 'Choose new password'
          : 'Welcome back';

  const subtitle =
    mode === 'signup'
      ? 'Join NEXSHOP and start building your wardrobe'
      : mode === 'forgot'
        ? 'Enter your email and we will prepare a password reset'
        : mode === 'reset'
          ? 'Enter the reset token and your new password'
          : 'Sign in to your NEXSHOP account';

  return (
    <main className="auth-page">
      <section className="auth-card" aria-label={title}>
        <Link to="/" className="auth-brand">
          <ShoppingBag size={28} strokeWidth={2.2} />
          <span>
            NEX<strong>SHOP</strong>
          </span>
        </Link>

        <h1>{title}</h1>
        <p className="auth-subtitle">{subtitle}</p>

        {error && (
          <p className="auth-alert" data-tone="error" role="alert">
            {error}
          </p>
        )}
        {info && (
          <p className="auth-alert" data-tone="info" role="status">
            {info}
          </p>
        )}

        <form className="auth-form" onSubmit={submit}>
          {mode === 'signup' && (
            <label className="auth-field">
              <span>Full name</span>
              <div className="auth-input">
                <UserRound className="auth-input-icon" size={18} />
                <input
                  name="name"
                  required
                  maxLength={100}
                  autoComplete="name"
                  placeholder="Enter your name"
                />
              </div>
            </label>
          )}

          {(mode === 'signin' || mode === 'signup' || mode === 'forgot') && (
            <label className="auth-field">
              <span>Email address</span>
              <div className="auth-input">
                <Mail className="auth-input-icon" size={18} />
                <input
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="Enter your email"
                />
              </div>
            </label>
          )}

          {mode === 'reset' && (
            <label className="auth-field">
              <span>Reset token</span>
              <div className="auth-input">
                <KeyRound className="auth-input-icon" size={18} />
                <input
                  name="token"
                  required
                  defaultValue={resetToken}
                  autoComplete="off"
                  placeholder="Paste reset token"
                />
              </div>
            </label>
          )}

          {(mode === 'signin' || mode === 'signup' || mode === 'reset') && (
            <label className="auth-field">
              <span>{mode === 'reset' ? 'New password' : 'Password'}</span>
              <div className="auth-input">
                <Lock className="auth-input-icon" size={18} />
                <input
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  maxLength={72}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  placeholder={mode === 'reset' ? 'Enter a new password' : 'Enter your password'}
                />
                <button
                  type="button"
                  className="auth-toggle"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((value) => !value)}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>
          )}

          {mode === 'signin' && (
            <div className="auth-row">
              <label className="auth-remember">
                <input
                  type="checkbox"
                  name="remember"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                />
                Remember me
              </label>
              <button type="button" className="auth-forgot" onClick={() => switchMode('forgot')}>
                Forgot password?
              </button>
            </div>
          )}

          <button className="auth-submit" disabled={busy} type="submit">
            {busy
              ? 'Please wait...'
              : mode === 'signup'
                ? 'Create Account →'
                : mode === 'forgot'
                  ? 'Send reset link →'
                  : mode === 'reset'
                    ? 'Update password →'
                    : 'Sign In →'}
          </button>
        </form>

        {(mode === 'signin' || mode === 'signup') && (
          <>
            <div className="auth-divider">or continue with</div>
            {!googleConfig.ready ? (
              <div className="auth-google-host" aria-hidden="true" />
            ) : googleConfig.enabled ? (
              <div
                ref={googleBtnRef}
                className="auth-google-host"
                aria-label="Continue with Google"
                data-busy={busy ? 'true' : 'false'}
              />
            ) : (
              <p className="auth-google-disabled" role="status">
                Google sign-in is unavailable until GOOGLE_CLIENT_ID is set on the API.
              </p>
            )}
          </>
        )}

        <p className="auth-switch">
          {mode === 'signup' && (
            <>
              Already have an account?
              <button type="button" onClick={() => switchMode('signin')}>
                Sign in
              </button>
            </>
          )}
          {mode === 'signin' && (
            <>
              Don&apos;t have an account?
              <button type="button" onClick={() => switchMode('signup')}>
                Create account
              </button>
            </>
          )}
          {(mode === 'forgot' || mode === 'reset') && (
            <>
              Remembered your password?
              <button type="button" onClick={() => switchMode('signin')}>
                Back to sign in
              </button>
            </>
          )}
        </p>
      </section>
    </main>
  );
}

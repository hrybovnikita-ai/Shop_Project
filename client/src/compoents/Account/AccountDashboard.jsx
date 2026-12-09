import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import {
  UserRound,
  Package,
  Heart,
  Settings,
  Shield,
  LogOut,
  Camera,
  LayoutDashboard,
  Smartphone,
} from 'lucide-react';
import { api } from '../../api';
import './AccountDashboard.css';

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'profile', label: 'Profile', icon: UserRound },
  { id: 'orders', label: 'Orders', icon: Package },
  { id: 'favorites', label: 'Favorites', icon: Heart },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'security', label: 'Security', icon: Shield },
];

function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'N';
}

function Avatar({ user, sizeClass = 'account-avatar' }) {
  if (user?.avatarUrl) {
    return <img className={sizeClass} src={user.avatarUrl} alt={`${user.name} avatar`} />;
  }
  return <div className="account-avatar-fallback" aria-hidden="true">{initials(user?.name)}</div>;
}

export default function AccountDashboard({ user, onUserUpdate, onLogout, onToggleFavorite }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = TABS.some((item) => item.id === searchParams.get('tab'))
    ? searchParams.get('tab')
    : 'overview';
  const setTab = (id) => setSearchParams(id === 'overview' ? {} : { tab: id });
  const [profile, setProfile] = useState(user);
  const [orders, setOrders] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
  });
  const [preferences, setPreferences] = useState(user?.preferences || {
    emailOrders: true,
    emailPromos: false,
    savePaymentHints: false,
  });
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
    logoutOtherSessions: true,
  });
  const [sessions, setSessions] = useState([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);

  useEffect(() => {
    if (!user) return undefined;
    let alive = true;
    const timer = window.setTimeout(() => {
      Promise.all([api('/orders'), api('/favorites'), api('/users/me')])
        .then(([orderRows, favoriteRows, me]) => {
          if (!alive) return;
          setOrders(orderRows);
          setFavorites(favoriteRows);
          setProfile(me);
          setForm({ name: me.name || '', phone: me.phone || '' });
          setPreferences(me.preferences || {
            emailOrders: true,
            emailPromos: false,
            savePaymentHints: false,
          });
          onUserUpdate?.(me);
        })
        .catch((err) => {
          if (alive) setError(err.message);
        });
    }, 0);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
    // Load account data once per authenticated user id.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useEffect(() => {
    if (!user || tab !== 'security') return undefined;
    let alive = true;
    setSessionsLoading(true);
    const timer = window.setTimeout(() => {
      api('/users/me/sessions')
        .then((data) => {
          if (alive) setSessions(data.sessions || []);
        })
        .catch((err) => {
          if (alive) setError(err.message);
        })
        .finally(() => {
          if (alive) setSessionsLoading(false);
        });
    }, 0);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [user?.id, tab]);

  const stats = useMemo(() => ({
    orders: orders.length,
    favorites: favorites.length,
    spent: orders.reduce((sum, order) => sum + Number(order.total || 0), 0),
  }), [orders, favorites]);

  if (!user) return <Navigate to="/account" replace state={{ from: '/profile' }} />;

  const flash = (tone, text) => {
    setError(tone === 'error' ? text : '');
    setMessage(tone === 'success' ? text : '');
  };

  const refreshSessions = async () => {
    setSessionsLoading(true);
    try {
      const data = await api('/users/me/sessions');
      setSessions(data.sessions || []);
    } catch (err) {
      flash('error', err.message);
    } finally {
      setSessionsLoading(false);
    }
  };

  const revokeSession = async (session) => {
    setBusy(true);
    flash('', '');
    try {
      const result = await api(`/users/me/sessions/${session.id}`, 'DELETE');
      if (result.revokedCurrent) {
        await onLogout?.();
        return;
      }
      await refreshSessions();
      flash('success', `${session.deviceName} signed out.`);
    } catch (err) {
      flash('error', err.message);
    } finally {
      setBusy(false);
    }
  };

  const revokeOtherSessions = async () => {
    setBusy(true);
    flash('', '');
    try {
      const result = await api('/users/me/sessions/revoke-others', 'POST');
      await refreshSessions();
      flash('success', `Signed out ${result.count || 0} other device${result.count === 1 ? '' : 's'}.`);
    } catch (err) {
      flash('error', err.message);
    } finally {
      setBusy(false);
    }
  };

  const revokeAllSessions = async () => {
    setBusy(true);
    flash('', '');
    try {
      await api('/users/me/sessions/revoke-all', 'POST');
      await onLogout?.();
    } catch (err) {
      flash('error', err.message);
      setBusy(false);
    }
  };

  const formatWhen = (value) => {
    if (!value) return 'Unknown';
    try {
      return new Date(value).toLocaleString();
    } catch {
      return String(value);
    }
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setBusy(true);
    flash('', '');
    try {
      const updated = await api('/users/me', 'PATCH', {
        name: form.name,
        phone: form.phone,
        avatarUrl: profile.avatarUrl,
      });
      setProfile(updated);
      onUserUpdate?.(updated);
      flash('success', 'Profile updated.');
    } catch (err) {
      flash('error', err.message);
    } finally {
      setBusy(false);
    }
  };

  const onAvatarChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) {
      flash('error', 'Use a PNG, JPG, or WebP image.');
      return;
    }
    if (file.size > 220 * 1024) {
      flash('error', 'Avatar must be under 220KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      setBusy(true);
      flash('', '');
      try {
        const updated = await api('/users/me', 'PATCH', {
          name: form.name || profile.name,
          phone: form.phone,
          avatarUrl: String(reader.result),
        });
        setProfile(updated);
        onUserUpdate?.(updated);
        flash('success', 'Avatar updated.');
      } catch (err) {
        flash('error', err.message);
      } finally {
        setBusy(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const removeAvatar = async () => {
    setBusy(true);
    flash('', '');
    try {
      const updated = await api('/users/me', 'PATCH', {
        name: form.name || profile.name,
        phone: form.phone,
        avatarUrl: null,
      });
      setProfile(updated);
      onUserUpdate?.(updated);
      flash('success', 'Avatar removed.');
    } catch (err) {
      flash('error', err.message);
    } finally {
      setBusy(false);
    }
  };

  const saveSettings = async (event) => {
    event.preventDefault();
    setBusy(true);
    flash('', '');
    try {
      const updated = await api('/users/me', 'PATCH', { preferences });
      setProfile(updated);
      onUserUpdate?.(updated);
      flash('success', 'Settings saved.');
    } catch (err) {
      flash('error', err.message);
    } finally {
      setBusy(false);
    }
  };

  const changePassword = async (event) => {
    event.preventDefault();
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      flash('error', 'New passwords do not match.');
      return;
    }
    setBusy(true);
    flash('', '');
    try {
      const needsCurrent = Boolean(profile?.hasPassword);
      const result = await api('/users/me/password', 'PATCH', {
        ...(needsCurrent ? { currentPassword: passwordForm.currentPassword } : {}),
        newPassword: passwordForm.newPassword,
        logoutOtherSessions: passwordForm.logoutOtherSessions,
      });
      setPasswordForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
        logoutOtherSessions: true,
      });
      const me = await api('/users/me');
      setProfile(me);
      onUserUpdate?.(me);
      flash('success', result?.set ? 'Password created. You can now sign in with email and password.' : 'Password updated.');
    } catch (err) {
      flash('error', err.message);
    } finally {
      setBusy(false);
    }
  };

  const openOrder = async (orderId) => {
    try {
      setSelectedOrder(await api(`/orders/${orderId}`));
    } catch (err) {
      flash('error', err.message);
    }
  };

  const favoriteProducts = favorites;

  return (
    <main className="account-page">
      <div className="account-hero">
        <div>
          <h1>My Account</h1>
          <p>Manage your NEXSHOP profile, orders, favorites, and security.</p>
        </div>
        <div className="account-profile-head" style={{ margin: 0 }}>
          <Avatar user={profile} />
          <div>
            <strong>{profile.name}</strong>
            <p>{profile.email}</p>
          </div>
        </div>
      </div>

      <div className="account-layout">
        <nav className="account-nav" aria-label="Account sections">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={tab === id ? 'is-active' : ''}
              onClick={() => {
                setTab(id);
                setMessage('');
                setError('');
              }}
            >
              <Icon size={18} />
              {label}
            </button>
          ))}
          <button type="button" className="is-danger" onClick={onLogout}>
            <LogOut size={18} />
            Log out
          </button>
        </nav>

        <section className="account-panel">
          {error && <p className="account-alert" data-tone="error" role="alert">{error}</p>}
          {message && <p className="account-alert" data-tone="success" role="status">{message}</p>}

          {tab === 'overview' && (
            <>
              <h2>Overview</h2>
              <p className="account-lead">A quick look at your account activity.</p>
              <div className="account-stats">
                <div className="account-stat"><span>Orders</span><strong>{stats.orders}</strong></div>
                <div className="account-stat"><span>Favorites</span><strong>{stats.favorites}</strong></div>
                <div className="account-stat"><span>Total spent</span><strong>${stats.spent.toFixed(2)}</strong></div>
              </div>
              <div className="account-actions">
                <button type="button" className="account-btn primary" onClick={() => setTab('orders')}>View orders</button>
                <button type="button" className="account-btn purple" onClick={() => setTab('favorites')}>View favorites</button>
                <Link className="account-btn" to="/shop">Continue shopping</Link>
                {profile.role === 'admin' && <Link className="account-btn" to="/admin">Admin dashboard</Link>}
              </div>
            </>
          )}

          {tab === 'profile' && (
            <>
              <h2>Profile</h2>
              <p className="account-lead">Update your public details and avatar.</p>
              <div className="account-profile-head">
                <Avatar user={profile} />
                <div className="account-avatar-actions">
                  <label className="account-btn primary">
                    <Camera size={16} style={{ marginRight: 8, verticalAlign: 'middle' }} />
                    Upload avatar
                    <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={onAvatarChange} />
                  </label>
                  {profile.avatarUrl && (
                    <button type="button" className="account-btn" disabled={busy} onClick={removeAvatar}>
                      Remove
                    </button>
                  )}
                </div>
              </div>
              <form className="account-form" onSubmit={saveProfile}>
                <label>
                  Full name
                  <input
                    required
                    maxLength={100}
                    value={form.name}
                    onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                  />
                </label>
                <label>
                  Email
                  <input value={profile.email} disabled />
                </label>
                <label>
                  Phone
                  <input
                    value={form.phone}
                    placeholder="+380..."
                    onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
                  />
                </label>
                <label>
                  Role
                  <input value={profile.role} disabled />
                </label>
                <div className="account-actions">
                  <button className="account-btn primary" disabled={busy} type="submit">
                    {busy ? 'Saving...' : 'Save profile'}
                  </button>
                </div>
              </form>
            </>
          )}

          {tab === 'orders' && (
            <>
              <h2>Order history</h2>
              <p className="account-lead">Orders placed through NEXSHOP checkout.</p>
              <div className="account-orders">
                {!orders.length && <p className="account-empty">No orders yet.</p>}
                {orders.map((order) => (
                  <article key={order.id} className="account-order">
                    <div className="account-order-head">
                      <div>
                        <strong>Order #{order.id}</strong>
                        <p>{new Date(order.created_at).toLocaleString()}</p>
                      </div>
                      <span className="account-status">{order.status}</span>
                    </div>
                    <p>${Number(order.total).toFixed(2)}</p>
                    <div className="account-actions">
                      <button type="button" className="account-btn" onClick={() => openOrder(order.id)}>
                        View items
                      </button>
                      {order.status === 'placed' && (
                        <button
                          type="button"
                          className="account-btn"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            flash('', '');
                            try {
                              await api(`/orders/${order.id}/cancel`, 'POST');
                              setOrders(await api('/orders'));
                              flash('success', `Order #${order.id} cancelled.`);
                            } catch (err) {
                              flash('error', err.message);
                            } finally {
                              setBusy(false);
                            }
                          }}
                        >
                          Cancel order
                        </button>
                      )}
                    </div>
                    {selectedOrder?.id === order.id && (
                      <ul>
                        {selectedOrder.items.map((item) => (
                          <li key={item.id}>
                            {item.name} — {item.size}/{item.color} × {item.quantity} @ ${Number(item.price).toFixed(2)}
                          </li>
                        ))}
                      </ul>
                    )}
                  </article>
                ))}
              </div>
            </>
          )}

          {tab === 'favorites' && (
            <>
              <h2>Favorites</h2>
              <p className="account-lead">Items you saved for later.</p>
              <div className="account-favorites">
                {!favoriteProducts.length && <p className="account-empty">No favorites yet.</p>}
                {favoriteProducts.map((item) => (
                  <article key={item.product_id || item.id} className="account-favorite">
                    <img src={item.image} alt={item.name} />
                    <div>
                      <h3>{item.name}</h3>
                      <p>
                        {item.category} · ${Number(item.price).toFixed(2)}
                      </p>
                    </div>
                    <div className="account-actions">
                      <Link className="account-btn primary" to={`/product/${item.product_id || item.id}`}>
                        View
                      </Link>
                      <button
                        type="button"
                        className="account-btn"
                        onClick={async () => {
                          const id = item.product_id || item.id;
                          await onToggleFavorite?.(id);
                          try {
                            setFavorites(await api('/favorites'));
                          } catch (err) {
                            flash('error', err.message);
                          }
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}

          {tab === 'settings' && (
            <>
              <h2>Settings</h2>
              <p className="account-lead">Choose how NEXSHOP communicates with you.</p>
              <form className="account-settings" onSubmit={saveSettings}>
                <label className="account-toggle">
                  <span>Email order updates</span>
                  <input
                    type="checkbox"
                    checked={Boolean(preferences.emailOrders)}
                    onChange={(e) => setPreferences((prev) => ({ ...prev, emailOrders: e.target.checked }))}
                  />
                </label>
                <label className="account-toggle">
                  <span>Promotional emails</span>
                  <input
                    type="checkbox"
                    checked={Boolean(preferences.emailPromos)}
                    onChange={(e) => setPreferences((prev) => ({ ...prev, emailPromos: e.target.checked }))}
                  />
                </label>
                <label className="account-toggle">
                  <span>Save payment hints for demo checkout</span>
                  <input
                    type="checkbox"
                    checked={Boolean(preferences.savePaymentHints)}
                    onChange={(e) => setPreferences((prev) => ({ ...prev, savePaymentHints: e.target.checked }))}
                  />
                </label>
                <div className="account-actions">
                  <button className="account-btn primary" disabled={busy} type="submit">
                    {busy ? 'Saving...' : 'Save settings'}
                  </button>
                </div>
              </form>
            </>
          )}

          {tab === 'security' && (
            <>
              <h2>Security</h2>
              <p className="account-lead">
                {profile?.hasPassword
                  ? 'Change your password and manage active sessions.'
                  : 'This account signed in with Google. Create a password to also use email sign-in.'}
              </p>
              <form className="account-form" onSubmit={changePassword}>
                {profile?.hasPassword && (
                  <label>
                    Current password
                    <input
                      type="password"
                      required
                      minLength={8}
                      maxLength={72}
                      autoComplete="current-password"
                      value={passwordForm.currentPassword}
                      onChange={(e) => setPasswordForm((prev) => ({ ...prev, currentPassword: e.target.value }))}
                    />
                  </label>
                )}
                <label>
                  {profile?.hasPassword ? 'New password' : 'Create password'}
                  <input
                    type="password"
                    required
                    minLength={8}
                    maxLength={72}
                    autoComplete="new-password"
                    value={passwordForm.newPassword}
                    onChange={(e) => setPasswordForm((prev) => ({ ...prev, newPassword: e.target.value }))}
                  />
                </label>
                <label>
                  Confirm {profile?.hasPassword ? 'new ' : ''}password
                  <input
                    type="password"
                    required
                    minLength={8}
                    maxLength={72}
                    autoComplete="new-password"
                    value={passwordForm.confirmPassword}
                    onChange={(e) => setPasswordForm((prev) => ({ ...prev, confirmPassword: e.target.value }))}
                  />
                </label>
                {profile?.hasPassword && (
                  <label className="account-toggle">
                    <span>Sign out other sessions</span>
                    <input
                      type="checkbox"
                      checked={passwordForm.logoutOtherSessions}
                      onChange={(e) => setPasswordForm((prev) => ({ ...prev, logoutOtherSessions: e.target.checked }))}
                    />
                  </label>
                )}
                <div className="account-actions">
                  <button className="account-btn purple" disabled={busy} type="submit">
                    {busy ? 'Updating...' : profile?.hasPassword ? 'Update password' : 'Create password'}
                  </button>
                </div>
              </form>

              <div className="account-devices">
                <div className="account-devices-head">
                  <h3>
                    <Smartphone size={18} />
                    Active devices
                  </h3>
                  <p className="account-lead">
                    Your account stays signed in across desktop, iOS, and Android. Cart, favorites, profile, and orders sync automatically.
                  </p>
                </div>

                {sessionsLoading ? (
                  <p className="account-muted">Loading devices…</p>
                ) : sessions.length === 0 ? (
                  <p className="account-muted">No active sessions found.</p>
                ) : (
                  <ul className="account-device-list">
                    {sessions.map((session) => (
                      <li key={session.id} className="account-device-item" data-current={session.current ? 'true' : 'false'}>
                        <div>
                          <strong>
                            {session.deviceName}
                            {session.current ? ' · This device' : ''}
                          </strong>
                          <p>
                            Last active {formatWhen(session.lastSeenAt)}
                            {session.ip ? ` · ${session.ip}` : ''}
                            {session.remember ? ' · Remembered' : ''}
                          </p>
                        </div>
                        {!session.current && (
                          <button
                            type="button"
                            className="account-btn"
                            disabled={busy}
                            onClick={() => revokeSession(session)}
                          >
                            Sign out
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                <div className="account-actions">
                  <button
                    type="button"
                    className="account-btn"
                    disabled={busy || sessions.filter((s) => !s.current).length === 0}
                    onClick={revokeOtherSessions}
                  >
                    Sign out other devices
                  </button>
                  <button
                    type="button"
                    className="account-btn purple"
                    disabled={busy}
                    onClick={revokeAllSessions}
                  >
                    Logout all devices
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}

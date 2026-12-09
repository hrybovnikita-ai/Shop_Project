import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  User,
  Package,
  Heart,
  ShoppingBag,
  Menu,
  X,
  LayoutDashboard,
  ChevronDown,
  Settings,
  Shield,
  LogOut,
  UserRound,
} from 'lucide-react';
import './Navbar.css';

function ActionButton({ to, icon: Icon, label, count, onNavigate }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) => `nav-action-btn${isActive ? ' is-active' : ''}`}
      onClick={onNavigate}
    >
      <Icon size={18} strokeWidth={2} aria-hidden="true" />
      <span className="nav-action-label">{label}</span>
      {typeof count === 'number' && (
        <span className={`nav-count${count > 0 ? ' has-items' : ''}`} aria-label={`${count} items`}>
          {count}
        </span>
      )}
    </NavLink>
  );
}

function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'N';
}

export default function Navbar({ user, favoritesCount = 0, bagCount = 0, onLogout }) {
  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        setMenuOpen(false);
      }
    };
    const onPopState = () => {
      setOpen(false);
      setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle('nav-open', open);
    return () => document.body.classList.remove('nav-open');
  }, [open]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onPointerDown = (event) => {
      if (!menuRef.current?.contains(event.target)) setMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [menuOpen]);

  const closeMenu = () => {
    setOpen(false);
    setMenuOpen(false);
  };
  const linkClass = ({ isActive }) => `nav-link${isActive ? ' is-active' : ''}`;

  return (
    <header className="navbar-shell">
      <nav className="navbar" aria-label="Primary">
        <Link className="logo" to="/" onClick={closeMenu}>
          <h1>
            NEX<span>SHOP</span>
          </h1>
        </Link>

        <button
          type="button"
          className="nav-toggle"
          aria-expanded={open}
          aria-controls="primary-navigation"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>

        <div id="primary-navigation" className={`nav-panel${open ? ' is-open' : ''}`}>
          <div className="nav-links">
            <NavLink to="/" end className={linkClass} onClick={closeMenu}>
              Home
            </NavLink>
            <NavLink to="/shop" className={linkClass} onClick={closeMenu}>
              Shop
            </NavLink>
            <NavLink to="/shop" className={linkClass} onClick={closeMenu}>
              Categories
            </NavLink>
            <NavLink to="/about" className={linkClass} onClick={closeMenu}>
              About
            </NavLink>
            {user?.role === 'admin' && (
              <NavLink to="/admin" className={linkClass} onClick={closeMenu}>
                <LayoutDashboard size={16} aria-hidden="true" />
                Admin
              </NavLink>
            )}
          </div>

          <div className="nav-actions">
            {user ? (
              <div className="nav-profile" ref={menuRef}>
                <button
                  type="button"
                  className={`nav-profile-trigger${menuOpen ? ' is-open' : ''}`}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((value) => !value)}
                >
                  {user.avatarUrl ? (
                    <img src={user.avatarUrl} alt="" className="nav-profile-avatar" />
                  ) : (
                    <span className="nav-profile-fallback">{initials(user.name)}</span>
                  )}
                  <span className="nav-action-label">{user.name}</span>
                  <ChevronDown size={16} className={`nav-profile-caret${menuOpen ? ' is-open' : ''}`} />
                </button>

                {menuOpen && (
                  <div className="nav-profile-menu" role="menu">
                    <div className="nav-profile-meta">
                      <strong>{user.name}</strong>
                      <span>{user.email}</span>
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        closeMenu();
                        navigate('/profile');
                      }}
                    >
                      <UserRound size={16} /> My Profile
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        closeMenu();
                        navigate('/orders');
                      }}
                    >
                      <Package size={16} /> Orders
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        closeMenu();
                        navigate('/favorites');
                      }}
                    >
                      <Heart size={16} /> Favorites
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        closeMenu();
                        navigate('/profile?tab=settings');
                      }}
                    >
                      <Settings size={16} /> Settings
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        closeMenu();
                        navigate('/profile?tab=security');
                      }}
                    >
                      <Shield size={16} /> Security
                    </button>
                    <button
                      type="button"
                      className="is-danger"
                      role="menuitem"
                      onClick={async () => {
                        closeMenu();
                        await onLogout?.();
                      }}
                    >
                      <LogOut size={16} /> Log out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <ActionButton to="/account" icon={User} label="Sign In" onNavigate={closeMenu} />
            )}
            <ActionButton to="/orders" icon={Package} label="Orders" onNavigate={closeMenu} />
            <ActionButton
              to="/favorites"
              icon={Heart}
              label="Favorites"
              count={favoritesCount}
              onNavigate={closeMenu}
            />
            <ActionButton to="/cart" icon={ShoppingBag} label="Bag" count={bagCount} onNavigate={closeMenu} />
          </div>
        </div>
      </nav>

      {open && (
        <button type="button" className="nav-backdrop" aria-label="Close menu" onClick={closeMenu} />
      )}
    </header>
  );
}

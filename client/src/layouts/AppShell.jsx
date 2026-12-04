import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useGroup } from '../context/GroupContext.jsx';

const BrandMark = () => (
  <span className="brand__mark" aria-hidden="true">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
      <circle cx="9.5" cy="12" r="5" />
      <circle cx="14.5" cy="12" r="5" />
    </svg>
  </span>
);

const burgerIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
    <line x1="4" y1="7" x2="20" y2="7" />
    <line x1="4" y1="12" x2="20" y2="12" />
    <line x1="4" y1="17" x2="20" y2="17" />
  </svg>
);

const AppShell = () => {
  const { user, logout } = useAuth();
  const { group } = useGroup();
  const navigate = useNavigate();
  const location = useLocation();

  const [navOpen, setNavOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    setNavOpen(false);
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen && !navOpen) return;
    const onDocDown = (event) => {
      if (menuOpen && menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        setNavOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen, navOpen]);

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate('/login', { replace: true });
  };

  const opportunitiesPath = group
    ? `/group/${group.id}/opportunities`
    : '/group/setup';

  const navItems = [
    { to: '/home', label: 'Dashboard' },
    { to: opportunitiesPath, label: 'Opportunities' },
    { to: '/my-applications', label: 'My Applications' },
    { to: '/resumes', label: 'Resumes' },
    { to: '/group', label: 'Group', end: true },
  ];

  const initials = (user?.name || '?')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-to-content">
        Skip to content
      </a>
      <header className="topbar">
        <div className="topbar__inner">
          <Link className="brand" to="/home">
            <BrandMark />
            <span className="brand__name">ApplyTogether</span>
          </Link>

          <button
            type="button"
            className="nav-burger"
            aria-label={navOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={navOpen}
            onClick={() => setNavOpen((prev) => !prev)}
          >
            {burgerIcon}
          </button>

          <nav className={`nav-links${navOpen ? ' nav-links--open' : ''}`} aria-label="Main">
            {navItems.map((item) => (
              <NavLink
                key={item.label}
                end={item.end}
                className={({ isActive }) => `nav-link${isActive ? ' nav-link--active' : ''}`}
                to={item.to}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="topbar__right">
            <div className="avatar-menu" ref={menuRef}>
              <button
                type="button"
                className="avatar-btn"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label="Account menu"
                onClick={() => setMenuOpen((prev) => !prev)}
              >
                {initials}
              </button>

              {menuOpen && (
                <div className="avatar-menu__dropdown" role="menu">
                  <div className="avatar-menu__head">
                    <div className="avatar-menu__name">{user?.name}</div>
                    <div className="avatar-menu__email">{user?.email}</div>
                  </div>
                  <Link className="avatar-menu__item" role="menuitem" to="/group">
                    Group
                  </Link>
                  <Link className="avatar-menu__item" role="menuitem" to="/settings/gmail">
                    Gmail Settings
                  </Link>
                  <button
                    type="button"
                    className="avatar-menu__item avatar-menu__item--danger"
                    role="menuitem"
                    onClick={handleLogout}
                  >
                    Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main id="main-content" className="app-main">
        <Outlet />
      </main>
    </div>
  );
};

export default AppShell;

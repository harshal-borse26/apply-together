import React from 'react';
import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const BrandMark = () => (
  <span className="brand__mark" aria-hidden="true">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
      <circle cx="9.5" cy="12" r="5" />
      <circle cx="14.5" cy="12" r="5" />
    </svg>
  </span>
);

const PublicLayout = () => {
  const { user } = useAuth();

  return (
    <div className="public-shell">
      <header className="public-topbar">
        <div className="public-topbar__inner">
          <Link className="brand" to="/">
            <BrandMark />
            <span className="brand__name">ApplyTogether</span>
          </Link>

          <nav className="public-topbar__actions" aria-label="Account">
            {user ? (
              <Link className="btn-brand btn-sm" to="/home">
                Open dashboard
              </Link>
            ) : (
              <>
                <Link className="public-topbar__link" to="/login">
                  Sign in
                </Link>
                <Link className="btn-brand btn-sm" to="/register">
                  Create account
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="public-main">
        <Outlet />
      </main>

      <footer className="public-footer">
        <div className="public-footer__inner">
          <span className="public-footer__brand">ApplyTogether</span>
          <nav className="public-footer__links" aria-label="Legal">
            <Link to="/privacy">Privacy Policy</Link>
            <Link to="/terms">Terms of Service</Link>
          </nav>
          <span className="public-footer__copy">
            &copy; {new Date().getFullYear()} ApplyTogether. All rights reserved.
          </span>
        </div>
      </footer>
    </div>
  );
};

export default PublicLayout;

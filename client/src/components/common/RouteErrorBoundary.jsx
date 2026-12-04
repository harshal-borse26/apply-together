import React from 'react';
import { useRouteError, Link } from 'react-router-dom';

const RouteErrorBoundary = () => {
  const error = useRouteError();
  const errorMessage =
    error?.statusText || error?.message || 'An unexpected error occurred while loading this view.';

  return (
    <div className="auth-shell" style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div className="auth-card" style={{ maxWidth: '480px', textAlign: 'center' }}>
        <div style={{ fontSize: '32px', marginBottom: '12px' }} aria-hidden="true">
          ⚠️
        </div>
        <h2 className="auth-title" style={{ fontSize: '20px', marginBottom: '8px' }}>
          Something went wrong
        </h2>
        <p className="auth-subtitle" style={{ marginBottom: '20px' }}>
          {errorMessage}
        </p>
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => window.location.reload()}
          >
            Reload page
          </button>
          <Link className="auth-submit" to="/home" style={{ textDecoration: 'none' }}>
            Go to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
};

export default RouteErrorBoundary;


import React, { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import SessionLoading from '../../components/common/SessionLoading.jsx';
import { useGroup } from '../../context/GroupContext.jsx';
import { getApiErrorMessage, getApiErrors } from '../../utils/apiError.js';

const GroupSetupPage = () => {
  const { group, loading, createGroup, joinGroup } = useGroup();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tokenFromUrl = searchParams.get('token');

  const [name, setName] = useState('');
  const [invitationToken, setInvitationToken] = useState(tokenFromUrl || '');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState([]);
  const [busy, setBusy] = useState(false);

  if (loading) return <SessionLoading />;
  if (group) return <Navigate to="/group" replace />;

  const handleCreate = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setFieldErrors([]);
    try {
      await createGroup(name);
      navigate('/group', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to create the group.'));
      setFieldErrors(getApiErrors(err));
      setBusy(false);
    }
  };

  const extractToken = (value) => {
    const trimmed = String(value ?? '').trim();
    try {
      const url = new URL(trimmed);
      const fromParam = url.searchParams.get('token');
      if (fromParam) return fromParam.trim();
    } catch {
      // Not a URL — fall through to plain token handling.
    }
    const match = /token=([^&\s]+)/.exec(trimmed);
    if (match) return match[1].trim();
    return trimmed;
  };

  const handleJoin = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setFieldErrors([]);
    try {
      await joinGroup(extractToken(invitationToken));
      navigate('/group', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to join the group.'));
      setFieldErrors(getApiErrors(err));
      setBusy(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-card auth-card--wide">
        <span className="auth-badge">Phase 3 · Group setup</span>
        <h1 className="auth-title">Set up your group</h1>
        <p className="auth-subtitle">
          You belong to one group at a time. Create a new group or join a friend&apos;s group with an
          invitation link.
        </p>

        {error && (
          <div className="auth-error" role="alert">
            {error}
            {fieldErrors.length > 0 && (
              <ul className="auth-error__list">
                {fieldErrors.map((item) => (
                  <li key={`${item.path}-${item.message}`}>{item.message}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="dual-grid">
          <div className="setup-card">
            <h2>Create a Group</h2>
            <p>Start a private group and send invitation links to your teammates.</p>
            <form onSubmit={handleCreate} noValidate>
              <div className="auth-field">
                <label className="auth-label" htmlFor="group-name">
                  Group name
                </label>
                <input
                  id="group-name"
                  className="auth-input"
                  type="text"
                  name="name"
                  placeholder="e.g. CS Seniors"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setError('');
                  }}
                  required
                  minLength={2}
                  maxLength={60}
                />
              </div>
              <button className="auth-submit" type="submit" disabled={busy}>
                {busy ? 'Working...' : 'Create group'}
              </button>
            </form>
          </div>

          <div className="setup-card">
            <h2>Join a Group</h2>
            <p>Paste the invitation link or token you received from the group owner.</p>
            <form onSubmit={handleJoin} noValidate>
              <div className="auth-field">
                <label className="auth-label" htmlFor="group-token">
                  Invitation token
                </label>
                <input
                  id="group-token"
                  className="auth-input auth-input--code"
                  type="text"
                  name="invitationToken"
                  placeholder="Paste invitation link or token here..."
                  value={invitationToken}
                  onChange={(e) => {
                    setInvitationToken(e.target.value);
                    setError('');
                  }}
                  required
                />
              </div>
              <button className="auth-submit" type="submit" disabled={busy}>
                {busy ? 'Working...' : 'Join group'}
              </button>
            </form>
          </div>
        </div>

        <p className="auth-alt">
          <Link to="/home">Back to home</Link>
        </p>
      </div>
    </div>
  );
};

export default GroupSetupPage;
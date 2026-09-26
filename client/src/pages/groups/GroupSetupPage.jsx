import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import SessionLoading from '../../components/common/SessionLoading.jsx';
import { useGroup } from '../../context/GroupContext.jsx';
import { getApiErrorMessage, getApiErrors } from '../../utils/apiError.js';

const GroupSetupPage = () => {
  const { group, loading, createGroup, joinGroup } = useGroup();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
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

  const handleJoin = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setFieldErrors([]);
    try {
      await joinGroup(inviteCode);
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
          invite code.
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
            <p>Start a private group and invite your teammates with a secure code.</p>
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
            <p>Enter the invite code shared with you by the group owner.</p>
            <form onSubmit={handleJoin} noValidate>
              <div className="auth-field">
                <label className="auth-label" htmlFor="group-code">
                  Invite code
                </label>
                <input
                  id="group-code"
                  className="auth-input auth-input--code"
                  type="text"
                  name="inviteCode"
                  placeholder="ABCD2345"
                  value={inviteCode}
                  onChange={(e) => {
                    setInviteCode(e.target.value);
                    setError('');
                  }}
                  required
                  maxLength={8}
                  autoCapitalize="characters"
                  autoComplete="off"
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

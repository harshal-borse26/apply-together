/**
 * Gmail Settings page – Phase 7
 *
 * Lets the authenticated user manage their connected Gmail accounts.
 * Security properties:
 * - No tokens are stored in component state, localStorage or URLs.
 * - OAuth errors are communicated through safe URL query codes, not tokens.
 * - The connect button navigates the user to Google's consent screen directly;
 *   no authorization codes or secrets pass through the frontend.
 * - Delegation toggles require a group membership verification on the server.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { gmailService } from '../../services/gmail.service.js';
import { groupService } from '../../services/group.service.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { getApiErrorMessage } from '../../utils/apiError.js';

// ────────────────────────────────────────────────────────────────────────────
// Status helpers
// ────────────────────────────────────────────────────────────────────────────

const STATUS_MESSAGES = {
  success: { type: 'success', text: 'Gmail account connected successfully.' },
  denied: { type: 'info', text: 'Google authorization was declined. You can try again.' },
  expired: { type: 'error', text: 'The authorization request expired. Please try again.' },
  invalid: { type: 'error', text: 'Invalid or replayed authorization request.' },
  token_error: { type: 'error', text: 'Could not complete token exchange with Google.' },
  email_not_verified: {
    type: 'error',
    text: 'Google reported that your email address is not verified.',
  },
  scope_denied: {
    type: 'error',
    text: 'The gmail.send permission was not granted. Please authorize all requested scopes.',
  },
  already_linked: {
    type: 'error',
    text: 'That Google account is already connected to another ApplyTogether account.',
  },
  reauth_required: {
    type: 'error',
    text: 'A new refresh token is required. Please reconnect the account.',
  },
  server_error: { type: 'error', text: 'A server error occurred during authorization.' },
};

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString('en-US', { dateStyle: 'medium' })
    : '—';

// ────────────────────────────────────────────────────────────────────────────
// Inline icons (consistent sizing/stroke across the page)
// ────────────────────────────────────────────────────────────────────────────

const EnvelopeIcon = ({ size = 18 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
    <path d="m3.75 7.75 8.25 5.75 8.25-5.75" />
  </svg>
);

// ────────────────────────────────────────────────────────────────────────────
// Connection card component
// ────────────────────────────────────────────────────────────────────────────

const ConnectionCard = ({
  connection,
  onSetDefault,
  onDisconnect,
  onDelegationToggle,
  pendingId,
  userGroups,
}) => {
  const isConnected = connection.status === 'CONNECTED';
  const isPending = pendingId === connection.id;

  return (
    <div
      className={[
        'gmail-card',
        connection.isDefault ? 'gmail-card--default' : '',
        !isConnected ? 'gmail-card--reauth' : '',
        isPending ? 'gmail-card--busy' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {/* Section 1 — account information */}
      <div className="gmail-card__section">
        <div className="gmail-card__header">
          <div className="gmail-card__identity">
            <span className="gmail-card__avatar" aria-hidden="true">
              <EnvelopeIcon size={18} />
            </span>
            <div>
              <p className="gmail-card__email">{connection.email}</p>
              <div className="gmail-card__badges">
                {connection.isDefault && (
                  <span className="gmail-badge gmail-badge--default">Default</span>
                )}
                <span
                  className={`gmail-badge ${isConnected ? 'gmail-badge--connected' : 'gmail-badge--reauth'}`}
                >
                  {isConnected ? 'Connected' : 'Reauthorization required'}
                </span>
              </div>
            </div>
          </div>

          <div className="gmail-card__actions">
            {!connection.isDefault && isConnected && (
              <button
                id={`gmail-set-default-${connection.id}`}
                className="btn-ghost btn-sm"
                onClick={() => onSetDefault(connection.id)}
                disabled={isPending}
              >
                {isPending ? 'Updating…' : 'Set as default'}
              </button>
            )}
            <button
              id={`gmail-disconnect-${connection.id}`}
              className="btn-remove btn-sm gmail-btn-disconnect"
              onClick={() => onDisconnect(connection)}
              disabled={isPending}
            >
              {isPending ? 'Disconnecting…' : 'Disconnect'}
            </button>
          </div>
        </div>
      </div>

      {/* Section 2 — connection status */}
      <div className="gmail-card__section">
        <p
          className={`gmail-card__status${isConnected ? '' : ' gmail-card__status--reauth'}`}
        >
          <span className="gmail-status__dot" aria-hidden="true" />
          <span>
            Connected {formatDate(connection.connectedAt)}
          </span>
        </p>
      </div>

      {/* Section 3 — group delegation (contains section 4, open tracking) */}
      {userGroups.length > 0 && (
        <div className="gmail-card__section gmail-delegation">
          <p className="gmail-section-label">Group access delegation</p>
          <p className="gmail-delegation__notice">
            <span className="gmail-delegation__notice-icon" aria-hidden="true">
              ℹ️
            </span>
            <span>
              Enabling delegation will allow active members of the selected group to send
              applications on your behalf using this Gmail account in a future feature. Only
              you can change this setting.
            </span>
          </p>
          <ul className="gmail-delegation__list">
            {userGroups.map((group) => {
              const delegation = connection.delegations?.find(
                (d) => d.groupId === group.id
              );
              const isEnabled = delegation?.enabled ?? false;
              const allowOpenTracking = delegation?.allowOpenTracking ?? false;

              return (
                <li key={group.id} className="gmail-delegation__item">
                  <div className="gmail-delegation__row">
                    <span className="gmail-delegation__group">{group.name}</span>
                    <span className="gmail-delegation__control">
                      <span
                        className={`gmail-delegation__state${isEnabled ? ' gmail-delegation__state--on' : ''}`}
                      >
                        {isEnabled ? 'Enabled' : 'Disabled'}
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isEnabled}
                        id={`gmail-delegate-${connection.id}-${group.id}`}
                        className={`gmail-switch${isEnabled ? ' gmail-switch--on' : ''}`}
                        onClick={() =>
                          onDelegationToggle(
                            connection.id,
                            group.id,
                            !isEnabled,
                            isEnabled ? false : allowOpenTracking
                          )
                        }
                        disabled={isPending || !isConnected}
                        aria-label={`${isEnabled ? 'Revoke' : 'Grant'} delegation for ${group.name}`}
                      >
                        <span className="gmail-switch__thumb" aria-hidden="true" />
                      </button>
                    </span>
                  </div>
                  {isEnabled && (
                    <div className="gmail-open-tracking">
                      <label
                        className="gmail-open-tracking__label"
                        htmlFor={`gmail-tracking-${connection.id}-${group.id}`}
                      >
                        <input
                          type="checkbox"
                          id={`gmail-tracking-${connection.id}-${group.id}`}
                          checked={allowOpenTracking}
                          disabled={isPending || !isConnected}
                          onChange={(e) =>
                            onDelegationToggle(connection.id, group.id, true, e.target.checked)
                          }
                        />
                        <span>Allow open tracking for this group (default OFF)</span>
                      </label>
                      <p className="gmail-open-tracking__hint">
                        Permits group members to insert an open-tracking pixel when sending
                        emails on your behalf.
                      </p>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
};

// ────────────────────────────────────────────────────────────────────────────
// Main page
// ────────────────────────────────────────────────────────────────────────────

const GmailSettingsPage = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [connections, setConnections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [pendingId, setPendingId] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // In Phase 7, we don't have a group list API surface separately — the user
  // may belong to a group. We load a lightweight version from the existing
  // group context if possible, otherwise show an empty delegation list.
  const [userGroups, setUserGroups] = useState([]);

  // ── Handle OAuth callback status code in URL ──────────────────────────────
  useEffect(() => {
    const statusCode = searchParams.get('status');
    if (!statusCode) return;

    const info = STATUS_MESSAGES[statusCode];
    if (info) {
      if (info.type === 'success') {
        setNotice(info.text);
      } else {
        setError(info.text);
      }
    }

    // Remove the status param from the URL so it doesn't persist on refresh.
    // Tokens are never in the URL — only safe status codes.
    setSearchParams({}, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Load connections ──────────────────────────────────────────────────────
  const fetchConnections = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await gmailService.listConnections();
      setConnections(res.data?.data?.connections ?? []);
    } catch (err) {
      setLoadError(getApiErrorMessage(err, 'Could not load Gmail connections.'));
    } finally {
      setLoading(false);
    }
  }, []);

  // ── Load user's group (for delegation panel) ──────────────────────────────
  useEffect(() => {
    // Attempt to fetch the group the user belongs to via existing group endpoint.
    // If this fails we just show an empty delegation list — not critical.
    (async () => {
      try {
        const data = await groupService.getMyGroup();
        const group = data?.data?.group;
        if (group) {
          setUserGroups([{ id: String(group._id || group.id), name: group.name }]);
        }
      } catch {
        // No group membership yet — delegation list remains empty
        setUserGroups([]);
      }
    })();
  }, []);

  useEffect(() => {
    fetchConnections();
  }, [fetchConnections]);

  // ── Connect Gmail ─────────────────────────────────────────────────────────
  const handleConnect = async () => {
    if (connecting) return;
    setConnecting(true);
    setError('');
    setNotice('');

    try {
      const res = await gmailService.startOAuth();
      const authUrl = res.data?.data?.authUrl;
      if (!authUrl) throw new Error('No authorization URL returned');
      // Navigate the user to Google — no tokens pass through the frontend
      window.location.href = authUrl;
    } catch (err) {
      setConnecting(false);
      setError(getApiErrorMessage(err, 'Could not start Gmail authorization. Try again.'));
    }
  };

  // ── Set default ───────────────────────────────────────────────────────────
  const handleSetDefault = async (connectionId) => {
    if (pendingId) return;
    setPendingId(connectionId);
    setError('');
    setNotice('');
    try {
      await gmailService.setDefault(connectionId);
      setConnections((prev) =>
        prev.map((c) => ({ ...c, isDefault: c.id === connectionId }))
      );
      setNotice('Default Gmail account updated.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not update the default account.'));
    } finally {
      setPendingId(null);
    }
  };

  // ── Disconnect ────────────────────────────────────────────────────────────
  const handleDisconnect = async (connection) => {
    if (pendingId) return;

    const confirmed = window.confirm(
      `Disconnect ${connection.email}?\n\n` +
        `This removes the stored authorization from ApplyTogether and revokes ` +
        `access at Google. Any group delegations will also be removed.\n\n` +
        `This cannot be undone.`
    );
    if (!confirmed) return;

    setPendingId(connection.id);
    setError('');
    setNotice('');
    try {
      const res = await gmailService.disconnect(connection.id);
      const revoked = res.data?.data?.remoteRevoked;
      setConnections((prev) => prev.filter((c) => c.id !== connection.id));
      setNotice(
        revoked
          ? `${connection.email} disconnected and access revoked at Google.`
          : `${connection.email} disconnected locally. Google revocation may have failed — consider revoking access manually at myaccount.google.com.`
      );
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not disconnect the account.'));
    } finally {
      setPendingId(null);
    }
  };

  // ── Delegation toggle ─────────────────────────────────────────────────────
  const handleDelegationToggle = async (connectionId, groupId, enabled, allowOpenTracking) => {
    if (pendingId) return;
    setPendingId(connectionId);
    setError('');
    setNotice('');
    try {
      const res = await gmailService.setDelegation(connectionId, groupId, enabled, allowOpenTracking);
      const updated = res.data?.data?.delegation;
      setConnections((prev) =>
        prev.map((conn) => {
          if (conn.id !== connectionId) return conn;
          const existing = conn.delegations ?? [];
          const others = existing.filter((d) => d.groupId !== groupId);
          return {
            ...conn,
            delegations: [
              ...others,
              {
                groupId,
                enabled: updated.enabled,
                allowOpenTracking: Boolean(updated.allowOpenTracking),
                grantedAt: updated.grantedAt,
                revokedAt: updated.revokedAt,
              },
            ],
          };
        })
      );
      setNotice(
        enabled
          ? 'Group delegation settings updated for this Gmail account.'
          : 'Group delegation revoked for this Gmail account.'
      );
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not update group delegation.'));
    } finally {
      setPendingId(null);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div className="auth-shell gmail-page">
      <div className="auth-card auth-card--wide">
        {/* Page header */}
        <div className="page-header">
          <div>
            <span className="auth-badge">Phase 7 · Gmail</span>
            <h1 className="auth-title">Gmail Connections</h1>
            <p className="auth-subtitle">
              Connect your Gmail account to enable future group application sending.
              <br />
              <strong>Note:</strong> Email sending is not available in this phase.
            </p>
          </div>
          <div className="page-header__actions">
            <Link className="btn-ghost" to="/resumes">
              Resumes
            </Link>
            <Link className="btn-ghost" to="/home">
              Home
            </Link>
          </div>
        </div>

        {/* Feedback banners */}
        {notice && (
          <div className="auth-success" role="status">
            {notice}
          </div>
        )}
        {error && (
          <div className="auth-error" role="alert">
            {error}
          </div>
        )}

        {/* Connect button */}
        <div className="gmail-connect-bar">
          <button
            id="gmail-connect-btn"
            className="auth-submit gmail-connect-btn"
            onClick={handleConnect}
            disabled={connecting}
          >
            {connecting ? (
              <>
                <span className="btn-spinner" aria-hidden="true" /> Connecting to Google…
              </>
            ) : (
              <>
                <span className="gmail-icon" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 48 48" fill="none">
                    <path
                      d="M44 24.5c0-1.17-.1-2.3-.29-3.39H24v6.42h11.23A9.6 9.6 0 0 1 31 33.64v3.38h4.97C38.96 34.2 41 29.66 41 24.5H44z"
                      fill="#4285F4"
                    />
                    <path
                      d="M24 44c5.4 0 9.93-1.79 13.24-4.85l-4.97-3.38C30.52 37 27.47 38 24 38c-5.2 0-9.6-3.51-11.17-8.24H7.69v3.52C10.95 40.62 17.08 44 24 44z"
                      fill="#34A853"
                    />
                    <path
                      d="M12.83 29.76A12.1 12.1 0 0 1 12.2 26c0-1.31.23-2.58.63-3.76v-3.52H7.69A20.1 20.1 0 0 0 6 26c0 3.33.8 6.48 2.2 9.28l4.63-5.52z"
                      fill="#FBBC05"
                    />
                    <path
                      d="M24 14c2.93 0 5.56 1.01 7.63 2.99l4.54-4.54C32.72 9.18 28.44 7.5 24 7.5 17.08 7.5 10.95 10.88 7.69 16.28l4.63 3.52C13.47 15 17.87 14 24 14z"
                      fill="#EA4335"
                    />
                    <path d="M6 6h36v36H6z" fill="none" />
                  </svg>
                </span>
                Connect Gmail Account
              </>
            )}
          </button>
          <p className="gmail-connect-hint">
            Only <strong>openid</strong>, <strong>email</strong>, and{' '}
            <strong>gmail.send</strong> permissions are requested.
          </p>
        </div>

        {/* Loading state */}
        {loading && (
          <div className="loading-state">
            <div className="loading-spinner" />
            <p>Loading Gmail connections…</p>
          </div>
        )}

        {/* Load error */}
        {!loading && loadError && (
          <div className="auth-error" role="alert">
            {loadError}
            <button type="button" className="btn-ghost btn-sm" onClick={fetchConnections}>
              Try again
            </button>
          </div>
        )}

        {/* Empty state */}
        {!loading && !loadError && connections.length === 0 && (
          <div className="empty-state">
            <div className="empty-state__icon" aria-hidden="true">
              <EnvelopeIcon size={26} />
            </div>
            <h3>No Gmail accounts connected</h3>
            <p>
              Connect your Gmail account above. The access you grant is stored securely and
              will be used to send applications on your behalf in a future feature.
            </p>
          </div>
        )}

        {/* Connection cards */}
        {!loading && !loadError && connections.length > 0 && (
          <ul className="gmail-connections-list">
            {connections.map((conn) => (
              <li key={conn.id}>
                <ConnectionCard
                  connection={conn}
                  onSetDefault={handleSetDefault}
                  onDisconnect={handleDisconnect}
                  onDelegationToggle={handleDelegationToggle}
                  pendingId={pendingId}
                  userGroups={userGroups}
                />
              </li>
            ))}
          </ul>
        )}

        {/* Info footer */}
        <div className="gmail-footer-info">
          <p>
            🔒 Refresh tokens are encrypted with AES-256-GCM and stored on the server.
            They are never exposed in the UI or browser storage.
          </p>
          <p>
            You can revoke access at any time from{' '}
            <a
              href="https://myaccount.google.com/permissions"
              target="_blank"
              rel="noopener noreferrer"
              className="gmail-link"
            >
              Google Account Permissions
            </a>
            .
          </p>
        </div>
      </div>
    </div>
  );
};

export default GmailSettingsPage;

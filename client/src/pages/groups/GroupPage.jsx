import React, { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import SessionLoading from '../../components/common/SessionLoading.jsx';
import MembersList from '../../components/common/MembersList.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useGroup } from '../../context/GroupContext.jsx';
import { getApiErrorMessage } from '../../utils/apiError.js';

const GroupPage = () => {
  const { user } = useAuth();
  const { group, members, role, loading, isOwner, leaveGroup, removeMember, loadInvitations, createInvitation, revokeInvitation } = useGroup();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [removingId, setRemovingId] = useState(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [invitations, setInvitations] = useState([]);
  const [showInviteForm, setShowInviteForm] = useState(false);
  const [sendingInvite, setSendingInvite] = useState(false);
  const [pendingInviteUrl, setPendingInviteUrl] = useState(null);

  useEffect(() => {
    if (group) {
      loadInvitations().then((inv) => setInvitations(inv || [])).catch(() => {});
    }
  }, [group, loadInvitations]);

  if (loading) return <SessionLoading />;
  if (!group) return <Navigate to="/group/setup" replace />;

  const handleLeave = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await leaveGroup();
      navigate('/group/setup', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to leave the group.'));
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (memberId) => {
    setError('');
    setNotice('');
    setRemovingId(memberId);
    try {
      await removeMember(memberId);
      setNotice('Member removed from the group.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to remove the member.'));
    } finally {
      setRemovingId(null);
    }
  };

  const handleCreateInvitation = async (event) => {
    event.preventDefault();
    setSendingInvite(true);
    setError('');
    setNotice('');
    try {
      const invitation = await createInvitation(inviteEmail.trim());
      const inviteUrl = `${window.location.origin}/group/setup?token=${invitation.token}`;
      setPendingInviteUrl({ email: invitation.email, url: inviteUrl });
      setNotice(`Invitation link created for ${invitation.email}. Share it once — it will not be shown again.`);
      setInviteEmail('');
      setShowInviteForm(false);
      const { token: _token, ...invitationForList } = invitation;
      setInvitations((prev) => [invitationForList, ...prev]);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to create invitation.'));
    } finally {
      setSendingInvite(false);
    }
  };

  const handleRevoke = async (id) => {
    try {
      await revokeInvitation(id);
      setInvitations((prev) => prev.filter((inv) => inv.id !== id));
      setNotice('Invitation revoked.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to revoke invitation.'));
    }
  };

  const pendingInvitations = invitations.filter((i) => i.status === 'PENDING');
  const otherInvitations = invitations.filter((i) => i.status !== 'PENDING');

  return (
    <div className="auth-shell">
      <div className="auth-card auth-card--wide">
        <nav className="crumbs" aria-label="Breadcrumb">
          <Link className="crumbs__link" to="/home">Home</Link>
          <span className="crumbs__sep" aria-hidden="true">›</span>
          <span className="crumbs__current">Group</span>
        </nav>

        <div className="page-header group-head">
          <div className="group-head__copy">
            <span className="dash-kicker">Group workspace</span>
            <div className="group-head__title">
              <h1 className="auth-title">{group.name}</h1>
              <span className="group-role">Your role: {role}</span>
            </div>
            <p className="auth-subtitle">
              {isOwner
                ? 'You own this group. Send invitation links to bring members in.'
                : 'You are a member of this group.'}
            </p>
          </div>
          <div className="page-header__actions">
            <Link className="btn-ghost" to={`/group/${group.id}/opportunities`}>
              Opportunities
            </Link>
            <Link className="btn-ghost" to="/my-applications">
              My Applications
            </Link>
            <Link className="btn-ghost" to="/resumes">
              Resumes
            </Link>
            <button className="btn-ghost btn-danger" type="button" onClick={handleLeave} disabled={busy}>
              {busy ? 'Leaving...' : 'Leave group'}
            </button>
          </div>
        </div>

        {error && (
          <div className="auth-error" role="alert">
            {error}
          </div>
        )}
        {notice && (
          <div className="auth-notice" role="status">
            {notice}
          </div>
        )}

        {isOwner && (
          <section className="dash-panel">
            <div className="panel-head">
              <div className="panel-head__copy">
                <h2 className="section-title">Invitations</h2>
                <p className="panel-head__sub">
                  One-time links for the people you invite — each link can be used once.
                </p>
              </div>
              <button
                className="btn-brand"
                type="button"
                onClick={() => setShowInviteForm(!showInviteForm)}
              >
                {showInviteForm ? 'Cancel' : 'Invite member'}
              </button>
            </div>

            {pendingInviteUrl && (
              <div className="invite-link-card">
                <div className="invite-box__grow">
                  <span className="invite-box__label">Invitation link for {pendingInviteUrl.email}</span>
                  <input
                    id="invitation-link"
                    className="auth-input auth-input--code invite-box__input"
                    type="text"
                    readOnly
                    value={pendingInviteUrl.url}
                    onFocus={(e) => e.target.select()}
                  />
                  <p className="invite-link-card__hint">
                    Copy it now — it will not be shown again after you dismiss it.
                  </p>
                </div>
                <div className="invite-box__actions">
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => {
                      navigator.clipboard?.writeText(pendingInviteUrl.url).then(
                        () => setNotice('Invitation link copied to clipboard.'),
                        () => setError('Could not copy the invitation link.')
                      );
                    }}
                  >
                    Copy
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setPendingInviteUrl(null)}
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            {showInviteForm && (
              <form onSubmit={handleCreateInvitation} className="invite-form">
                <div className="auth-field">
                  <label className="auth-label" htmlFor="invite-email">
                    Email address
                  </label>
                  <input
                    id="invite-email"
                    className="auth-input"
                    type="email"
                    name="email"
                    placeholder="member@example.com"
                    value={inviteEmail}
                    onChange={(e) => {
                      setInviteEmail(e.target.value);
                      setError('');
                    }}
                    required
                    autoComplete="email"
                  />
                </div>
                <button className="auth-submit" type="submit" disabled={sendingInvite}>
                  {sendingInvite ? 'Sending...' : 'Send invitation'}
                </button>
              </form>
            )}

            {pendingInvitations.length > 0 && (
              <div className="invitation-list">
                <h3>Pending invitations</h3>
                <ul>
                  {pendingInvitations.map((inv) => (
                    <li key={inv.id} className="invitation-item">
                      <span className="invitation-email">{inv.email}</span>
                      <span className="invitation-expires">Expires {new Date(inv.expiresAt).toLocaleString()}</span>
                      <button
                        type="button"
                        className="btn-remove"
                        onClick={() => handleRevoke(inv.id)}
                      >
                        Revoke
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {otherInvitations.length > 0 && (
              <div className="invitation-list">
                <h3>Invitation history</h3>
                <ul>
                  {otherInvitations.map((inv) => (
                    <li key={inv.id} className="invitation-item">
                      <span className="invitation-email">{inv.email}</span>
                      <span className={`invitation-status status-${inv.status.toLowerCase()}`}>{inv.status}</span>
                      {inv.acceptedAt && <span className="invitation-accepted">Accepted {new Date(inv.acceptedAt).toLocaleString()}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {!pendingInviteUrl && !showInviteForm && invitations.length === 0 && (
              <p className="panel-empty">
                No invitations yet — invite a classmate to get started.
              </p>
            )}
          </section>
        )}

        <section className="dash-panel">
          <div className="panel-head">
            <div className="panel-head__copy">
              <h2 className="section-title">
                Members <span className="section-title__count">{members.length}</span>
              </h2>
              <p className="panel-head__sub">
                Everyone who can see and share opportunities in this workspace.
              </p>
            </div>
          </div>
          <MembersList
            members={members}
            currentUserId={user?.id}
            canRemove={isOwner}
            onRemove={handleRemove}
            removingId={removingId}
          />
        </section>
      </div>
    </div>
  );
};

export default GroupPage;

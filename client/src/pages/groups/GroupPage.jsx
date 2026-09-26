import React, { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import SessionLoading from '../../components/common/SessionLoading.jsx';
import MembersList from '../../components/common/MembersList.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useGroup } from '../../context/GroupContext.jsx';
import { getApiErrorMessage } from '../../utils/apiError.js';

const GroupPage = () => {
  const { user } = useAuth();
  const { group, members, role, inviteCode, loading, isOwner, leaveGroup, removeMember, loadInvite } = useGroup();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [removingId, setRemovingId] = useState(null);

  useEffect(() => {
    if (group && !inviteCode) {
      loadInvite().catch(() => {});
    }
  }, [group, inviteCode, loadInvite]);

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

  return (
    <div className="auth-shell">
      <div className="auth-card auth-card--wide">
        <span className="auth-badge">Phase 3 · Group</span>
        <h1 className="auth-title">{group.name}</h1>
        <p className="auth-subtitle">
          {isOwner
            ? 'You own this group. Share the invite code to bring members in.'
            : 'You are a member of this group.'}
          <span className="group-role"> Your role: {role}</span>
        </p>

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

        <div className="invite-box">
          <div>
            <span className="invite-box__label">Invite code</span>
            <span className="invite-box__code">{inviteCode || '••••••••'}</span>
          </div>
          {inviteCode && (
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                navigator.clipboard?.writeText(inviteCode).then(
                  () => setNotice('Invite code copied to clipboard.'),
                  () => setError('Could not copy the invite code.')
                );
              }}
            >
              Copy
            </button>
          )}
        </div>

        <h2 className="section-title">
          Members <span className="section-title__count">{members.length}</span>
        </h2>
        <MembersList
          members={members}
          currentUserId={user?.id}
          canRemove={isOwner}
          onRemove={handleRemove}
          removingId={removingId}
        />

        <button className="btn-danger" type="button" onClick={handleLeave} disabled={busy}>
          {busy ? 'Leaving...' : 'Leave group'}
        </button>

        <p className="auth-alt">
          <Link to="/home">Back to home</Link>
        </p>
      </div>
    </div>
  );
};

export default GroupPage;

import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import SessionLoading from '../../components/common/SessionLoading.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useGroup } from '../../context/GroupContext.jsx';

const HomePage = () => {
  const { user, logout } = useAuth();
  const { group, members, loading: groupLoading } = useGroup();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  if (groupLoading) return <SessionLoading />;

  return (
    <div className="auth-shell">
      <div className="auth-card auth-card--wide">
        <span className="auth-badge">Phase 3 · Groups</span>
        <h1 className="auth-title">Welcome, {user.name}</h1>
        <p className="auth-subtitle">
          {group
            ? 'Your group is ready. Explore opportunities or manage your group.'
            : 'You are signed in but not in a group yet.'}
        </p>

        {group ? (
          <div className="invite-box">
            <div>
              <span className="invite-box__label">Your group</span>
              <span className="invite-box__plain">{group.name}</span>
            </div>
            <div className="group-actions">
              <Link className="btn-ghost" to="/group">
                Open group
              </Link>
              <Link className="btn-ghost" to="/my-applications">
                My Applications
              </Link>
              <Link className="btn-ghost" to="/resumes">
                Resumes
              </Link>
              <Link className="btn-ghost" to="/settings/gmail">
                Gmail Settings
              </Link>
              <Link className="auth-submit" to={`/group/${group.id}/opportunities`}>
                View Opportunities
              </Link>
            </div>
          </div>
        ) : (
          <div className="home-cta">
            <p className="home-cta__text">
              Create your own private group or join one with an invite code.
            </p>
            <div className="group-actions">
              <Link className="auth-submit home-cta__btn" to="/group/setup">
                Create a Group
              </Link>
              <Link className="btn-ghost home-cta__btn" to="/group/setup">
                Join a Group
              </Link>
              <Link className="btn-ghost home-cta__btn" to="/resumes">
                Resumes
              </Link>
              <Link className="btn-ghost home-cta__btn" to="/settings/gmail">
                Gmail Settings
              </Link>
            </div>
          </div>
        )}

        <dl className="profile-list">
          <div className="profile-list__row">
            <dt>Name</dt>
            <dd>{user.name}</dd>
          </div>
          <div className="profile-list__row">
            <dt>Email</dt>
            <dd>{user.email}</dd>
          </div>
          <div className="profile-list__row">
            <dt>Group</dt>
            <dd>{group ? `${group.name} · ${members.length} member${members.length === 1 ? '' : 's'}` : 'No group yet'}</dd>
          </div>
          <div className="profile-list__row">
            <dt>Member since</dt>
            <dd>{new Date(user.createdAt).toLocaleDateString()}</dd>
          </div>
        </dl>

        <button className="auth-submit" type="button" onClick={handleLogout}>
          Log out
        </button>
      </div>
    </div>
  );
};

export default HomePage;

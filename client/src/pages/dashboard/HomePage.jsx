import React from 'react';
import { Link } from 'react-router-dom';
import SessionLoading from '../../components/common/SessionLoading.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useGroup } from '../../context/GroupContext.jsx';

const HomePage = () => {
  const { user } = useAuth();
  const { group, members, loading: groupLoading } = useGroup();

  if (groupLoading) return <SessionLoading />;

  const myRole = members.find((member) => member.id === user.id)?.role || '—';
  const opportunitiesPath = group
    ? `/group/${group.id}/opportunities`
    : '/group/setup';

  const quickLinks = [
    {
      to: opportunitiesPath,
      icon: '💼',
      title: 'Opportunities',
      desc: 'Browse jobs & internships',
    },
    {
      to: '/my-applications',
      icon: '📝',
      title: 'My Applications',
      desc: 'Track every application',
    },
    {
      to: '/resumes',
      icon: '📄',
      title: 'Resumes',
      desc: 'Manage resume versions',
    },
    {
      to: '/settings/gmail',
      icon: '✉️',
      title: 'Gmail Connections',
      desc: 'Connect sending account',
    },
  ];

  return (
    <div className="auth-shell">
      <div className="auth-card auth-card--wide">
        <section className="dash-hero">
          <div className="dash-hero__copy">
            <span className="dash-kicker">Private workspace</span>
            <h1 className="dash-hero__title">Welcome back, {user.name}</h1>
            <p className="dash-hero__sub">
              {group
                ? `${group.name} · ${members.length} member${members.length === 1 ? '' : 's'} — share opportunities, deadlines and interview insights in one place.`
                : 'Set up your group to start tracking opportunities with your peers.'}
            </p>
            <div className="dash-hero__actions">
              <Link className="btn-brand" to={opportunitiesPath}>
                {group ? 'View Opportunities' : 'Set up your group'}
              </Link>
              <Link className="btn-ghost" to="/my-applications">
                My Applications
              </Link>
            </div>
          </div>
        </section>

        <div className="stat-grid">
          <div className="stat-card">
            <span className="stat-card__label">Group</span>
            <span className="stat-card__value">{group ? group.name : 'No group yet'}</span>
            <span className="stat-card__hint">
              {group ? 'Private workspace' : 'Create or join in seconds'}
            </span>
          </div>
          <div className="stat-card">
            <span className="stat-card__label">Members</span>
            <span className="stat-card__value">{group ? members.length : '—'}</span>
            <span className="stat-card__hint">Peers collaborating with you</span>
          </div>
          <div className="stat-card">
            <span className="stat-card__label">Your role</span>
            <span className="stat-card__value" style={{ textTransform: 'capitalize' }}>
              {group ? myRole : '—'}
            </span>
            <span className="stat-card__hint">Permissions in this group</span>
          </div>
          <div className="stat-card">
            <span className="stat-card__label">Member since</span>
            <span className="stat-card__value">
              {new Date(user.createdAt).toLocaleDateString()}
            </span>
            <span className="stat-card__hint">ApplyTogether account</span>
          </div>
        </div>

        <section className="dash-panel">
          <h2 className="section-title">Quick actions</h2>
          <div className="quick-grid">
            {quickLinks.map((link) => (
              <Link className="quick-card" to={link.to} key={link.title}>
                <span className="quick-card__icon" aria-hidden="true">
                  {link.icon}
                </span>
                <span className="quick-card__text">
                  <span className="quick-card__title">{link.title}</span>
                  <span className="quick-card__desc">{link.desc}</span>
                </span>
                <span className="quick-card__arrow" aria-hidden="true">
                  →
                </span>
              </Link>
            ))}
          </div>
        </section>

        <div className="dash-trio">
          {group ? (
            <section className="dash-panel">
              <h2 className="section-title">Your group</h2>
              <div className="invite-box">
                <div>
                  <span className="invite-box__label">Workspace</span>
                  <span className="invite-box__plain">{group.name}</span>
                </div>
                <div className="invite-box__actions">
                  <Link className="btn-ghost" to="/group">
                    Open group hub
                  </Link>
                  <Link className="btn-brand" to={opportunitiesPath}>
                    View Opportunities
                  </Link>
                </div>
              </div>
            </section>
          ) : (
            <section className="dash-panel">
              <h2 className="section-title">Get started</h2>
              <div className="home-cta">
                <p className="home-cta__text">
                  Create your own private group or join one with an invite code — then
                  share opportunities and application insights with your peers.
                </p>
                <div className="group-actions">
                  <Link className="btn-brand home-cta__btn" to="/group/setup">
                    Create a Group
                  </Link>
                  <Link className="btn-ghost home-cta__btn" to="/group/setup">
                    Join with a code
                  </Link>
                </div>
              </div>
            </section>
          )}

          <section className="dash-panel">
            <h2 className="section-title">Profile</h2>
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
                <dd>
                  {group
                    ? `${group.name} · ${members.length} member${members.length === 1 ? '' : 's'}`
                    : 'No group yet'}
                </dd>
              </div>
              <div className="profile-list__row">
                <dt>Joined</dt>
                <dd>{new Date(user.createdAt).toLocaleDateString()}</dd>
              </div>
            </dl>
          </section>

          <section className="promo-card">
            <span className="promo-card__kicker">Apply together</span>
            <h3 className="promo-card__title">
              {group ? 'Bring your whole group in' : 'Strength in numbers'}
            </h3>
            <p className="promo-card__text">
              {group
                ? 'Invite classmates to your workspace so everyone sees the same opportunities, deadlines and outcomes.'
                : 'Track internships and jobs with friends — share links, split the search and keep each other accountable.'}
            </p>
            <Link
              className="btn-brand"
              to={group ? '/group' : '/group/setup'}
            >
              {group ? 'Invite members' : 'Get started'}
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
};

export default HomePage;

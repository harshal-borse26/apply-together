import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import SessionLoading from '../../components/common/SessionLoading.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useGroup } from '../../context/GroupContext.jsx';
import { applicationService } from '../../services/application.service.js';
import { opportunityService } from '../../services/opportunity.service.js';
import { resumeService } from '../../services/resume.service.js';
import { gmailService } from '../../services/gmail.service.js';
import {
  getDeadlineStatus,
  getDeadlineStatusLabel,
  opportunityPaths,
} from '../../utils/opportunity.utils.js';

// ────────────────────────────────────────────────────────────────────────────
// Inline Crisp SVGs for Editorial Visual Polish
// ────────────────────────────────────────────────────────────────────────────

const BriefcaseIcon = ({ size = 18 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
    <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
  </svg>
);

const DocumentCheckIcon = ({ size = 18 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
    <polyline points="9 15 11 17 15 13" />
  </svg>
);

const ClockAlertIcon = ({ size = 18 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </svg>
);

const UsersIcon = ({ size = 18 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

const MailIcon = ({ size = 18 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
  </svg>
);

const FileTextIcon = ({ size = 18 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
    <polyline points="14 2 14 8 20 8" />
    <line x1="16" y1="13" x2="8" y2="13" />
    <line x1="16" y1="17" x2="8" y2="17" />
    <line x1="10" y1="9" x2="8" y2="9" />
  </svg>
);

const PlusIcon = ({ size = 15 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);

const ArrowRightIcon = ({ size = 14 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <line x1="5" y1="12" x2="19" y2="12" />
    <polyline points="12 5 19 12 12 19" />
  </svg>
);

const AppleLogoIcon = () => (
  <svg
    viewBox="0 0 170 170"
    width="18"
    height="18"
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-4.35.13-9.16-1.9-14.42-6.08-3.69-3.04-7.67-7.81-11.96-14.3-5.74-8.71-10.28-18.77-13.62-30.17-3.34-11.4-5.01-22.39-5.01-32.97 0-14.35 3.73-26.24 11.19-35.68 7.46-9.44 16.73-14.28 27.81-14.52 4.12 0 8.92 1.13 14.41 3.4 5.48 2.27 9.17 3.48 11.05 3.63 1.63-.26 5.43-1.52 11.4-3.78 5.97-2.27 10.63-3.29 13.98-3.07 10.42.54 18.96 4.41 25.62 11.61-9.23 5.54-13.73 13.36-13.5 23.46.22 8.35 3.33 15.34 9.33 20.97 6 5.63 13.15 8.79 21.45 9.48-1.95 6.19-4.32 12.35-7.1 18.47zM119.22 31.86c0-7.39 2.66-14.39 7.98-21.01 5.32-6.62 11.91-10.85 19.78-12.7 1.08 7.39-1.31 14.55-7.16 21.48-5.85 6.94-12.73 11.01-20.6 12.23z" />
  </svg>
);

const LightningBoltIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="18"
    height="18"
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
  </svg>
);

const LocationPinIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="11"
    height="11"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11z" />
    <circle cx="12" cy="10" r="2.5" />
  </svg>
);

// ────────────────────────────────────────────────────────────────────────────
// Theme, Avatar & Monogram Helpers
// ────────────────────────────────────────────────────────────────────────────

const getCompanyTheme = (companyName) => {
  const name = String(companyName || '').toLowerCase().trim();
  if (name.includes('apple')) {
    return { type: 'apple', hasCustomLogo: true, logoType: 'apple' };
  }
  if (name.includes('flash') || name.includes('lightning') || name.includes('bolt')) {
    return { type: 'flash', hasCustomLogo: true, logoType: 'flash' };
  }
  return { type: 'default', hasCustomLogo: false };
};

const getCompanyMonogram = (name) => {
  if (!name || typeof name !== 'string') return 'CO';
  const clean = name.trim().replace(/[^a-zA-Z0-9\s]/g, '');
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'CO';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
};

const getAvatarColorClass = (name) => {
  if (!name || typeof name !== 'string') return 'db-company-squircle--tint-1';
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash << 5) - hash + name.charCodeAt(i);
    hash |= 0;
  }
  const index = (Math.abs(hash) % 6) + 1;
  return `db-company-squircle--tint-${index}`;
};

const getInitials = (name) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

// ────────────────────────────────────────────────────────────────────────────
// Main Redesigned Dashboard Component
// ────────────────────────────────────────────────────────────────────────────

const HomePage = () => {
  const { user } = useAuth();
  const { group, members, loading: groupLoading } = useGroup();
  const navigate = useNavigate();

  const [applications, setApplications] = useState([]);
  const [opportunities, setOpportunities] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [gmailConnections, setGmailConnections] = useState([]);
  const [feedFilter, setFeedFilter] = useState('ALL');
  const [loadingData, setLoadingData] = useState(true);

  // Time-of-day greeting
  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  }, []);

  // Today's formatted date
  const todayFormatted = useMemo(() => {
    return new Date().toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    });
  }, []);

  // Canonical paths
  const opportunitiesPath = group
    ? `/group/${group.id}/opportunities`
    : '/group/setup';
  const newOpportunityPath = group
    ? `/group/${group.id}/opportunities/new`
    : '/group/setup';

  // ── Load Real Application & Cohort Data in Parallel ────────────────────────
  const loadDashboardData = useCallback(async () => {
    if (!user) return;
    setLoadingData(true);

    try {
      const [appsRes, resumesRes, gmailRes, oppsRes] = await Promise.allSettled([
        applicationService.getMy(),
        resumeService.list(),
        gmailService.listConnections(),
        group
          ? opportunityService.getAll(group.id, { limit: 8, sort: 'newest' })
          : Promise.resolve({ data: { opportunities: [] } }),
      ]);

      if (appsRes.status === 'fulfilled') {
        setApplications(appsRes.value?.data?.applications || []);
      }
      if (resumesRes.status === 'fulfilled') {
        setResumes(resumesRes.value?.data?.resumes || []);
      }
      if (gmailRes.status === 'fulfilled') {
        setGmailConnections(gmailRes.value?.data?.data?.connections || []);
      }
      if (oppsRes.status === 'fulfilled') {
        setOpportunities(oppsRes.value?.data?.opportunities || []);
      }
    } catch {
      // Non-blocking fallback
    } finally {
      setLoadingData(false);
    }
  }, [user, group]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  // Role check
  const myMember = members?.find((member) => member.id === user?.id);
  const myRole = myMember?.role || 'member';
  const isOwner = myRole === 'owner';

  // ── Derived KPI Metrics ───────────────────────────────────────────────────
  const appliedCount = applications.filter((app) => app.status === 'APPLIED').length;
  const interestedCount = applications.filter((app) => app.status === 'INTERESTED').length;
  const skippedCount = applications.filter((app) => app.status === 'SKIPPED').length;

  const closingSoonOpps = opportunities.filter((opp) => {
    const status = getDeadlineStatus(opp.deadline);
    return status === 'closingSoon';
  });

  const upcomingDeadlines = useMemo(() => {
    return opportunities
      .filter((opp) => opp.deadline && getDeadlineStatus(opp.deadline) !== 'closed')
      .sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime());
  }, [opportunities]);

  const nextDeadlineOpp = upcomingDeadlines[0] || null;

  const nextDeadlineInfo = useMemo(() => {
    if (!nextDeadlineOpp?.deadline) return null;
    const diffDays = Math.ceil(
      (new Date(nextDeadlineOpp.deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
    );
    let label = '';
    if (diffDays <= 0) label = 'Closes today';
    else if (diffDays === 1) label = 'Closes tomorrow';
    else if (diffDays <= 7) label = `Closes in ${diffDays} days`;
    else label = `Due in ${diffDays} days`;

    return {
      diffDays,
      label,
      isUrgent: diffDays <= 7,
      formattedDate: new Date(nextDeadlineOpp.deadline).toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }),
    };
  }, [nextDeadlineOpp]);

  const internshipsCount = opportunities.filter(
    (opp) => opp.applicationType === 'LINK' || (opp.role && /intern/i.test(opp.role))
  ).length;
  const jobsCount = Math.max(0, opportunities.length - internshipsCount);

  const hasConnectedGmail = gmailConnections.some((c) => c.status === 'CONNECTED');

  // Filtered opportunity feed
  const visibleOpportunities = opportunities.filter((opp) => {
    if (feedFilter === 'INTERNSHIP') {
      return (opp.role && /intern/i.test(opp.role)) || opp.type === 'INTERNSHIP';
    }
    if (feedFilter === 'JOB') {
      return opp.role && !/intern/i.test(opp.role);
    }
    if (feedFilter === 'CLOSING_SOON') {
      return getDeadlineStatus(opp.deadline) === 'closingSoon';
    }
    return true;
  });

  // Avatar palette
  const avatarBgColors = ['#0f172a', '#2563eb', '#059669', '#7c3aed', '#d97706', '#be185d'];

  if (groupLoading) return <SessionLoading />;

  return (
    <div className="db-container">
      {/* ── 1. Executive Editorial Atelier Banner ─────────────────────────── */}
      <header className="db-hero-atelier">
        <div className="db-hero-atelier__left">
          <div className="db-hero-atelier__eyebrow-row">
            <span className="db-eyebrow">
              <span className="db-eyebrow-dash" />
              {group ? `${group.name} Atelier` : 'Personal Recruitment Atelier'}
            </span>
            <span className="db-date-pill">📅 {todayFormatted}</span>
          </div>

          <h1 className="db-hero-atelier__title">
            {greeting}, {user.name}.{' '}
            <em>Your collective career salon.</em>
          </h1>

          <p className="db-hero-atelier__desc">
            {group ? (
              <>
                Collaborating with <strong>{members.length} peer{members.length === 1 ? '' : 's'}</strong> in{' '}
                <strong>{group.name}</strong>. Share opportunities, track deadline urgency, and coordinate applications.
              </>
            ) : (
              'Set up or join a private cohort with your peers to share verified listings and accelerate your recruitment pipeline together.'
            )}
          </p>

          <div className="db-hero-atelier__actions">
            {group ? (
              <>
                <Link className="db-btn db-btn--primary" to={newOpportunityPath}>
                  <PlusIcon size={14} />
                  <span>Post Opportunity</span>
                </Link>
                <Link className="db-btn db-btn--secondary" to={opportunitiesPath}>
                  <BriefcaseIcon size={16} />
                  <span>Browse Board</span>
                </Link>
              </>
            ) : (
              <>
                <Link className="db-btn db-btn--primary" to="/group/setup">
                  <PlusIcon size={14} />
                  <span>Create Group</span>
                </Link>
                <Link className="db-btn db-btn--secondary" to="/group/setup">
                  <span>Join with Code</span>
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Right literary quote & mission flourish (Bookstore style) */}
        <div className="db-hero-atelier__right">
          <div className="db-quote-box">
            <p className="db-quote-text">
              &ldquo;Recruitment is not a solo race. Every referral and shared listing doubles the cohort&rsquo;s edge.&rdquo;
            </p>
            <span className="db-quote-author">
              &mdash; ApplyTogether Collaborative Mission
            </span>
          </div>
        </div>
      </header>

      {/* ── 2. Asymmetric Horizon & Velocity Ledger Strip ──────────────────── */}
      <section className="db-horizon-ledger" aria-label="Recruitment Horizon and Velocity">
        {/* Zone 1: Urgent Action Radar (Left ~38% width) */}
        <article className="db-ledger-card db-ledger-card--horizon">
          <div>
            <div className="db-ledger-card__top">
              <span className="db-ledger-kicker">Critical Horizon</span>
              <span
                className={`db-badge-pill ${
                  nextDeadlineInfo?.isUrgent ? 'db-badge-pill--urgent' : 'db-badge-pill--calm'
                }`}
              >
                {closingSoonOpps.length > 0 ? `${closingSoonOpps.length} Closing Soon` : 'On Schedule'}
              </span>
            </div>

            <h2 className="db-ledger-headline">
              {loadingData ? (
                <span className="skeleton" style={{ width: '220px', height: '24px' }} />
              ) : nextDeadlineOpp ? (
                <>
                  <em>{nextDeadlineInfo.label}.</em> {nextDeadlineOpp.role}
                </>
              ) : (
                <>
                  <em>All clear.</em> No deadlines in the next 7 days.
                </>
              )}
            </h2>

            {nextDeadlineOpp ? (
              <div className="db-radar-target">
                <div className="db-radar-target__info">
                  <span className="db-radar-target__role">{nextDeadlineOpp.role}</span>
                  <span className="db-radar-target__company">
                    {nextDeadlineOpp.company} &middot; Cutoff {nextDeadlineInfo.formattedDate}
                  </span>
                </div>
                <div className="db-radar-target__days">
                  <span className="db-radar-target__days-num">
                    {String(Math.max(0, nextDeadlineInfo.diffDays)).padStart(2, '0')}
                  </span>
                  <span className="db-radar-target__days-label">Days Left</span>
                </div>
              </div>
            ) : (
              <div className="db-radar-target">
                <div className="db-radar-target__info">
                  <span className="db-radar-target__role">Sprint Pace Optimal</span>
                  <span className="db-radar-target__company">
                    {upcomingDeadlines.length} scheduled listings tracked
                  </span>
                </div>
                <div className="db-radar-target__days">
                  <span className="db-radar-target__days-num" style={{ color: 'var(--db-emerald)' }}>
                    &check;
                  </span>
                  <span className="db-radar-target__days-label">Paced</span>
                </div>
              </div>
            )}

            <div className="db-meter-bar" aria-hidden="true">
              <div
                className={nextDeadlineInfo?.isUrgent ? 'db-meter-bar__fill--urgent' : 'db-meter-bar__fill--calm'}
                style={{
                  width: nextDeadlineOpp
                    ? `${Math.max(20, Math.min(100, Math.round(((7 - Math.max(0, nextDeadlineInfo.diffDays)) / 7) * 100)))}%`
                    : '100%',
                }}
              />
            </div>
          </div>

          <div className="db-ledger-card__footer">
            {nextDeadlineOpp && group ? (
              <Link
                className="db-ledger-link"
                to={opportunityPaths.detail(group.id, nextDeadlineOpp.id)}
              >
                <span>Review &amp; Apply</span>
                <span className="db-ledger-link__arrow">&rarr;</span>
              </Link>
            ) : (
              <Link className="db-ledger-link" to={opportunitiesPath}>
                <span>Browse shared board</span>
                <span className="db-ledger-link__arrow">&rarr;</span>
              </Link>
            )}
            <span className="db-ledger-subtle">
              {nextDeadlineOpp ? `${nextDeadlineOpp.company}` : 'Sprint on track'}
            </span>
          </div>
        </article>

        {/* Zone 2: Personal Pursuit Velocity Ledger (Center ~34% width) */}
        <article className="db-ledger-card db-ledger-card--pursuit">
          <div>
            <div className="db-ledger-card__top">
              <span className="db-ledger-kicker">Personal Pursuit Ledger</span>
              <span className="db-badge-pill db-badge-pill--flight">
                {applications.length > 0 ? `${applications.length} Active` : 'Ready'}
              </span>
            </div>

            <h2 className="db-ledger-headline">
              {loadingData ? (
                <span className="skeleton" style={{ width: '180px', height: '24px' }} />
              ) : applications.length > 0 ? (
                <>
                  <em>{applications.length} personal applications</em> tracked in your pipeline.
                </>
              ) : (
                <>
                  <em>Pipeline ready.</em> Log submissions directly from your shared board.
                </>
              )}
            </h2>

            <div className="db-tally-row">
              <div className="db-tally-item">
                <span className="db-tally-figure db-tally-figure--green">
                  {loadingData ? <span className="skeleton" style={{ width: '28px', height: '28px' }} /> : String(appliedCount).padStart(2, '0')}
                </span>
                <span className="db-tally-title">Submitted</span>
                <span className="db-tally-caption">Sent out</span>
              </div>
              <div className="db-tally-item">
                <span className="db-tally-figure db-tally-figure--blue">
                  {loadingData ? <span className="skeleton" style={{ width: '28px', height: '28px' }} /> : String(interestedCount).padStart(2, '0')}
                </span>
                <span className="db-tally-title">In Review</span>
                <span className="db-tally-caption">Targeted roles</span>
              </div>
              <div className="db-tally-item">
                <span className="db-tally-figure">
                  {loadingData ? <span className="skeleton" style={{ width: '28px', height: '28px' }} /> : String(skippedCount).padStart(2, '0')}
                </span>
                <span className="db-tally-title">Archived</span>
                <span className="db-tally-caption">Completed</span>
              </div>
            </div>

            <div className="db-meter-bar" aria-hidden="true">
              <div
                className="db-meter-bar__fill--applied"
                style={{
                  width: applications.length
                    ? `${(appliedCount / applications.length) * 100}%`
                    : '0%',
                }}
              />
              <div
                className="db-meter-bar__fill--interested"
                style={{
                  width: applications.length
                    ? `${(interestedCount / applications.length) * 100}%`
                    : '0%',
                }}
              />
            </div>
          </div>

          <div className="db-ledger-card__footer">
            <Link className="db-ledger-link" to="/my-applications">
              <span>Open application pipeline</span>
              <span className="db-ledger-link__arrow">&rarr;</span>
            </Link>
            <span className="db-ledger-subtle">
              {interestedCount > 0
                ? `${interestedCount} awaiting submission`
                : 'All reviews up to date'}
            </span>
          </div>
        </article>

        {/* Zone 3: Cohort & System Pulse (Right ~28% width) */}
        <article className="db-ledger-card db-ledger-card--purple db-ledger-card--cohort">
          <div>
            <div className="db-ledger-card__top">
              <span className="db-ledger-kicker">Cohort &amp; Systems</span>
              <span className="db-badge-pill db-badge-pill--cohort">
                {group ? (isOwner ? 'Owner' : 'Member') : 'Personal'}
              </span>
            </div>

            <div className="db-cohort-pulse-list">
              <div className="db-cohort-pulse-item">
                <span className="db-cohort-pulse-num">
                  {String(group ? opportunities.length : 0).padStart(2, '0')}
                </span>
                <div className="db-cohort-pulse-text">
                  <span className="db-cohort-pulse-heading">Opportunities Shared</span>
                  <span className="db-cohort-pulse-sub">
                    {internshipsCount} internships &middot; {jobsCount} full-time
                  </span>
                </div>
              </div>

              <div className="db-cohort-pulse-item">
                <span className="db-cohort-pulse-num">
                  {String(group ? members.length : 1).padStart(2, '0')}
                </span>
                <div className="db-cohort-pulse-text">
                  <span className="db-cohort-pulse-heading">Active Collaborators</span>
                  <span className="db-cohort-pulse-sub">
                    {group ? `${group.name}` : 'Solo search mode'}
                  </span>
                </div>
              </div>
            </div>

            <div className="db-system-badges-row">
              <span className="db-system-chip">
                <span className="db-system-chip__dot db-system-chip__dot--purple" />
                {resumes.length} {resumes.length === 1 ? 'resume' : 'resumes'}
              </span>
              <span className="db-system-chip">
                <span
                  className={`db-system-chip__dot ${
                    hasConnectedGmail
                      ? 'db-system-chip__dot--green'
                      : 'db-system-chip__dot--muted'
                  }`}
                />
                {hasConnectedGmail ? 'Gmail ready' : 'Gmail offline'}
              </span>
            </div>
          </div>

          <div className="db-ledger-card__footer">
            <Link className="db-ledger-link" to={group ? '/group' : '/resumes'}>
              <span>{group ? 'Workspace hub' : 'Manage credentials'}</span>
              <span className="db-ledger-link__arrow">&rarr;</span>
            </Link>
            <span className="db-ledger-subtle">
              {group ? `${members.length} peers active` : 'Personal'}
            </span>
          </div>
        </article>
      </section>

      {/* ── 3. Dual-Column Master Workspace ───────────────────────────────── */}
      <div className="db-workspace">
        {/* Main Feed Column (65% width) */}
        <main className="db-main-feed">
          {/* Section A: Recent Opportunities Feed */}
          <section className="db-panel" aria-labelledby="heading-opportunities">
            <div className="db-panel__header">
              <div className="db-panel__title-wrap">
                <h2 className="db-panel__title" id="heading-opportunities">
                  Recent Opportunities
                </h2>
                <span className="db-panel__count">{visibleOpportunities.length}</span>
              </div>

              {group && (
                <div className="db-tabs-row" role="tablist" aria-label="Opportunity filters">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={feedFilter === 'ALL'}
                    className={`db-tab-pill ${feedFilter === 'ALL' ? 'db-tab-pill--active' : ''}`}
                    onClick={() => setFeedFilter('ALL')}
                  >
                    All
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={feedFilter === 'INTERNSHIP'}
                    className={`db-tab-pill ${feedFilter === 'INTERNSHIP' ? 'db-tab-pill--active' : ''}`}
                    onClick={() => setFeedFilter('INTERNSHIP')}
                  >
                    Internships
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={feedFilter === 'JOB'}
                    className={`db-tab-pill ${feedFilter === 'JOB' ? 'db-tab-pill--active' : ''}`}
                    onClick={() => setFeedFilter('JOB')}
                  >
                    Full-time
                  </button>
                  {closingSoonOpps.length > 0 && (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={feedFilter === 'CLOSING_SOON'}
                      className={`db-tab-pill ${feedFilter === 'CLOSING_SOON' ? 'db-tab-pill--active' : ''}`}
                      onClick={() => setFeedFilter('CLOSING_SOON')}
                    >
                      Urgent ({closingSoonOpps.length})
                    </button>
                  )}
                </div>
              )}

              <Link className="db-panel__view-all" to={opportunitiesPath}>
                <span>View all listings</span>
                <ArrowRightIcon size={12} />
              </Link>
            </div>

            {!group ? (
              <div className="db-empty-state">
                <span className="db-empty-icon">
                  <BriefcaseIcon size={24} />
                </span>
                <h3 className="db-empty-title">No cohort connected</h3>
                <p className="db-empty-desc">
                  Shared opportunities live inside groups. Create a group or join one with an invite code to start collaborating.
                </p>
                <Link className="db-btn db-btn--primary" to="/group/setup" style={{ marginTop: 8 }}>
                  Create or Join Group
                </Link>
              </div>
            ) : visibleOpportunities.length === 0 ? (
              <div className="db-empty-state">
                <span className="db-empty-icon">
                  <BriefcaseIcon size={24} />
                </span>
                <h3 className="db-empty-title">No opportunities found</h3>
                <p className="db-empty-desc">
                  {feedFilter !== 'ALL'
                    ? 'No opportunities match your active filter tab. Try switching back to "All".'
                    : 'Your workspace does not have any opportunities yet. Post a job or internship link to kick things off!'}
                </p>
                <Link className="db-btn db-btn--primary" to={newOpportunityPath} style={{ marginTop: 8 }}>
                  <PlusIcon size={14} />
                  <span>Post an Opportunity</span>
                </Link>
              </div>
            ) : (
              <div className="db-stream-list">
                {visibleOpportunities.slice(0, 5).map((opp) => {
                  const deadlineStatus = getDeadlineStatus(opp.deadline);
                  const isUrgent = deadlineStatus === 'closingSoon';
                  const isClosed = deadlineStatus === 'closed';
                  const theme = getCompanyTheme(opp.company);
                  const avatarTintClass = getAvatarColorClass(opp.company);
                  const monogram = getCompanyMonogram(opp.company);
                  const isLink = opp.applicationType === 'LINK';

                  return (
                    <Link
                      key={opp.id}
                      className="db-stream-item"
                      to={opportunityPaths.detail(group.id, opp.id)}
                    >
                      <div className="db-stream-item__left">
                        {theme.hasCustomLogo && theme.logoType === 'apple' ? (
                          <span className="db-company-squircle db-company-squircle--apple">
                            <AppleLogoIcon />
                          </span>
                        ) : theme.hasCustomLogo && theme.logoType === 'flash' ? (
                          <span className="db-company-squircle db-company-squircle--flash">
                            <LightningBoltIcon />
                          </span>
                        ) : (
                          <span className={`db-company-squircle ${avatarTintClass}`}>
                            {monogram}
                          </span>
                        )}

                        <div className="db-stream-item__meta">
                          <div className="db-stream-item__heading-row">
                            <span className="db-stream-item__role" title={opp.role}>
                              {opp.role}
                            </span>
                            <span className="db-stream-item__sep" aria-hidden="true">&middot;</span>
                            <span className="db-stream-item__company">
                              {opp.company}
                            </span>
                          </div>

                          <div className="db-stream-item__tags">
                            <span className={`db-pill ${isLink ? 'db-pill--link' : 'db-pill--email'}`}>
                              {isLink ? 'Link Application' : 'Email Application'}
                            </span>

                            {opp.location && (
                              <span className="db-pill db-pill--shared">
                                <LocationPinIcon />
                                <span>{opp.location}</span>
                              </span>
                            )}

                            {opp.deadline ? (
                              <span
                                className={`db-pill ${
                                  isUrgent
                                    ? 'db-pill--urgent'
                                    : isClosed
                                    ? 'db-pill--closed'
                                    : 'db-pill--open'
                                }`}
                              >
                                {isUrgent && '⚠️ '}
                                {getDeadlineStatusLabel(deadlineStatus)}: {new Date(opp.deadline).toLocaleDateString()}
                              </span>
                            ) : (
                              <span className="db-pill db-pill--open">Rolling / Open</span>
                            )}

                            {opp.creator?.name && (
                              <span className="db-pill db-pill--shared">
                                Added by {opp.creator.name.split(' ')[0]}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <span className="db-stream-item__arrow" aria-hidden="true">
                        <ArrowRightIcon size={14} />
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          {/* Section B: Personal Application Pipeline Stream */}
          <section className="db-panel" aria-labelledby="heading-applications">
            <div className="db-panel__header">
              <div className="db-panel__title-wrap">
                <h2 className="db-panel__title" id="heading-applications">
                  My Application Pipeline
                </h2>
                <span className="db-panel__count">{applications.length}</span>
              </div>

              <Link className="db-panel__view-all" to="/my-applications">
                <span>Full tracker</span>
                <ArrowRightIcon size={12} />
              </Link>
            </div>

            {applications.length === 0 ? (
              <div className="db-empty-state">
                <span className="db-empty-icon">
                  <DocumentCheckIcon size={24} />
                </span>
                <h3 className="db-empty-title">No applications logged yet</h3>
                <p className="db-empty-desc">
                  When you apply or mark interest in opportunities, they will appear here with your personal submission history.
                </p>
                <Link className="db-btn db-btn--secondary" to={opportunitiesPath} style={{ marginTop: 8 }}>
                  Explore Opportunities to Apply
                </Link>
              </div>
            ) : (
              <div className="db-stream-list">
                {applications.slice(0, 4).map((app) => {
                  const statusClass =
                    app.status === 'APPLIED'
                      ? 'db-status-chip--applied'
                      : app.status === 'INTERESTED'
                      ? 'db-status-chip--interested'
                      : 'db-status-chip--skipped';

                  return (
                    <div key={app.id} className="db-app-row">
                      <div className="db-app-row__info">
                        <span className="db-app-row__role">{app.role || 'Opportunity'}</span>
                        <div className="db-app-row__company">
                          <strong>{app.company}</strong>
                          {app.appliedAt && (
                            <span>&middot; Applied {new Date(app.appliedAt).toLocaleDateString()}</span>
                          )}
                          {app.latestSubmission && (
                            <span className="db-app-row__gmail-badge">
                              ✉️ Sent via Gmail API
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="db-app-row__right">
                        <span className={`db-status-chip ${statusClass}`}>
                          {app.status}
                        </span>
                        <Link
                          className="db-btn db-btn--secondary"
                          style={{ height: 32, padding: '0 14px', fontSize: 12 }}
                          to="/my-applications"
                        >
                          Details
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </main>

        {/* Sidebar Column (35% width) */}
        <aside className="db-sidebar-dock">
          {/* Widget 1: Cohort Salon */}
          {group ? (
            <div className="db-salon-card">
              <div className="db-salon-card__head">
                <span className="db-salon-card__kicker">Collaborative Cohort</span>
                <span className="db-badge-pill db-badge-pill--cohort">
                  {myRole}
                </span>
              </div>

              <div>
                <h3 className="db-salon-card__name">{group.name}</h3>
                <p className="db-salon-card__sub">
                  {members.length} peer{members.length === 1 ? '' : 's'} sharing research &amp; referrals
                </p>
              </div>

              {/* Members Pile */}
              <div className="db-avatar-pile">
                {members.slice(0, 6).map((m, idx) => (
                  <span
                    key={m.id}
                    className="db-avatar-pile__item"
                    style={{ background: avatarBgColors[idx % avatarBgColors.length] }}
                    title={`${m.name} (${m.role})`}
                  >
                    {getInitials(m.name)}
                  </span>
                ))}
                {members.length > 6 && (
                  <span className="db-avatar-pile__more">
                    +{members.length - 6}
                  </span>
                )}
              </div>

              <div className="db-salon-card__actions">
                <Link
                  className="db-btn db-btn--primary"
                  to="/group"
                  style={{ flex: 1, height: 38 }}
                >
                  <span>Open Group Hub</span>
                </Link>
                <Link
                  className="db-btn db-btn--secondary"
                  to={newOpportunityPath}
                  style={{ height: 38, padding: '0 14px' }}
                  title="Post opportunity"
                >
                  <PlusIcon size={14} />
                </Link>
              </div>
            </div>
          ) : (
            <div className="db-salon-card">
              <span className="db-salon-card__kicker">Get Started</span>
              <h3 className="db-salon-card__name">Accelerate Together</h3>
              <p className="db-salon-card__sub" style={{ lineHeight: 1.6 }}>
                Collaborative job searching keeps everyone accountable. Split company research, share applications, and review resumes.
              </p>
              <div className="db-salon-card__actions">
                <Link className="db-btn db-btn--primary" to="/group/setup" style={{ flex: 1 }}>
                  Create Cohort
                </Link>
                <Link className="db-btn db-btn--secondary" to="/group/setup" style={{ flex: 1 }}>
                  Join Group
                </Link>
              </div>
            </div>
          )}

          {/* Widget 2: Tactile Command Launchpad (StudyMate / Bookstore style) */}
          <div className="db-launchpad-card">
            <h3 className="db-launchpad-title">Command Launchpad</h3>

            <div className="db-launchpad-grid">
              <Link className="db-tile" to={opportunitiesPath}>
                <span className="db-tile__icon db-tile__icon--blue">
                  <BriefcaseIcon size={18} />
                </span>
                <span className="db-tile__content">
                  <span className="db-tile__name">Opportunity Board</span>
                  <span className="db-tile__desc">Browse jobs &amp; internships</span>
                </span>
                <span className="db-tile__arrow">&rarr;</span>
              </Link>

              <Link className="db-tile" to="/my-applications">
                <span className="db-tile__icon db-tile__icon--green">
                  <DocumentCheckIcon size={18} />
                </span>
                <span className="db-tile__content">
                  <span className="db-tile__name">My Applications</span>
                  <span className="db-tile__desc">Track submission stages</span>
                </span>
                <span className="db-tile__arrow">&rarr;</span>
              </Link>

              <Link className="db-tile" to="/resumes">
                <span className="db-tile__icon db-tile__icon--purple">
                  <FileTextIcon size={18} />
                </span>
                <span className="db-tile__content">
                  <span className="db-tile__name">Resume Vault</span>
                  <span className="db-tile__desc">
                    {resumes.length > 0
                      ? `${resumes.length} version${resumes.length === 1 ? '' : 's'} managed`
                      : 'Upload master resume'}
                  </span>
                </span>
                <span className="db-tile__arrow">&rarr;</span>
              </Link>

              <Link className="db-tile" to="/settings/gmail">
                <span className="db-tile__icon db-tile__icon--amber">
                  <MailIcon size={18} />
                </span>
                <span className="db-tile__content">
                  <span className="db-tile__name">Gmail Dispatch</span>
                  <span className="db-tile__desc">
                    {hasConnectedGmail ? 'Account linked & active' : 'Connect sending account'}
                  </span>
                </span>
                <span className="db-tile__arrow">&rarr;</span>
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default HomePage;

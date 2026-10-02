import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import SessionLoading from '../../components/common/SessionLoading.jsx';
import { useGroup } from '../../context/GroupContext.jsx';
import { applicationService } from '../../services/application.service.js';
import { getApiErrorMessage } from '../../utils/apiError.js';
import {
  APPLICATION_STATUS_OPTIONS,
  APPLICATION_STATUSES,
  filterMyApplications,
  getApplicationStatusLabel,
} from '../../utils/application.utils.js';
import {
  formatDeadline,
  getDeadlineStatus,
  getDeadlineStatusLabel,
  opportunityPaths,
} from '../../utils/opportunity.utils.js';

const FILTERS = ['', ...APPLICATION_STATUS_OPTIONS];

const companyInitials = (company) => {
  const parts = String(company || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  const letters = parts.length === 1 ? parts[0] : `${parts[0][0]}${parts[parts.length - 1][0]}`;
  return letters.slice(0, 2).toUpperCase();
};

/**
 * The signed-in member's own applications only. The API scopes the query to the
 * session user, so another member's records can never appear here.
 */
const MyApplicationsPage = () => {
  const { group } = useGroup();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const fetchApplications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await applicationService.getMy();
      setApplications(res.data?.applications || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load your applications.'));
      setApplications([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  const visible = useMemo(
    () => filterMyApplications(applications, statusFilter),
    [applications, statusFilter]
  );

  const counts = useMemo(() => {
    const byStatus = (status) => applications.filter((app) => app.status === status).length;
    return {
      total: applications.length,
      interested: byStatus(APPLICATION_STATUSES.INTERESTED),
      applied: byStatus(APPLICATION_STATUSES.APPLIED),
      skipped: byStatus(APPLICATION_STATUSES.SKIPPED),
    };
  }, [applications]);

  if (loading) return <SessionLoading />;

  // The header shortcut must not depend on the (slower) group context — the
  // records themselves carry the group id.
  const listGroupId = group?.id || applications[0]?.groupId || visible[0]?.groupId || '';

  return (
    <div className="auth-shell">
      <div className="auth-card auth-card--wide">
        <nav className="crumbs" aria-label="Breadcrumb">
          <Link className="crumbs__link" to="/home">Home</Link>
          <span className="crumbs__sep" aria-hidden="true">›</span>
          <span className="crumbs__current">My Applications</span>
        </nav>

        <div className="page-header">
          <div className="page-header__copy">
            <span className="dash-kicker">Application tracker</span>
            <div className="page-header__title">
              <h1 className="auth-title">My Applications</h1>
            </div>
            <p className="auth-subtitle">
              {group ? `Your tracked applications in ${group.name}.` : 'Applications you have tracked.'}
            </p>
          </div>
          <div className="page-header__actions">
            {listGroupId && (
              <Link className="btn-ghost" to={opportunityPaths.list(listGroupId)}>
                Opportunities
              </Link>
            )}
            <Link className="btn-ghost" to="/group">Group</Link>
            <Link className="btn-ghost" to="/resumes">Resumes</Link>
          </div>
        </div>

        {error && (
          <div className="auth-error" role="alert">
            {error}
            <button type="button" className="btn-ghost btn-sm" onClick={fetchApplications}>
              Try again
            </button>
          </div>
        )}

        {!error && applications.length > 0 && (
          <div className="stat-grid">
            <div className="stat-card">
              <span className="stat-card__label">Total</span>
              <span className="stat-card__value">{counts.total}</span>
              <span className="stat-card__hint">Roles you are tracking</span>
            </div>
            <div className="stat-card">
              <span className="stat-card__label">Interested</span>
              <span className="stat-card__value">{counts.interested}</span>
              <span className="stat-card__hint">Keep on your radar</span>
            </div>
            <div className="stat-card">
              <span className="stat-card__label">Applied</span>
              <span className="stat-card__value">{counts.applied}</span>
              <span className="stat-card__hint">Applications sent out</span>
            </div>
            <div className="stat-card">
              <span className="stat-card__label">Skipped</span>
              <span className="stat-card__value">{counts.skipped}</span>
              <span className="stat-card__hint">Decided not to pursue</span>
            </div>
          </div>
        )}

        {!error && (
          <section className="dash-panel">
            <div className="panel-head">
              <div className="panel-head__copy">
                <h2 className="section-title">
                  Applications
                  {applications.length > 0 && (
                    <span className="section-title__count">{visible.length}</span>
                  )}
                </h2>
                <p className="panel-head__sub">
                  Only your own records — update them from any opportunity page.
                </p>
              </div>

              {applications.length > 0 && (
                <div className="filter-group application-filters">
                  <span className="filter-label" id="application-filter-label">
                    Filter by status
                  </span>
                  <div className="status-segments" role="group" aria-labelledby="application-filter-label">
                    {FILTERS.map((status) => (
                      <button
                        key={status || 'all'}
                        type="button"
                        className={`status-segment${statusFilter === status ? ' status-segment--active' : ''}`}
                        aria-pressed={statusFilter === status}
                        onClick={() => setStatusFilter(status)}
                      >
                        {status === '' ? 'All' : getApplicationStatusLabel(status)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {applications.length === 0 && (
              <div className="empty-state">
                <div className="empty-state__icon" aria-hidden="true">📝</div>
                <h3>No applications yet</h3>
                <p>
                  Open an opportunity and mark yourself as INTERESTED, APPLIED or SKIPPED to track it here.
                </p>
                {group && (
                  <Link className="auth-submit" to={opportunityPaths.list(group.id)}>
                    Browse opportunities
                  </Link>
                )}
              </div>
            )}

            {applications.length > 0 && visible.length === 0 && (
              <div className="empty-state">
                <div className="empty-state__icon" aria-hidden="true">🔍</div>
                <h3>No {getApplicationStatusLabel(statusFilter).toLowerCase()} applications</h3>
                <p>You have no applications with this status.</p>
                <button type="button" className="btn-ghost" onClick={() => setStatusFilter('')}>
                  Clear filter
                </button>
              </div>
            )}

            {visible.length > 0 && (
              <ul className="my-applications">
                {visible.map((app) => {
                  const deadlineStatus = getDeadlineStatus(app.deadline);
                  return (
                    <li className="my-application" key={String(app.id || `${app.opportunityId}`)}>
                      <div className="my-application__head">
                        <span className="my-application__mono" aria-hidden="true">
                          {companyInitials(app.company)}
                        </span>
                        <div className="my-application__identity">
                          <Link
                            className="my-application__title"
                            to={opportunityPaths.detail(app.groupId, app.opportunityId)}
                          >
                            {app.company} — {app.role}
                          </Link>
                          <div className="my-application__tags">
                            <span
                              className={`application-badge application-badge--mobile application-badge--${app.status.toLowerCase()}`}
                            >
                              {getApplicationStatusLabel(app.status)}
                            </span>
                            <span className="my-application__type-tag">
                              {app.applicationType === 'EMAIL' ? '✉ Email' : '🔗 Link'}
                            </span>
                          </div>
                        </div>
                        <span
                          className={`application-badge application-badge--desktop application-badge--${app.status.toLowerCase()}`}
                        >
                          {getApplicationStatusLabel(app.status)}
                        </span>
                      </div>

                      <div className="my-application__grid">
                        <div className="my-application__cell my-application__cell--deadline">
                          <span className="my-application__cell-label">Deadline</span>
                          <span className="my-application__cell-value">
                            {formatDeadline(app.deadline)}
                            {app.deadline && (
                              <span className={`status-badge status-badge--${deadlineStatus}`}>
                                {getDeadlineStatusLabel(deadlineStatus)}
                              </span>
                            )}
                          </span>
                        </div>

                        <div className="my-application__cell my-application__cell--submission">
                          <span className="my-application__cell-label">Submission</span>
                          {app.latestSubmission ? (
                            <div className="my-application__cell-stack">
                              <div className="my-application__pills">
                                <span
                                  className={`submission-pill submission-pill--${app.latestSubmission.status.toLowerCase()}`}
                                >
                                  {app.latestSubmission.status === 'SENT' && '✓ Sent via Gmail'}
                                  {app.latestSubmission.status === 'UNKNOWN' && '⚠ Uncertain outcome'}
                                  {app.latestSubmission.status === 'FAILED' && '✕ Send failed'}
                                  {app.latestSubmission.status === 'SENDING' && 'Sending...'}
                                  {app.latestSubmission.status === 'PREPARING' && 'Preparing...'}
                                </span>
                                {app.latestSubmission.trackingStatus && (
                                  <span
                                    className={`submission-pill submission-pill--tracking-${app.latestSubmission.trackingStatus.toLowerCase()}`}
                                    title={
                                      app.latestSubmission.trackingStatus === 'OPEN_DETECTED'
                                        ? `Open detected at ${app.latestSubmission.firstOpenDetectedAt ? new Date(app.latestSubmission.firstOpenDetectedAt).toLocaleString() : ''} (an email client or image proxy may have fetched the image automatically)`
                                        : app.latestSubmission.trackingStatus === 'NO_OPEN_DETECTED'
                                        ? 'No open detected (images may be blocked or not requested)'
                                        : 'Tracking was disabled'
                                    }
                                  >
                                    {app.latestSubmission.trackingStatus === 'OPEN_DETECTED' && '👁 Open detected'}
                                    {app.latestSubmission.trackingStatus === 'NO_OPEN_DETECTED' && '○ No open detected'}
                                    {app.latestSubmission.trackingStatus === 'NOT_TRACKED' && '— Not tracked'}
                                  </span>
                                )}
                              </div>
                              {(app.latestSubmission.resumeFilename ||
                                app.latestSubmission.status === 'UNKNOWN' ||
                                (app.latestSubmission.status === 'FAILED' && app.latestSubmission.failureCode)) && (
                                <span className="my-application__cell-note">
                                  {app.latestSubmission.resumeFilename && `Resume: ${app.latestSubmission.resumeFilename}`}
                                  {app.latestSubmission.status === 'UNKNOWN' && ' — check Gmail Sent folder'}
                                  {app.latestSubmission.status === 'FAILED' &&
                                    app.latestSubmission.failureCode &&
                                    ` (${app.latestSubmission.failureCode})`}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="my-application__cell-value my-application__cell-value--empty">
                              {app.applicationType === 'LINK' ? 'Applied via link' : '—'}
                            </span>
                          )}
                        </div>

                        <div className="my-application__cell my-application__cell--marked">
                          <span className="my-application__cell-label">Marked</span>
                          <span
                            className={`my-application__cell-value${app.appliedAt ? '' : ' my-application__cell-value--empty'}`}
                          >
                            {app.appliedAt ? new Date(app.appliedAt).toLocaleDateString() : '—'}
                          </span>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}
      </div>
    </div>
  );
};

export default MyApplicationsPage;

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import SessionLoading from '../../components/common/SessionLoading.jsx';
import { useGroup } from '../../context/GroupContext.jsx';
import { applicationService } from '../../services/application.service.js';
import { getApiErrorMessage } from '../../utils/apiError.js';
import {
  APPLICATION_STATUS_OPTIONS,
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

  if (loading) return <SessionLoading />;

  return (
    <div className="auth-shell">
      <div className="auth-card auth-card--wide">
        <div className="page-header">
          <div>
            <span className="auth-badge">Phase 5 · Applications</span>
            <h1 className="auth-title">My Applications</h1>
            <p className="auth-subtitle">
              {group ? `Your tracked applications in ${group.name}.` : 'Applications you have tracked.'}
            </p>
          </div>
          <div className="page-header__actions">
            {group && (
              <Link className="btn-ghost" to={opportunityPaths.list(group.id)}>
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

        {!error && applications.length === 0 && (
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

        {!error && applications.length > 0 && visible.length === 0 && (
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
                  <div className="my-application__info">
                    <Link
                      className="my-application__title"
                      to={opportunityPaths.detail(app.groupId, app.opportunityId)}
                    >
                      {app.company} — {app.role}
                    </Link>
                    <div className="my-application__meta">
                      <span className="my-application__deadline">
                        Deadline: {formatDeadline(app.deadline)}
                        {app.deadline && (
                          <span className={`status-badge status-badge--${deadlineStatus}`}>
                            {getDeadlineStatusLabel(deadlineStatus)}
                          </span>
                        )}
                      </span>
                      {app.applicationType === 'EMAIL' && (
                        <span className="my-application__type-tag">
                          ✉ Email
                        </span>
                      )}
                    </div>
                    {app.latestSubmission && (
                      <div className="my-application__submission-info">
                        <span className={`submission-pill submission-pill--${app.latestSubmission.status.toLowerCase()}`}>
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
                        <span className="my-application__submission-text">
                          {app.latestSubmission.resumeFilename && `Resume: ${app.latestSubmission.resumeFilename}`}
                          {app.latestSubmission.status === 'UNKNOWN' && ' — check Gmail Sent folder'}
                          {app.latestSubmission.status === 'FAILED' && app.latestSubmission.failureCode && ` (${app.latestSubmission.failureCode})`}
                        </span>
                      </div>
                    )}
                  </div>
                  <span className={`application-badge application-badge--${app.status.toLowerCase()}`}>
                    {getApplicationStatusLabel(app.status)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};

export default MyApplicationsPage;

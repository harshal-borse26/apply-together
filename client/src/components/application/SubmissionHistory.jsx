/**
 * SubmissionHistory – Phase 8
 *
 * Displays the history of email application send attempts for this opportunity.
 * In accordance with application privacy requirements:
 *   - The applicant and the submitting member see full details (recipient, subject, resume).
 *   - Other group members see only the applicant name, status, and sent time.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { emailApplicationService } from '../../services/emailApplication.service.js';
import { getApiErrorMessage } from '../../utils/apiError.js';
import { formatDate } from '../../utils/opportunity.utils.js';

const SubmissionHistory = ({ groupId, opportunityId, refreshTrigger }) => {
  const { user } = useAuth();
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [disablingId, setDisablingId] = useState(null);

  const fetchSubmissions = useCallback(async () => {
    if (!groupId || !opportunityId) return;
    setLoading(true);
    setError('');
    try {
      const res = await emailApplicationService.getSubmissions(groupId, opportunityId);
      setSubmissions(res.data?.submissions || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load submission history.'));
      setSubmissions([]);
    } finally {
      setLoading(false);
    }
  }, [groupId, opportunityId]);

  useEffect(() => {
    fetchSubmissions();
  }, [fetchSubmissions, refreshTrigger]);

  const toggleExpand = (id) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  const handleDisableTracking = async (submissionId) => {
    const confirmed = window.confirm(
      'Disable future open tracking for this submission?\n\n' +
        'Existing delivery status and the sent email will remain unchanged. Future tracking requests will be ignored.'
    );
    if (!confirmed) return;

    setDisablingId(submissionId);
    setError('');
    try {
      const res = await emailApplicationService.disableTracking(
        groupId,
        opportunityId,
        submissionId
      );
      const updated = res.data?.submission;
      setSubmissions((prev) =>
        prev.map((s) => (s.id === submissionId ? { ...s, ...updated } : s))
      );
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to disable email tracking.'));
    } finally {
      setDisablingId(null);
    }
  };

  return (
    <section className="detail-block submission-history" aria-labelledby="submission-history-title">
      <div className="submission-history__header">
        <div className="submission-history__header-copy">
          <h3 className="section-title" id="submission-history-title">
            Submission History
          </h3>
          <p className="submission-history__hint">
            Email applications your group has sent for this opportunity.
          </p>
        </div>
        <button
          type="button"
          className="btn-ghost btn-sm"
          onClick={fetchSubmissions}
          disabled={loading}
          aria-label="Refresh submission history"
        >
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {error && (
        <div className="auth-error" role="alert">
          {error}
        </div>
      )}

      {loading && submissions.length === 0 && (
        <div className="loading-state" role="status">
          <div className="loading-spinner" />
          <p>Loading submission history...</p>
        </div>
      )}

      {!loading && !error && submissions.length === 0 && (
        <div className="submission-history__empty">
          No email application attempts recorded for this opportunity yet.
        </div>
      )}

      {submissions.length > 0 && (
        <ol className="submission-timeline">
          {submissions.map((sub) => {
            const isAuthorized = Boolean(sub.recipientEmail);
            const isUnknown = sub.status === 'UNKNOWN';
            const isFailed = sub.status === 'FAILED';
            const isExpanded = expandedId === sub.id;

            return (
              <li
                key={sub.id}
                className={`submission-card submission-card--${sub.status.toLowerCase()}`}
              >
                <div className="submission-card__main">
                  <div className="submission-card__meta">
                    <span className="submission-card__applicant">
                      {sub.applicantName || 'Applicant'}
                      {sub.applicantId === String(user?.id) && (
                        <span className="member-row__you"> (you)</span>
                      )}
                    </span>
                    {sub.submittedByName &&
                      sub.submittedByName !== sub.applicantName && (
                        <span className="submission-card__submitter">
                          sent by {sub.submittedByName}
                          {sub.submittedBy === String(user?.id) ? ' (you)' : ''}
                        </span>
                      )}
                    {isAuthorized && sub.recipientEmail && (
                      <span className="submission-card__recipient">
                        to {sub.recipientEmail}
                      </span>
                    )}
                    <span className="submission-card__date">
                      {sub.sentAt ? formatDate(sub.sentAt) : formatDate(sub.createdAt)}
                    </span>
                  </div>

                  <div className="submission-card__status-group">
                    <span
                      className={`application-badge application-badge--${sub.status.toLowerCase()}`}
                    >
                      {sub.status}
                    </span>
                    {isAuthorized && sub.trackingStatus && (
                      <span
                        className={`tracking-badge tracking-badge--${sub.trackingStatus.toLowerCase()}`}
                      >
                        {sub.trackingStatus === 'OPEN_DETECTED' && '👁 Open detected'}
                        {sub.trackingStatus === 'NO_OPEN_DETECTED' && '○ No open detected'}
                        {sub.trackingStatus === 'NOT_TRACKED' && '— Not tracked'}
                      </span>
                    )}
                    {isAuthorized && (
                      <button
                        type="button"
                        className="btn-ghost btn-xs submission-card__toggle"
                        onClick={() => toggleExpand(sub.id)}
                        aria-expanded={isExpanded}
                      >
                        {isExpanded ? 'Hide details' : 'View details'}
                      </button>
                    )}
                  </div>
                </div>

                {isUnknown && (
                  <div className="submission-card__alert submission-card__alert--warning">
                    ⚠ <strong>Uncertain outcome:</strong> The request may have reached
                    Gmail, but the response could not be verified. Please check the
                    applicant's Gmail Sent folder before attempting to resend.
                  </div>
                )}

                {isFailed && sub.failureCode && (
                  <div className="submission-card__alert submission-card__alert--error">
                    ✕ Send failed: {sub.failureCode}
                  </div>
                )}

                {isAuthorized && isExpanded && (
                  <div className="submission-card__details">
                    <div className="email-preview__grid">
                      <div className="email-preview__row">
                        <span className="email-preview__label">Recipient</span>
                        <span className="email-preview__value">{sub.recipientEmail}</span>
                      </div>
                      <div className="email-preview__row">
                        <span className="email-preview__label">Sender Gmail</span>
                        <span className="email-preview__value">{sub.senderEmail}</span>
                      </div>
                      <div className="email-preview__row">
                        <span className="email-preview__label">Subject</span>
                        <span className="email-preview__value">{sub.subject}</span>
                      </div>
                      <div className="email-preview__row">
                        <span className="email-preview__label">Attached Resume</span>
                        <span className="email-preview__value">{sub.resumeFilename}</span>
                      </div>
                      {sub.gmailMessageId && (
                        <div className="email-preview__row">
                          <span className="email-preview__label">Gmail Message ID</span>
                          <span className="email-preview__value code-font">
                            {sub.gmailMessageId}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Email Activity Section (Phase 9) */}
                    <div className="email-activity-card">
                      <h4 className="email-activity-title">Email Activity</h4>
                      <div className="email-preview__grid">
                        <div className="email-preview__row">
                          <span className="email-preview__label">Delivery Status</span>
                          <span className="email-preview__value">
                            <span className={`application-badge application-badge--${sub.status.toLowerCase()}`}>
                              {sub.status}
                            </span>
                            {sub.sentAt && ` (Sent ${formatDate(sub.sentAt)})`}
                          </span>
                        </div>
                        <div className="email-preview__row">
                          <span className="email-preview__label">Open Tracking</span>
                          <div className="email-preview__value">
                            {sub.trackingStatus === 'OPEN_DETECTED' && (
                              <div className="email-activity__open-box">
                                <span className="email-activity__status-text email-activity__status-text--detected">
                                  ✓ Open detected
                                </span>
                                {sub.firstOpenDetectedAt && (
                                  <div className="email-activity__timestamp">
                                    First detection timestamp: {formatDate(sub.firstOpenDetectedAt)}
                                  </div>
                                )}
                                <p className="email-activity__explanation">
                                  An email client or image proxy may have fetched the image automatically.
                                </p>
                              </div>
                            )}
                            {sub.trackingStatus === 'NO_OPEN_DETECTED' && (
                              <div className="email-activity__open-box">
                                <span className="email-activity__status-text email-activity__status-text--nodetect">
                                  ○ No open detected
                                </span>
                                <p className="email-activity__explanation">
                                  Images may be blocked or not requested.
                                </p>
                              </div>
                            )}
                            {sub.trackingStatus === 'NOT_TRACKED' && (
                              <div className="email-activity__open-box">
                                <span className="email-activity__status-text email-activity__status-text--notracked">
                                  — Not tracked
                                </span>
                                <p className="email-activity__explanation">
                                  Open tracking was not enabled for this email.
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                        {sub.trackingEnabled && (
                          <div className="email-preview__row">
                            <span className="email-preview__label">Tracking Controls</span>
                            <div className="email-preview__value">
                              <button
                                type="button"
                                className="btn-danger-outline btn-xs"
                                onClick={() => handleDisableTracking(sub.id)}
                                disabled={disablingId === sub.id}
                              >
                                {disablingId === sub.id ? 'Disabling…' : 'Disable future tracking'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
};

export default SubmissionHistory;

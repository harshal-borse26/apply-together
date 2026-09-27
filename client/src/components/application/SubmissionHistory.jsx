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

  return (
    <div className="detail-section submission-history">
      <div className="submission-history__header">
        <div>
          <h3 className="section-title">Submission History</h3>
          <p className="submission-history__hint">
            History of email application attempts for this opportunity.
          </p>
        </div>
        <button
          type="button"
          className="btn-ghost btn-sm"
          onClick={fetchSubmissions}
          disabled={loading}
          aria-label="Refresh submission history"
        >
          {loading ? 'Refreshing...' : '↻ Refresh'}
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
        <div className="empty-state submission-history__empty">
          <p>No email application attempts recorded for this opportunity yet.</p>
        </div>
      )}

      {submissions.length > 0 && (
        <div className="submission-history__list">
          {submissions.map((sub) => {
            const isAuthorized = Boolean(sub.recipientEmail);
            const isUnknown = sub.status === 'UNKNOWN';
            const isFailed = sub.status === 'FAILED';
            const isSent = sub.status === 'SENT';
            const isExpanded = expandedId === sub.id;

            return (
              <div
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
                          via {sub.submittedByName}
                          {sub.submittedBy === String(user?.id) ? ' (you)' : ''}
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
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default SubmissionHistory;

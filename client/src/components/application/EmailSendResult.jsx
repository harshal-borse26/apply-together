/**
 * EmailSendResult – Phase 8
 *
 * Displays the outcome of an email application send attempt.
 * Clearly distinguishes confirmed sends from uncertain outcomes.
 */
import React from 'react';

const EmailSendResult = ({
  result,
  applicantName,
  submitterName,
  senderEmail,
  resumeFilename,
  onNewApplication,
  onClose,
}) => {
  const submission = result?.data?.submission;
  if (!submission) return null;

  const isSent = submission.status === 'SENT';
  const isUnknown = submission.status === 'UNKNOWN';
  const isFailed = submission.status === 'FAILED';

  const formatDate = (d) => {
    if (!d) return '—';
    return new Date(d).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  };

  return (
    <div className="email-result">
      {/* Status banner */}
      {isSent && (
        <div className="email-result__banner email-result__banner--success">
          <span className="email-result__icon" aria-hidden="true">✓</span>
          <div>
            <strong>Application sent successfully</strong>
            <p>
              Gmail accepted the message. This does not confirm the recipient
              received or read it.
            </p>
          </div>
        </div>
      )}

      {isUnknown && (
        <div className="email-result__banner email-result__banner--warning">
          <span className="email-result__icon" aria-hidden="true">⚠</span>
          <div>
            <strong>Uncertain outcome</strong>
            <p>
              {result?.message ||
                'The request may have reached Gmail. Please check the applicant\'s Gmail Sent folder before retrying.'}
            </p>
          </div>
        </div>
      )}

      {isFailed && (
        <div className="email-result__banner email-result__banner--error">
          <span className="email-result__icon" aria-hidden="true">✕</span>
          <div>
            <strong>Send failed</strong>
            <p>
              {result?.message || 'The email could not be sent. You may retry with a new attempt.'}
            </p>
          </div>
        </div>
      )}

      {/* Details */}
      <div className="email-result__details">
        <div className="email-preview__grid">
          <div className="email-preview__row">
            <span className="email-preview__label">Applicant</span>
            <span className="email-preview__value">{applicantName}</span>
          </div>
          {submitterName && submitterName !== applicantName && (
            <div className="email-preview__row">
              <span className="email-preview__label">Submitted by</span>
              <span className="email-preview__value">{submitterName}</span>
            </div>
          )}
          <div className="email-preview__row">
            <span className="email-preview__label">Sender Gmail</span>
            <span className="email-preview__value">{senderEmail || submission.senderEmail}</span>
          </div>
          <div className="email-preview__row">
            <span className="email-preview__label">Recipient</span>
            <span className="email-preview__value">{submission.recipientEmail}</span>
          </div>
          <div className="email-preview__row">
            <span className="email-preview__label">Subject</span>
            <span className="email-preview__value">{submission.subject}</span>
          </div>
          <div className="email-preview__row">
            <span className="email-preview__label">Resume</span>
            <span className="email-preview__value">{resumeFilename || submission.resumeFilename}</span>
          </div>
          {submission.sentAt && (
            <div className="email-preview__row">
              <span className="email-preview__label">Sent at</span>
              <span className="email-preview__value">{formatDate(submission.sentAt)}</span>
            </div>
          )}
          <div className="email-preview__row">
            <span className="email-preview__label">Delivery Status</span>
            <span className="email-preview__value">
              <span className={`application-badge application-badge--${submission.status.toLowerCase()}`}>
                {submission.status}
              </span>
            </span>
          </div>
          <div className="email-preview__row">
            <span className="email-preview__label">Email Tracking</span>
            <span className="email-preview__value">
              {submission.trackingEnabled ? (
                <span style={{ color: 'var(--success)', fontWeight: 500 }}>
                  Enabled (No open detected yet)
                </span>
              ) : (
                <span style={{ color: 'var(--text-3)' }}>Not tracked</span>
              )}
            </span>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="email-composer__actions">
        {onClose && (
          <button type="button" className="auth-submit" onClick={onClose}>
            Done
          </button>
        )}
        {(isFailed || isSent) && onNewApplication && (
          <button type="button" className="btn-ghost" onClick={onNewApplication}>
            {isFailed ? 'Try Again' : 'Send Another'}
          </button>
        )}
      </div>
    </div>
  );
};

export default EmailSendResult;

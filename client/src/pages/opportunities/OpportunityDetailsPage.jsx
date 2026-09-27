import React, { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import ActiveGroupGuard from '../../components/common/ActiveGroupGuard.jsx';
import SessionLoading from '../../components/common/SessionLoading.jsx';
import ApplicationStatusSection from '../../components/application/ApplicationStatusSection.jsx';
import EmailComposer from '../../components/application/EmailComposer.jsx';
import SubmissionHistory from '../../components/application/SubmissionHistory.jsx';
import { useOpportunity } from '../../context/OpportunityContext.jsx';
import { getApiErrorMessage } from '../../utils/apiError.js';
import {
  formatDate,
  getDeadlineStatus,
  getDeadlineStatusLabel,
  opportunityPaths,
} from '../../utils/opportunity.utils.js';

const OpportunityDetailsContent = () => {
  const { groupId, opportunityId } = useParams();
  const navigate = useNavigate();
  const {
    opportunity,
    detailLoading,
    detailError,
    fetchOpportunity,
    deleteOpportunity,
    refresh,
    canManageOpportunity,
  } = useOpportunity();

  const [actionError, setActionError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [showEmailComposer, setShowEmailComposer] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    fetchOpportunity(opportunityId);
  }, [opportunityId, fetchOpportunity]);

  if (detailLoading) return <SessionLoading />;

  if (!opportunity) {
    return (
      <div className="auth-shell">
        <div className="auth-card">
          <h1 className="auth-title">Opportunity not found</h1>
          <p className="auth-subtitle">
            {detailError || 'This opportunity may have been deleted.'}
          </p>
          <Link className="auth-submit" to={opportunityPaths.list(groupId)}>
            Back to opportunities
          </Link>
        </div>
      </div>
    );
  }

  const status = getDeadlineStatus(opportunity.deadline);
  const canManage = canManageOpportunity(opportunity);

  const handleDelete = async () => {
    const confirmed = window.confirm(
      `Delete the ${opportunity.company} opportunity? This cannot be undone.`
    );
    if (!confirmed) return;

    setActionError('');
    setDeleting(true);
    try {
      await deleteOpportunity(opportunity.id);
      await refresh();
      navigate(opportunityPaths.list(groupId), { replace: true });
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to delete this opportunity.'));
      setDeleting(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-card auth-card--wide">
        <div className="page-header">
          <div>
            <h1 className="auth-title">{opportunity.company}</h1>
            <p className="auth-subtitle">{opportunity.role}</p>
          </div>
          {canManage && (
            <div className="page-header__actions">
              <Link
                className="btn-ghost"
                to={opportunityPaths.edit(groupId, opportunity.id)}
              >
                Edit
              </Link>
              <button
                type="button"
                className="btn-danger"
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          )}
        </div>

        {actionError && (
          <div className="auth-error" role="alert">
            {actionError}
          </div>
        )}

        <div className="opportunity-detail">
          <div className="detail-section">
            <div className="detail-row">
              <span className="detail-label">Company</span>
              <span className="detail-value">{opportunity.company}</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Role</span>
              <span className="detail-value">{opportunity.role}</span>
            </div>
            {opportunity.location && (
              <div className="detail-row">
                <span className="detail-label">Location</span>
                <span className="detail-value">{opportunity.location}</span>
              </div>
            )}
            <div className="detail-row">
              <span className="detail-label">Deadline</span>
              <span className="detail-value">
                {opportunity.deadline ? (
                  <>
                    {formatDate(opportunity.deadline)}{' '}
                    <span className={`status-badge status-badge--${status}`}>
                      {getDeadlineStatusLabel(status)}
                    </span>
                  </>
                ) : (
                  'No deadline'
                )}
              </span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Application Type</span>
              <span className="detail-value">
                {opportunity.applicationType === 'LINK' ? 'External Link' : 'Email'}
              </span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Added by</span>
              <span className="detail-value">
                {opportunity.creator?.name || 'Group member'}
                {opportunity.creator?.email ? ` (${opportunity.creator.email})` : ''}
              </span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Added on</span>
              <span className="detail-value">{formatDate(opportunity.createdAt)}</span>
            </div>
          </div>

          {opportunity.description && (
            <div className="detail-section">
              <h3 className="section-title">Description</h3>
              <p className="detail-description">{opportunity.description}</p>
            </div>
          )}

          <div className="detail-section">
            <h3 className="section-title">How to apply</h3>
            {opportunity.applicationType === 'LINK' ? (
              <>
                <a
                  className="auth-submit"
                  href={opportunity.applicationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Apply on the company website
                </a>
                <p className="detail-description">{opportunity.applicationUrl}</p>
              </>
            ) : (
              <div className="email-apply-card">
                <p className="detail-description">
                  Recruiter contact:{' '}
                  <a className="detail-value link" href={`mailto:${opportunity.recruiterEmail}`}>
                    {opportunity.recruiterEmail}
                  </a>
                </p>
                <button
                  type="button"
                  className="auth-submit email-apply-btn"
                  id="apply-by-email-btn"
                  onClick={() => setShowEmailComposer(true)}
                >
                  ✉ Apply by Email
                </button>
              </div>
            )}
          </div>

          {opportunity.applicationType === 'EMAIL' && showEmailComposer && (
            <EmailComposer
              groupId={groupId}
              opportunityId={opportunityId}
              opportunity={opportunity}
              onClose={() => setShowEmailComposer(false)}
              onStatusChange={() => {
                setRefreshKey((k) => k + 1);
              }}
            />
          )}

          <ApplicationStatusSection
            key={`status-${refreshKey}`}
            groupId={groupId}
            opportunityId={opportunityId}
          />

          {opportunity.applicationType === 'EMAIL' && (
            <SubmissionHistory
              groupId={groupId}
              opportunityId={opportunityId}
              refreshTrigger={refreshKey}
            />
          )}

          <div className="detail-actions">
            <Link className="btn-ghost" to={opportunityPaths.list(groupId)}>
              Back to opportunities
            </Link>
            <Link className="btn-ghost" to="/my-applications">
              My Applications
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

const OpportunityDetailsPage = () => (
  <ActiveGroupGuard>
    <OpportunityDetailsContent />
  </ActiveGroupGuard>
);

export default OpportunityDetailsPage;

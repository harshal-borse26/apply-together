import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [showEmailComposer, setShowEmailComposer] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [copied, setCopied] = useState(false);
  const [descExpanded, setDescExpanded] = useState(false);
  const [descClamped, setDescClamped] = useState(false);

  const menuRef = useRef(null);
  const descRef = useRef(null);
  const copyTimer = useRef(null);

  useEffect(() => {
    fetchOpportunity(opportunityId);
  }, [opportunityId, fetchOpportunity]);

  useEffect(() => () => window.clearTimeout(copyTimer.current), []);

  // Close the overflow menu on outside click or Escape.
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onPointerDown = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  // Only offer Show more / Show less when the description actually overflows.
  useEffect(() => {
    const el = descRef.current;
    if (!el) return undefined;
    const measure = () => setDescClamped(!descExpanded && el.scrollHeight > el.clientHeight + 4);
    measure();
    let observer;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(measure);
      observer.observe(el);
    }
    return () => observer && observer.disconnect();
  }, [descExpanded, opportunity?.id, opportunity?.description]);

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

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(opportunity.recruiterEmail);
      setCopied(true);
      window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const isEmailType = opportunity.applicationType === 'EMAIL';

  return (
    <div className="auth-shell">
      <article className="opp-doc">
        <nav className="crumbs" aria-label="Breadcrumb">
          <Link className="crumbs__link" to={opportunityPaths.list(groupId)}>
            Opportunities
          </Link>
          <span className="crumbs__sep" aria-hidden="true">›</span>
          <span className="crumbs__current">{opportunity.role}</span>
        </nav>

        <header className="opp-hero">
          <div className="opp-hero__copy">
            <span className="opp-hero__company">{opportunity.company}</span>
            <div className="opp-hero__title-row">
              <h1 className="auth-title opp-hero__title">{opportunity.role}</h1>
              {opportunity.deadline && (
                <span className={`status-badge status-badge--${status}`}>
                  {getDeadlineStatusLabel(status)}
                </span>
              )}
            </div>
          </div>

          {canManage && (
            <div className="opp-hero__actions">
              <Link
                className="btn-ghost"
                to={opportunityPaths.edit(groupId, opportunity.id)}
              >
                Edit
              </Link>
              <div className="action-menu" ref={menuRef}>
                <button
                  type="button"
                  className="action-menu__trigger"
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  aria-label="More actions"
                  title="More actions"
                  onClick={() => setMenuOpen((prev) => !prev)}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <circle cx="12" cy="5" r="2" />
                    <circle cx="12" cy="12" r="2" />
                    <circle cx="12" cy="19" r="2" />
                  </svg>
                </button>
                <div
                  className={`action-menu__panel${menuOpen ? ' action-menu__panel--open' : ''}`}
                  role="menu"
                >
                  <button
                    type="button"
                    role="menuitem"
                    className="action-menu__item action-menu__item--danger"
                    disabled={deleting}
                    onClick={() => {
                      setMenuOpen(false);
                      handleDelete();
                    }}
                  >
                    {deleting ? 'Deleting…' : 'Delete'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </header>

        {actionError && (
          <div className="auth-error" role="alert">
            {actionError}
          </div>
        )}

        <section className="detail-facts" aria-label="Opportunity details">
          <div className="detail-fact">
            <span className="detail-fact__label">Location</span>
            <span className="detail-fact__value">{opportunity.location || 'Not specified'}</span>
          </div>
          <div className="detail-fact">
            <span className="detail-fact__label">Deadline</span>
            <span className="detail-fact__value">
              {opportunity.deadline ? formatDate(opportunity.deadline) : 'No deadline'}
            </span>
          </div>
          <div className="detail-fact">
            <span className="detail-fact__label">Application type</span>
            <span className="detail-fact__value">
              {opportunity.applicationType === 'LINK' ? 'External Link' : 'Email'}
            </span>
          </div>
          <div className="detail-fact">
            <span className="detail-fact__label">Added by</span>
            <span className="detail-fact__value">
              {opportunity.creator?.name || 'Group member'}
              {opportunity.creator?.email && (
                <span className="detail-fact__sub">{opportunity.creator.email}</span>
              )}
            </span>
          </div>
          <div className="detail-fact">
            <span className="detail-fact__label">Added on</span>
            <span className="detail-fact__value">{formatDate(opportunity.createdAt)}</span>
          </div>
        </section>

        {opportunity.description && (
          <section className="detail-block">
            <h2 className="section-title">Description</h2>
            <div
              ref={descRef}
              className={[
                'detail-desc',
                descExpanded ? '' : 'detail-desc--clamped',
                descClamped && !descExpanded ? 'detail-desc--fade' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <p className="detail-desc__text">{opportunity.description}</p>
            </div>
            {(descClamped || descExpanded) && (
              <button
                type="button"
                className="btn-ghost btn-sm detail-desc__toggle"
                aria-expanded={descExpanded}
                onClick={() => setDescExpanded((prev) => !prev)}
              >
                {descExpanded ? 'Show less' : 'Show more'}
              </button>
            )}
          </section>
        )}

        <section className="detail-block detail-block--action">
          <h2 className="section-title">How to apply</h2>

          {!isEmailType ? (
            <div className="apply-row">
              <div className="apply-info">
                <span className="apply-info__label">Application link</span>
                <a
                  className="apply-info__url"
                  href={opportunity.applicationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {opportunity.applicationUrl}
                </a>
                <p className="apply-hint">
                  Opens the company website in a new tab — apply there directly.
                </p>
              </div>
              <a
                className="auth-submit apply-cta"
                href={opportunity.applicationUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Apply on the company website
              </a>
            </div>
          ) : (
            <div className="apply-row">
              <div className="apply-info">
                <span className="apply-info__label">Recruiter contact</span>
                <div className="apply-info__email-row">
                  <a
                    className="apply-info__email"
                    href={`mailto:${opportunity.recruiterEmail}`}
                  >
                    {opportunity.recruiterEmail}
                  </a>
                  <button
                    type="button"
                    className="btn-ghost btn-sm"
                    onClick={handleCopyEmail}
                    aria-label={`Copy recruiter email ${opportunity.recruiterEmail}`}
                  >
                    {copied ? 'Copied ✓' : 'Copy'}
                  </button>
                </div>
                <p className="apply-hint">
                  Opens a Gmail compose window pre-filled for this role — pick your
                  resume, review the message and send. Nothing is sent until you confirm.
                </p>
              </div>
              <button
                type="button"
                className="auth-submit apply-cta"
                id="apply-by-email-btn"
                onClick={() => setShowEmailComposer(true)}
              >
                Apply by Email
              </button>
            </div>
          )}
        </section>

        {isEmailType && showEmailComposer && (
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

        {isEmailType && (
          <SubmissionHistory
            groupId={groupId}
            opportunityId={opportunityId}
            refreshTrigger={refreshKey}
          />
        )}

        <nav className="detail-actions" aria-label="Page navigation">
          <Link className="btn-ghost" to={opportunityPaths.list(groupId)}>
            Back to opportunities
          </Link>
          <Link className="btn-ghost" to="/my-applications">
            My Applications
          </Link>
        </nav>
      </article>
    </div>
  );
};

const OpportunityDetailsPage = () => (
  <ActiveGroupGuard>
    <OpportunityDetailsContent />
  </ActiveGroupGuard>
);

export default OpportunityDetailsPage;

import React, { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import ActiveGroupGuard from '../../components/common/ActiveGroupGuard.jsx';
import SessionLoading from '../../components/common/SessionLoading.jsx';
import OpportunityForm from '../../components/opportunity/OpportunityForm.jsx';
import { useOpportunity } from '../../context/OpportunityContext.jsx';
import { getApiErrorMessage, getApiFieldErrors } from '../../utils/apiError.js';
import {
  emptyOpportunityForm,
  opportunityPaths,
  toOpportunityFormValues,
  toOpportunityPayload,
  validateOpportunityForm,
} from '../../utils/opportunity.utils.js';

const EditOpportunityContent = () => {
  const { groupId, opportunityId } = useParams();
  const navigate = useNavigate();
  const {
    opportunity,
    detailLoading,
    detailError,
    fetchOpportunity,
    updateOpportunity,
    refresh,
    canManageOpportunity,
  } = useOpportunity();

  const [form, setForm] = useState(emptyOpportunityForm);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    setNotFound(false);
    fetchOpportunity(opportunityId).then((data) => {
      if (active && !data) setNotFound(true);
    });
    return () => {
      active = false;
    };
  }, [opportunityId, fetchOpportunity]);

  useEffect(() => {
    if (opportunity) setForm(toOpportunityFormValues(opportunity));
  }, [opportunity]);

  if (detailLoading) return <SessionLoading />;
  if (notFound || (!opportunity && detailError)) {
    return <Navigate to={opportunityPaths.list(groupId)} replace />;
  }
  if (!opportunity) return <SessionLoading />;

  // Editing is limited to the creator or the group owner.
  if (!canManageOpportunity(opportunity)) {
    return (
      <div className="auth-shell">
        <div className="auth-card">
          <h1 className="auth-title">Not allowed</h1>
          <p className="auth-subtitle">
            Only the person who added this opportunity or the group owner can edit it.
          </p>
          <Link className="auth-submit" to={opportunityPaths.detail(groupId, opportunityId)}>
            Back to opportunity
          </Link>
        </div>
      </div>
    );
  }

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    setError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (busy) return;

    const validationErrors = validateOpportunityForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setError('Please fix the highlighted fields.');
      return;
    }

    setBusy(true);
    setError('');
    setFieldErrors({});
    try {
      await updateOpportunity(opportunityId, toOpportunityPayload(form));
      await refresh();
      navigate(opportunityPaths.detail(groupId, opportunityId), { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to update the opportunity.'));
      setFieldErrors(getApiFieldErrors(err));
      setBusy(false);
    }
  };

  return (
    <div className="auth-shell">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link className="crumbs__link" to={opportunityPaths.list(groupId)}>Opportunities</Link>
        <span className="crumbs__sep" aria-hidden="true">›</span>
        <span className="crumbs__current">Edit</span>
      </nav>

      <div className="page-header opp-head">
        <div>
          <h1 className="auth-title">Edit opportunity</h1>
          <p className="auth-subtitle">
            {opportunity.company} · {opportunity.role}
          </p>
        </div>
      </div>

      <div className="opp-layout opp-layout--single">
        <main className="opp-main">
          <h2 className="section-title">Opportunity details</h2>
          <p className="opp-main__sub">Update the details — members see your changes right away.</p>

          {error && (
            <div className="auth-error" role="alert">
              {error}
            </div>
          )}

          <OpportunityForm
            form={form}
            fieldErrors={fieldErrors}
            onChange={handleChange}
            onSubmit={handleSubmit}
            busy={busy}
            submitLabel="Save Changes"
            busyLabel="Saving..."
            footerStart={
              <Link className="formbar-link" to={opportunityPaths.detail(groupId, opportunityId)}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M19 12H5M12 19l-7-7 7-7" />
                </svg>
                Back to opportunity
              </Link>
            }
          />
        </main>
      </div>
    </div>
  );
};

const EditOpportunityPage = () => (
  <ActiveGroupGuard>
    <EditOpportunityContent />
  </ActiveGroupGuard>
);

export default EditOpportunityPage;

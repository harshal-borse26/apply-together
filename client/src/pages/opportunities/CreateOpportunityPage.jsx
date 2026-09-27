import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ActiveGroupGuard from '../../components/common/ActiveGroupGuard.jsx';
import OpportunityForm from '../../components/opportunity/OpportunityForm.jsx';
import { useOpportunity } from '../../context/OpportunityContext.jsx';
import { getApiErrorMessage, getApiFieldErrors } from '../../utils/apiError.js';
import {
  emptyOpportunityForm,
  opportunityPaths,
  toOpportunityPayload,
  validateOpportunityForm,
} from '../../utils/opportunity.utils.js';

const CreateOpportunityContent = () => {
  const { groupId } = useParams();
  const navigate = useNavigate();
  const { createOpportunity, refresh } = useOpportunity();

  const [form, setForm] = useState(emptyOpportunityForm);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleChange = (field, value) => {
    // The entered data is preserved on error; only the edited field's error clears.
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
      await createOpportunity(toOpportunityPayload(form));
      await refresh();
      navigate(opportunityPaths.list(groupId), { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to create the opportunity.'));
      setFieldErrors(getApiFieldErrors(err));
      setBusy(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-card auth-card--wide">
        <h1 className="auth-title">Add Opportunity</h1>
        <p className="auth-subtitle">
          Share an internship or job with your group
        </p>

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
          submitLabel="Create Opportunity"
          busyLabel="Creating..."
        />

        <p className="auth-alt">
          <Link to={opportunityPaths.list(groupId)}>Back to opportunities</Link>
        </p>
      </div>
    </div>
  );
};

const CreateOpportunityPage = () => (
  <ActiveGroupGuard>
    <CreateOpportunityContent />
  </ActiveGroupGuard>
);

export default CreateOpportunityPage;

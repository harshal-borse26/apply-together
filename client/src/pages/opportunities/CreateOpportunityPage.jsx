import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ActiveGroupGuard from '../../components/common/ActiveGroupGuard.jsx';
import OpportunityForm from '../../components/opportunity/OpportunityForm.jsx';
import { useGroup } from '../../context/GroupContext.jsx';
import { useOpportunity } from '../../context/OpportunityContext.jsx';
import { getApiErrorMessage, getApiFieldErrors } from '../../utils/apiError.js';
import {
  APPLICATION_TYPES,
  emptyOpportunityForm,
  extractOpportunityFromText,
  opportunityPaths,
  toOpportunityPayload,
  validateOpportunityForm,
} from '../../utils/opportunity.utils.js';

const FIELD_LABELS = {
  company: 'Company',
  role: 'Role',
  location: 'Location',
  deadline: 'Deadline',
  description: 'Description',
  applicationUrl: 'Application URL',
  recruiterEmail: 'Recruiter email',
};

const WORKS_WITH = [
  'LinkedIn',
  'Company websites',
  'Email',
  'Job boards',
  'Career pages',
  'Other sources',
];

const TIPS = [
  'Paste the complete job description',
  'Include the application link or email',
  'Works with most job portals and career pages',
];

const ArrowLeftIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M19 12H5M12 19l-7-7 7-7" />
  </svg>
);

const SparkleIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" />
    <path d="M19 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" />
  </svg>
);

const UsersIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

const CreateOpportunityContent = () => {
  const { groupId } = useParams();
  const navigate = useNavigate();
  const { group } = useGroup();
  const { createOpportunity, refresh } = useOpportunity();

  const [form, setForm] = useState(emptyOpportunityForm);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [pastedText, setPastedText] = useState('');
  const [autofillNote, setAutofillNote] = useState(null);

  const listPath = opportunityPaths.list(groupId);

  const handleChange = (field, value) => {
    // The entered data is preserved on error; only the edited field's error clears.
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    setError('');
  };

  const handlePasteChange = (event) => {
    setPastedText(event.target.value);
    setAutofillNote(null);
  };

  const handleAutofill = () => {
    const detected = extractOpportunityFromText(pastedText);
    const detectedKeys = Object.keys(detected);

    if (detectedKeys.length === 0) {
      setAutofillNote({
        tone: 'warn',
        text: "Couldn't detect details from that text. Paste the complete posting — or fill in the fields manually.",
      });
      return;
    }

    const next = { ...form };
    const filled = [];
    const kept = [];

    for (const field of ['company', 'role', 'location', 'deadline', 'description']) {
      const value = detected[field];
      if (!value) continue;
      const current = String(next[field] || '').trim();
      if (!current) {
        next[field] = value;
        filled.push(FIELD_LABELS[field]);
      } else if (current !== value) {
        kept.push(FIELD_LABELS[field]);
      }
    }

    // Application route: never override an explicit choice with data for the
    // other route; fill the current route's target, or offer the email route
    // when the paste has no usable link.
    if (next.applicationType === APPLICATION_TYPES.LINK) {
      if (detected.applicationUrl && !String(next.applicationUrl || '').trim()) {
        next.applicationUrl = detected.applicationUrl;
        filled.push(FIELD_LABELS.applicationUrl);
      } else if (
        !next.applicationUrl &&
        detected.recruiterEmail &&
        !String(next.recruiterEmail || '').trim()
      ) {
        next.applicationType = APPLICATION_TYPES.EMAIL;
        next.recruiterEmail = detected.recruiterEmail;
        filled.push(FIELD_LABELS.recruiterEmail);
      }
    } else if (detected.recruiterEmail && !String(next.recruiterEmail || '').trim()) {
      next.recruiterEmail = detected.recruiterEmail;
      filled.push(FIELD_LABELS.recruiterEmail);
    }

    setForm(next);
    setError('');
    setFieldErrors((prev) => {
      const cleared = { ...prev };
      for (const field of Object.keys(cleared)) {
        if (filled.includes(FIELD_LABELS[field])) cleared[field] = undefined;
      }
      return cleared;
    });

    if (filled.length > 0) {
      setAutofillNote({
        tone: 'ok',
        text: `Filled ${filled.join(', ')}. ${kept.length > 0 ? `Kept your existing values for ${kept.join(', ')}. ` : ''}Review every field before sharing.`,
      });
    } else {
      setAutofillNote({
        tone: 'warn',
        text: `Detected ${detectedKeys.map((k) => FIELD_LABELS[k]).join(', ')}, but you already filled those — kept yours.`,
      });
    }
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
      navigate(listPath, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to create the opportunity.'));
      setFieldErrors(getApiFieldErrors(err));
      setBusy(false);
    }
  };

  return (
    <div className="auth-shell">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link className="crumbs__link" to={listPath}>Opportunities</Link>
        <span className="crumbs__sep" aria-hidden="true">›</span>
        <span className="crumbs__current">Add new</span>
      </nav>

      <div className="page-header opp-head">
        <div>
          <h1 className="auth-title">Add opportunity</h1>
          <p className="auth-subtitle">
            Share an internship or job with your group. Paste a posting to fill the details faster.
          </p>
        </div>
        {group && (
          <span className="group-vis">
            <UsersIcon />
            Visible to <strong>{group.name}</strong>
          </span>
        )}
      </div>

      <div className="opp-layout">
        <aside className="opp-rail">
          <section className="rail-card">
            <header className="rail-card__head">
              <span className="rail-card__icon rail-card__icon--brand" aria-hidden="true">✨</span>
              <div>
                <h2 className="rail-card__title">Paste a job posting</h2>
                <p className="rail-card__desc">
                  Copy the full description from LinkedIn, a company website or an email.
                </p>
              </div>
            </header>
            <textarea
              id="job-paste"
              className="auth-input rail-card__paste"
              value={pastedText}
              onChange={handlePasteChange}
              placeholder={'Paste the job description here...\n(e.g. from LinkedIn, company website, or an email)'}
              rows={7}
            />
            {autofillNote && (
              <div className={`autofill-note autofill-note--${autofillNote.tone}`} role="status">
                {autofillNote.text}
              </div>
            )}
            <button
              type="button"
              className="btn-brand rail-card__cta"
              onClick={handleAutofill}
              disabled={!pastedText.trim()}
            >
              <SparkleIcon />
              Autofill details
            </button>
            <p className="rail-hint">You can review and edit every field before sharing.</p>
          </section>

          <section className="rail-card">
            <header className="rail-card__head">
              <span className="rail-card__icon rail-card__icon--amber" aria-hidden="true">💡</span>
              <div>
                <h2 className="rail-card__title">Works with</h2>
                <p className="rail-card__desc">Quickly extract details from popular sources.</p>
              </div>
            </header>
            <div className="chip-row">
              {WORKS_WITH.map((chip) => (
                <span className="chip" key={chip}>{chip}</span>
              ))}
            </div>
          </section>

          <section className="rail-card">
            <header className="rail-card__head">
              <span className="rail-card__icon rail-card__icon--sky" aria-hidden="true">📝</span>
              <div>
                <h2 className="rail-card__title">Tips for better results</h2>
              </div>
            </header>
            <ul className="tip-list">
              {TIPS.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          </section>
        </aside>

        <main className="opp-main">
          <h2 className="section-title">Opportunity details</h2>
          <p className="opp-main__sub">Check the extracted details and complete anything missing.</p>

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
            submitLabel="Create opportunity"
            busyLabel="Creating..."
            footerStart={
              <Link className="formbar-link" to={listPath}>
                <ArrowLeftIcon />
                Back to opportunities
              </Link>
            }
            footerEnd={<Link className="btn-ghost" to={listPath}>Cancel</Link>}
          />
        </main>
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

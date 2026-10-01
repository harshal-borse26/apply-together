import React from 'react';
import { APPLICATION_TYPES } from '../../utils/opportunity.utils.js';

const iconProps = {
  width: 17,
  height: 17,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
};

const BuildingIcon = () => (
  <svg {...iconProps}>
    <path d="M4 21h16M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2" />
  </svg>
);

const BriefcaseIcon = () => (
  <svg {...iconProps}>
    <rect x="3" y="7" width="18" height="13" rx="2" />
    <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18" />
  </svg>
);

const PinIcon = () => (
  <svg {...iconProps}>
    <path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11z" />
    <circle cx="12" cy="10" r="2.5" />
  </svg>
);

const CalendarIcon = () => (
  <svg {...iconProps}>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M8 3v4M16 3v4M3 10h18" />
  </svg>
);

const DocIcon = () => (
  <svg {...iconProps}>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5M9 13h6M9 17h4" />
  </svg>
);

const LinkIcon = () => (
  <svg {...iconProps}>
    <path d="M10 13a5 5 0 0 0 7.07 0l2-2a5 5 0 0 0-7.07-7.07l-1 1" />
    <path d="M14 11a5 5 0 0 0-7.07 0l-2 2a5 5 0 0 0 7.07 7.07l1-1" />
  </svg>
);

const MailIcon = () => (
  <svg {...iconProps}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3 7 9 6 9-6" />
  </svg>
);

const PlusIcon = () => (
  <svg {...iconProps} width={15} height={15} strokeWidth={2.2}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

const DESCRIPTION_MAX = 5000;

/**
 * Shared create/edit form. The parent owns the form state, validation
 * messages and submit handling; this component only renders the inputs.
 */
const OpportunityForm = ({
  form,
  fieldErrors = {},
  onChange,
  onSubmit,
  busy = false,
  submitLabel = 'Save',
  busyLabel = 'Saving...',
  footerStart = null,
  footerEnd = null,
}) => {
  const setField = (field) => (event) => onChange(field, event.target.value);

  const setApplicationType = (event) => onChange('applicationType', event.target.value);

  const descriptionLength = (form.description || '').length;

  return (
    <form onSubmit={onSubmit} noValidate className="opp-form">
      <div className="opp-form__grid">
        <div className="auth-field">
          <label className="auth-label" htmlFor="company">
            Company <span className="required">*</span>
          </label>
          <div className="field-wrap">
            <span className="field-wrap__icon"><BuildingIcon /></span>
            <input
              id="company"
              className="auth-input field-wrap__input"
              type="text"
              name="company"
              autoComplete="organization"
              placeholder="e.g. Google"
              value={form.company}
              onChange={setField('company')}
              maxLength={100}
              aria-invalid={Boolean(fieldErrors.company)}
            />
          </div>
          {fieldErrors.company && <p className="auth-field__error">{fieldErrors.company}</p>}
        </div>

        <div className="auth-field">
          <label className="auth-label" htmlFor="role">
            Role / Position <span className="required">*</span>
          </label>
          <div className="field-wrap">
            <span className="field-wrap__icon"><BriefcaseIcon /></span>
            <input
              id="role"
              className="auth-input field-wrap__input"
              type="text"
              name="role"
              placeholder="e.g. Software Engineering Intern"
              value={form.role}
              onChange={setField('role')}
              maxLength={100}
              aria-invalid={Boolean(fieldErrors.role)}
            />
          </div>
          {fieldErrors.role && <p className="auth-field__error">{fieldErrors.role}</p>}
        </div>

        <div className="auth-field">
          <label className="auth-label" htmlFor="location">
            Location <span className="auth-label__opt">(Optional)</span>
          </label>
          <div className="field-wrap">
            <span className="field-wrap__icon"><PinIcon /></span>
            <input
              id="location"
              className="auth-input field-wrap__input"
              type="text"
              name="location"
              placeholder="e.g. Bengaluru, Karnataka / Remote / Hybrid"
              value={form.location}
              onChange={setField('location')}
              maxLength={200}
              aria-invalid={Boolean(fieldErrors.location)}
            />
          </div>
          {fieldErrors.location && <p className="auth-field__error">{fieldErrors.location}</p>}
        </div>

        <div className="auth-field">
          <label className="auth-label" htmlFor="deadline">
            Application deadline <span className="auth-label__opt">(Optional)</span>
          </label>
          <div className="field-wrap">
            <span className="field-wrap__icon"><CalendarIcon /></span>
            <input
              id="deadline"
              className="auth-input field-wrap__input"
              type="datetime-local"
              name="deadline"
              value={form.deadline}
              onChange={setField('deadline')}
              aria-invalid={Boolean(fieldErrors.deadline)}
            />
          </div>
          {fieldErrors.deadline && <p className="auth-field__error">{fieldErrors.deadline}</p>}
        </div>

        <div className="auth-field opp-form__full">
          <div className="label-row">
            <label className="auth-label" htmlFor="description">
              Description <span className="auth-label__opt">(Optional)</span>
            </label>
            <span
              className={`char-count${descriptionLength > DESCRIPTION_MAX ? ' char-count--over' : ''}`}
            >
              {descriptionLength}/{DESCRIPTION_MAX}
            </span>
          </div>
          <div className="field-wrap field-wrap--area">
            <span className="field-wrap__icon"><DocIcon /></span>
            <textarea
              id="description"
              className="auth-input field-wrap__input"
              name="description"
              placeholder="Responsibilities, requirements, eligibility, and other useful details..."
              value={form.description}
              onChange={setField('description')}
              rows={5}
              maxLength={DESCRIPTION_MAX}
              aria-invalid={Boolean(fieldErrors.description)}
            />
          </div>
          {fieldErrors.description && (
            <p className="auth-field__error">{fieldErrors.description}</p>
          )}
        </div>

        <fieldset className="auth-field opp-form__full apply-type">
          <legend className="auth-label">
            How can members apply? <span className="required">*</span>
          </legend>
          <div className="apply-type__grid">
            <label className="apply-type-card">
              <input
                type="radio"
                name="applicationType"
                value={APPLICATION_TYPES.LINK}
                checked={form.applicationType === APPLICATION_TYPES.LINK}
                onChange={setApplicationType}
              />
              <span className="apply-type-card__icon"><LinkIcon /></span>
              <span className="apply-type-card__body">
                <span className="apply-type-card__title">External link</span>
                <span className="apply-type-card__desc">Apply on the company website</span>
              </span>
            </label>
            <label className="apply-type-card">
              <input
                type="radio"
                name="applicationType"
                value={APPLICATION_TYPES.EMAIL}
                checked={form.applicationType === APPLICATION_TYPES.EMAIL}
                onChange={setApplicationType}
              />
              <span className="apply-type-card__icon"><MailIcon /></span>
              <span className="apply-type-card__body">
                <span className="apply-type-card__title">Email</span>
                <span className="apply-type-card__desc">Contact the recruiter directly</span>
              </span>
            </label>
          </div>
          {fieldErrors.applicationType && (
            <p className="auth-field__error">{fieldErrors.applicationType}</p>
          )}
        </fieldset>

        {form.applicationType === APPLICATION_TYPES.LINK && (
          <div className="auth-field opp-form__full">
            <label className="auth-label" htmlFor="applicationUrl">
              Application URL <span className="required">*</span>
            </label>
            <div className="field-wrap">
              <span className="field-wrap__icon"><LinkIcon /></span>
              <input
                id="applicationUrl"
                className="auth-input field-wrap__input"
                type="url"
                name="applicationUrl"
                autoComplete="url"
                placeholder="https://company.com/careers/apply"
                value={form.applicationUrl}
                onChange={setField('applicationUrl')}
                aria-invalid={Boolean(fieldErrors.applicationUrl)}
              />
            </div>
            {fieldErrors.applicationUrl && (
              <p className="auth-field__error">{fieldErrors.applicationUrl}</p>
            )}
          </div>
        )}

        {form.applicationType === APPLICATION_TYPES.EMAIL && (
          <div className="auth-field opp-form__full">
            <label className="auth-label" htmlFor="recruiterEmail">
              Recruiter email <span className="required">*</span>
            </label>
            <div className="field-wrap">
              <span className="field-wrap__icon"><MailIcon /></span>
              <input
                id="recruiterEmail"
                className="auth-input field-wrap__input"
                type="email"
                name="recruiterEmail"
                autoComplete="email"
                placeholder="recruiter@company.com"
                value={form.recruiterEmail}
                onChange={setField('recruiterEmail')}
                aria-invalid={Boolean(fieldErrors.recruiterEmail)}
              />
            </div>
            {fieldErrors.recruiterEmail && (
              <p className="auth-field__error">{fieldErrors.recruiterEmail}</p>
            )}
          </div>
        )}
      </div>

      <div className="opp-formbar">
        <div className="opp-formbar__start">{footerStart}</div>
        <div className="opp-formbar__actions">
          {footerEnd}
          <button className="btn-brand" type="submit" disabled={busy}>
            {busy ? <span className="btn-spinner" /> : <PlusIcon />}
            {busy ? busyLabel : submitLabel}
          </button>
        </div>
      </div>
    </form>
  );
};

export default OpportunityForm;

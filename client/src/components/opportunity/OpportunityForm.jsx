import React from 'react';
import { APPLICATION_TYPES } from '../../utils/opportunity.utils.js';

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
}) => {
  const setField = (field) => (event) => onChange(field, event.target.value);

  const setApplicationType = (event) => onChange('applicationType', event.target.value);

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="auth-field">
        <label className="auth-label" htmlFor="company">
          Company <span className="required">*</span>
        </label>
        <input
          id="company"
          className="auth-input"
          type="text"
          name="company"
          autoComplete="organization"
          placeholder="Company name"
          value={form.company}
          onChange={setField('company')}
          maxLength={100}
          aria-invalid={Boolean(fieldErrors.company)}
        />
        {fieldErrors.company && <p className="auth-field__error">{fieldErrors.company}</p>}
      </div>

      <div className="auth-field">
        <label className="auth-label" htmlFor="role">
          Role <span className="required">*</span>
        </label>
        <input
          id="role"
          className="auth-input"
          type="text"
          name="role"
          placeholder="e.g. Software Engineering Intern"
          value={form.role}
          onChange={setField('role')}
          maxLength={100}
          aria-invalid={Boolean(fieldErrors.role)}
        />
        {fieldErrors.role && <p className="auth-field__error">{fieldErrors.role}</p>}
      </div>

      <div className="auth-field">
        <label className="auth-label" htmlFor="description">
          Description
        </label>
        <textarea
          id="description"
          className="auth-input"
          name="description"
          placeholder="Describe the opportunity, responsibilities, requirements, etc."
          value={form.description}
          onChange={setField('description')}
          rows={4}
          maxLength={5000}
        />
        {fieldErrors.description && <p className="auth-field__error">{fieldErrors.description}</p>}
      </div>

      <div className="auth-field">
        <label className="auth-label" htmlFor="location">
          Location
        </label>
        <input
          id="location"
          className="auth-input"
          type="text"
          name="location"
          placeholder="City, State / Remote / Hybrid"
          value={form.location}
          onChange={setField('location')}
          maxLength={200}
        />
        {fieldErrors.location && <p className="auth-field__error">{fieldErrors.location}</p>}
      </div>

      <div className="auth-field">
        <label className="auth-label" htmlFor="deadline">
          Application Deadline
        </label>
        <input
          id="deadline"
          className="auth-input"
          type="datetime-local"
          name="deadline"
          value={form.deadline}
          onChange={setField('deadline')}
          aria-invalid={Boolean(fieldErrors.deadline)}
        />
        {fieldErrors.deadline && <p className="auth-field__error">{fieldErrors.deadline}</p>}
      </div>

      <fieldset className="auth-field">
        <legend className="auth-label">
          Application Type <span className="required">*</span>
        </legend>
        <div className="radio-group">
          <label className="radio-label">
            <input
              type="radio"
              name="applicationType"
              value={APPLICATION_TYPES.LINK}
              checked={form.applicationType === APPLICATION_TYPES.LINK}
              onChange={setApplicationType}
            />
            <span>External Link</span>
          </label>
          <label className="radio-label">
            <input
              type="radio"
              name="applicationType"
              value={APPLICATION_TYPES.EMAIL}
              checked={form.applicationType === APPLICATION_TYPES.EMAIL}
              onChange={setApplicationType}
            />
            <span>Email</span>
          </label>
        </div>
        {fieldErrors.applicationType && (
          <p className="auth-field__error">{fieldErrors.applicationType}</p>
        )}
      </fieldset>

      {form.applicationType === APPLICATION_TYPES.LINK && (
        <div className="auth-field">
          <label className="auth-label" htmlFor="applicationUrl">
            Application URL <span className="required">*</span>
          </label>
          <input
            id="applicationUrl"
            className="auth-input"
            type="url"
            name="applicationUrl"
            autoComplete="url"
            placeholder="https://company.com/careers/apply"
            value={form.applicationUrl}
            onChange={setField('applicationUrl')}
            aria-invalid={Boolean(fieldErrors.applicationUrl)}
          />
          {fieldErrors.applicationUrl && (
            <p className="auth-field__error">{fieldErrors.applicationUrl}</p>
          )}
        </div>
      )}

      {form.applicationType === APPLICATION_TYPES.EMAIL && (
        <div className="auth-field">
          <label className="auth-label" htmlFor="recruiterEmail">
            Recruiter Email <span className="required">*</span>
          </label>
          <input
            id="recruiterEmail"
            className="auth-input"
            type="email"
            name="recruiterEmail"
            autoComplete="email"
            placeholder="recruiter@company.com"
            value={form.recruiterEmail}
            onChange={setField('recruiterEmail')}
            aria-invalid={Boolean(fieldErrors.recruiterEmail)}
          />
          {fieldErrors.recruiterEmail && (
            <p className="auth-field__error">{fieldErrors.recruiterEmail}</p>
          )}
        </div>
      )}

      <button className="auth-submit" type="submit" disabled={busy}>
        {busy ? busyLabel : submitLabel}
      </button>
    </form>
  );
};

export default OpportunityForm;

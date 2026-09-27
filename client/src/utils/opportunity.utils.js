// Canonical opportunity routes. Every link and redirect must use these helpers
// so the URL scheme stays consistent across the app.
export const opportunityPaths = {
  list: (groupId) => `/group/${groupId}/opportunities`,
  create: (groupId) => `/group/${groupId}/opportunities/new`,
  detail: (groupId, opportunityId) => `/group/${groupId}/opportunities/${opportunityId}`,
  edit: (groupId, opportunityId) => `/group/${groupId}/opportunities/${opportunityId}/edit`,
};

export const APPLICATION_TYPES = { LINK: 'LINK', EMAIL: 'EMAIL' };

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const CLOSING_SOON_DAYS = 7;

export const getDeadlineStatus = (deadline) => {
  if (!deadline) return 'noDeadline';
  const time = new Date(deadline).getTime();
  if (Number.isNaN(time)) return 'noDeadline';
  if (time <= Date.now()) return 'closed';
  if (time - Date.now() <= CLOSING_SOON_DAYS * ONE_DAY_MS) return 'closingSoon';
  return 'open';
};

export const getDeadlineStatusLabel = (status) => {
  switch (status) {
    case 'closed':
      return 'Closed';
    case 'closingSoon':
      return 'Closing Soon';
    case 'open':
      return 'Open';
    case 'noDeadline':
      return 'No Deadline';
    default:
      return 'Unknown';
  }
};

export const getDeadlineStatusColor = (status) => {
  switch (status) {
    case 'closed':
      return 'var(--error)';
    case 'closingSoon':
      return 'var(--warning)';
    case 'open':
      return 'var(--success)';
    default:
      return 'var(--text-muted)';
  }
};

export const formatDeadline = (deadline) => {
  if (!deadline) return 'No deadline';
  return new Date(deadline).toLocaleDateString();
};

export const formatDate = (date) => {
  if (!date) return '';
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return '';
  return value.toLocaleDateString();
};

/** ISO string -> value for <input type="datetime-local"> in the user's timezone. */
export const toDateTimeLocalValue = (iso) => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

/**
 * <input type="datetime-local"> value -> ISO 8601 with timezone offset.
 * The API requires an offset-aware datetime, and a bare local value
 * ("2026-10-01T12:00") is rejected by the backend.
 */
export const toIsoDeadline = (localValue) => {
  if (!localValue) return '';
  const date = new Date(localValue);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString();
};

const isValidHttpUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Client-side validation mirroring the API rules. Returns a map of
 * field -> message; an empty object means the form is valid.
 */
export const validateOpportunityForm = (form) => {
  const errors = {};
  const company = (form.company || '').trim();
  const role = (form.role || '').trim();
  const description = (form.description || '').trim();
  const location = (form.location || '').trim();
  const applicationUrl = (form.applicationUrl || '').trim();
  const recruiterEmail = (form.recruiterEmail || '').trim();

  if (!company) errors.company = 'Company name is required';
  else if (company.length > 100) errors.company = 'Company name must be at most 100 characters';

  if (!role) errors.role = 'Role title is required';
  else if (role.length > 100) errors.role = 'Role title must be at most 100 characters';

  if (description.length > 5000) {
    errors.description = 'Description must be at most 5000 characters';
  }

  if (location.length > 200) {
    errors.location = 'Location must be at most 200 characters';
  }

  if (form.deadline) {
    const parsed = new Date(form.deadline);
    if (Number.isNaN(parsed.getTime())) {
      errors.deadline = 'Enter a valid deadline';
    } else if (parsed.getTime() <= Date.now()) {
      errors.deadline = 'Deadline must be in the future';
    }
  }

  if (form.applicationType === APPLICATION_TYPES.LINK) {
    if (!applicationUrl) errors.applicationUrl = 'Application URL is required for external link';
    else if (!isValidHttpUrl(applicationUrl)) errors.applicationUrl = 'Please provide a valid URL';
  } else if (form.applicationType === APPLICATION_TYPES.EMAIL) {
    if (!recruiterEmail) errors.recruiterEmail = 'Recruiter email is required for email applications';
    else if (!EMAIL_PATTERN.test(recruiterEmail)) errors.recruiterEmail = 'Please provide a valid email address';
  } else {
    errors.applicationType = 'Select an application type';
  }

  return errors;
};

/** Builds the API payload, converting the local deadline to an offset-aware ISO string. */
export const toOpportunityPayload = (form) => {
  const type = form.applicationType;
  return {
    company: (form.company || '').trim(),
    role: (form.role || '').trim(),
    description: (form.description || '').trim() || undefined,
    location: (form.location || '').trim() || undefined,
    deadline: form.deadline ? toIsoDeadline(form.deadline) : undefined,
    applicationType: type,
    applicationUrl: type === APPLICATION_TYPES.LINK ? (form.applicationUrl || '').trim() : undefined,
    recruiterEmail: type === APPLICATION_TYPES.EMAIL ? (form.recruiterEmail || '').trim() : undefined,
  };
};

export const emptyOpportunityForm = {
  company: '',
  role: '',
  description: '',
  location: '',
  deadline: '',
  applicationType: APPLICATION_TYPES.LINK,
  applicationUrl: '',
  recruiterEmail: '',
};

export const toOpportunityFormValues = (opportunity) => ({
  company: opportunity?.company || '',
  role: opportunity?.role || '',
  description: opportunity?.description || '',
  location: opportunity?.location || '',
  deadline: toDateTimeLocalValue(opportunity?.deadline),
  applicationType: opportunity?.applicationType || APPLICATION_TYPES.LINK,
  applicationUrl: opportunity?.applicationUrl || '',
  recruiterEmail: opportunity?.recruiterEmail || '',
});

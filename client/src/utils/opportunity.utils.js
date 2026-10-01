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

// ---------------------------------------------------------------------------
// Paste-a-posting autofill (pure, client-side heuristics)
// ---------------------------------------------------------------------------

const MONTHS = {
  jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2,
  apr: 3, april: 3, may: 4, jun: 5, june: 5, jul: 6, july: 6,
  aug: 7, august: 7, sep: 8, sept: 8, september: 8, oct: 9, october: 9,
  nov: 10, november: 10, dec: 11, december: 11,
};

const pad2 = (n) => String(n).padStart(2, '0');

/** y/m/d -> 'YYYY-MM-DDTHH:MM' at end of local day; '' when not in the future. */
const endOfDayLocal = (y, m, d) => {
  const date = new Date(y, m, d, 23, 59, 0, 0);
  if (Number.isNaN(date.getTime()) || date.getTime() <= Date.now()) return '';
  return `${date.getFullYear()}-${pad2(m + 1)}-${pad2(d)}T23:59`;
};

const parseDeadlineText = (value) => {
  const v = (value || '').trim().replace(/^(by|before|till|until)\s+/i, '');
  let m;
  // dd-mm-yyyy | dd/mm/yyyy | dd.mm.yyyy (day-first, matching the field format)
  if ((m = v.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/))) {
    const year = m[3].length === 4 ? +m[3] : 2000 + +m[3];
    return endOfDayLocal(year, +m[2] - 1, +m[1]);
  }
  // yyyy-mm-dd
  if ((m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return endOfDayLocal(+m[1], +m[2] - 1, +m[3]);
  // October 31, 2026 | Oct 31st 2026
  if ((m = v.match(/^([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/))) {
    const mo = MONTHS[m[1].toLowerCase()];
    if (mo !== undefined) return endOfDayLocal(+m[3], mo, +m[2]);
  }
  // 31 October 2026 | 31st Oct, 2026
  if ((m = v.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})/))) {
    const mo = MONTHS[m[2].toLowerCase()];
    if (mo !== undefined) return endOfDayLocal(+m[3], mo, +m[1]);
  }
  return '';
};

const ROLE_HINT =
  /(intern|engineer|developer|analyst|designer|consultant|associate|trainee|executive|specialist|graduate|assistant|architect|scientist|manager|recruiter|sales|marketing|accountant|sde|qa\b|devops|full.?stack|front.?end|back.?end|data\b|product|operations|customer|content|financial|mechanical|electrical|civil|technician)/i;

const PLACE_HINT =
  /\b(remote|hybrid|on[- ]?site|onsite|wfh|work from home|bengaluru|bangalore|pune|mumbai|delhi|noida|gurugram|ghaziabad|hyderabad|chennai|kolkata|ahmedabad|jaipur|indore|chandigarh|coimbatore|kochi|lucknow|thane|india|united states|usa|united kingdom|uk|canada|germany|netherlands|singapore|dubai|uae|australia)\b/i;

const COMPANY_BLOCKLIST = new Set([
  'we', 'the', 'this', 'now', 'join', 'apply', 'hiring', 'your', 'our', 'my',
  'job', 'jobs', 'work', 'who', 'what', 'about', 'our', 'are', 'is',
]);

const trimField = (value, max) => value.trim().replace(/\s{2,}/g, ' ').slice(0, max);

/**
 * Heuristic extraction from a pasted job posting. Intentionally conservative:
 * only confidently detected values are returned; the caller merges them into
 * empty fields so the user can review before saving.
 * @returns {{company?: string, role?: string, location?: string, deadline?: string,
 *            description?: string, applicationUrl?: string, recruiterEmail?: string}}
 */
export const extractOpportunityFromText = (rawText) => {
  const text = String(rawText || '').replace(/\r\n/g, '\n').trim();
  if (!text) return {};
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const found = {};

  // 1. Application URL — prefer job/career/apply links over generic ones.
  const urls = (text.match(/https?:\/\/[^\s<>"'()[\]]+/g) || []).map((u) =>
    u.replace(/[.,;:!]+$/, '')
  );
  const scoreUrl = (u) =>
    /linkedin\.com\/jobs|\/jobs\//i.test(u) ? 3 : /\/(careers?|apply|applications|jobs)\b/i.test(u) ? 2 : 0;
  const bestUrl = urls.slice().sort((a, b) => scoreUrl(b) - scoreUrl(a))[0];
  if (bestUrl) found.applicationUrl = bestUrl;

  // 2. Recruiter email — skip image/asset links.
  const emails = (text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || [])
    .map((e) => e.toLowerCase())
    .filter((e) => !/\.(png|jpe?g|gif|svg|webp|avif|bmp)$/.test(e));
  if (emails[0]) found.recruiterEmail = emails[0];

  // 3. Labeled lines: "Company: Google", "Apply by: 31-12-2026", ...
  const LABELS = {
    company: 'company', organization: 'company', employer: 'company',
    role: 'role', position: 'role', 'job title': 'role', title: 'role',
    location: 'location', 'job location': 'location', place: 'location',
    deadline: 'deadline', 'application deadline': 'deadline', 'apply by': 'deadline',
    'apply before': 'deadline', 'last date': 'deadline', 'last date to apply': 'deadline',
    'closing date': 'deadline',
  };
  const LIMITS = { company: 100, role: 100, location: 200 };
  for (const line of lines) {
    const m = line.match(/^([A-Za-z][A-Za-z /-]{0,30}?)\s*[:\-–]\s+(.+)$/);
    if (!m) continue;
    const key = LABELS[m[1].trim().toLowerCase()];
    if (!key) continue;
    const value = m[2].trim();
    if (!value) continue;
    if (key === 'deadline') {
      const deadline = parseDeadlineText(value);
      if (deadline) found.deadline = deadline;
    } else if (!found[key]) {
      found[key] = trimField(value, LIMITS[key]);
    }
  }

  // 4. "Senior Engineer at Google" style lines — one pattern feeds both fields.
  if (!found.company || !found.role) {
    for (const line of lines.slice(0, 12)) {
      const m = line.match(/^(.+?)\s+at\s+([A-Z][\w&'.,-]+(?:\s+[A-Z][\w&'.,-]+){0,3})$/);
      if (!m) continue;
      const left = m[1].trim();
      const right = m[2].trim();
      if (!found.company && !COMPANY_BLOCKLIST.has(right.toLowerCase())) found.company = trimField(right, 100);
      if (!found.role && ROLE_HINT.test(left)) found.role = trimField(left.replace(/^[-•*\d.)\s]+/, ''), 100);
      break;
    }
  }

  // 5. "Google is hiring / Google careers" heading.
  if (!found.company) {
    const m = text.match(/^([A-Z][\w&'.,-]*(?:\s+[A-Z][\w&'.,-]+){0,3})\s+(?:is\s+)?(?:hiring|careers?|jobs?)\b/m);
    if (m && !COMPANY_BLOCKLIST.has(m[1].trim().split(/\s+/)[0].toLowerCase())) {
      found.company = trimField(m[1], 100);
    }
  }

  // 6. Known company-name suffixes: "Acme Technologies", "Globex Pvt Ltd".
  if (!found.company) {
    const m = text.match(
      /\b([A-Z][\w&'.,-]*(?:\s+[A-Z][\w&'.,-]+){0,3})\s+(?:Pvt\.?|Ltd\.?|Limited|Inc\.?|LLC|Technologies|Solutions|Labs|Group|Systems|Enterprises|Consulting|Studios)\b/
    );
    if (m && !COMPANY_BLOCKLIST.has(m[1].trim().split(/\s+/)[0].toLowerCase())) {
      found.company = trimField(m[1], 100);
    }
  }

  // 7. Role fallback — a short title-ish line near the top.
  if (!found.role) {
    const line = lines
      .slice(0, 12)
      .find((l) => ROLE_HINT.test(l) && l.length <= 90 && !/^https?:/i.test(l) && !l.includes('@') && !l.includes(':'));
    if (line) {
      const cleaned = line
        .replace(/^[-•*_\d.)\s]+/, '')
        .split(/\s+[|·•]\s+|\s+[-–—]\s+/)[0]
        .trim();
      if (cleaned) found.role = trimField(cleaned, 100);
    }
  }

  // 8. Location fallback — remote/hybrid or a known city line.
  if (!found.location) {
    const line = lines
      .slice(0, 15)
      .find((l) => PLACE_HINT.test(l) && l.length <= 120 && !/^https?:/i.test(l) && !l.includes('@') && !l.includes(':'));
    if (line) {
      const cleaned = line
        .replace(/^[-•*|·\s]+/, '')
        .split(/\s+[|·]\s+/)[0]
        .replace(/^[A-Za-z]+ · /, '')
        .trim();
      if (cleaned) found.location = trimField(cleaned, 200);
    }
  }

  // 9. Mid-sentence deadline: "Apply before 31 Dec 2026 ...".
  if (!found.deadline) {
    const m = text.match(
      /\b(?:apply by|apply before|last date(?: to apply)?|deadline|closing date|applications? clos(?:e|es)\s+(?:by|on))\b[^A-Za-z0-9]{0,4}([^.\n]{4,40})/i
    );
    if (m) {
      const deadline = parseDeadlineText(m[1]);
      if (deadline) found.deadline = deadline;
    }
  }

  // 10. The posting itself is the description (only when it is substantial).
  if (text.length >= 30) found.description = text.slice(0, 5000);

  return found;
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

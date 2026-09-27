// Application status vocabulary shared by the details page and My Applications.
export const APPLICATION_STATUSES = {
  INTERESTED: 'INTERESTED',
  APPLIED: 'APPLIED',
  SKIPPED: 'SKIPPED',
};

// Display-only state for an active member with no Application record. It is
// never written to the database - the record is only created when the member
// actually sets a status.
export const NOT_APPLIED = 'NOT_APPLIED';

export const APPLICATION_STATUS_OPTIONS = [
  APPLICATION_STATUSES.INTERESTED,
  APPLICATION_STATUSES.APPLIED,
  APPLICATION_STATUSES.SKIPPED,
];

export const applicationPaths = {
  mine: () => '/my-applications',
};

export const getApplicationStatusLabel = (status) => {
  switch (status) {
    case APPLICATION_STATUSES.INTERESTED:
      return 'INTERESTED';
    case APPLICATION_STATUSES.APPLIED:
      return 'APPLIED';
    case APPLICATION_STATUSES.SKIPPED:
      return 'SKIPPED';
    case NOT_APPLIED:
      return 'NOT APPLIED';
    default:
      return 'NOT APPLIED';
  }
};

export const isValidApplicationStatus = (status) =>
  APPLICATION_STATUS_OPTIONS.includes(status);

/**
 * Builds the shared status table: every active member gets a row. Members with
 * a record show their status, everyone else shows NOT APPLIED. Removed members
 * are absent because the caller only passes the active member list, and the API
 * only returns records for active members.
 */
export const buildStatusRows = (members = [], records = []) => {
  const byMember = new Map();
  for (const record of records) {
    const key = String(record.applicantId);
    if (!byMember.has(key)) byMember.set(key, record);
  }

  return members.map((member) => {
    const record = byMember.get(String(member.id)) || null;
    return {
      memberId: String(member.id),
      name: record?.applicantName || member.name,
      email: record?.applicantEmail || member.email,
      status: record?.status || NOT_APPLIED,
      recordedAt: record ? record.updatedAt || record.appliedAt : null,
      hasRecord: Boolean(record),
    };
  });
};

/** The signed-in member's own row, or null when they have not recorded anything. */
export const findOwnRow = (rows = [], userId) =>
  rows.find((row) => userId && row.memberId === String(userId)) || null;

/** Keeps only the selected status; '' means no filter. */
export const filterMyApplications = (applications = [], statusFilter = '') =>
  statusFilter ? applications.filter((app) => app.status === statusFilter) : applications;

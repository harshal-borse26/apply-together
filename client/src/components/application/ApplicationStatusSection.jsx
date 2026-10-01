import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useGroup } from '../../context/GroupContext.jsx';
import { applicationService } from '../../services/application.service.js';
import { getApiErrorMessage } from '../../utils/apiError.js';
import { formatDate } from '../../utils/opportunity.utils.js';
import {
  APPLICATION_STATUS_OPTIONS,
  buildStatusRows,
  findOwnRow,
  getApplicationStatusLabel,
  isValidApplicationStatus,
} from '../../utils/application.utils.js';

/**
 * Shared application status table for one opportunity.
 *
 * Every ACTIVE group member gets a row; members without an Application record
 * show NOT APPLIED without any record being created. The signed-in member can
 * set or change only their own status - the server derives the applicant id from
 * the session, so no id is submitted from here.
 */
const ApplicationStatusSection = ({ groupId, opportunityId }) => {
  const { user } = useAuth();
  const { members } = useGroup();

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await applicationService.getGroupStatuses(groupId, opportunityId);
      setRecords(res.data?.applications || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load application statuses.'));
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, [groupId, opportunityId]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  const rows = useMemo(() => buildStatusRows(members, records), [members, records]);
  const ownRow = findOwnRow(rows, user?.id);
  const ownStatus = ownRow?.hasRecord ? ownRow.status : '';

  const handleSetStatus = async (status) => {
    if (!isValidApplicationStatus(status) || saving || status === ownStatus) return;

    setSaveError('');
    setSaving(true);
    try {
      await applicationService.createStatus(groupId, opportunityId, status);
      // Refresh so every member's view reflects the change.
      await fetchRecords();
    } catch (err) {
      setSaveError(getApiErrorMessage(err, 'Unable to update your application status.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="detail-block application-status" aria-labelledby="application-status-title">
      <div className="application-status__header">
        <div className="application-status__header-copy">
          <h3 className="section-title" id="application-status-title">
            Application status
          </h3>
          <p className="application-status__hint">
            Your status is visible to every active member. You can change your own status at any time.
          </p>
        </div>
      </div>

      <div className="application-status__controls">
        <span className="filter-label" id="own-status-label">Your status</span>
        <div
          className="status-segments"
          role="group"
          aria-labelledby="own-status-label"
        >
          {APPLICATION_STATUS_OPTIONS.map((status) => (
            <button
              key={status}
              type="button"
              className={`status-segment${ownStatus === status ? ' status-segment--active' : ''}`}
              aria-pressed={ownStatus === status}
              disabled={saving || loading}
              onClick={() => handleSetStatus(status)}
            >
              {getApplicationStatusLabel(status)}
            </button>
          ))}
        </div>
        {saving && <span className="application-status__saving">Saving...</span>}
        {!ownRow?.hasRecord && !loading && !error && (
          <span className="application-status__hint application-status__hint--inline">
            You have not recorded a status yet.
          </span>
        )}
        {ownRow?.hasRecord && ownRow.recordedAt && (
          <span className="application-status__hint application-status__hint--inline">
            Last updated {formatDate(ownRow.recordedAt)}
          </span>
        )}
      </div>

      {saveError && (
        <div className="auth-error" role="alert">
          {saveError}
        </div>
      )}

      {loading && (
        <div className="loading-state" role="status">
          <div className="loading-spinner" />
          <p>Loading application statuses...</p>
        </div>
      )}

      {!loading && error && (
        <div className="auth-error" role="alert">
          {error}
          <button type="button" className="btn-ghost btn-sm" onClick={fetchRecords}>
            Try again
          </button>
        </div>
      )}

      {!loading && !error && rows.length === 0 && (
        <div className="empty-state">
          <div className="empty-state__icon" aria-hidden="true">👥</div>
          <h3>No members yet</h3>
          <p>Invite members to see their application statuses here.</p>
        </div>
      )}

      {!loading && !error && rows.length > 0 && (
        <div className="application-status__members">
          <div className="application-status__members-head">
            <h4 className="application-status__members-title">Group members</h4>
            <span className="application-status__count">{rows.length}</span>
          </div>
          <div className="status-table__scroll">
            <table className="status-table">
              <caption className="sr-only">
                Application status of every active group member for this opportunity
              </caption>
              <thead>
                <tr>
                  <th scope="col">Member</th>
                  <th scope="col">Status</th>
                  <th scope="col">Updated</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.memberId}
                    className={row.memberId === String(user?.id) ? 'status-table__row--you' : undefined}
                  >
                    <td>
                      <span className="status-table__name">
                        {row.name}
                        {row.memberId === String(user?.id) && (
                          <span className="member-row__you"> (you)</span>
                        )}
                      </span>
                      <span className="status-table__email">{row.email}</span>
                    </td>
                    <td>
                      <span className={`application-badge application-badge--${row.status.toLowerCase()}`}>
                        {getApplicationStatusLabel(row.status)}
                      </span>
                    </td>
                    <td className="status-table__date">
                      {row.recordedAt ? formatDate(row.recordedAt) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};

export default ApplicationStatusSection;

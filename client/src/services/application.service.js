import api from './api.js';

/**
 * Phase 5 application endpoints.
 *
 * - createStatus: create/update ONLY the signed-in member's status. The server
 *   derives applicantId/submittedBy from the session, so no id is ever sent.
 * - getGroupStatuses: shared status table for one opportunity (active members only).
 * - getMy: the signed-in member's own applications (never another member's).
 */
export const applicationService = {
  createStatus: (groupId, opportunityId, status) =>
    api
      .post(`/groups/${groupId}/opportunities/${opportunityId}/applications`, { status })
      .then((res) => res.data),

  getGroupStatuses: (groupId, opportunityId) =>
    api.get(`/groups/${groupId}/opportunities/${opportunityId}/applications`).then((res) => res.data),

  getMy: () => api.get('/groups/me/applications').then((res) => res.data),

  getSubmissions: (groupId, opportunityId) =>
    api
      .get(`/groups/${groupId}/opportunities/${opportunityId}/applications/submissions`)
      .then((res) => res.data),
};

export default applicationService;

/**
 * Email Application API service – Phase 8
 *
 * All communication with the server-side email application endpoints.
 * Tokens, signed URLs and Cloudinary secrets are never handled here.
 */
import api from './api.js';

let idempotencyCounter = 0;

/** Generate a client-side idempotency key. */
const generateIdempotencyKey = () => {
  idempotencyCounter += 1;
  const random = Math.random().toString(36).slice(2, 15);
  return `${Date.now()}-${idempotencyCounter}-${random}`;
};

export const emailApplicationService = {
  /**
   * Fetch eligible Gmail accounts and resumes for an applicant.
   */
  getEmailOptions: (groupId, opportunityId, applicantId) =>
    api
      .get(
        `/groups/${groupId}/opportunities/${opportunityId}/email-options`,
        { params: { applicantId } }
      )
      .then((res) => res.data),

  /**
   * Send an email application. Generates an idempotency key automatically.
   */
  send: (groupId, opportunityId, payload) => {
    const key = generateIdempotencyKey();
    return api
      .post(
        `/groups/${groupId}/opportunities/${opportunityId}/applications/send`,
        payload,
        { headers: { 'Idempotency-Key': key } }
      )
      .then((res) => res.data);
  },

  /**
   * Fetch submission history for an opportunity.
   */
  getSubmissions: (groupId, opportunityId) =>
    api
      .get(
        `/groups/${groupId}/opportunities/${opportunityId}/applications/submissions`
      )
      .then((res) => res.data),

  /**
   * Fetch saved draft for the current composing user.
   */
  getDraft: (groupId, opportunityId) =>
    api
      .get(`/groups/${groupId}/opportunities/${opportunityId}/draft`)
      .then((res) => res.data),

  /**
   * Save or update draft for the current composing user.
   */
  saveDraft: (groupId, opportunityId, payload) =>
    api
      .put(`/groups/${groupId}/opportunities/${opportunityId}/draft`, payload)
      .then((res) => res.data),

  /**
   * Discard draft and staged attachments.
   */
  deleteDraft: (groupId, opportunityId) =>
    api
      .delete(`/groups/${groupId}/opportunities/${opportunityId}/draft`)
      .then((res) => res.data),

  /**
   * Upload local file attachment for the active draft.
   */
  uploadDraftAttachment: (groupId, opportunityId, file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api
      .post(
        `/groups/${groupId}/opportunities/${opportunityId}/draft/attachments`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      )
      .then((res) => res.data);
  },

  /**
   * Remove a staged draft attachment.
   */
  deleteDraftAttachment: (groupId, opportunityId, publicId) =>
    api
      .delete(
        `/groups/${groupId}/opportunities/${opportunityId}/draft/attachments/${encodeURIComponent(publicId)}`
      )
      .then((res) => res.data),

  /**
   * Disable future open tracking for an application submission.
   */
  disableTracking: (groupId, opportunityId, submissionId) =>
    api
      .patch(
        `/groups/${groupId}/opportunities/${opportunityId}/applications/submissions/${submissionId}/disable-tracking`
      )
      .then((res) => res.data),
};

export default emailApplicationService;

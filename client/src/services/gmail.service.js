/**
 * Gmail API service – Phase 7
 *
 * All communication with the server-side Gmail endpoints.
 * Tokens are NEVER stored in component state, localStorage, or URLs.
 */
import api from './api.js';

export const gmailService = {
  /**
   * Initiates the Gmail OAuth flow.
   * Returns { data: { authUrl } } — the caller navigates to authUrl.
   */
  startOAuth: () => api.post('/gmail/oauth/start'),

  /**
   * Fetches the current user's Gmail connections.
   * Returns { data: { connections: [...] } }
   */
  listConnections: () => api.get('/gmail/connections'),

  /**
   * Sets the specified connection as the user's default Gmail account.
   */
  setDefault: (connectionId) =>
    api.patch(`/gmail/connections/${connectionId}/default`),

  /**
   * Enables or revokes group delegation for a connection.
   * @param {string} connectionId
   * @param {string} groupId
   * @param {boolean} enabled
   * @param {boolean} [allowOpenTracking]
   */
  setDelegation: (connectionId, groupId, enabled, allowOpenTracking) =>
    api.patch(`/gmail/connections/${connectionId}/groups/${groupId}/delegation`, {
      enabled,
      ...(typeof allowOpenTracking === 'boolean' ? { allowOpenTracking } : {}),
    }),

  /**
   * Disconnects a Gmail account.
   * Returns { data: { remoteRevoked: boolean } }
   */
  disconnect: (connectionId) =>
    api.delete(`/gmail/connections/${connectionId}`),
};

export default gmailService;

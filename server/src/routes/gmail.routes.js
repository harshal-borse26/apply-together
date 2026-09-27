/**
 * Gmail API routes – Phase 7
 *
 * All routes except the OAuth callback require authentication.
 * State-changing routes additionally validate same-origin via the controller
 * (assertSameOrigin checks the Origin header).
 *
 * The requireGmailConfig guard returns 503 for all routes when the Google
 * OAuth environment variables or encryption key are not configured.
 */
import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireGmailConfig } from '../middleware/gmailGuard.js';
import {
  startOAuth,
  handleCallback,
  listConnections,
  setDefaultConnection,
  setDelegation,
  disconnectConnection,
} from '../controllers/gmail.controller.js';

const router = Router();

// All routes require Gmail to be configured
router.use(requireGmailConfig);

// OAuth flow
// POST /api/gmail/oauth/start — requires session auth
router.post('/oauth/start', requireAuth, startOAuth);

// GET /api/gmail/oauth/callback — Google redirects here; user must be logged in
// (The callback uses requireAuth so the session cookie must exist)
router.get('/oauth/callback', requireAuth, handleCallback);

// Account management (all require auth)
router.get('/connections', requireAuth, listConnections);
router.patch('/connections/:connectionId/default', requireAuth, setDefaultConnection);
router.patch(
  '/connections/:connectionId/groups/:groupId/delegation',
  requireAuth,
  setDelegation
);
router.delete('/connections/:connectionId', requireAuth, disconnectConnection);

export default router;

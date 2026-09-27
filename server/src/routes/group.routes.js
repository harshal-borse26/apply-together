import { Router } from 'express';
import {
  acceptInvitation,
  createGroup,
  createInvitation,
  getCurrentGroup,
  getInvitations,
  getMembers,
  leaveGroup,
  removeMember,
  revokeInvitation,
} from '../controllers/group.controller.js';
import { getMyApplications } from '../controllers/application.controller.js';
import { requireAuth } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import {
  createGroupSchema,
  createInvitationSchema,
  invitationIdSchema,
  invitationTokenSchema,
  memberIdSchema,
} from '../validators/group.validator.js';

const router = Router();

// Every group route is authenticated; group identity always comes from req.user.
router.use(requireAuth);

router.post('/', validate(createGroupSchema), createGroup);
router.get('/me', getCurrentGroup);
router.get('/me/members', getMembers);
router.post('/leave', leaveGroup);
router.delete('/me/members/:userId', validate(memberIdSchema, 'params'), removeMember);

// Invitation endpoints (invitation-only joining; no permanent group codes)
router.get('/me/invitations', getInvitations);
router.post('/me/invitations', validate(createInvitationSchema), createInvitation);
router.delete('/me/invitations/:id', validate(invitationIdSchema, 'params'), revokeInvitation);

// Invitation acceptance (requires auth to verify email matches)
router.post('/invitations/:token/accept', validate(invitationTokenSchema, 'params'), acceptInvitation);

// My applications - the logged-in member's applications across all groups
router.get('/me/applications', getMyApplications);

export default router;

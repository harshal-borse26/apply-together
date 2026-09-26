import { Router } from 'express';
import {
  createGroup,
  getCurrentGroup,
  getInviteCode,
  getMembers,
  joinGroup,
  leaveGroup,
  removeMember,
} from '../controllers/group.controller.js';
import { requireAuth } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import { createGroupSchema, joinGroupSchema, memberIdSchema } from '../validators/group.validator.js';

const router = Router();

// Every group route is authenticated; group identity always comes from req.user.
router.use(requireAuth);

router.post('/', validate(createGroupSchema), createGroup);
router.post('/join', validate(joinGroupSchema), joinGroup);
router.get('/me', getCurrentGroup);
router.get('/me/members', getMembers);
router.get('/me/invite', getInviteCode);
router.post('/leave', leaveGroup);
router.delete('/me/members/:userId', validate(memberIdSchema, 'params'), removeMember);

export default router;

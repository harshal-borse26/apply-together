import { Router } from 'express';
import { trackEmailOpen } from '../controllers/tracking.controller.js';

const router = Router();

// Public email open tracking pixel endpoint
// Supports both /api/email-tracking/:token and /api/email-tracking/:token.gif
router.get('/:token', trackEmailOpen);

export default router;

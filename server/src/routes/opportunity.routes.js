import { Router } from 'express';
import {
  createOpportunity,
  getOpportunities,
  getOpportunity,
  updateOpportunity,
  deleteOpportunity,
} from '../controllers/opportunity.controller.js';
import {
  createOrUpdateApplication,
  getGroupApplicationStatuses,
} from '../controllers/application.controller.js';
import { requireAuth } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import {
  createOpportunitySchema,
  updateOpportunitySchema,
  collectionParamsSchema,
  itemParamsSchema,
  applicationParamsSchema,
  setApplicationStatusSchema,
  opportunityQuerySchema,
} from '../validators/opportunity.validator.js';

const router = Router({ mergeParams: true });

// All opportunity routes are authenticated. Group identity always comes from the
// :groupId route param, and every param is validated together with its siblings.
router.use(requireAuth);

router.post(
  '/',
  validate(collectionParamsSchema, 'params'),
  validate(createOpportunitySchema),
  createOpportunity
);

router.get(
  '/',
  validate(collectionParamsSchema, 'params'),
  validate(opportunityQuerySchema, 'query'),
  getOpportunities
);

router.get('/:id', validate(itemParamsSchema, 'params'), getOpportunity);

router.patch('/:id', validate(itemParamsSchema, 'params'), validate(updateOpportunitySchema), updateOpportunity);

router.delete('/:id', validate(itemParamsSchema, 'params'), deleteOpportunity);

router.post(
  '/:opportunityId/applications',
  validate(applicationParamsSchema, 'params'),
  validate(setApplicationStatusSchema),
  createOrUpdateApplication
);

router.get(
  '/:opportunityId/applications',
  validate(applicationParamsSchema, 'params'),
  getGroupApplicationStatuses
);

export default router;

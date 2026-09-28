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
import {
  getEmailOptions,
  getDraft,
  saveDraft,
  deleteDraft,
  uploadDraftAttachment,
  deleteDraftAttachment,
  sendEmailApplication,
  getSubmissions,
  disableTracking,
} from '../controllers/emailApplication.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { uploadDraftAttachmentFile } from '../middleware/upload.js';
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
import {
  emailOptionsParamsSchema,
  emailOptionsQuerySchema,
  draftParamsSchema,
  saveDraftBodySchema,
  deleteDraftAttachmentParamsSchema,
  sendEmailParamsSchema,
  sendEmailBodySchema,
  submissionListParamsSchema,
  disableTrackingParamsSchema,
} from '../validators/emailApplication.validator.js';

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

// Phase 8 & Gmail Composer: Email application and draft workflow
router.get(
  '/:opportunityId/email-options',
  validate(emailOptionsParamsSchema, 'params'),
  validate(emailOptionsQuerySchema, 'query'),
  getEmailOptions
);

// Application Drafts
router.get(
  '/:opportunityId/draft',
  validate(draftParamsSchema, 'params'),
  getDraft
);

router.put(
  '/:opportunityId/draft',
  validate(draftParamsSchema, 'params'),
  validate(saveDraftBodySchema),
  saveDraft
);

router.delete(
  '/:opportunityId/draft',
  validate(draftParamsSchema, 'params'),
  deleteDraft
);

router.post(
  '/:opportunityId/draft/attachments',
  validate(draftParamsSchema, 'params'),
  uploadDraftAttachmentFile,
  uploadDraftAttachment
);

router.delete(
  '/:opportunityId/draft/attachments/:publicId',
  validate(deleteDraftAttachmentParamsSchema, 'params'),
  deleteDraftAttachment
);

router.post(
  '/:opportunityId/applications/send',
  validate(sendEmailParamsSchema, 'params'),
  validate(sendEmailBodySchema),
  sendEmailApplication
);

router.get(
  '/:opportunityId/applications/submissions',
  validate(submissionListParamsSchema, 'params'),
  getSubmissions
);

router.patch(
  '/:opportunityId/applications/submissions/:submissionId/disable-tracking',
  validate(disableTrackingParamsSchema, 'params'),
  disableTracking
);

export default router;

import { Router } from 'express';
import {
  createResume,
  listResumes,
  setDefaultResume,
  downloadResume,
  deleteResume,
} from '../controllers/resume.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { uploadResumeFile } from '../middleware/upload.js';
import validate from '../middleware/validate.js';
import { createResumeSchema, resumeIdSchema } from '../validators/resume.validator.js';

const router = Router();

// Resumes are strictly per-user and never group scoped. Every route is
// authenticated and every ownership check uses the session user id.
router.use(requireAuth);

router.post('/', uploadResumeFile, validate(createResumeSchema), createResume);

router.get('/', listResumes);

router.patch('/:id/default', validate(resumeIdSchema, 'params'), setDefaultResume);

router.get('/:id/download', validate(resumeIdSchema, 'params'), downloadResume);

router.delete('/:id', validate(resumeIdSchema, 'params'), deleteResume);

export default router;

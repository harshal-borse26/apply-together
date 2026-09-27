import { z } from 'zod';

export const createOpportunitySchema = z.object({
  company: z
    .string({ error: 'Company name is required' })
    .trim()
    .min(1, 'Company name is required')
    .max(100, 'Company name must be at most 100 characters'),
  role: z
    .string({ error: 'Role title is required' })
    .trim()
    .min(1, 'Role title is required')
    .max(100, 'Role title must be at most 100 characters'),
  description: z
    .string()
    .trim()
    .max(5000, 'Description must be at most 5000 characters')
    .optional()
    .or(z.literal('')),
  location: z
    .string()
    .trim()
    .max(200, 'Location must be at most 200 characters')
    .optional()
    .or(z.literal('')),
  deadline: z
    .string()
    .datetime({ offset: true })
    .optional()
    .or(z.literal(''))
    .transform((val) => (val === '' ? undefined : val))
    .refine(
      (val) => !val || new Date(val) > new Date(),
      'Deadline must be in the future'
    ),
  applicationType: z
    .enum(['LINK', 'EMAIL'], { error: 'Application type must be LINK or EMAIL' }),
  applicationUrl: z
    .string()
    .trim()
    .url('Please provide a valid URL')
    .optional()
    .or(z.literal('')),
  recruiterEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address')
    .optional()
    .or(z.literal('')),
}).superRefine((data, ctx) => {
  if (data.applicationType === 'LINK' && !data.applicationUrl) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Application URL is required for LINK type',
      path: ['applicationUrl'],
    });
  }
  if (data.applicationType === 'EMAIL' && !data.recruiterEmail) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Recruiter email is required for EMAIL type',
      path: ['recruiterEmail'],
    });
  }
});

// NOTE: the LINK/EMAIL cross-field rule is intentionally NOT enforced here.
// A PATCH only carries the changed fields, so the rule is checked against the
// merged document in the controller (see validateApplicationTarget).
export const updateOpportunitySchema = z.object({
  company: z
    .string()
    .trim()
    .min(1, 'Company name is required')
    .max(100, 'Company name must be at most 100 characters')
    .optional(),
  role: z
    .string()
    .trim()
    .min(1, 'Role title is required')
    .max(100, 'Role title must be at most 100 characters')
    .optional(),
  description: z
    .string()
    .trim()
    .max(5000, 'Description must be at most 5000 characters')
    .optional()
    .or(z.literal('')),
  location: z
    .string()
    .trim()
    .max(200, 'Location must be at most 200 characters')
    .optional()
    .or(z.literal('')),
  deadline: z
    .string()
    .datetime({ offset: true })
    .optional()
    .or(z.literal(''))
    .transform((val) => (val === '' ? undefined : val))
    .refine(
      (val) => !val || new Date(val) > new Date(),
      'Deadline must be in the future'
    ),
  applicationType: z.enum(['LINK', 'EMAIL']).optional(),
  applicationUrl: z
    .string()
    .trim()
    .url('Please provide a valid URL')
    .optional()
    .or(z.literal('')),
  recruiterEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address')
    .optional()
    .or(z.literal('')),
});

export const opportunityIdSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid opportunity id'),
});

export const groupIdSchema = z.object({
  groupId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid group id'),
});

const groupIdField = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid group id');
const opportunityIdField = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid opportunity id');

// The route params are validated with a single schema per route. Validating them
// with two separate schemas would drop the sibling param, because the validate
// middleware replaces (rather than merges) the parsed params object.
export const collectionParamsSchema = z.object({
  groupId: groupIdField,
});

export const itemParamsSchema = z.object({
  groupId: groupIdField,
  id: opportunityIdField,
});

// Application sub-routes name the param :opportunityId, so they need their own
// params schema. Reusing itemParamsSchema would fail because there is no :id.
export const applicationParamsSchema = z.object({
  groupId: groupIdField,
  opportunityId: opportunityIdField,
});

// Only the status is writable. applicantId/submittedBy are always taken from the
// session, and are stripped from the request so they cannot be spoofed.
export const setApplicationStatusSchema = z.object({
  status: z.enum(['INTERESTED', 'APPLIED', 'SKIPPED'], {
    error: 'Status must be INTERESTED, APPLIED or SKIPPED',
  }),
});

// An empty string means "no filter" (the API treats blank query values as absent),
// so the "All ..." options the UI sends must not be rejected.
export const opportunityQuerySchema = z.object({
  sort: z.enum(['newest', 'oldest', 'deadline', 'deadlineLatest']).optional().default('newest'),
  search: z.string().trim().max(100).optional().or(z.literal('')),
  applicationType: z.enum(['LINK', 'EMAIL']).optional().or(z.literal('')),
  deadlineStatus: z.enum(['noDeadline', 'open', 'closingSoon', 'closed']).optional().or(z.literal('')),
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(50).optional().default(20),
});
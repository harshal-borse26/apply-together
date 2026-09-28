/**
 * Zod validators for Phase 8 email application and draft endpoints.
 */
import { z } from 'zod';

const objectIdField = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');

// CRLF / header-injection guard: reject any value containing CR or LF.
const noHeaderInjection = (value) => !/[\r\n]/.test(value);

const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .email('Please provide a valid email address')
  .max(254, 'Email address is too long')
  .refine(noHeaderInjection, 'Email address contains invalid characters');

/**
 * GET /api/groups/:groupId/opportunities/:opportunityId/email-options
 * Query: ?applicantId=...
 */
export const emailOptionsParamsSchema = z.object({
  groupId: objectIdField,
  opportunityId: objectIdField,
});

export const emailOptionsQuerySchema = z.object({
  applicantId: objectIdField,
});

/**
 * Draft parameters:
 * GET/PUT/DELETE /api/groups/:groupId/opportunities/:opportunityId/draft
 */
export const draftParamsSchema = z.object({
  groupId: objectIdField,
  opportunityId: objectIdField,
});

export const saveDraftBodySchema = z.object({
  applicantId: objectIdField.optional(),
  gmailConnectionId: objectIdField.optional().nullable(),
  resumeId: objectIdField.optional().nullable(),
  to: z.array(emailField).optional().default([]),
  cc: z.array(emailField).optional().default([]),
  bcc: z.array(emailField).optional().default([]),
  subject: z
    .string()
    .max(500, 'Subject must be at most 500 characters')
    .refine(noHeaderInjection, 'Subject contains invalid characters')
    .optional()
    .default(''),
  bodyHtml: z.string().max(50000, 'HTML body too long').optional().default(''),
  bodyText: z.string().max(20000, 'Plain text body too long').optional().default(''),
  trackingEnabled: z.boolean().optional().default(false),
});

export const deleteDraftAttachmentParamsSchema = z.object({
  groupId: objectIdField,
  opportunityId: objectIdField,
  publicId: z.string().min(1, 'Public ID is required'),
});

/**
 * POST /api/groups/:groupId/opportunities/:opportunityId/applications/send
 */
export const sendEmailParamsSchema = z.object({
  groupId: objectIdField,
  opportunityId: objectIdField,
});

export const sendEmailBodySchema = z
  .object({
    applicantId: objectIdField,
    gmailConnectionId: objectIdField,
    resumeId: objectIdField.optional().nullable(),
    recipientEmail: emailField.optional(),
    to: z.array(emailField).optional(),
    cc: z.array(emailField).optional().default([]),
    bcc: z.array(emailField).optional().default([]),
    subject: z
      .string()
      .trim()
      .min(1, 'Subject is required')
      .max(500, 'Subject must be at most 500 characters')
      .refine(noHeaderInjection, 'Subject contains invalid characters'),
    text: z.string().max(10000, 'Message must be at most 10,000 characters').optional(),
    html: z.string().max(50000, 'HTML message must be at most 50,000 characters').optional(),
    stagedAttachmentIds: z.array(z.string()).optional().default([]),
    trackingEnabled: z.boolean().optional().default(false),
  })
  .refine(
    (data) => Boolean(data.recipientEmail || (data.to && data.to.length > 0)),
    {
      message: 'At least one recipient email address is required',
      path: ['recipientEmail'],
    }
  )
  .refine(
    (data) =>
      Boolean(
        (data.text && data.text.trim().length > 0) ||
          (data.html && data.html.trim().length > 0)
      ),
    {
      message: 'Message body is required',
      path: ['text'],
    }
  );

/**
 * GET /api/groups/:groupId/opportunities/:opportunityId/applications/submissions
 */
export const submissionListParamsSchema = z.object({
  groupId: objectIdField,
  opportunityId: objectIdField,
});

/**
 * PATCH /api/groups/:groupId/opportunities/:opportunityId/applications/submissions/:submissionId/disable-tracking
 */
export const disableTrackingParamsSchema = z.object({
  groupId: objectIdField,
  opportunityId: objectIdField,
  submissionId: objectIdField,
});

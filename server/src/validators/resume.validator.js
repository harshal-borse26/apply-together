import { z } from 'zod';

const resumeIdField = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid resume id');

// Route params get their own schema so no sibling param is dropped by the
// validate middleware, which replaces (rather than merges) the parsed object.
export const resumeIdSchema = z.object({
  id: resumeIdField,
});

// The file itself arrives through multipart, so only the optional label is
// validated here. An empty label means "fall back to the file name".
export const createResumeSchema = z.object({
  label: z
    .string()
    .trim()
    .max(80, 'Label must be at most 80 characters')
    .optional()
    .or(z.literal('')),
});

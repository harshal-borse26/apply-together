import { z } from 'zod';

export const createGroupSchema = z.object({
  name: z
    .string({ error: 'Group name is required' })
    .trim()
    .min(2, 'Group name must be at least 2 characters')
    .max(60, 'Group name must be at most 60 characters'),
});

export const createInvitationSchema = z.object({
  email: z
    .string({ error: 'Email is required' })
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address'),
});

export const memberIdSchema = z.object({
  userId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid member id'),
});

export const invitationIdSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid invitation id'),
});

export const invitationTokenSchema = z.object({
  token: z.string().min(1, 'Invitation token is required'),
});
import { z } from 'zod';
import { INVITE_CODE_PATTERN } from '../utils/inviteCode.js';

export const createGroupSchema = z.object({
  name: z
    .string({ error: 'Group name is required' })
    .trim()
    .min(2, 'Group name must be at least 2 characters')
    .max(60, 'Group name must be at most 60 characters'),
});

export const joinGroupSchema = z.object({
  inviteCode: z
    .string({ error: 'Invite code is required' })
    .trim()
    .toUpperCase()
    .regex(INVITE_CODE_PATTERN, 'Invalid invite code format'),
});

export const memberIdSchema = z.object({
  userId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid member id'),
});

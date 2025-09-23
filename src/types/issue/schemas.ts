/**
 * @fileoverview Zod validation schemas for Bitbucket issue operations.
 */

import { z } from 'zod';
import { RepositoryBaseSchema } from '../common.js';
import type { Issue, IssueComment } from './types.js';

export const IssueStateSchema = z.enum(['new', 'open', 'resolved', 'on hold', 'invalid', 'duplicate', 'wontfix', 'closed']);
export const IssueKindSchema = z.enum(['bug', 'enhancement', 'proposal', 'task']);
export const IssuePrioritySchema = z.enum(['trivial', 'minor', 'major', 'critical', 'blocker']);

export const ContentSchema = z.object({
  raw: z.string(),
  markup: z.string().default('markdown'),
  html: z.string().optional(),
});

export const UserSchema = z.object({
  display_name: z.string(),
  uuid: z.string(),
  account_id: z.string(),
  nickname: z.string(),
  type: z.literal('user'),
  links: z.object({
    self: z.object({ href: z.string() }),
    avatar: z.object({ href: z.string() }),
    html: z.object({ href: z.string() }),
  }).optional(),
});

export const IssueInputSchema = RepositoryBaseSchema.extend({
  issue_id: z.number().int().positive('Issue ID must be a positive integer'),
});

export const CreateIssueInputSchema = RepositoryBaseSchema.extend({
  title: z.string().min(1, 'Title is required').max(255, 'Title too long'),
  content: z.string().optional(),
  kind: IssueKindSchema.default('task'),
  priority: IssuePrioritySchema.default('minor'),
  component: z.string().optional(),
  milestone: z.string().optional(),
  version: z.string().optional(),
  assignee: z.string().optional(),
});

export const ListIssuesInputSchema = RepositoryBaseSchema.extend({
  state: IssueStateSchema.optional(),
  kind: IssueKindSchema.optional(),
  priority: IssuePrioritySchema.optional(),
  component: z.string().optional(),
  milestone: z.string().optional(),
  version: z.string().optional(),
  assignee: z.string().optional(),
  reporter: z.string().optional(),
  sort: z.enum(['created_on', 'updated_on', 'priority', 'votes']).optional(),
  limit: z.number().int().min(1).max(100).default(50),
});
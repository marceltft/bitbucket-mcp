/**
 * @fileoverview Zod validation schemas for Bitbucket pull request operations.
 */

import { z } from 'zod';
import { RepositoryBaseSchema } from '../common.js';
import type { PullRequest, Comment } from './types.js';

export const PullRequestSchema = z.object({
  id: z.number(),
  title: z.string(),
  description: z.string().optional(),
  state: z.enum(['OPEN', 'MERGED', 'DECLINED', 'SUPERSEDED']),
  author: z.object({
    display_name: z.string(),
    uuid: z.string(),
  }),
  source: z.object({
    branch: z.object({
      name: z.string(),
    }),
    repository: z.object({
      name: z.string(),
    }),
  }),
  destination: z.object({
    branch: z.object({
      name: z.string(),
    }),
    repository: z.object({
      name: z.string(),
    }),
  }),
  created_on: z.string(),
  updated_on: z.string(),
  links: z.object({
    html: z.object({
      href: z.string(),
    }),
  }),
}) satisfies z.ZodType<PullRequest>;

export const CommentSchema = z.object({
  id: z.number(),
  content: z.object({
    raw: z.string(),
  }),
  user: z.object({
    display_name: z.string(),
  }),
  created_on: z.string(),
  updated_on: z.string(),
}) satisfies z.ZodType<Comment>;

export const PullRequestInputSchema = RepositoryBaseSchema.extend({
  pull_request_id: z.number().int().positive('Pull request ID must be a positive integer'),
});

export const CreatePullRequestInputSchema = RepositoryBaseSchema.extend({
  title: z.string().min(1, 'Title is required').max(200, 'Title too long'),
  description: z.string().optional(),
  source_branch: z.string().min(1, 'Source branch is required').max(100, 'Source branch name too long'),
  destination_branch: z.string().min(1, 'Destination branch is required').max(100, 'Destination branch name too long'),
  close_source_branch: z.boolean().optional().default(false),
});

export const ListPullRequestsInputSchema = RepositoryBaseSchema.extend({
  state: z.enum(['OPEN', 'MERGED', 'DECLINED', 'SUPERSEDED']).optional(),
});

export const CommentInputSchema = RepositoryBaseSchema.extend({
  pull_request_id: z.number().int().positive('Pull request ID must be a positive integer'),
  content: z.string().min(1, 'Comment content is required').max(5000, 'Comment too long'),
});
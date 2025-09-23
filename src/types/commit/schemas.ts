/**
 * @fileoverview Zod validation schemas for Bitbucket commit operations.
 */

import { z } from 'zod';
import { RepositoryBaseSchema, ValidationPatterns } from '../common.js';
import type { Commit, CommitDiff } from './types.js';

export const CommitSchema = z.object({
  hash: z.string(),
  date: z.string(),
  message: z.string(),
  author: z.object({
    raw: z.string(),
    user: z.object({
      display_name: z.string(),
      uuid: z.string(),
      links: z.object({
        avatar: z.object({
          href: z.string(),
        }),
      }),
    }).optional(),
  }),
  parents: z.array(z.object({
    hash: z.string(),
    links: z.object({
      self: z.object({
        href: z.string(),
      }),
    }),
  })),
  repository: z.object({
    name: z.string(),
    full_name: z.string(),
    uuid: z.string(),
  }),
  links: z.object({
    self: z.object({
      href: z.string(),
    }),
    html: z.object({
      href: z.string(),
    }),
    diff: z.object({
      href: z.string(),
    }),
    patch: z.object({
      href: z.string(),
    }),
  }),
  summary: z.object({
    raw: z.string(),
    markup: z.string(),
    html: z.string(),
    type: z.string(),
  }).optional(),
}) satisfies z.ZodType<Commit>;

export const CommitDiffSchema = z.object({
  values: z.array(z.object({
    type: z.enum(['add', 'modify', 'delete', 'rename']),
    old: z.object({
      path: z.string(),
      type: z.enum(['commit_file', 'commit_directory']),
      links: z.object({
        self: z.object({
          href: z.string(),
        }),
      }),
    }).optional(),
    new: z.object({
      path: z.string(),
      type: z.enum(['commit_file', 'commit_directory']),
      links: z.object({
        self: z.object({
          href: z.string(),
        }),
      }),
    }).optional(),
    diff: z.string().optional(),
  })),
  page: z.number().optional(),
  pagelen: z.number().optional(),
  size: z.number().optional(),
  next: z.string().optional(),
}) satisfies z.ZodType<CommitDiff>;

export const CommitInputSchema = RepositoryBaseSchema.extend({
  commit_hash: z.string().min(1, 'Commit hash is required').regex(ValidationPatterns.commitHash, 'Invalid commit hash format'),
});

export const ListCommitsInputSchema = RepositoryBaseSchema.extend({
  branch: z.string().optional(),
  include: z.string().optional(),
  exclude: z.string().optional(),
});
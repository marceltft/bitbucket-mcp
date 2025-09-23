/**
 * @fileoverview Zod validation schemas for Bitbucket branch operations.
 *
 * @author Bitbucket MCP Team
 */

import { z } from 'zod';
import { RepositoryBaseSchema } from '../common.js';
import type { Branch, BranchingModel, BranchPermissions, DefaultReviewers } from './types.js';

// =============================================================================
// RESPONSE SCHEMAS
// =============================================================================

/**
 * Schema for Bitbucket branch API responses.
 * Defines the structure of branch data returned by the API.
 */
export const BranchSchema = z.object({
  /** Branch name */
  name: z.string(),
  /** Target commit information */
  target: z.object({
    /** Commit hash */
    hash: z.string(),
    /** Commit date (ISO string) */
    date: z.string(),
    /** Commit author information */
    author: z.object({
      user: z.object({
        display_name: z.string(),
        uuid: z.string(),
      }).optional(),
    }),
    /** Commit message */
    message: z.string(),
  }),
  /** Related links for the branch */
  links: z.object({
    commits: z.object({
      href: z.string(),
    }),
    html: z.object({
      href: z.string(),
    }),
  }),
}) satisfies z.ZodType<Branch>;

/**
 * Schema for Bitbucket branching model API responses.
 * Defines the structure of branching model configuration data returned by the API.
 */
export const BranchingModelSchema = z.object({
  /** Type of branching model (GitFlow, GitHub Flow, etc.) */
  type: z.enum(['git_flow', 'github_flow', 'custom']).optional(),
  /** Development branch configuration */
  development: z.object({
    /** Development branch name */
    name: z.string(),
    /** Whether this branch uses the main branch */
    use_mainbranch: z.boolean(),
  }).optional(),
  /** Production/main branch configuration */
  production: z.object({
    /** Production branch name */
    name: z.string(),
    /** Whether this branch uses the main branch */
    use_mainbranch: z.boolean(),
  }).optional(),
  /** Branch type configurations */
  branch_types: z.array(z.object({
    /** Branch type kind (feature, bugfix, release, hotfix, etc.) */
    kind: z.enum(['feature', 'bugfix', 'release', 'hotfix', 'custom']),
    /** Branch naming prefix */
    prefix: z.string(),
    /** Whether branches of this type are enabled */
    enabled: z.boolean(),
  })).optional(),
  /** Related links */
  links: z.object({
    self: z.object({
      href: z.string(),
    }),
  }).optional(),
}) satisfies z.ZodType<BranchingModel>;

/**
 * Schema for Bitbucket branch restrictions/permissions API responses.
 * Defines the structure of branch protection rules and merge restrictions.
 */
export const BranchPermissionsSchema = z.object({
  /** Array of branch restrictions */
  values: z.array(z.object({
    /** Unique restriction ID */
    id: z.number(),
    /** Restriction type */
    kind: z.enum(['push', 'force', 'delete', 'restrict_merges', 'enforce_merge_checks']),
    /** Branch name pattern this restriction applies to */
    pattern: z.string(),
    /** Users affected by this restriction */
    users: z.array(z.object({
      display_name: z.string(),
      uuid: z.string(),
    })).optional(),
    /** Groups affected by this restriction */
    groups: z.array(z.object({
      name: z.string(),
      slug: z.string(),
    })).optional(),
    /** Restriction value/configuration */
    value: z.union([z.string(), z.number(), z.boolean()]).optional(),
    /** Related links */
    links: z.object({
      self: z.object({
        href: z.string(),
      }),
    }).optional(),
  })),
  /** Pagination information */
  page: z.number().optional(),
  pagelen: z.number().optional(),
  size: z.number().optional(),
  next: z.string().optional(),
}) satisfies z.ZodType<BranchPermissions>;

/**
 * Schema for Bitbucket default reviewers API responses.
 * Defines the structure of automatic reviewer assignment configuration.
 */
export const DefaultReviewersSchema = z.object({
  /** Array of default reviewer configurations */
  values: z.array(z.object({
    /** Default reviewer user information */
    user: z.object({
      display_name: z.string(),
      uuid: z.string(),
      account_id: z.string(),
      links: z.object({
        avatar: z.object({
          href: z.string(),
        }),
        html: z.object({
          href: z.string(),
        }),
      }),
    }),
    /** Branch name pattern this reviewer applies to */
    pattern: z.string().optional(),
    /** Repository information */
    repository: z.object({
      name: z.string(),
      full_name: z.string(),
      uuid: z.string(),
    }).optional(),
  })),
  /** Pagination information */
  page: z.number().optional(),
  pagelen: z.number().optional(),
  size: z.number().optional(),
  next: z.string().optional(),
}) satisfies z.ZodType<DefaultReviewers>;

// =============================================================================
// INPUT VALIDATION SCHEMAS
// =============================================================================

/**
 * Schema for branch-related tool parameters.
 * Validates workspace, repository, and branch name formats.
 */
export const BranchInputSchema = RepositoryBaseSchema.extend({
  branch_name: z.string().min(1, 'Branch name is required').max(100, 'Branch name too long'),
});

/**
 * Schema for creating new branches.
 * Validates branch creation parameters including target commit reference.
 */
export const CreateBranchInputSchema = RepositoryBaseSchema.extend({
  name: z.string().min(1, 'Branch name is required').max(100, 'Branch name too long'),
  target: z.object({
    hash: z.string().min(1, 'Target hash is required'),
  }),
});

// =============================================================================
// TYPE GUARDS
// =============================================================================

/**
 * Type guard to check if input matches branch input schema.
 */
export function isBranchInput(input: unknown): input is z.infer<typeof BranchInputSchema> {
  return BranchInputSchema.safeParse(input).success;
}
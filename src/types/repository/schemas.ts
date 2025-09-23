/**
 * @fileoverview Zod validation schemas for Bitbucket repository operations.
 *
 * @author Bitbucket MCP Team
 */

import { z } from 'zod';
import { RepositoryBaseSchema } from '../common.js';
import type { Repository } from './types.js';

// =============================================================================
// RESPONSE SCHEMAS
// =============================================================================

/**
 * Schema for Bitbucket repository API responses.
 * Defines the structure of repository data returned by the API.
 */
export const RepositorySchema = z.object({
  /** Unique UUID identifier for the repository */
  uuid: z.string(),
  /** Repository name */
  name: z.string(),
  /** Full repository name including workspace */
  full_name: z.string(),
  /** Optional repository description */
  description: z.string().optional(),
  /** Whether the repository is private */
  is_private: z.boolean(),
  /** Repository fork policy */
  fork_policy: z.enum(['allow_forks', 'no_public_forks', 'no_forks']),
  /** Creation timestamp (ISO string) */
  created_on: z.string(),
  /** Last update timestamp (ISO string) */
  updated_on: z.string(),
  /** Repository size in bytes */
  size: z.number(),
  /** Primary programming language (optional) */
  language: z.string().optional(),
  /** Whether issues are enabled */
  has_issues: z.boolean(),
  /** Whether wiki is enabled */
  has_wiki: z.boolean(),
  /** Main branch information (optional) */
  mainbranch: z.object({
    name: z.string(),
  }).optional(),
  /** Repository owner information */
  owner: z.object({
    display_name: z.string(),
    uuid: z.string(),
  }),
  /** Workspace information */
  workspace: z.object({
    name: z.string(),
    slug: z.string(),
  }),
  /** Related links for the repository */
  links: z.object({
    html: z.object({
      href: z.string(),
    }),
    clone: z.array(z.object({
      name: z.string(),
      href: z.string(),
    })),
  }),
}) satisfies z.ZodType<Repository>;

// =============================================================================
// INPUT VALIDATION SCHEMAS
// =============================================================================

/**
 * Schema for repository-related tool parameters.
 * Validates workspace and repository slug formats.
 */
export const RepositoryInputSchema = RepositoryBaseSchema;

/**
 * Schema for creating new repositories.
 * Validates repository creation parameters including privacy and fork policies.
 */
export const CreateRepositoryInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  name: z.string().min(1, 'Repository name is required').max(100, 'Repository name too long').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository name format'),
  description: z.string().optional(),
  is_private: z.boolean().optional().default(true),
  fork_policy: z.enum(['allow_forks', 'no_public_forks', 'no_forks']).optional().default('allow_forks'),
});

/**
 * Schema for updating existing repositories.
 * Validates repository update parameters allowing modification of key repository settings.
 */
export const UpdateRepositoryInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  name: z.string().min(1, 'Repository name is required').max(100, 'Repository name too long').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository name format').optional(),
  description: z.string().optional(),
  is_private: z.boolean().optional(),
  fork_policy: z.enum(['allow_forks', 'no_public_forks', 'no_forks']).optional(),
  website: z.string().url('Invalid website URL').optional().nullable(),
  language: z.string().optional(),
  has_issues: z.boolean().optional(),
  has_wiki: z.boolean().optional(),
});

// =============================================================================
// TYPE GUARDS
// =============================================================================

// Note: isRepositoryInput is exported from common.ts to avoid conflicts
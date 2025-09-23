/**
 * @fileoverview Zod validation schemas for Bitbucket repository operations.
 *
 * This module provides comprehensive validation schemas for repository-related
 * operations using Zod for runtime type checking and validation. These schemas
 * ensure that data conforms to Bitbucket API v2.0 specifications and provide
 * type-safe validation for MCP tool inputs and API responses.
 *
 * Key features:
 * - Runtime validation of repository API responses
 * - Input parameter validation for repository management tools
 * - Create and update operation schemas with appropriate constraints
 * - Type-safe schema definitions that match TypeScript interfaces
 * - Comprehensive error reporting for validation failures
 */

import { z } from 'zod';
import { RepositoryBaseSchema } from '../common.js';
import type { Repository } from './types.js';

// =============================================================================
// RESPONSE SCHEMAS
// =============================================================================

/**
 * Zod schema for validating Bitbucket repository API responses.
 *
 * This schema validates the complete structure of repository objects returned by
 * Bitbucket's REST API v2.0. It ensures that all required fields are present
 * and correctly typed, while allowing optional fields to be undefined.
 *
 * The schema uses `satisfies z.ZodType<Repository>` to guarantee that the
 * validation schema matches the TypeScript interface exactly, preventing
 * drift between runtime validation and compile-time types.
 *
 * @example
 * ```typescript
 * const apiResponse = await fetch('/2.0/repositories/gohcl/bitbucket-mcp');
 * const rawData = await apiResponse.json();
 * const repository = RepositorySchema.parse(rawData);
 * ```
 */
export const RepositorySchema = z.object({
  /**
   * Unique UUID identifier for the repository.
   * Must be a non-empty string in UUID format.
   */
  uuid: z.string().min(1, 'Repository UUID is required'),

  /**
   * Repository name within the workspace.
   * Must be a non-empty string following repository naming conventions.
   */
  name: z.string().min(1, 'Repository name is required')
    .max(100, 'Repository name too long')
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository name format'),

  /**
   * Full repository name including workspace prefix.
   * Format: workspace-slug/repository-name
   */
  full_name: z.string().min(1, 'Full repository name is required')
    .regex(/^[a-zA-Z0-9_-]+\/[a-zA-Z0-9_.-]+$/, 'Invalid full repository name format'),

  /**
   * Optional repository description.
   * Can contain markdown and should provide context about the repository.
   */
  description: z.string().max(1000, 'Description too long').optional(),

  /**
   * Privacy flag indicating repository visibility.
   * Boolean value determining if repository is publicly accessible.
   */
  is_private: z.boolean(),

  /**
   * Repository fork policy controlling how the repository can be forked.
   * Must be one of the predefined Bitbucket fork policy values.
   */
  fork_policy: z.enum(['allow_forks', 'no_public_forks', 'no_forks']),

  /**
   * ISO 8601 timestamp of repository creation.
   * Must be a valid ISO string format (YYYY-MM-DDTHH:mm:ss.sssZ).
   */
  created_on: z.string().datetime('Invalid creation timestamp format'),

  /**
   * ISO 8601 timestamp of last repository modification.
   * Must be a valid ISO string format (YYYY-MM-DDTHH:mm:ss.sssZ).
   */
  updated_on: z.string().datetime('Invalid update timestamp format'),

  /**
   * Repository size in bytes.
   * Must be a non-negative integer representing total storage usage.
   */
  size: z.number().int().min(0, 'Repository size cannot be negative'),

  /**
   * Primary programming language detected in the repository.
   * Optional string identifying the predominant language used.
   */
  language: z.string().optional(),

  /**
   * Flag indicating whether issue tracking is enabled.
   * Boolean value controlling availability of issue features.
   */
  has_issues: z.boolean(),

  /**
   * Flag indicating whether wiki functionality is enabled.
   * Boolean value controlling availability of wiki features.
   */
  has_wiki: z.boolean(),

  /**
   * Information about the repository's main/default branch.
   * Optional object containing main branch details, undefined for empty repos.
   */
  mainbranch: z.object({
    /** Name of the main branch following git branch naming conventions */
    name: z.string().min(1, 'Main branch name is required')
      .regex(/^[a-zA-Z0-9][a-zA-Z0-9._/-]*[a-zA-Z0-9]$|^[a-zA-Z0-9]$/, 'Invalid branch name format'),
  }).optional(),

  /**
   * Repository owner information.
   * Contains details about the user or entity that owns the repository.
   */
  owner: z.object({
    /** Human-readable display name of the owner */
    display_name: z.string().min(1, 'Owner display name is required'),
    /** Unique UUID identifier for the owner */
    uuid: z.string().min(1, 'Owner UUID is required'),
  }),

  /**
   * Workspace information containing the repository.
   * Every repository belongs to exactly one workspace.
   */
  workspace: z.object({
    /** Human-readable workspace name */
    name: z.string().min(1, 'Workspace name is required'),
    /** URL-safe workspace identifier */
    slug: z.string().min(1, 'Workspace slug is required')
      .regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace slug format'),
  }),

  /**
   * Collection of related URLs and clone endpoints.
   * Provides access to web interface and git clone operations.
   */
  links: z.object({
    /**
     * Link to the repository's main page in Bitbucket web interface.
     */
    html: z.object({
      /** Full URL to the repository page, must be a valid HTTP(S) URL */
      href: z.string().url('Invalid repository HTML link'),
    }),
    /**
     * Array of clone URLs for different protocols.
     * Typically includes HTTPS and SSH clone options.
     */
    clone: z.array(z.object({
      /** Protocol name (e.g., "https", "ssh") */
      name: z.string().min(1, 'Clone protocol name is required'),
      /** Full clone URL for git operations, must be a valid git URL */
      href: z.string().min(1, 'Clone URL is required')
        .regex(/^(https?:\/\/|git@)/, 'Invalid clone URL format'),
    })).min(1, 'At least one clone URL is required'),
  }),
}) satisfies z.ZodType<Repository>;

// =============================================================================
// INPUT VALIDATION SCHEMAS
// =============================================================================

/**
 * Base validation schema for repository-related tool parameters.
 *
 * This schema validates the fundamental identifiers required by most
 * repository-related MCP tools. It reuses the common RepositoryBaseSchema
 * to ensure consistent validation across all repository operations.
 *
 * Validates:
 * - Workspace slug format (alphanumeric, hyphens, underscores)
 * - Repository slug format (alphanumeric, hyphens, underscores, dots)
 * - Required field presence and length constraints
 */
export const RepositoryInputSchema = RepositoryBaseSchema;

/**
 * Input validation schema for the create_repository MCP tool.
 *
 * This schema validates parameters for creating new repositories, including
 * required fields like workspace and name, as well as optional settings
 * like privacy and fork policies. It enforces Bitbucket's naming conventions
 * and provides sensible defaults for optional fields.
 *
 * Default values:
 * - is_private: true (repositories are private by default)
 * - fork_policy: 'allow_forks' (forking allowed by default)
 *
 * @example
 * ```typescript
 * const input = {
 *   workspace: 'gohcl',
 *   name: 'new-project',
 *   description: 'A new project repository',
 *   is_private: true
 * };
 * const validatedInput = CreateRepositoryInputSchema.parse(input);
 * ```
 */
export const CreateRepositoryInputSchema = z.object({
  /** Workspace slug where the repository will be created */
  workspace: z.string().min(1, 'Workspace is required')
    .regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),

  /** Repository name (must be unique within workspace) */
  name: z.string().min(1, 'Repository name is required')
    .max(100, 'Repository name too long')
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository name format'),

  /** Optional repository description (supports markdown) */
  description: z.string().max(1000, 'Description too long').optional(),

  /** Whether the repository should be private (default: true) */
  is_private: z.boolean().optional().default(true),

  /** Fork policy controlling how the repository can be forked (default: allow_forks) */
  fork_policy: z.enum(['allow_forks', 'no_public_forks', 'no_forks'])
    .optional().default('allow_forks'),
});

/**
 * Input validation schema for the update_repository MCP tool.
 *
 * This schema validates parameters for updating existing repositories,
 * allowing modification of repository settings, metadata, and features.
 * All fields except workspace and repo_slug are optional, enabling
 * partial updates of repository configuration.
 *
 * Supported updates:
 * - Repository name and description
 * - Privacy and fork policy settings
 * - Website URL (can be set to null to remove)
 * - Language override
 * - Feature toggles (issues, wiki)
 *
 * @example
 * ```typescript
 * const input = {
 *   workspace: 'gohcl',
 *   repo_slug: 'existing-repo',
 *   description: 'Updated description',
 *   has_issues: false
 * };
 * const validatedInput = UpdateRepositoryInputSchema.parse(input);
 * ```
 */
export const UpdateRepositoryInputSchema = z.object({
  /** Workspace slug containing the repository */
  workspace: z.string().min(1, 'Workspace is required')
    .regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),

  /** Current repository slug to identify the repository */
  repo_slug: z.string().min(1, 'Repository slug is required')
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),

  /** New repository name (optional, renames the repository) */
  name: z.string().min(1, 'Repository name is required')
    .max(100, 'Repository name too long')
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository name format')
    .optional(),

  /** Updated repository description (optional, supports markdown) */
  description: z.string().max(1000, 'Description too long').optional(),

  /** Change repository privacy setting (optional) */
  is_private: z.boolean().optional(),

  /** Update fork policy (optional) */
  fork_policy: z.enum(['allow_forks', 'no_public_forks', 'no_forks']).optional(),

  /** Repository website URL (optional, null to remove) */
  website: z.string().url('Invalid website URL').optional().nullable(),

  /** Override detected primary language (optional) */
  language: z.string().max(50, 'Language name too long').optional(),

  /** Enable or disable issue tracking (optional) */
  has_issues: z.boolean().optional(),

  /** Enable or disable wiki functionality (optional) */
  has_wiki: z.boolean().optional(),
});

// =============================================================================
// TYPE GUARDS
// =============================================================================

/**
 * Type guard functions for repository-related data validation.
 *
 * Note: The isRepositoryInput type guard function is exported from
 * common.ts to avoid circular dependencies and ensure it's available
 * across all domain modules. This centralized approach prevents
 * conflicts and maintains consistency in type checking.
 *
 * Available type guards:
 * - isRepositoryInput(input): Validates repository input parameters
 *
 * @see {@link ../common.ts} for type guard implementations
 */
/**
 * @fileoverview Zod validation schemas for Bitbucket workspace operations.
 *
 * @author Bitbucket MCP Team
 */

import { z } from 'zod';
import { WorkspaceBaseSchema } from '../common.js';
import type { Workspace } from './types.js';

// =============================================================================
// RESPONSE SCHEMAS
// =============================================================================

/**
 * Schema for Bitbucket workspace API responses.
 * Defines the structure of workspace data returned by the API.
 */
export const WorkspaceSchema = z.object({
  /** Unique UUID identifier for the workspace */
  uuid: z.string(),
  /** Human-readable workspace name */
  name: z.string(),
  /** URL-safe workspace identifier */
  slug: z.string(),
  /** Whether the workspace is private */
  is_private: z.boolean(),
  /** Creation timestamp (ISO string) */
  created_on: z.string(),
  /** Last update timestamp (ISO string) */
  updated_on: z.string(),
  /** Related links for the workspace */
  links: z.object({
    html: z.object({
      href: z.string(),
    }),
    avatar: z.object({
      href: z.string(),
    }).optional(),
  }),
}) satisfies z.ZodType<Workspace>;

// =============================================================================
// INPUT VALIDATION SCHEMAS
// =============================================================================

/**
 * Schema for workspace-related tool parameters.
 * Validates workspace slug format according to Bitbucket requirements.
 */
export const WorkspaceInputSchema = WorkspaceBaseSchema;

/**
 * Schema for validating get_workspace tool inputs.
 * Extends the base WorkspaceInputSchema with additional validation rules.
 */
export const GetWorkspaceInputSchema = WorkspaceInputSchema.pick({ workspace: true });

// =============================================================================
// TYPE GUARDS
// =============================================================================

// Note: isWorkspaceInput is exported from common.ts to avoid conflicts
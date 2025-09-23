/**
 * @fileoverview Barrel export for workspace types and schemas.
 *
 * This module provides a centralized export point for all workspace-related
 * types and schemas. It enables clean imports throughout the codebase by
 * re-exporting everything from the workspace domain module.
 *
 * Import patterns:
 * ```typescript
 * // Import specific types
 * import { Workspace, WorkspaceSchema } from '@/types/workspace';
 *
 * // Import validation schemas
 * import { GetWorkspaceInputSchema } from '@/types/workspace';
 *
 * // Import everything
 * import * as WorkspaceTypes from '@/types/workspace';
 * ```
 *
 * Exported items:
 * - Workspace interface: TypeScript type for workspace entities
 * - WorkspaceSchema: Zod schema for API response validation
 * - WorkspaceInputSchema: Base schema for workspace tool parameters
 * - GetWorkspaceInputSchema: Specific schema for get_workspace tool
 */

export * from './types.js';
export * from './schemas.js';
/**
 * @fileoverview Barrel export for commit types and schemas.
 *
 * This module provides a centralized export point for all commit-related
 * types and schemas. It enables clean imports throughout the codebase by
 * re-exporting everything from the commit domain module.
 *
 * Import patterns:
 * ```typescript
 * // Import specific types
 * import { Commit, CommitDiff } from '@/types/commit';
 *
 * // Import validation schemas
 * import { CommitSchema, CommitInputSchema } from '@/types/commit';
 *
 * // Import everything
 * import * as CommitTypes from '@/types/commit';
 * ```
 *
 * Exported items:
 * - Commit interface: TypeScript type for commit entities
 * - CommitDiff interface: TypeScript type for commit file changes
 * - CommitSchema: Zod schema for commit API response validation
 * - CommitDiffSchema: Zod schema for commit diff validation
 * - CommitInputSchema: Schema for commit tool parameters
 * - ListCommitsInputSchema: Schema for commit listing with filters
 */

export * from './types.js';
export * from './schemas.js';
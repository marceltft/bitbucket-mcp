/**
 * @fileoverview Barrel export for repository types and schemas.
 *
 * This module provides a centralized export point for all repository-related
 * types and schemas. It enables clean imports throughout the codebase by
 * re-exporting everything from the repository domain module.
 *
 * Import patterns:
 * ```typescript
 * // Import specific types
 * import { Repository, RepositorySchema } from '@/types/repository';
 *
 * // Import validation schemas
 * import { CreateRepositoryInputSchema, UpdateRepositoryInputSchema } from '@/types/repository';
 *
 * // Import everything
 * import * as RepositoryTypes from '@/types/repository';
 * ```
 *
 * Exported items:
 * - Repository interface: TypeScript type for repository entities
 * - RepositorySchema: Zod schema for API response validation
 * - RepositoryInputSchema: Base schema for repository tool parameters
 * - CreateRepositoryInputSchema: Schema for repository creation
 * - UpdateRepositoryInputSchema: Schema for repository updates
 */

export * from './types.js';
export * from './schemas.js';
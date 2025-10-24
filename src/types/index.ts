/**
 * @fileoverview Main barrel export for all domain types and schemas.
 *
 * This module provides clean imports for all types and schemas across domains.
 * Import patterns:
 * - import { Repository, Workspace } from '@/types'
 * - import { RepositorySchema, WorkspaceSchema } from '@/types'
 * - import { CreateRepositoryInputSchema } from '@/types'
 *
 */

// Common types and utilities
export * from './common.js';

// Domain-specific exports
export * from './workspace/index.js';
export * from './repository/index.js';
export * from './branch/index.js';
export * from './pull-request/index.js';
export * from './commit/index.js';
export * from './issue/index.js';

// v2.1 Consolidated tools types
export * from './consolidated-tools.js';
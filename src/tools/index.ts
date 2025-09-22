/**
 * Centralized exports for all tool modules in the Bitbucket MCP server.
 *
 * This module serves as the main entry point for importing tool classes and
 * interfaces used throughout the MCP server. It provides a clean, organized
 * way to access all tool functionality without needing to import from
 * individual module files.
 *
 * @example
 * ```typescript
 * import {
 *   BaseTool,
 *   BranchTools,
 *   PullRequestTools
 * } from './tools/index.js';
 * ```
 *
 * @since 1.0.0
 */

// Base tool abstractions and type definitions
/**
 * Core base tool class and type definitions for building MCP tools.
 * Provides common functionality shared across all tool implementations.
 */
export { BaseTool, ToolHandler, ToolResponse } from './base-tool.js';

// Authentication tools
/**
 * OAuth 2.0 authentication tools for secure Bitbucket API access.
 * Handles authorization flow and token management.
 */
export { OAuthTools } from './oauth-tools.js';

// Workspace management tools
/**
 * Workspace management tools for listing and retrieving workspace information.
 * Provides access to organizational-level Bitbucket resources.
 */
export { WorkspaceTools } from './workspace-tools.js';

// Repository management tools
/**
 * Repository management tools for CRUD operations on Bitbucket repositories.
 * Handles repository creation, deletion, and information retrieval.
 */
export { RepositoryTools } from './repository-tools.js';

// Branch management tools
/**
 * Branch management tools for Git branch operations in repositories.
 * Provides comprehensive branch lifecycle management capabilities.
 */
export { BranchTools } from './branch-tools.js';

// Pull request and comment management tools
/**
 * Pull request and comment management tools for code review workflows.
 * Handles the complete PR lifecycle from creation to merge/decline.
 */
export { PullRequestTools } from './pull-request-tools.js';
/**
 * @fileoverview Core TypeScript types and configuration schemas for Bitbucket MCP server.
 *
 * This module provides essential infrastructure types including:
 * - Server and OAuth configuration schemas
 * - Custom error classes for different failure scenarios
 * - Generic API response interfaces
 * - Utility functions for validation and sanitization
 *
 * Domain-specific types and schemas are located in their respective modules:
 * - Workspace types: src/types/workspace/
 * - Repository types: src/types/repository/
 * - Branch types: src/types/branch/
 * - Pull Request types: src/types/pull-request/
 * - Commit types: src/types/commit/
 * - Issue types: src/types/issue/
 *
 */

import { z } from 'zod';

// =============================================================================
// CONFIGURATION SCHEMAS
// =============================================================================

/**
 * Schema for logging configuration parameters.
 * Defines options for multiple output destinations and logging behavior.
 */
export const LoggingConfigSchema = z.object({
  /** Enable console logging output */
  enableConsoleLogging: z.boolean().default(true),
  /** Enable file logging output */
  enableFileLogging: z.boolean().default(false),
  /** Path for log file when file logging is enabled */
  logFilePath: z.string().default('./logs/bitbucket-mcp.log'),
  /** Enable structured logging with additional metadata */
  enableStructuredLogging: z.boolean().default(true),
});

/** Inferred TypeScript type for logging configuration */
export type LoggingConfig = z.infer<typeof LoggingConfigSchema>;

/**
 * Schema for server configuration parameters.
 * Defines valid ranges and defaults for server operation settings.
 */
export const ServerConfigSchema = z.object({
  /** Application version (loaded dynamically from package.json) */
  version: z.string().default('unknown'),
  /** Note: port field removed in v2.0 (no persistent web server) */
  port: z.number().int().min(1).max(65535).default(8080).optional().readonly(), // Legacy field, ignored
  /** Logging level for server operations */
  logLevel: z.enum(['error', 'warn', 'info', 'debug']).default('info'),
  /** Logging configuration for multiple output destinations */
  logging: LoggingConfigSchema.default({}),
  /** Rate limiting configuration to respect API quotas using token bucket algorithm */
  rateLimit: z.object({
    /** Maximum concurrent requests to prevent overwhelming the API */
    maxConcurrent: z.number().int().min(1).default(10),
    /** Minimum time between requests in milliseconds to throttle request rate */
    minTime: z.number().int().min(0).default(100),
    /** Request reservoir size - initial number of tokens available for burst requests */
    reservoir: z.number().int().min(1).default(100),
    /** Amount to refill reservoir - tokens added during each refresh interval */
    reservoirRefreshAmount: z.number().int().min(1).default(100),
    /** Reservoir refresh interval in milliseconds - how often tokens are replenished */
    reservoirRefreshInterval: z.number().int().min(1000).default(60000),
  }).default({}),
  /** Note: tokenStorage field removed in v2.0 (no encrypted token persistence needed) */
  // Old field removed - v2.0 uses environment variables for authentication tokens
  /** Pull request configuration options */
  pullRequest: z.object({
    /** Automatically close source branch when PR is merged (default: true) */
    autoCloseBranchOnMerge: z.boolean().default(true),
  }).default({}),
});

/** Inferred TypeScript type for server configuration */
export type ServerConfig = z.infer<typeof ServerConfigSchema>;

// =============================================================================
// TOKEN SCHEMAS
// =============================================================================

/**
 * Schema for OAuth token data persistence.
 * Defines the structure for storing authentication tokens securely.
 */
export const TokenDataSchema = z.object({
  /** OAuth 2.0 access token */
  accessToken: z.string(),
  /** Optional refresh token for automatic renewal */
  refreshToken: z.string().optional(),
  /** Token expiration timestamp (milliseconds since epoch) */
  expiresAt: z.number().optional(),
  /** Token type (typically 'Bearer') */
  tokenType: z.string().default('Bearer'),
});

/** Inferred TypeScript type for token data */
export type TokenData = z.infer<typeof TokenDataSchema>;

// =============================================================================
// ERROR CLASSES
// =============================================================================

/**
 * Error thrown when input validation fails.
 * Contains detailed information about validation failures for debugging.
 */
export class ValidationError extends Error {
  constructor(message: string, public details?: any) {
    super(message);
    this.name = 'ValidationError';
  }
}

/**
 * Error thrown when authentication fails or credentials are invalid.
 *
 * Indicates problems with authentication including:
 * - Invalid or malformed tokens
 * - Missing required credentials
 * - Expired or revoked tokens
 * - Invalid token format
 * - Authentication validation failures
 *
 * In v2.0, this replaces OAuth-related errors with token-based auth errors.
 * Users need to verify their token configuration in environment variables.
 */
export class AuthenticationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthenticationError';
  }
}

/**
 * Error thrown when API rate limits are exceeded.
 * Includes retry-after information when available from the API.
 */
export class RateLimitError extends Error {
  constructor(message: string, public retryAfter?: number) {
    super(message);
    this.name = 'RateLimitError';
  }
}

/**
 * Error thrown when Bitbucket API requests fail.
 * Contains HTTP status code and response data for debugging.
 */
export class BitbucketApiError extends Error {
  constructor(message: string, public statusCode?: number, public response?: any) {
    super(message);
    this.name = 'BitbucketApiError';
  }
}

// =============================================================================
// AUTHENTICATION CONFIGURATION (v2.0) - ACCESS TOKEN BASED
// =============================================================================
//
// NOTE: Old OAuth configuration schemas removed as part of v2.0 simplification:
// - BitbucketOAuthConfigSchema (v1.0 basic OAuth config)
// - EnhancedBitbucketOAuthConfigSchema (v1.0 enhanced OAuth with token metadata)
//
// Previous OAuth components deleted in Phase 4:
// - src/oauth-service.ts
// - src/web-oauth.ts
// - src/web-server.ts
// - src/token-storage.ts
// - src/tools/oauth-tools.ts
//
// New authentication system features:
// - API Token: username + token (HTTP Basic Auth)
// - Repository Token: token only (Bearer token)
// - Auto-detection of authentication method
// - No token refresh complexity (tokens don't expire)
// =============================================================================

/**
 * Authentication method enumeration for v2.0 token-based authentication.
 * Supports two methods: API Tokens (with username) or Repository Tokens (standalone).
 */
export enum AuthMethod {
  /** API Token authentication using HTTP Basic Auth (username + token) */
  API_TOKEN = 'api_token',
  /** Repository Token authentication using Bearer token */
  REPOSITORY_TOKEN = 'repository_token',
}

/**
 * API Token authentication configuration (v2.0).
 * Uses HTTP Basic Auth with username and API token.
 * Supports both Bitbucket App Passwords (ATBBT prefix) and Atlassian API tokens (ATATT prefix or other valid formats).
 * API Tokens are user-account level tokens valid across all repositories.
 */
export const ApiTokenAuthSchema = z.object({
  method: z.literal(AuthMethod.API_TOKEN),
  username: z.string().min(1, 'Username is required for API token authentication'),
  apiToken: z.string()
    .min(20, 'API token must be at least 20 characters long'),
  workspace: z.string().optional(),
});

export type ApiTokenAuth = z.infer<typeof ApiTokenAuthSchema>;

/**
 * Repository Token authentication configuration (v2.0).
 * Uses Bearer token authentication with a repository-scoped token.
 * Repository tokens are limited to a single repository.
 */
export const RepositoryTokenAuthSchema = z.object({
  method: z.literal(AuthMethod.REPOSITORY_TOKEN),
  repositoryToken: z.string().min(1, 'Repository token is required'),
  workspace: z.string().optional(),
});

export type RepositoryTokenAuth = z.infer<typeof RepositoryTokenAuthSchema>;

/**
 * Combined authentication configuration schema (v2.0).
 * Supports dual authentication methods using discriminated union:
 * - API Token: For user-account level access with username + token
 * - Repository Token: For single-repository access with token only
 */
export const AuthConfigSchema = z.discriminatedUnion('method', [
  ApiTokenAuthSchema,
  RepositoryTokenAuthSchema,
]);

export type AuthConfig = z.infer<typeof AuthConfigSchema>;

// =============================================================================
// GENERIC API RESPONSE INTERFACE
// =============================================================================

/**
 * Generic interface for paginated Bitbucket API responses.
 * Used for endpoints that return lists of resources with pagination.
 *
 * @template T - The type of items in the response array
 */
export interface BitbucketApiResponse<T> {
  /** Array of items for the current page */
  values: T[];
  /** Current page number (optional) */
  page?: number;
  /** Number of items per page (optional) */
  pagelen?: number;
  /** Total number of items across all pages (optional) */
  size?: number;
  /** URL for the next page of results (optional) */
  next?: string;
}

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Validates input against a Zod schema and throws detailed error on failure.
 *
 * This helper function provides standardized input validation with detailed
 * error messages that can be used for debugging and user feedback.
 *
 * @template T - The expected type after validation
 * @param schema - Zod schema to validate against
 * @param input - Input data to validate
 * @returns Validated and typed data
 * @throws {ValidationError} If validation fails with detailed error information
 */
export function validateInput<T>(schema: z.ZodSchema<T>, input: unknown): T {
  try {
    return schema.parse(input);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const errorMessage = error.errors.map(err => `${err.path.join('.')}: ${err.message}`).join(', ');
      throw new ValidationError(`Validation failed: ${errorMessage}`, error.errors);
    }
    throw error;
  }
}

/**
 * Sanitizes string input to prevent injection attacks and limit length.
 *
 * Removes potentially dangerous characters and enforces reasonable length limits
 * for user-provided string data.
 *
 * @param input - String to sanitize
 * @returns Sanitized string safe for processing
 */
export function sanitizeString(input: string): string {
  return input
    .replace(/[<>"'&]/g, '') // Remove HTML/script injection characters
    .trim()
    .substring(0, 1000); // Limit length
}

// =============================================================================
// TYPE GUARD FUNCTIONS
// =============================================================================

// Note: Domain-specific type guards are now located in their respective modules:
// - isWorkspaceInput: src/types/common.ts
// - isRepositoryInput: src/types/common.ts
// - isBranchInput: src/types/common.ts
// - isPullRequestInput: src/types/common.ts
// - isIssueInput: src/types/common.ts
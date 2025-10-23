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
  /** Enable real-time web log viewer */
  enableLogViewer: z.boolean().default(true),
  /** Enable console logging output */
  enableConsoleLogging: z.boolean().default(true),
  /** Enable file logging output */
  enableFileLogging: z.boolean().default(false),
  /** Path for log file when file logging is enabled */
  logFilePath: z.string().default('./logs/bitbucket-mcp.log'),
  /** Maximum number of log entries to keep in memory for web viewer */
  logViewerMaxEntries: z.number().int().min(10).default(1000),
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
  /** Server port number (1-65535) */
  port: z.number().int().min(1).max(65535).default(3000),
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
  /** Optional encrypted token storage configuration */
  tokenStorage: z.object({
    /** Encryption key (minimum 32 characters for security) */
    encryptionKey: z.string().min(32, 'Encryption key must be at least 32 characters'),
    /** File path for encrypted token storage */
    filePath: z.string().default('./tokens.enc'),
  }).optional(),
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
 * Error thrown when authentication fails or tokens are invalid.
 * Indicates that the user needs to re-authenticate or refresh tokens.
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
// OAUTH CONFIGURATION SCHEMAS
// =============================================================================

/**
 * Basic OAuth configuration schema for Bitbucket.
 * Defines the minimum required OAuth client credentials.
 */
export const BitbucketOAuthConfigSchema = z.object({
  /** OAuth client ID from Bitbucket app registration */
  clientId: z.string(),
  /** OAuth client secret from Bitbucket app registration */
  clientSecret: z.string(),
  /** Optional pre-configured access token */
  accessToken: z.string().optional(),
  /** Optional pre-configured refresh token */
  refreshToken: z.string().optional(),
});

/** Inferred TypeScript type for basic OAuth configuration */
export type BitbucketOAuthConfig = z.infer<typeof BitbucketOAuthConfigSchema>;

/**
 * Enhanced OAuth configuration schema with additional validation and token metadata.
 * Extends the basic schema with stricter validation and token expiration tracking.
 */
export const EnhancedBitbucketOAuthConfigSchema = BitbucketOAuthConfigSchema.extend({
  /** OAuth client ID (required, non-empty) */
  clientId: z.string().min(1, 'Client ID is required'),
  /** OAuth client secret (required, non-empty) */
  clientSecret: z.string().min(1, 'Client secret is required'),
  /** Optional access token for immediate authentication */
  accessToken: z.string().optional(),
  /** Optional refresh token for automatic token renewal */
  refreshToken: z.string().optional(),
  /** Optional token expiration timestamp */
  expiresAt: z.number().optional(),
  /** Token type (defaults to 'Bearer') */
  tokenType: z.string().default('Bearer'),
});

/** Inferred TypeScript type for enhanced OAuth configuration */
export type EnhancedBitbucketOAuthConfig = z.infer<typeof EnhancedBitbucketOAuthConfigSchema>;

// =============================================================================
// AUTHENTICATION CONFIGURATION (v2.0) - ACCESS TOKEN BASED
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
 * Uses HTTP Basic Auth with username and API token (format: ATBBT...).
 * API Tokens are user-account level tokens valid across all repositories.
 */
export const ApiTokenAuthSchema = z.object({
  method: z.literal(AuthMethod.API_TOKEN),
  username: z.string().min(1, 'Username is required for API token authentication'),
  apiToken: z.string()
    .regex(/^ATBBT[A-Za-z0-9_-]+$/, 'API token must start with ATBBT'),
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
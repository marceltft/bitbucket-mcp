/**
 * @fileoverview TypeScript type definitions and Zod validation schemas.
 *
 * This module provides comprehensive type safety for the Bitbucket MCP server through:
 * - Input validation schemas using Zod for all tool parameters
 * - TypeScript type definitions for Bitbucket API responses
 * - Configuration schemas for server and OAuth settings
 * - Custom error classes for different failure scenarios
 * - Utility functions for validation and sanitization
 *
 * The schemas serve dual purposes:
 * 1. Runtime validation of user inputs to prevent invalid API calls
 * 2. TypeScript type inference for compile-time type safety
 *
 * All schemas include appropriate error messages and validation rules that match
 * Bitbucket API requirements, ensuring that invalid data is caught early in the
 * request pipeline rather than causing API failures.
 *
 * @author Bitbucket MCP Team
 * @version 1.0.0
 */

import { z } from 'zod';

// =============================================================================
// INPUT VALIDATION SCHEMAS
// =============================================================================

/**
 * Schema for workspace-related tool parameters.
 * Validates workspace slug format according to Bitbucket requirements.
 */
export const WorkspaceInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
});

/**
 * Schema for repository-related tool parameters.
 * Validates workspace and repository slug formats.
 */
export const RepositoryInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
});

/**
 * Schema for branch-related tool parameters.
 * Validates workspace, repository, and branch name formats.
 */
export const BranchInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  branch_name: z.string().min(1, 'Branch name is required').max(100, 'Branch name too long'),
});

/**
 * Schema for pull request identification parameters.
 * Validates workspace, repository, and pull request ID.
 */
export const PullRequestInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  pull_request_id: z.number().int().positive('Pull request ID must be a positive integer'),
});

/**
 * Schema for creating new pull requests.
 * Validates all required fields for pull request creation including branch references.
 */
export const CreatePullRequestInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  title: z.string().min(1, 'Title is required').max(200, 'Title too long'),
  description: z.string().optional(),
  source_branch: z.string().min(1, 'Source branch is required').max(100, 'Source branch name too long'),
  destination_branch: z.string().min(1, 'Destination branch is required').max(100, 'Destination branch name too long'),
  close_source_branch: z.boolean().optional().default(false),
});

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

/**
 * Schema for creating new branches.
 * Validates branch creation parameters including target commit reference.
 */
export const CreateBranchInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  name: z.string().min(1, 'Branch name is required').max(100, 'Branch name too long'),
  target: z.object({
    hash: z.string().min(1, 'Target hash is required'),
  }),
});

/**
 * Schema for pull request comment parameters.
 * Validates comment creation including content length limits.
 */
export const CommentInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  pull_request_id: z.number().int().positive('Pull request ID must be a positive integer'),
  content: z.string().min(1, 'Comment content is required').max(5000, 'Comment too long'),
});

/**
 * Schema for commit identification parameters.
 * Validates workspace, repository, and commit hash.
 */
export const CommitInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  commit_hash: z.string().min(1, 'Commit hash is required').regex(/^[a-f0-9]{40}$/, 'Invalid commit hash format'),
});

/**
 * Schema for listing commits with optional filtering.
 * Supports branch filtering and pagination parameters.
 */
export const ListCommitsInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  branch: z.string().optional(),
  include: z.string().optional(),
  exclude: z.string().optional(),
});

/**
 * Schema for listing pull requests with optional state filtering.
 * Supports all Bitbucket pull request states.
 */
export const ListPullRequestsInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  state: z.enum(['OPEN', 'MERGED', 'DECLINED', 'SUPERSEDED']).optional(),
});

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
// BITBUCKET API RESPONSE SCHEMAS
// =============================================================================

/**
 * Schema for Bitbucket pull request API responses.
 * Defines the structure of pull request data returned by the API.
 */
export const PullRequestSchema = z.object({
  /** Unique numeric identifier for the pull request */
  id: z.number(),
  /** Pull request title */
  title: z.string(),
  /** Optional pull request description */
  description: z.string().optional(),
  /** Current state of the pull request */
  state: z.enum(['OPEN', 'MERGED', 'DECLINED', 'SUPERSEDED']),
  /** Pull request author information */
  author: z.object({
    display_name: z.string(),
    uuid: z.string(),
  }),
  /** Source branch information */
  source: z.object({
    branch: z.object({
      name: z.string(),
    }),
    repository: z.object({
      name: z.string(),
    }),
  }),
  /** Destination branch information */
  destination: z.object({
    branch: z.object({
      name: z.string(),
    }),
    repository: z.object({
      name: z.string(),
    }),
  }),
  /** Creation timestamp (ISO string) */
  created_on: z.string(),
  /** Last update timestamp (ISO string) */
  updated_on: z.string(),
  /** Related links for the pull request */
  links: z.object({
    html: z.object({
      href: z.string(),
    }),
  }),
});

/** Inferred TypeScript type for pull request data */
export type PullRequest = z.infer<typeof PullRequestSchema>;

/**
 * Schema for Bitbucket comment API responses.
 * Defines the structure of comment data returned by the API.
 */
export const CommentSchema = z.object({
  /** Unique numeric identifier for the comment */
  id: z.number(),
  /** Comment content */
  content: z.object({
    /** Raw comment text */
    raw: z.string(),
  }),
  /** Comment author information */
  user: z.object({
    display_name: z.string(),
  }),
  /** Creation timestamp (ISO string) */
  created_on: z.string(),
  /** Last update timestamp (ISO string) */
  updated_on: z.string(),
});

/** Inferred TypeScript type for comment data */
export type Comment = z.infer<typeof CommentSchema>;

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
});

/** Inferred TypeScript type for workspace data */
export type Workspace = z.infer<typeof WorkspaceSchema>;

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
});

/** Inferred TypeScript type for repository data */
export type Repository = z.infer<typeof RepositorySchema>;

/**
 * Schema for Bitbucket branch API responses.
 * Defines the structure of branch data returned by the API.
 */
export const BranchSchema = z.object({
  /** Branch name */
  name: z.string(),
  /** Target commit information */
  target: z.object({
    /** Commit hash */
    hash: z.string(),
    /** Commit date (ISO string) */
    date: z.string(),
    /** Commit author information */
    author: z.object({
      user: z.object({
        display_name: z.string(),
        uuid: z.string(),
      }).optional(),
    }),
    /** Commit message */
    message: z.string(),
  }),
  /** Related links for the branch */
  links: z.object({
    commits: z.object({
      href: z.string(),
    }),
    html: z.object({
      href: z.string(),
    }),
  }),
});

/**
 * Schema for Bitbucket commit API responses.
 * Defines the structure of commit data returned by the API.
 */
export const CommitSchema = z.object({
  /** Commit hash (SHA-1) */
  hash: z.string(),
  /** Commit date (ISO string) */
  date: z.string(),
  /** Commit message */
  message: z.string(),
  /** Commit author information */
  author: z.object({
    /** Raw author string (name <email>) */
    raw: z.string(),
    /** User information if available */
    user: z.object({
      display_name: z.string(),
      uuid: z.string(),
      links: z.object({
        avatar: z.object({
          href: z.string(),
        }),
      }),
    }).optional(),
  }),
  /** Parent commit hashes */
  parents: z.array(z.object({
    hash: z.string(),
    links: z.object({
      self: z.object({
        href: z.string(),
      }),
    }),
  })),
  /** Repository information */
  repository: z.object({
    name: z.string(),
    full_name: z.string(),
    uuid: z.string(),
  }),
  /** Related links for the commit */
  links: z.object({
    self: z.object({
      href: z.string(),
    }),
    html: z.object({
      href: z.string(),
    }),
    diff: z.object({
      href: z.string(),
    }),
    patch: z.object({
      href: z.string(),
    }),
  }),
  /** Summary of changes */
  summary: z.object({
    raw: z.string(),
    markup: z.string(),
    html: z.string(),
    type: z.string(),
  }).optional(),
});

/**
 * Schema for Bitbucket commit diff API responses.
 * Defines the structure of diff data returned by the API.
 */
export const CommitDiffSchema = z.object({
  /** Array of file changes */
  values: z.array(z.object({
    /** Type of change (added, modified, deleted, renamed) */
    type: z.enum(['add', 'modify', 'delete', 'rename']),
    /** Old file path (for renames/deletes) */
    old: z.object({
      path: z.string(),
      type: z.enum(['commit_file', 'commit_directory']),
      links: z.object({
        self: z.object({
          href: z.string(),
        }),
      }),
    }).optional(),
    /** New file path (for adds/modifies/renames) */
    new: z.object({
      path: z.string(),
      type: z.enum(['commit_file', 'commit_directory']),
      links: z.object({
        self: z.object({
          href: z.string(),
        }),
      }),
    }).optional(),
    /** Diff content */
    diff: z.string().optional(),
  })),
  /** Pagination information */
  page: z.number().optional(),
  pagelen: z.number().optional(),
  size: z.number().optional(),
  next: z.string().optional(),
});

/** Inferred TypeScript type for branch data */
export type Branch = z.infer<typeof BranchSchema>;

/** Inferred TypeScript type for commit data */
export type Commit = z.infer<typeof CommitSchema>;

/** Inferred TypeScript type for commit diff data */
export type CommitDiff = z.infer<typeof CommitDiffSchema>;

/**
 * Schema for Bitbucket branching model API responses.
 * Defines the structure of branching model configuration data returned by the API.
 */
export const BranchingModelSchema = z.object({
  /** Type of branching model (GitFlow, GitHub Flow, etc.) */
  type: z.enum(['git_flow', 'github_flow', 'custom']).optional(),
  /** Development branch configuration */
  development: z.object({
    /** Development branch name */
    name: z.string(),
    /** Whether this branch uses the main branch */
    use_mainbranch: z.boolean(),
  }).optional(),
  /** Production/main branch configuration */
  production: z.object({
    /** Production branch name */
    name: z.string(),
    /** Whether this branch uses the main branch */
    use_mainbranch: z.boolean(),
  }).optional(),
  /** Branch type configurations */
  branch_types: z.array(z.object({
    /** Branch type kind (feature, bugfix, release, hotfix, etc.) */
    kind: z.enum(['feature', 'bugfix', 'release', 'hotfix', 'custom']),
    /** Branch naming prefix */
    prefix: z.string(),
    /** Whether branches of this type are enabled */
    enabled: z.boolean(),
  })).optional(),
  /** Related links */
  links: z.object({
    self: z.object({
      href: z.string(),
    }),
  }).optional(),
});

/**
 * Schema for Bitbucket branch restrictions/permissions API responses.
 * Defines the structure of branch protection rules and merge restrictions.
 */
export const BranchPermissionsSchema = z.object({
  /** Array of branch restrictions */
  values: z.array(z.object({
    /** Unique restriction ID */
    id: z.number(),
    /** Restriction type */
    kind: z.enum(['push', 'force', 'delete', 'restrict_merges', 'enforce_merge_checks']),
    /** Branch name pattern this restriction applies to */
    pattern: z.string(),
    /** Users affected by this restriction */
    users: z.array(z.object({
      display_name: z.string(),
      uuid: z.string(),
    })).optional(),
    /** Groups affected by this restriction */
    groups: z.array(z.object({
      name: z.string(),
      slug: z.string(),
    })).optional(),
    /** Restriction value/configuration */
    value: z.union([z.string(), z.number(), z.boolean()]).optional(),
    /** Related links */
    links: z.object({
      self: z.object({
        href: z.string(),
      }),
    }).optional(),
  })),
  /** Pagination information */
  page: z.number().optional(),
  pagelen: z.number().optional(),
  size: z.number().optional(),
  next: z.string().optional(),
});

/**
 * Schema for Bitbucket default reviewers API responses.
 * Defines the structure of automatic reviewer assignment configuration.
 */
export const DefaultReviewersSchema = z.object({
  /** Array of default reviewer configurations */
  values: z.array(z.object({
    /** Default reviewer user information */
    user: z.object({
      display_name: z.string(),
      uuid: z.string(),
      account_id: z.string(),
      links: z.object({
        avatar: z.object({
          href: z.string(),
        }),
        html: z.object({
          href: z.string(),
        }),
      }),
    }),
    /** Branch name pattern this reviewer applies to */
    pattern: z.string().optional(),
    /** Repository information */
    repository: z.object({
      name: z.string(),
      full_name: z.string(),
      uuid: z.string(),
    }).optional(),
  })),
  /** Pagination information */
  page: z.number().optional(),
  pagelen: z.number().optional(),
  size: z.number().optional(),
  next: z.string().optional(),
});

/** Inferred TypeScript type for branching model data */
export type BranchingModel = z.infer<typeof BranchingModelSchema>;

/** Inferred TypeScript type for branch permissions data */
export type BranchPermissions = z.infer<typeof BranchPermissionsSchema>;

/** Inferred TypeScript type for default reviewers data */
export type DefaultReviewers = z.infer<typeof DefaultReviewersSchema>;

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

/**
 * Type guard to check if input matches workspace input schema.
 *
 * @param input - Input to validate
 * @returns True if input is valid workspace input
 */
export function isWorkspaceInput(input: unknown): input is z.infer<typeof WorkspaceInputSchema> {
  return WorkspaceInputSchema.safeParse(input).success;
}

/**
 * Type guard to check if input matches repository input schema.
 *
 * @param input - Input to validate
 * @returns True if input is valid repository input
 */
export function isRepositoryInput(input: unknown): input is z.infer<typeof RepositoryInputSchema> {
  return RepositoryInputSchema.safeParse(input).success;
}

/**
 * Type guard to check if input matches branch input schema.
 *
 * @param input - Input to validate
 * @returns True if input is valid branch input
 */
export function isBranchInput(input: unknown): input is z.infer<typeof BranchInputSchema> {
  return BranchInputSchema.safeParse(input).success;
}

/**
 * Type guard to check if input matches pull request input schema.
 *
 * @param input - Input to validate
 * @returns True if input is valid pull request input
 */
export function isPullRequestInput(input: unknown): input is z.infer<typeof PullRequestInputSchema> {
  return PullRequestInputSchema.safeParse(input).success;
}

// =============================================================================
// ISSUE MANAGEMENT TYPES AND SCHEMAS
// =============================================================================

/**
 * Issue state enumeration for Bitbucket Issues.
 * Represents the current status of an issue in the workflow.
 */
export const IssueState = z.enum([
  'new',
  'open',
  'resolved',
  'on hold',
  'invalid',
  'duplicate',
  'wontfix',
  'closed'
]);

/**
 * Issue kind/type enumeration for categorizing issues.
 * Defines the nature or purpose of the issue.
 */
export const IssueKind = z.enum([
  'bug',
  'enhancement',
  'proposal',
  'task'
]);

/**
 * Issue priority enumeration for ranking importance.
 * Indicates the urgency level for addressing the issue.
 */
export const IssuePriority = z.enum([
  'trivial',
  'minor',
  'major',
  'critical',
  'blocker'
]);

/**
 * Schema for issue content with multiple representations.
 * Bitbucket stores content in raw, markup, and HTML formats.
 */
export const ContentSchema = z.object({
  /** Raw content as entered by the user */
  raw: z.string(),
  /** Markup format (usually markdown) */
  markup: z.string().default('markdown'),
  /** HTML-rendered version of the content */
  html: z.string().optional(),
});

/**
 * Schema for user information in issue contexts.
 * Represents user entities associated with issues.
 */
export const UserSchema = z.object({
  /** User's display name */
  display_name: z.string(),
  /** User's unique UUID */
  uuid: z.string(),
  /** User's account ID */
  account_id: z.string(),
  /** User's nickname/username */
  nickname: z.string(),
  /** User type */
  type: z.literal('user'),
  /** User links for API navigation */
  links: z.object({
    self: z.object({ href: z.string() }),
    avatar: z.object({ href: z.string() }),
    html: z.object({ href: z.string() }),
  }).optional(),
});

/**
 * Schema for project components.
 * Components are used to categorize issues within a repository.
 */
export const ComponentSchema = z.object({
  /** Component ID */
  id: z.number(),
  /** Component name */
  name: z.string(),
  /** Optional component description */
  description: z.string().optional(),
  /** Component links for API navigation */
  links: z.object({
    self: z.object({ href: z.string() }),
  }).optional(),
});

/**
 * Schema for project milestones.
 * Milestones represent release targets or project phases.
 */
export const MilestoneSchema = z.object({
  /** Milestone ID */
  id: z.number(),
  /** Milestone name */
  name: z.string(),
  /** Optional milestone description */
  description: z.string().optional(),
  /** Milestone state (open/closed) */
  state: z.enum(['open', 'closed']),
  /** Milestone links for API navigation */
  links: z.object({
    self: z.object({ href: z.string() }),
  }).optional(),
});

/**
 * Schema for project versions.
 * Versions represent specific releases or version targets.
 */
export const VersionSchema = z.object({
  /** Version ID */
  id: z.number(),
  /** Version name */
  name: z.string(),
  /** Optional version description */
  description: z.string().optional(),
  /** Whether the version has been released */
  released: z.boolean(),
  /** Version links for API navigation */
  links: z.object({
    self: z.object({ href: z.string() }),
  }).optional(),
});

/**
 * Schema for Bitbucket issues.
 * Represents the complete issue entity with all metadata.
 */
export const IssueSchema = z.object({
  /** Issue ID */
  id: z.number(),
  /** Issue title */
  title: z.string(),
  /** Issue content/description */
  content: ContentSchema.optional(),
  /** Current issue state */
  state: IssueState,
  /** Issue type/kind */
  kind: IssueKind,
  /** Issue priority level */
  priority: IssuePriority,
  /** Associated component */
  component: ComponentSchema.optional(),
  /** Associated milestone */
  milestone: MilestoneSchema.optional(),
  /** Target version */
  version: VersionSchema.optional(),
  /** Assigned user */
  assignee: UserSchema.optional(),
  /** User who reported the issue */
  reporter: UserSchema,
  /** Issue creation timestamp */
  created_on: z.string(),
  /** Issue last update timestamp */
  updated_on: z.string(),
  /** Number of votes */
  votes: z.number().default(0),
  /** Number of watchers */
  watches: z.number().default(0),
  /** Issue type */
  type: z.literal('issue'),
  /** Issue links for API navigation */
  links: z.object({
    self: z.object({ href: z.string() }),
    html: z.object({ href: z.string() }),
    comments: z.object({ href: z.string() }),
    attachments: z.object({ href: z.string() }),
    watch: z.object({ href: z.string() }),
    vote: z.object({ href: z.string() }),
  }).optional(),
});

/**
 * Schema for issue comments.
 * Represents comments/discussions on issues.
 */
export const IssueCommentSchema = z.object({
  /** Comment ID */
  id: z.number(),
  /** Comment content */
  content: ContentSchema,
  /** User who created the comment */
  user: UserSchema,
  /** Comment creation timestamp */
  created_on: z.string(),
  /** Comment last update timestamp */
  updated_on: z.string(),
  /** Reference to the parent issue */
  issue: z.object({
    id: z.number(),
  }),
  /** Comment type */
  type: z.literal('issue_comment'),
  /** Comment links for API navigation */
  links: z.object({
    self: z.object({ href: z.string() }),
    html: z.object({ href: z.string() }),
  }).optional(),
});

// =============================================================================
// ISSUE INPUT VALIDATION SCHEMAS
// =============================================================================

/**
 * Schema for listing issues with filtering options.
 * Validates parameters for issue list operations.
 */
export const ListIssuesInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  state: IssueState.optional(),
  kind: IssueKind.optional(),
  priority: IssuePriority.optional(),
  component: z.string().optional(),
  milestone: z.string().optional(),
  version: z.string().optional(),
  assignee: z.string().optional(),
  reporter: z.string().optional(),
  sort: z.enum(['created_on', 'updated_on', 'priority', 'votes']).optional(),
  limit: z.number().int().min(1).max(100).default(50),
});

/**
 * Schema for getting a specific issue.
 * Validates parameters for issue retrieval operations.
 */
export const GetIssueInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  issue_id: z.number().int().positive('Issue ID must be a positive integer'),
});

/**
 * Schema for creating new issues.
 * Validates parameters for issue creation operations.
 */
export const CreateIssueInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  title: z.string().min(1, 'Title is required').max(255, 'Title too long'),
  content: z.string().optional(),
  kind: IssueKind.default('task'),
  priority: IssuePriority.default('minor'),
  component: z.string().optional(),
  milestone: z.string().optional(),
  version: z.string().optional(),
  assignee: z.string().optional(),
});

/**
 * Schema for updating existing issues.
 * Validates parameters for issue update operations.
 */
export const UpdateIssueInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  issue_id: z.number().int().positive('Issue ID must be a positive integer'),
  title: z.string().min(1, 'Title is required').max(255, 'Title too long').optional(),
  content: z.string().optional(),
  state: IssueState.optional(),
  kind: IssueKind.optional(),
  priority: IssuePriority.optional(),
  component: z.string().optional(),
  milestone: z.string().optional(),
  version: z.string().optional(),
  assignee: z.string().optional(),
});

/**
 * Schema for deleting issues.
 * Validates parameters for issue deletion operations.
 */
export const DeleteIssueInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  issue_id: z.number().int().positive('Issue ID must be a positive integer'),
});

/**
 * Schema for searching issues with text queries.
 * Validates parameters for issue search operations.
 */
export const SearchIssuesInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  query: z.string().min(1, 'Search query is required'),
  state: IssueState.optional(),
  kind: IssueKind.optional(),
  priority: IssuePriority.optional(),
  limit: z.number().int().min(1).max(100).default(50),
});

// =============================================================================
// ISSUE COMMENT INPUT VALIDATION SCHEMAS
// =============================================================================

/**
 * Schema for listing issue comments.
 * Validates parameters for comment list operations.
 */
export const ListCommentsInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  issue_id: z.number().int().positive('Issue ID must be a positive integer'),
  limit: z.number().int().min(1).max(100).default(50),
});

/**
 * Schema for getting a specific comment.
 * Validates parameters for comment retrieval operations.
 */
export const GetCommentInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  issue_id: z.number().int().positive('Issue ID must be a positive integer'),
  comment_id: z.number().int().positive('Comment ID must be a positive integer'),
});

/**
 * Schema for adding comments to issues.
 * Validates parameters for comment creation operations.
 */
export const AddCommentInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  issue_id: z.number().int().positive('Issue ID must be a positive integer'),
  content: z.string().min(1, 'Content is required'),
});

/**
 * Schema for updating existing comments.
 * Validates parameters for comment update operations.
 */
export const UpdateCommentInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  issue_id: z.number().int().positive('Issue ID must be a positive integer'),
  comment_id: z.number().int().positive('Comment ID must be a positive integer'),
  content: z.string().min(1, 'Content is required'),
});

/**
 * Schema for deleting comments.
 * Validates parameters for comment deletion operations.
 */
export const DeleteCommentInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  issue_id: z.number().int().positive('Issue ID must be a positive integer'),
  comment_id: z.number().int().positive('Comment ID must be a positive integer'),
});

// =============================================================================
// COMPONENT/MILESTONE/VERSION INPUT VALIDATION SCHEMAS
// =============================================================================

/**
 * Schema for listing components.
 * Validates parameters for component list operations.
 */
export const ListComponentsInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
});

/**
 * Schema for getting a specific component.
 * Validates parameters for component retrieval operations.
 */
export const GetComponentInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  component_id: z.number().int().positive('Component ID must be a positive integer'),
});

/**
 * Schema for listing milestones.
 * Validates parameters for milestone list operations.
 */
export const ListMilestonesInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  state: z.enum(['open', 'closed']).optional(),
});

/**
 * Schema for getting a specific milestone.
 * Validates parameters for milestone retrieval operations.
 */
export const GetMilestoneInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  milestone_id: z.number().int().positive('Milestone ID must be a positive integer'),
});

/**
 * Schema for listing versions.
 * Validates parameters for version list operations.
 */
export const ListVersionsInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  released: z.boolean().optional(),
});

/**
 * Schema for getting a specific version.
 * Validates parameters for version retrieval operations.
 */
export const GetVersionInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  version_id: z.number().int().positive('Version ID must be a positive integer'),
});

// =============================================================================
// ADVANCED ISSUE OPERATION SCHEMAS
// =============================================================================

/**
 * Schema for assigning issues to users.
 * Validates parameters for issue assignment operations.
 */
export const AssignIssueInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  issue_id: z.number().int().positive('Issue ID must be a positive integer'),
  assignee: z.string().min(1, 'Assignee username is required'),
});

/**
 * Schema for voting on issues.
 * Validates parameters for issue voting operations.
 */
export const VoteIssueInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  issue_id: z.number().int().positive('Issue ID must be a positive integer'),
});

/**
 * Schema for watching/unwatching issues.
 * Validates parameters for issue watch operations.
 */
export const WatchIssueInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  issue_id: z.number().int().positive('Issue ID must be a positive integer'),
});

// =============================================================================
// INFERRED TYPESCRIPT TYPES
// =============================================================================

/** TypeScript type for Issue entities */
export type Issue = z.infer<typeof IssueSchema>;

/** TypeScript type for Issue Comments */
export type IssueComment = z.infer<typeof IssueCommentSchema>;

/** TypeScript type for Components */
export type Component = z.infer<typeof ComponentSchema>;

/** TypeScript type for Milestones */
export type Milestone = z.infer<typeof MilestoneSchema>;

/** TypeScript type for Versions */
export type Version = z.infer<typeof VersionSchema>;

/** TypeScript type for User entities */
export type User = z.infer<typeof UserSchema>;

/** TypeScript type for Content objects */
export type Content = z.infer<typeof ContentSchema>;

// =============================================================================
// ISSUE TYPE GUARDS
// =============================================================================

/**
 * Type guard to check if input matches issue input schema.
 *
 * @param input - Input to validate
 * @returns True if input is valid issue input
 */
export function isIssueInput(input: unknown): input is z.infer<typeof GetIssueInputSchema> {
  return GetIssueInputSchema.safeParse(input).success;
}

/**
 * Type guard to check if input matches comment input schema.
 *
 * @param input - Input to validate
 * @returns True if input is valid comment input
 */
export function isCommentInput(input: unknown): input is z.infer<typeof GetCommentInputSchema> {
  return GetCommentInputSchema.safeParse(input).success;
}
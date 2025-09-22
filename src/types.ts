import { z } from 'zod';

// Input validation schemas for tool parameters
export const WorkspaceInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
});

export const RepositoryInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
});

export const BranchInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  branch_name: z.string().min(1, 'Branch name is required').max(100, 'Branch name too long'),
});

export const PullRequestInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  pull_request_id: z.number().int().positive('Pull request ID must be a positive integer'),
});

export const CreatePullRequestInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  title: z.string().min(1, 'Title is required').max(200, 'Title too long'),
  description: z.string().optional(),
  source_branch: z.string().min(1, 'Source branch is required').max(100, 'Source branch name too long'),
  destination_branch: z.string().min(1, 'Destination branch is required').max(100, 'Destination branch name too long'),
  close_source_branch: z.boolean().optional().default(false),
});

export const CreateRepositoryInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  name: z.string().min(1, 'Repository name is required').max(100, 'Repository name too long').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository name format'),
  description: z.string().optional(),
  is_private: z.boolean().optional().default(true),
  fork_policy: z.enum(['allow_forks', 'no_public_forks', 'no_forks']).optional().default('allow_forks'),
});

export const CreateBranchInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  name: z.string().min(1, 'Branch name is required').max(100, 'Branch name too long'),
  target: z.object({
    hash: z.string().min(1, 'Target hash is required'),
  }),
});

export const CommentInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  pull_request_id: z.number().int().positive('Pull request ID must be a positive integer'),
  content: z.string().min(1, 'Comment content is required').max(5000, 'Comment too long'),
});

export const ListPullRequestsInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
  repo_slug: z.string().min(1, 'Repository slug is required').regex(/^[a-zA-Z0-9_.-]+$/, 'Invalid repository slug format'),
  state: z.enum(['OPEN', 'MERGED', 'DECLINED', 'SUPERSEDED']).optional(),
});

// Configuration schemas
export const ServerConfigSchema = z.object({
  port: z.number().int().min(1).max(65535).default(3000),
  logLevel: z.enum(['error', 'warn', 'info', 'debug']).default('info'),
  rateLimit: z.object({
    maxConcurrent: z.number().int().min(1).default(10),
    minTime: z.number().int().min(0).default(100),
    reservoir: z.number().int().min(1).default(100),
    reservoirRefreshAmount: z.number().int().min(1).default(100),
    reservoirRefreshInterval: z.number().int().min(1000).default(60000),
  }).default({}),
  tokenStorage: z.object({
    encryptionKey: z.string().min(32, 'Encryption key must be at least 32 characters'),
    filePath: z.string().default('./tokens.enc'),
  }).optional(),
});

export type ServerConfig = z.infer<typeof ServerConfigSchema>;

// Token persistence schemas
export const TokenDataSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string().optional(),
  expiresAt: z.number().optional(),
  tokenType: z.string().default('Bearer'),
});

export type TokenData = z.infer<typeof TokenDataSchema>;

// Error types
export class ValidationError extends Error {
  constructor(message: string, public details?: any) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class AuthenticationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthenticationError';
  }
}

export class RateLimitError extends Error {
  constructor(message: string, public retryAfter?: number) {
    super(message);
    this.name = 'RateLimitError';
  }
}

export class BitbucketApiError extends Error {
  constructor(message: string, public statusCode?: number, public response?: any) {
    super(message);
    this.name = 'BitbucketApiError';
  }
}

export const BitbucketOAuthConfigSchema = z.object({
  clientId: z.string(),
  clientSecret: z.string(),
  accessToken: z.string().optional(),
  refreshToken: z.string().optional(),
});

export type BitbucketOAuthConfig = z.infer<typeof BitbucketOAuthConfigSchema>;

// Enhanced OAuth config with validation
export const EnhancedBitbucketOAuthConfigSchema = BitbucketOAuthConfigSchema.extend({
  clientId: z.string().min(1, 'Client ID is required'),
  clientSecret: z.string().min(1, 'Client secret is required'),
  accessToken: z.string().optional(),
  refreshToken: z.string().optional(),
  expiresAt: z.number().optional(),
  tokenType: z.string().default('Bearer'),
});

export type EnhancedBitbucketOAuthConfig = z.infer<typeof EnhancedBitbucketOAuthConfigSchema>;

export const PullRequestSchema = z.object({
  id: z.number(),
  title: z.string(),
  description: z.string().optional(),
  state: z.enum(['OPEN', 'MERGED', 'DECLINED', 'SUPERSEDED']),
  author: z.object({
    display_name: z.string(),
    uuid: z.string(),
  }),
  source: z.object({
    branch: z.object({
      name: z.string(),
    }),
    repository: z.object({
      name: z.string(),
    }),
  }),
  destination: z.object({
    branch: z.object({
      name: z.string(),
    }),
    repository: z.object({
      name: z.string(),
    }),
  }),
  created_on: z.string(),
  updated_on: z.string(),
  links: z.object({
    html: z.object({
      href: z.string(),
    }),
  }),
});

export type PullRequest = z.infer<typeof PullRequestSchema>;

export const CommentSchema = z.object({
  id: z.number(),
  content: z.object({
    raw: z.string(),
  }),
  user: z.object({
    display_name: z.string(),
  }),
  created_on: z.string(),
  updated_on: z.string(),
});

export type Comment = z.infer<typeof CommentSchema>;

export interface BitbucketApiResponse<T> {
  values: T[];
  page?: number;
  pagelen?: number;
  size?: number;
  next?: string;
}

export const WorkspaceSchema = z.object({
  uuid: z.string(),
  name: z.string(),
  slug: z.string(),
  is_private: z.boolean(),
  created_on: z.string(),
  updated_on: z.string(),
  links: z.object({
    html: z.object({
      href: z.string(),
    }),
    avatar: z.object({
      href: z.string(),
    }).optional(),
  }),
});

export type Workspace = z.infer<typeof WorkspaceSchema>;

export const RepositorySchema = z.object({
  uuid: z.string(),
  name: z.string(),
  full_name: z.string(),
  description: z.string().optional(),
  is_private: z.boolean(),
  fork_policy: z.enum(['allow_forks', 'no_public_forks', 'no_forks']),
  created_on: z.string(),
  updated_on: z.string(),
  size: z.number(),
  language: z.string().optional(),
  has_issues: z.boolean(),
  has_wiki: z.boolean(),
  mainbranch: z.object({
    name: z.string(),
  }).optional(),
  owner: z.object({
    display_name: z.string(),
    uuid: z.string(),
  }),
  workspace: z.object({
    name: z.string(),
    slug: z.string(),
  }),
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

export type Repository = z.infer<typeof RepositorySchema>;

export const BranchSchema = z.object({
  name: z.string(),
  target: z.object({
    hash: z.string(),
    date: z.string(),
    author: z.object({
      user: z.object({
        display_name: z.string(),
        uuid: z.string(),
      }).optional(),
    }),
    message: z.string(),
  }),
  links: z.object({
    commits: z.object({
      href: z.string(),
    }),
    html: z.object({
      href: z.string(),
    }),
  }),
});

export type Branch = z.infer<typeof BranchSchema>;

// Input validation helper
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

// Sanitization helper
export function sanitizeString(input: string): string {
  return input
    .replace(/[<>"'&]/g, '') // Remove HTML/script injection characters
    .trim()
    .substring(0, 1000); // Limit length
}

// Type guard helpers
export function isWorkspaceInput(input: unknown): input is z.infer<typeof WorkspaceInputSchema> {
  return WorkspaceInputSchema.safeParse(input).success;
}

export function isRepositoryInput(input: unknown): input is z.infer<typeof RepositoryInputSchema> {
  return RepositoryInputSchema.safeParse(input).success;
}

export function isBranchInput(input: unknown): input is z.infer<typeof BranchInputSchema> {
  return BranchInputSchema.safeParse(input).success;
}

export function isPullRequestInput(input: unknown): input is z.infer<typeof PullRequestInputSchema> {
  return PullRequestInputSchema.safeParse(input).success;
}
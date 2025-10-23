# Bitbucket MCP Server - Developer Documentation

> **Version:** 2.0
> **Last Updated:** October 23, 2025
> **Target Audience:** Developers contributing to or extending the Bitbucket MCP Server

This comprehensive guide covers the architecture, development workflow, and best practices for working with the Bitbucket MCP Server codebase.

---

## Table of Contents

1. [Project Architecture Overview](#1-project-architecture-overview)
2. [Directory Structure](#2-directory-structure)
3. [Setting Up Development Environment](#3-setting-up-development-environment)
4. [Building and Running](#4-building-and-running)
5. [Code Standards and Patterns](#5-code-standards-and-patterns)
6. [Adding New Tools](#6-adding-new-tools)
7. [Authentication System](#7-authentication-system)
8. [Error Handling](#8-error-handling)
9. [Logging System](#9-logging-system)
10. [Rate Limiting](#10-rate-limiting)
11. [Git Workflow and Branching](#11-git-workflow-and-branching)
12. [Testing Strategy](#12-testing-strategy)
13. [Contribution Guidelines](#13-contribution-guidelines)
14. [Troubleshooting for Developers](#14-troubleshooting-for-developers)
15. [Resources and References](#15-resources-and-references)

---

## 1. Project Architecture Overview

### 1.1 v2.0 Architecture

The Bitbucket MCP Server v2.0 uses a **simplified token-based authentication architecture** without OAuth flows:

```
┌─────────────────────────────────────────────────────────────────┐
│                     Bitbucket MCP Server v2.0                   │
│                                                                 │
│  ┌───────────────────────────────────────────────────────────┐ │
│  │                    MCP Server (index.ts)                   │ │
│  │  - Request routing and lifecycle management               │ │
│  │  - Tool module orchestration                              │ │
│  │  - Server initialization and shutdown                     │ │
│  └────────────────┬──────────────────────────────────────────┘ │
│                   │                                             │
│  ┌────────────────┴──────────────────────────────────────────┐ │
│  │              Core Services & Infrastructure               │ │
│  │                                                            │ │
│  │  ┌─────────────┐  ┌──────────────┐  ┌─────────────────┐  │ │
│  │  │ AuthService │  │ ErrorHandler │  │  RateLimiter    │  │ │
│  │  │             │  │              │  │                 │  │ │
│  │  │ - API Token │  │ - Retry      │  │ - Bottleneck    │  │ │
│  │  │ - Repo Token│  │ - Backoff    │  │ - Concurrency   │  │ │
│  │  │ - Headers   │  │ - Classify   │  │ - Queue         │  │ │
│  │  └─────────────┘  └──────────────┘  └─────────────────┘  │ │
│  │                                                            │ │
│  │  ┌─────────────┐  ┌──────────────┐  ┌─────────────────┐  │ │
│  │  │   Logger    │  │ ConfigMgr    │  │ TokenValidator  │  │ │
│  │  │             │  │              │  │                 │  │ │
│  │  │ - Pino/     │  │ - Env Vars   │  │ - Token Check   │  │ │
│  │  │   Winston   │  │ - Validation │  │ - API Test      │  │ │
│  │  │ - Structured│  │ - Singleton  │  │ - Error Report  │  │ │
│  │  └─────────────┘  └──────────────┘  └─────────────────┘  │ │
│  └────────────────────────────────────────────────────────────┘ │
│                                                                 │
│  ┌───────────────────────────────────────────────────────────┐ │
│  │                 Bitbucket API Clients                      │ │
│  │                                                            │ │
│  │  ┌──────────────┐  ┌────────────┐  ┌──────────────────┐  │ │
│  │  │ Base Client  │  │  Workspace │  │   Repository     │  │ │
│  │  │              │  │   Client   │  │     Client       │  │ │
│  │  │ - HTTP Core  │  │            │  │                  │  │ │
│  │  │ - Auth       │  │ - List     │  │ - CRUD           │  │ │
│  │  │ - Headers    │  │ - Get      │  │ - Settings       │  │ │
│  │  └──────────────┘  └────────────┘  └──────────────────┘  │ │
│  │                                                            │ │
│  │  ┌──────────────┐  ┌────────────┐  ┌──────────────────┐  │ │
│  │  │    Branch    │  │ PullRequest│  │     Commit       │  │ │
│  │  │    Client    │  │   Client   │  │     Client       │  │ │
│  │  │              │  │            │  │                  │  │ │
│  │  │ - List       │  │ - CRUD     │  │ - List           │  │ │
│  │  │ - Create     │  │ - Review   │  │ - Diff           │  │ │
│  │  │ - Delete     │  │ - Merge    │  │ - Patch          │  │ │
│  │  └──────────────┘  └────────────┘  └──────────────────┘  │ │
│  │                                                            │ │
│  │  ┌──────────────┐                                         │ │
│  │  │    Issue     │                                         │ │
│  │  │    Client    │                                         │ │
│  │  │              │                                         │ │
│  │  │ - List       │                                         │ │
│  │  │ - CRUD       │                                         │ │
│  │  │ - Comment    │                                         │ │
│  │  └──────────────┘                                         │ │
│  └────────────────────────────────────────────────────────────┘ │
│                                                                 │
│  ┌───────────────────────────────────────────────────────────┐ │
│  │                   MCP Tool Modules                         │ │
│  │                  (extend BaseTool)                         │ │
│  │                                                            │ │
│  │  ┌──────────────┐  ┌────────────┐  ┌──────────────────┐  │ │
│  │  │  Workspace   │  │ Repository │  │     Branch       │  │ │
│  │  │    Tools     │  │   Tools    │  │     Tools        │  │ │
│  │  │              │  │            │  │                  │  │ │
│  │  │ - list_work  │  │ - list     │  │ - list           │  │ │
│  │  │   spaces     │  │ - create   │  │ - create         │  │ │
│  │  │ - get_work   │  │ - delete   │  │ - delete         │  │ │
│  │  │   space      │  │            │  │ - get_model      │  │ │
│  │  └──────────────┘  └────────────┘  └──────────────────┘  │ │
│  │                                                            │ │
│  │  ┌──────────────┐  ┌────────────┐  ┌──────────────────┐  │ │
│  │  │ PullRequest  │  │   Commit   │  │      Issue       │  │ │
│  │  │    Tools     │  │   Tools    │  │     Tools        │  │ │
│  │  │              │  │            │  │                  │  │ │
│  │  │ - list       │  │ - list     │  │ - list           │  │ │
│  │  │ - create     │  │ - get      │  │ - create         │  │ │
│  │  │ - approve    │  │ - diff     │  │ - update         │  │ │
│  │  │ - merge      │  │ - patch    │  │ - comment        │  │ │
│  │  └──────────────┘  └────────────┘  └──────────────────┘  │ │
│  └────────────────────────────────────────────────────────────┘ │
│                                                                 │
│  ┌───────────────────────────────────────────────────────────┐ │
│  │                   Type System (Zod)                        │ │
│  │                                                            │ │
│  │  - Input validation schemas                               │ │
│  │  - Type definitions (TypeScript)                          │ │
│  │  - Common types and utilities                             │ │
│  │  - Error types (ValidationError, ApiError, etc.)          │ │
│  └────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                              ↕
                    ┌──────────────────┐
                    │  Bitbucket API   │
                    │  (REST v2.0)     │
                    └──────────────────┘
```

### 1.2 Core Components

#### MCP Server (`src/index.ts`)
The central orchestrator responsible for:
- Server lifecycle management (startup, shutdown)
- Service initialization (auth, logger, error handler, rate limiter)
- Tool module registration and request routing
- Error handling and graceful degradation

#### Authentication Service (`src/auth-service.ts`)
Stateless token-based authentication supporting:
- **API Token Authentication**: HTTP Basic Auth (username + token)
- **Repository Token Authentication**: Bearer token
- No token refresh or expiration handling (tokens are long-lived)

#### API Clients (`src/clients/`)
Specialized HTTP clients for different Bitbucket API domains:
- **BaseClient**: Common HTTP functionality, auth headers, error handling
- **WorkspaceClient**: Workspace operations
- **RepositoryClient**: Repository CRUD operations
- **BranchClient**: Branch management
- **PullRequestClient**: PR workflows
- **CommitClient**: Commit history and diffs
- **IssueClient**: Issue tracking

#### Tool Modules (`src/tools/`)
MCP-compliant tool implementations extending BaseTool:
- Each module handles a specific domain (workspaces, repos, branches, PRs, commits, issues)
- Provides tool definitions and handler functions
- Integrates validation, error handling, rate limiting, and logging

### 1.3 Data Flow and Request Lifecycle

```
1. Claude → MCP Request (stdio)
             ↓
2. MCP Server (index.ts) receives request
             ↓
3. Route to appropriate tool handler
             ↓
4. BaseTool performs:
   - Input validation (Zod schemas)
   - Input sanitization (prevent injection)
             ↓
5. Execute operation with safeguards:
   - Rate limiting (queue request)
   - Structured logging (start)
             ↓
6. API Client makes HTTP request:
   - Add auth headers (AuthService)
   - Make request (axios)
             ↓
7. Error Handler (if error):
   - Classify error type
   - Apply retry logic (exponential backoff)
   - Format error response
             ↓
8. Format successful response:
   - Convert to JSON
   - Apply size limits
             ↓
9. Return MCP response (stdio)
             ↓
10. Claude receives formatted result
```

### 1.4 Tool System Design

The tool system uses inheritance to share common functionality:

```typescript
/**
 * BaseTool Abstract Class
 * Provides common functionality for all tools
 */
abstract class BaseTool {
  protected client: BitbucketClient;
  protected logger;
  protected errorHandler;
  protected rateLimiter;

  // Abstract methods each tool must implement
  abstract getTools(): Tool[];
  abstract getHandlers(): Map<string, ToolHandler>;

  // Shared utility methods
  protected validateAndSanitizeInput<T>(schema, input, toolName): T
  protected executeWithSafeguards<T>(operation, context): Promise<T>
  protected executeWithRetry<T>(operation, context): Promise<T>
  protected createToolResponse<T>(operation, context): Promise<ToolResponse>
  protected createSuccessResponse(data): ToolResponse
  protected createErrorResponse(error, toolName): ToolResponse
}

/**
 * Concrete Tool Implementation Example
 */
class BranchTools extends BaseTool {
  getTools(): Tool[] {
    return [
      {
        name: 'list_branches',
        description: 'List all branches in a repository',
        inputSchema: {
          type: 'object',
          properties: {
            workspace: { type: 'string' },
            repo_slug: { type: 'string' }
          }
        }
      }
    ];
  }

  getHandlers(): Map<string, ToolHandler> {
    const handlers = new Map();
    handlers.set('list_branches', this.handleListBranches.bind(this));
    return handlers;
  }

  private async handleListBranches(args: any): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        const validated = this.validateAndSanitizeInput(schema, args, 'list_branches');
        return this.client.branch.listBranches(validated.workspace, validated.repo_slug);
      },
      { toolName: 'list_branches', operationName: 'list_branches' }
    );
  }
}
```

---

## 2. Directory Structure

```
bitbucket-mcp/
├── .claude/                      # Claude-specific configuration
│   └── tokens.enc               # (v1.0 only - removed in v2.0)
│
├── dist/                         # Compiled JavaScript output (from tsc)
│   ├── index.js                 # Compiled main entry point
│   ├── index.d.ts               # TypeScript declarations
│   ├── clients/                 # Compiled API clients
│   ├── tools/                   # Compiled tool modules
│   └── types/                   # Compiled type definitions
│
├── docs/                         # Project documentation
│   ├── v2.0-architecture.md     # v2.0 simplification plan
│   └── ...                      # Other documentation files
│
├── logs/                         # Log files (when file logging enabled)
│   └── bitbucket-mcp.log        # Main application log file
│
├── node_modules/                 # npm dependencies (gitignored)
│
├── src/                          # TypeScript source code
│   ├── index.ts                 # Main MCP server entry point
│   │
│   ├── auth-service.ts          # Token-based authentication service
│   ├── config.ts                # Configuration management (singleton)
│   ├── error-handler.ts         # Centralized error handling and retry
│   ├── logger.ts                # Structured logging (Pino/Winston)
│   ├── rate-limiter.ts          # API rate limiting (Bottleneck)
│   ├── token-validator.ts       # Token validation on startup
│   ├── types.ts                 # Common type definitions
│   ├── version.ts               # Dynamic version from package.json
│   │
│   ├── clients/                 # Bitbucket API HTTP clients
│   │   ├── index.ts             # Client exports
│   │   ├── base-client.ts       # Abstract base client with auth
│   │   ├── bitbucket-client.ts  # Main client aggregator
│   │   ├── workspace-client.ts  # Workspace operations
│   │   ├── repository-client.ts # Repository CRUD
│   │   ├── branch-client.ts     # Branch management
│   │   ├── pull-request-client.ts # PR workflows
│   │   ├── commit-client.ts     # Commit history
│   │   └── issue-client.ts      # Issue tracking
│   │
│   ├── tools/                   # MCP tool implementations
│   │   ├── index.ts             # Tool exports
│   │   ├── base-tool.ts         # Abstract base class for all tools
│   │   ├── workspace-tools.ts   # Workspace management tools
│   │   ├── repository-tools.ts  # Repository CRUD tools
│   │   ├── branch-tools.ts      # Branch management tools
│   │   ├── pull-request-tools.ts # Pull request tools
│   │   ├── commit-tools.ts      # Commit analysis tools
│   │   └── issue-tools.ts       # Issue tracking tools
│   │
│   └── types/                   # Type definitions and schemas
│       ├── index.ts             # Type exports
│       ├── common.ts            # Common types and utilities
│       ├── workspace/           # Workspace type definitions
│       │   ├── index.ts
│       │   ├── schemas.ts       # Zod validation schemas
│       │   └── types.ts         # TypeScript interfaces
│       ├── repository/          # Repository type definitions
│       ├── branch/              # Branch type definitions
│       ├── pull-request/        # Pull request type definitions
│       ├── commit/              # Commit type definitions
│       └── issue/               # Issue type definitions
│
├── .env                          # Local environment variables (gitignored)
├── .env.example                  # Environment variable template
├── .env.sample                   # Sample configuration
├── .eslintrc.json                # ESLint configuration
├── .gitignore                    # Git ignore rules
├── CLAUDE.md                     # Project instructions for Claude
├── DEVELOPER.md                  # This file - developer documentation
├── LICENSE                       # MIT License
├── package.json                  # npm package configuration
├── package-lock.json             # Locked dependency versions
├── README.md                     # User-facing documentation
├── tsconfig.json                 # TypeScript compiler configuration
└── THIRD-PARTY-NOTICES.txt      # Third-party license notices
```

### Key Files and Their Purpose

| File | Purpose |
|------|---------|
| `src/index.ts` | Main entry point, server initialization, request routing |
| `src/auth-service.ts` | Token-based authentication (API Token or Repository Token) |
| `src/config.ts` | Configuration manager (singleton), environment variable validation |
| `src/error-handler.ts` | Error classification, retry logic, exponential backoff |
| `src/logger.ts` | Structured logging with Pino/Winston |
| `src/rate-limiter.ts` | API rate limiting using Bottleneck library |
| `src/token-validator.ts` | Validates tokens on startup by making test API call |
| `src/tools/base-tool.ts` | Abstract base class providing common tool functionality |
| `src/clients/base-client.ts` | Abstract base HTTP client with authentication |
| `src/types/common.ts` | Common types, validation utilities, error classes |
| `tsconfig.json` | TypeScript compiler settings (ES2022, ESNext modules) |
| `package.json` | Project metadata, dependencies, scripts |
| `.env` | Local environment variables (never commit this file) |

---

## 3. Setting Up Development Environment

### 3.1 Prerequisites

- **Node.js**: Version 18.0.0 or higher
- **npm**: Comes with Node.js
- **Git**: For version control
- **Text Editor**: VS Code recommended (TypeScript support)

### 3.2 Installation Steps

```bash
# 1. Clone the repository
git clone git@bitbucket.org:gohcl/bitbucket-mcp.git
cd bitbucket-mcp

# 2. Install dependencies
npm install

# 3. Create local environment file from template
cp .env.example .env

# 4. Edit .env and configure authentication
# Method 1: API Token (username + token)
BITBUCKET_USERNAME=your_username
BITBUCKET_API_TOKEN=ATBBT...your_token_here

# OR Method 2: Repository Token
BITBUCKET_REPOSITORY_ACCESS_TOKEN=your_repository_token

# Optional: Set default workspace
BITBUCKET_WORKSPACE=gohcl

# 5. Build the project
npm run build

# 6. Verify installation
npm start
```

### 3.3 Getting Bitbucket Tokens

#### API Token (Recommended for Development)

1. Go to **Bitbucket Settings** → **Personal settings** → **App passwords**
2. Click **Create app password**
3. Name: `MCP Development`
4. Permissions:
   - **Repositories**: Read, Write, Admin
   - **Pull requests**: Read, Write
   - **Issues**: Read, Write
5. Copy the generated token (starts with `ATBBT`)
6. Add to `.env`:
   ```bash
   BITBUCKET_USERNAME=your_username
   BITBUCKET_API_TOKEN=ATBBT...
   ```

#### Repository Access Token

1. Go to **Repository Settings** → **Access tokens**
2. Click **Create token**
3. Configure permissions
4. Copy the token
5. Add to `.env`:
   ```bash
   BITBUCKET_REPOSITORY_ACCESS_TOKEN=your_token
   ```

### 3.4 IDE Setup (VS Code)

Recommended extensions:
- **ESLint** - `dbaeumer.vscode-eslint`
- **TypeScript** - Built-in
- **Prettier** - `esbenp.prettier-vscode` (optional)

Settings (`.vscode/settings.json`):
```json
{
  "editor.formatOnSave": true,
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": true
  },
  "typescript.tsdk": "node_modules/typescript/lib"
}
```

---

## 4. Building and Running

### 4.1 Available npm Scripts

```bash
# Compile TypeScript to JavaScript (output to dist/)
npm run build

# Watch mode - recompile on file changes
npm run dev

# Run the compiled server
npm start

# Run ESLint code quality checks
npm run lint

# Run Jest tests
npm test
```

### 4.2 Development Workflow

```bash
# Terminal 1: Watch mode for continuous compilation
npm run dev

# Terminal 2: Run the server (restart after code changes)
npm start

# Terminal 3: Run tests
npm test
```

### 4.3 Build Process Details

The build process uses TypeScript compiler (`tsc`):

1. **Source**: `src/**/*.ts`
2. **Output**: `dist/**/*.js` (ES modules)
3. **Declarations**: `dist/**/*.d.ts` (for type checking)
4. **Source Maps**: `dist/**/*.js.map` (for debugging)

TypeScript configuration (`tsconfig.json`):
```json
{
  "compilerOptions": {
    "target": "ES2022",           // Modern JavaScript features
    "module": "ESNext",           // ES modules
    "moduleResolution": "node",   // Node.js resolution
    "outDir": "./dist",           // Output directory
    "rootDir": "./src",           // Source directory
    "strict": true,               // Strict type checking
    "esModuleInterop": true,      // CommonJS/ES module compatibility
    "declaration": true,          // Generate .d.ts files
    "sourceMap": true             // Generate source maps
  }
}
```

### 4.4 Running in Production

For production deployment:

```bash
# Build with production optimizations
NODE_ENV=production npm run build

# Run with production settings
NODE_ENV=production npm start
```

Production environment variables:
```bash
NODE_ENV=production
LOG_LEVEL=info
ENABLE_CONSOLE_LOGGING=false
ENABLE_FILE_LOGGING=true
LOG_FILE_PATH=/var/log/bitbucket-mcp/app.log
```

---

## 5. Code Standards and Patterns

### 5.1 TypeScript Patterns

#### Strict Type Safety

Always use strict TypeScript:
```typescript
// ✅ Good: Explicit types
function processRepository(workspace: string, repoSlug: string): Promise<Repository> {
  return this.client.repository.getRepository(workspace, repoSlug);
}

// ❌ Bad: Implicit any
function processRepository(workspace, repoSlug) {
  return this.client.repository.getRepository(workspace, repoSlug);
}
```

#### Interface vs Type

Prefer `interface` for object shapes, `type` for unions/intersections:
```typescript
// ✅ Good: Interface for object structure
interface Repository {
  uuid: string;
  name: string;
  full_name: string;
  is_private: boolean;
}

// ✅ Good: Type for union
type AuthMethod = 'API_TOKEN' | 'REPOSITORY_TOKEN';

// ✅ Good: Type for complex types
type ToolResponse = CallToolResult;
```

#### Async/Await

Always use async/await, never callbacks:
```typescript
// ✅ Good: Async/await
async function fetchBranches(workspace: string, repoSlug: string): Promise<Branch[]> {
  const response = await this.client.branch.listBranches(workspace, repoSlug);
  return response.values;
}

// ❌ Bad: Callbacks
function fetchBranches(workspace: string, repoSlug: string, callback: Function) {
  this.client.branch.listBranches(workspace, repoSlug, callback);
}
```

### 5.2 Error Handling Approach

#### Use Custom Error Types

```typescript
// ✅ Good: Custom error types
throw new ValidationError('Invalid repository slug', { slug: repoSlug });
throw new AuthenticationError('Token expired');
throw new RateLimitError('Rate limit exceeded', retryAfter);
throw new BitbucketApiError('Repository not found', 404, responseData);

// ❌ Bad: Generic errors
throw new Error('Something went wrong');
```

#### Handle Errors at Appropriate Levels

```typescript
// ✅ Good: Let BaseTool handle errors
async handleListBranches(args: any): Promise<ToolResponse> {
  return this.createToolResponse(
    async () => {
      const validated = this.validateAndSanitizeInput(schema, args, 'list_branches');
      return this.client.branch.listBranches(validated.workspace, validated.repo_slug);
    },
    { toolName: 'list_branches', operationName: 'list_branches' }
  );
}

// ❌ Bad: Manual try/catch in every handler
async handleListBranches(args: any): Promise<ToolResponse> {
  try {
    const validated = this.validateAndSanitizeInput(schema, args, 'list_branches');
    const result = await this.client.branch.listBranches(validated.workspace, validated.repo_slug);
    return this.createSuccessResponse(result);
  } catch (error) {
    return this.createErrorResponse(error, 'list_branches');
  }
}
```

### 5.3 Logging Patterns

#### Structured Logging

Always use structured logging with context:
```typescript
// ✅ Good: Structured logging
this.logger.info('Repository created', {
  operation: 'create_repository',
  workspace: 'gohcl',
  repository: 'my-repo',
  isPrivate: true
});

// ❌ Bad: String-only logging
console.log('Repository created: gohcl/my-repo');
```

#### Log Levels

Use appropriate log levels:
- **error**: Errors that require attention
- **warn**: Warnings and retryable errors
- **info**: Important state changes and operations
- **debug**: Detailed debugging information

```typescript
// Error - something went wrong
this.logger.error('Failed to authenticate', error, {
  operation: 'token_validation',
  errorCode: error.code
});

// Warn - recoverable issue
this.logger.warn('Rate limit approaching', {
  operation: 'api_request',
  remainingRequests: 10
});

// Info - normal operation
this.logger.info('Tool executed successfully', {
  operation: 'tool_execution',
  tool: 'list_repositories',
  duration: 250
});

// Debug - detailed info
this.logger.debug('Request parameters', {
  operation: 'api_request',
  method: 'GET',
  url: '/repositories/gohcl'
});
```

### 5.4 Authentication Integration

#### Use AuthService for Authentication

```typescript
// ✅ Good: Use AuthService
class BaseClient {
  constructor(protected authService: AuthService) {}

  protected async request(method: string, url: string): Promise<any> {
    const authHeader = this.authService.getAuthHeader();
    const headers = {
      [authHeader.name]: authHeader.value,
      'Content-Type': 'application/json'
    };
    return axios({ method, url, headers });
  }
}

// ❌ Bad: Manual auth header construction
class BaseClient {
  protected async request(method: string, url: string): Promise<any> {
    const token = process.env.BITBUCKET_API_TOKEN;
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    return axios({ method, url, headers });
  }
}
```

### 5.5 Rate Limiting Usage

#### Use RateLimiter for API Calls

```typescript
// ✅ Good: Use rate limiter
async listRepositories(workspace: string): Promise<Repository[]> {
  return this.rateLimiter.execute(
    () => this.makeApiCall(workspace),
    {
      operationName: 'list_repositories',
      toolName: 'list_repositories',
      priority: 5
    }
  );
}

// ❌ Bad: Direct API calls without rate limiting
async listRepositories(workspace: string): Promise<Repository[]> {
  return this.makeApiCall(workspace);
}
```

---

## 6. Adding New Tools

### 6.1 Tool System Architecture

The tool system uses an object-oriented approach with inheritance:

```
BaseTool (abstract)
├── Provides common functionality
├── Validation, sanitization
├── Error handling, retry logic
├── Rate limiting, logging
└── Response formatting

Concrete Tool Classes (extend BaseTool)
├── WorkspaceTools
├── RepositoryTools
├── BranchTools
├── PullRequestTools
├── CommitTools
└── IssueTools
```

### 6.2 Creating a New Tool Module

Follow these steps to add a new tool category:

#### Step 1: Create Type Definitions

Create directory: `src/types/my-feature/`

```typescript
// src/types/my-feature/types.ts
/**
 * TypeScript interfaces for My Feature
 */
export interface MyFeature {
  uuid: string;
  name: string;
  description: string;
  created_on: string;
}

// src/types/my-feature/schemas.ts
/**
 * Zod validation schemas for My Feature
 */
import { z } from 'zod';

export const MyFeatureSchema = z.object({
  uuid: z.string().uuid(),
  name: z.string().min(1),
  description: z.string().optional(),
  created_on: z.string(),
});

export const CreateMyFeatureInputSchema = z.object({
  workspace: z.string().min(1),
  repo_slug: z.string().min(1),
  name: z.string().min(1).max(100),
  description: z.string().optional(),
});

export type CreateMyFeatureInput = z.infer<typeof CreateMyFeatureInputSchema>;

// src/types/my-feature/index.ts
export * from './types.js';
export * from './schemas.js';
```

#### Step 2: Create API Client

```typescript
// src/clients/my-feature-client.ts
import { BaseClient } from './base-client.js';
import type { MyFeature, CreateMyFeatureInput } from '../types/my-feature/index.js';

/**
 * Client for My Feature API operations.
 *
 * Handles HTTP requests to the Bitbucket My Feature endpoints,
 * providing type-safe methods for CRUD operations.
 */
export class MyFeatureClient extends BaseClient {
  /**
   * Lists all features in a repository.
   *
   * @param workspace - Workspace slug
   * @param repoSlug - Repository slug
   * @returns Array of features
   */
  async listFeatures(workspace: string, repoSlug: string): Promise<MyFeature[]> {
    const response = await this.get<{ values: MyFeature[] }>(
      `/repositories/${workspace}/${repoSlug}/my-features`
    );
    return response.values;
  }

  /**
   * Creates a new feature in a repository.
   *
   * @param workspace - Workspace slug
   * @param repoSlug - Repository slug
   * @param data - Feature creation data
   * @returns Created feature
   */
  async createFeature(
    workspace: string,
    repoSlug: string,
    data: CreateMyFeatureInput
  ): Promise<MyFeature> {
    return this.post<MyFeature>(
      `/repositories/${workspace}/${repoSlug}/my-features`,
      data
    );
  }
}
```

Update `src/clients/bitbucket-client.ts`:
```typescript
import { MyFeatureClient } from './my-feature-client.js';

export class BitbucketClient {
  public readonly myFeature: MyFeatureClient;

  constructor(authService: AuthService) {
    // ... other clients ...
    this.myFeature = new MyFeatureClient(authService);
  }
}
```

#### Step 3: Create Tool Module

```typescript
// src/tools/my-feature-tools.ts
import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { BaseTool, ToolHandler, ToolResponse } from './base-tool.js';
import { CreateMyFeatureInputSchema } from '../types/my-feature/index.js';

/**
 * MCP tools for My Feature operations.
 *
 * Provides tools for managing features in Bitbucket repositories,
 * including listing, creating, and managing features.
 */
export class MyFeatureTools extends BaseTool {
  /**
   * Returns the MCP tool definitions for My Feature operations.
   *
   * @returns Array of tool definitions
   */
  getTools(): Tool[] {
    return [
      {
        name: 'list_features',
        description: 'List all features in a repository',
        inputSchema: {
          type: 'object',
          properties: {
            workspace: {
              type: 'string',
              description: 'Workspace slug (e.g., "gohcl")'
            },
            repo_slug: {
              type: 'string',
              description: 'Repository slug (e.g., "my-repo")'
            }
          },
          required: ['workspace', 'repo_slug']
        }
      },
      {
        name: 'create_feature',
        description: 'Create a new feature in a repository',
        inputSchema: {
          type: 'object',
          properties: {
            workspace: {
              type: 'string',
              description: 'Workspace slug'
            },
            repo_slug: {
              type: 'string',
              description: 'Repository slug'
            },
            name: {
              type: 'string',
              description: 'Feature name'
            },
            description: {
              type: 'string',
              description: 'Feature description (optional)'
            }
          },
          required: ['workspace', 'repo_slug', 'name']
        }
      }
    ];
  }

  /**
   * Returns the handler functions for My Feature tools.
   *
   * @returns Map of tool names to handler functions
   */
  getHandlers(): Map<string, ToolHandler> {
    const handlers = new Map<string, ToolHandler>();
    handlers.set('list_features', this.handleListFeatures.bind(this));
    handlers.set('create_feature', this.handleCreateFeature.bind(this));
    return handlers;
  }

  /**
   * Handler for the list_features tool.
   *
   * Lists all features in a repository with error handling and validation.
   *
   * @param args - Tool arguments
   * @returns MCP tool response with feature list
   */
  private async handleListFeatures(args: any): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Extract and validate required parameters
        const { workspace, repo_slug } = this.extractWorkspaceAndRepo(args);

        // Make API call to list features
        const features = await this.client.myFeature.listFeatures(workspace, repo_slug);

        return {
          features,
          count: features.length,
          workspace,
          repository: repo_slug
        };
      },
      {
        toolName: 'list_features',
        operationName: 'list_features',
        args
      }
    );
  }

  /**
   * Handler for the create_feature tool.
   *
   * Creates a new feature with validation and error handling.
   *
   * @param args - Tool arguments
   * @returns MCP tool response with created feature
   */
  private async handleCreateFeature(args: any): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate input against schema
        const validated = this.validateAndSanitizeInput(
          CreateMyFeatureInputSchema,
          args,
          'create_feature'
        );

        // Create the feature
        const feature = await this.client.myFeature.createFeature(
          validated.workspace,
          validated.repo_slug,
          validated
        );

        return {
          feature,
          message: `Feature "${feature.name}" created successfully`
        };
      },
      {
        toolName: 'create_feature',
        operationName: 'create_feature',
        args
      }
    );
  }
}
```

#### Step 4: Register Tool Module

Update `src/tools/index.ts`:
```typescript
export { MyFeatureTools } from './my-feature-tools.js';
```

Update `src/index.ts`:
```typescript
import { MyFeatureTools } from './tools/index.js';

// In initializeToolModules()
this.toolModules = [
  new WorkspaceTools(this.bitbucketClient),
  new RepositoryTools(this.bitbucketClient),
  new BranchTools(this.bitbucketClient),
  new PullRequestTools(this.bitbucketClient),
  new CommitTools(this.bitbucketClient),
  new IssueTools(this.bitbucketClient),
  new MyFeatureTools(this.bitbucketClient), // Add new tool module
];
```

#### Step 5: Test the New Tool

```bash
# Build the project
npm run build

# Run the server
npm start

# Test with MCP Inspector or Claude
# The new tools should appear in the tool list:
# - list_features
# - create_feature
```

### 6.3 Tool Development Best Practices

1. **Input Validation**: Always validate inputs with Zod schemas
2. **Error Handling**: Use `createToolResponse()` for automatic error handling
3. **Logging**: Let BaseTool handle logging automatically
4. **Rate Limiting**: All API calls are automatically rate-limited
5. **Documentation**: Add comprehensive JSDoc comments
6. **Type Safety**: Use TypeScript interfaces for all data structures
7. **Security**: Sanitize all user inputs (BaseTool does this automatically)

---

## 7. Authentication System

### 7.1 How AuthService Works

The authentication service is stateless and supports two methods:

```typescript
// Method 1: API Token (HTTP Basic Auth)
const authConfig = {
  method: AuthMethod.API_TOKEN,
  username: 'myusername',
  apiToken: 'ATBBT...',
  workspace: 'gohcl'  // optional
};

// Method 2: Repository Token (Bearer token)
const authConfig = {
  method: AuthMethod.REPOSITORY_TOKEN,
  repositoryToken: 'token_here',
  workspace: 'gohcl'  // optional
};

const authService = new AuthService(authConfig);
const authHeader = authService.getAuthHeader();
// Returns: { name: 'Authorization', value: 'Basic ...' } or { name: 'Authorization', value: 'Bearer ...' }
```

### 7.2 Token Validation Flow

```
Startup Sequence:
1. ConfigManager validates environment variables
2. AuthService created with detected method
3. TokenValidator makes test API call
4. If successful, server starts
5. If failed, server exits with error message

Token Validation (token-validator.ts):
┌─────────────────────────────────────────┐
│ validateAuthenticationToken()           │
│                                         │
│ 1. Get auth header from AuthService    │
│ 2. Make test API call to /user         │
│ 3. Handle response:                    │
│    ✅ 200: Valid token                 │
│    ❌ 401/403: Invalid/expired         │
│    ❌ Network: Connection error        │
│ 4. Return validation result            │
└─────────────────────────────────────────┘
```

### 7.3 Adding New Authentication Methods

To add a new authentication method (not recommended unless required):

1. **Update AuthMethod enum** (`src/types.ts`):
```typescript
export enum AuthMethod {
  API_TOKEN = 'API_TOKEN',
  REPOSITORY_TOKEN = 'REPOSITORY_TOKEN',
  NEW_METHOD = 'NEW_METHOD'  // Add new method
}
```

2. **Update AuthConfig type**:
```typescript
export type AuthConfig =
  | { method: AuthMethod.API_TOKEN; username: string; apiToken: string; workspace?: string }
  | { method: AuthMethod.REPOSITORY_TOKEN; repositoryToken: string; workspace?: string }
  | { method: AuthMethod.NEW_METHOD; newField: string; workspace?: string };  // Add new config
```

3. **Implement in AuthService** (`src/auth-service.ts`):
```typescript
public getAuthHeader(): AuthHeader {
  switch (this.config.method) {
    case AuthMethod.API_TOKEN:
      return this.getBasicAuthHeader();
    case AuthMethod.REPOSITORY_TOKEN:
      return this.getBearerAuthHeader();
    case AuthMethod.NEW_METHOD:
      return this.getNewMethodAuthHeader();  // Implement new method
    default:
      throw new Error(`Unknown authentication method`);
  }
}

private getNewMethodAuthHeader(): AuthHeader {
  // Implement new authentication logic
  return {
    name: 'Authorization',
    value: `NewScheme ${this.config.newField}`
  };
}
```

4. **Update ConfigManager** (`src/config.ts`) to detect and validate new method

### 7.4 Testing Authentication

```typescript
// Manual test
import { createAuthService } from './auth-service.js';
import { validateAuthenticationToken } from './token-validator.js';

const authConfig = {
  method: AuthMethod.API_TOKEN,
  username: 'test',
  apiToken: 'ATBBT...'
};

const authService = createAuthService(authConfig);
const result = await validateAuthenticationToken(authService);

if (result.isValid) {
  console.log('Authentication successful');
} else {
  console.error('Authentication failed:', result.errorMessage);
}
```

---

## 8. Error Handling

### 8.1 Error Classes and Hierarchy

```
Error (JavaScript base)
└── Custom Error Classes
    ├── ValidationError
    │   - Input validation failures
    │   - Schema validation errors
    │   - Field-level validation details
    │
    ├── AuthenticationError
    │   - Token invalid/expired
    │   - Insufficient permissions
    │   - 401/403 HTTP responses
    │
    ├── RateLimitError
    │   - API rate limit exceeded
    │   - Retry-after information
    │   - 429 HTTP responses
    │
    └── BitbucketApiError
        - General API errors
        - HTTP status codes
        - Response data
        - Network errors
```

Defined in `src/types.ts` (or individual type files):

```typescript
/**
 * Base error for validation failures.
 */
export class ValidationError extends Error {
  constructor(
    message: string,
    public details?: Record<string, any>
  ) {
    super(message);
    this.name = 'ValidationError';
  }
}

/**
 * Error for authentication failures.
 */
export class AuthenticationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthenticationError';
  }
}

/**
 * Error for rate limiting.
 */
export class RateLimitError extends Error {
  constructor(
    message: string,
    public retryAfter?: number
  ) {
    super(message);
    this.name = 'RateLimitError';
  }
}

/**
 * Error for Bitbucket API failures.
 */
export class BitbucketApiError extends Error {
  constructor(
    message: string,
    public statusCode?: number,
    public responseData?: any
  ) {
    super(message);
    this.name = 'BitbucketApiError';
  }
}
```

### 8.2 Error Classification and Handling

The ErrorHandler classifies errors and applies appropriate handling:

```typescript
// API Error Classification
handleApiError(error: any, context: { method: string; url: string }): never {
  if (error.response) {
    const { status } = error.response;

    // Authentication errors (401, 403)
    if (status === 401 || status === 403) {
      throw new AuthenticationError('...');
    }

    // Rate limit errors (429)
    if (status === 429) {
      const retryAfter = this.extractRetryAfter(error.response.headers);
      throw new RateLimitError('Rate limit exceeded', retryAfter);
    }

    // Server errors (5xx) - retryable
    if (status >= 500) {
      throw new BitbucketApiError('Server error', status, data);
    }

    // Client errors (4xx) - not retryable
    if (status >= 400) {
      throw new BitbucketApiError('Client error', status, data);
    }
  }

  // Network errors
  if (error.code === 'ECONNRESET' || error.code === 'ETIMEDOUT') {
    throw new BitbucketApiError('Network error', undefined, { code: error.code });
  }
}
```

### 8.3 Retry Logic and Backoff

```
Exponential Backoff Algorithm:
delay = baseDelay × (backoffFactor ^ attempt)
delay = min(delay, maxDelay)

Example with defaults:
  Attempt 1: 1000ms × 2^0 = 1000ms (1 second)
  Attempt 2: 1000ms × 2^1 = 2000ms (2 seconds)
  Attempt 3: 1000ms × 2^2 = 4000ms (4 seconds)
  Attempt 4: 1000ms × 2^3 = 8000ms (8 seconds)
  ... capped at maxDelay (30 seconds)

Retryable Errors:
✅ Network errors (ECONNRESET, ETIMEDOUT, etc.)
✅ Rate limit errors (429)
✅ Server errors (5xx)

Non-Retryable Errors:
❌ Authentication errors (401, 403)
❌ Validation errors (400)
❌ Not found errors (404)
```

Configuration:
```typescript
const errorHandler = new ErrorHandler({
  maxRetries: 3,           // Maximum retry attempts
  baseDelay: 1000,         // Initial delay (1 second)
  maxDelay: 30000,         // Maximum delay (30 seconds)
  backoffFactor: 2,        // Exponential multiplier
  retryableErrors: [       // Error codes/messages to retry
    'ECONNRESET',
    'ETIMEDOUT',
    'RATE_LIMIT',
    'INTERNAL_SERVER_ERROR'
  ]
});
```

Using retry logic:
```typescript
// Automatic retry with exponential backoff
const result = await errorHandler.withRetry(
  () => apiCall(),
  {
    operationName: 'fetch_repositories',
    toolName: 'list_repositories'
  },
  {
    maxRetries: 5,  // Override default
    baseDelay: 2000 // Override default
  }
);
```

### 8.4 User-Friendly Error Messages

Error messages are formatted for clarity:

```typescript
// ValidationError
"Validation error in list_repositories: Workspace is required and must be a string"

// AuthenticationError
"Authentication error in create_repository: Authentication failed. Please verify your token configuration in environment variables (BITBUCKET_API_TOKEN or BITBUCKET_REPOSITORY_ACCESS_TOKEN)."

// RateLimitError
"Rate limit error in list_branches: Rate limit exceeded. Please try again in 45 seconds."

// BitbucketApiError
"Bitbucket API error in get_repository: Repository not found (HTTP 404)"

// Network Error
"Bitbucket API error in list_workspaces: Network error: Connection timeout"
```

The ErrorHandler formats errors consistently:
```typescript
private formatErrorMessage(error: Error, toolName: string): string {
  if (error instanceof ValidationError) {
    return `Validation error in ${toolName}: ${error.message}`;
  }

  if (error instanceof RateLimitError) {
    const retryMessage = error.retryAfter
      ? ` Please try again in ${Math.ceil(error.retryAfter / 1000)} seconds.`
      : ' Please try again later.';
    return `Rate limit error in ${toolName}: ${error.message}${retryMessage}`;
  }

  // ... other error types
}
```

---

## 9. Logging System

### 9.1 Logger Usage and Patterns

The logger supports two implementations (Pino and Winston) with a unified interface:

```typescript
import { getLogger } from './logger.js';

const logger = getLogger();

// Basic logging
logger.info('Operation completed');
logger.warn('Warning message');
logger.error('Error occurred', error);
logger.debug('Debug information');
```

### 9.2 Log Levels and When to Use Each

| Level | Usage | Example |
|-------|-------|---------|
| **error** | Errors requiring attention | Authentication failures, API errors, critical failures |
| **warn** | Warnings and retryable issues | Rate limit warnings, retry attempts, deprecated features |
| **info** | Normal operations | Tool execution, server start/stop, configuration changes |
| **debug** | Detailed debugging | Request parameters, internal state, performance metrics |

### 9.3 Structured Logging Format

Always use structured logging with context objects:

```typescript
// ✅ Good: Structured logging with context
logger.info('Repository created', {
  operation: 'create_repository',
  workspace: 'gohcl',
  repository: 'my-repo',
  isPrivate: true,
  duration: 250
});

// Output (JSON format):
{
  "level": "info",
  "time": "2025-10-23T12:34:56.789Z",
  "service": "bitbucket-mcp",
  "version": "2.0.0",
  "message": "Repository created",
  "operation": "create_repository",
  "workspace": "gohcl",
  "repository": "my-repo",
  "isPrivate": true,
  "duration": 250
}

// ❌ Bad: String-only logging
logger.info('Repository gohcl/my-repo created in 250ms');
```

### 9.4 Logger Interface

The logger provides specialized methods:

```typescript
interface Logger {
  // Standard logging levels
  error(message: string, error?: Error, context?: Record<string, any>): void;
  warn(message: string, context?: Record<string, any>): void;
  info(message: string, context?: Record<string, any>): void;
  debug(message: string, context?: Record<string, any>): void;

  // Tool-specific logging
  toolStart(toolName: string, args: Record<string, any>): void;
  toolSuccess(toolName: string, duration: number): void;
  toolError(toolName: string, error: any, duration: number): void;

  // API-specific logging
  apiRequest(method: string, url: string): void;
  apiResponse(method: string, url: string, status: number, duration: number): void;
  apiError(method: string, url: string, error: any, duration: number): void;
}
```

Example usage:
```typescript
// Tool lifecycle logging
logger.toolStart('list_repositories', { workspace: 'gohcl' });
// ... operation ...
logger.toolSuccess('list_repositories', 350);

// API request logging
logger.apiRequest('GET', '/repositories/gohcl');
// ... request ...
logger.apiResponse('GET', '/repositories/gohcl', 200, 150);

// Error logging
logger.error('Failed to create repository', error, {
  operation: 'create_repository',
  workspace: 'gohcl',
  repository: 'my-repo'
});
```

### 9.5 File and Console Logging Configuration

Configure logging via environment variables:

```bash
# Log Level (error, warn, info, debug)
LOG_LEVEL=info

# Console Logging (pretty-printed, colorized)
ENABLE_CONSOLE_LOGGING=true

# File Logging (JSON format, structured)
ENABLE_FILE_LOGGING=false
LOG_FILE_PATH=./logs/bitbucket-mcp.log

# Structured Logging (include metadata)
ENABLE_STRUCTURED_LOGGING=true
```

Logging behavior:

| Environment | Console | File | Level |
|-------------|---------|------|-------|
| Development | ON (pretty) | OFF | debug |
| Production | OFF | ON (JSON) | info |
| Testing | OFF | OFF | error |

---

## 10. Rate Limiting

### 10.1 How Rate Limiting Works

The rate limiter uses the Bottleneck library to control API request flow:

```
┌─────────────────────────────────────────────────────┐
│              Rate Limiter (Bottleneck)              │
│                                                     │
│  Configuration:                                     │
│  - maxConcurrent: 10    (max parallel requests)    │
│  - minTime: 100ms       (min delay between reqs)   │
│  - reservoir: 100       (burst capacity)           │
│  - refresh: 100/60s     (replenish rate)           │
│                                                     │
│  ┌───────────────────────────────────────────────┐ │
│  │           Request Queue (FIFO)                │ │
│  │                                               │ │
│  │  [Req1] → [Req2] → [Req3] → [Req4] → ...    │ │
│  │     ↓        ↓        ↓        ↓             │ │
│  │  Priority  Priority  Priority  Priority      │ │
│  │     5        3        5        7             │ │
│  └───────────────────────────────────────────────┘ │
│                        ↓                            │
│  ┌───────────────────────────────────────────────┐ │
│  │        Execution (respects limits)            │ │
│  │                                               │ │
│  │  [Active Req 1] [Active Req 2] ... (max 10)  │ │
│  └───────────────────────────────────────────────┘ │
│                        ↓                            │
│                  Bitbucket API                      │
└─────────────────────────────────────────────────────┘
```

### 10.2 Configuring Rate Limits

Environment variables:
```bash
# Maximum concurrent requests
RATE_LIMIT_MAX_CONCURRENT=10

# Minimum time between requests (ms)
RATE_LIMIT_MIN_TIME=100

# Reservoir capacity (burst requests)
RATE_LIMIT_RESERVOIR=100

# Reservoir refresh amount
RATE_LIMIT_RESERVOIR_REFRESH_AMOUNT=100

# Reservoir refresh interval (ms)
RATE_LIMIT_RESERVOIR_REFRESH_INTERVAL=60000
```

Default configuration (suitable for most use cases):
```typescript
const rateLimitConfig = {
  maxConcurrent: 10,           // Up to 10 parallel requests
  minTime: 100,                // 100ms between requests (max 10 req/sec)
  reservoir: 100,              // Allow bursts of 100 requests
  reservoirRefreshAmount: 100, // Restore 100 requests
  reservoirRefreshInterval: 60000 // Every 60 seconds
};
```

### 10.3 Testing Under Rate Limits

To test rate limiting behavior:

```typescript
// Create a rate limiter with strict limits
const strictLimiter = createRateLimiter({
  maxConcurrent: 2,
  minTime: 1000,  // 1 request per second
  reservoir: 5,
  reservoirRefreshAmount: 5,
  reservoirRefreshInterval: 10000
});

// Make multiple requests
const promises = [];
for (let i = 0; i < 20; i++) {
  promises.push(
    strictLimiter.execute(
      () => fetchData(i),
      { operationName: `test_${i}`, toolName: 'test' }
    )
  );
}

// Observe queuing and throttling
await Promise.all(promises);
```

Monitor rate limiting:
```typescript
// Enable debug logging to see rate limiter behavior
LOG_LEVEL=debug npm start

// Look for log messages:
// - "Rate limiter queued operation"
// - "Rate limiter executing operation"
// - "Rate limiter operation completed"
```

### 10.4 Performance Optimization

Tips for optimal performance:

1. **Use appropriate concurrency limits**:
   - Development: `maxConcurrent: 5`
   - Production: `maxConcurrent: 10`
   - High-load: `maxConcurrent: 20`

2. **Adjust minTime for API sensitivity**:
   - Conservative: `minTime: 200` (5 req/sec)
   - Balanced: `minTime: 100` (10 req/sec)
   - Aggressive: `minTime: 50` (20 req/sec)

3. **Set priority for critical operations**:
   ```typescript
   // High priority (executed first)
   await rateLimiter.execute(
     () => criticalOperation(),
     { priority: 9, operationName: 'critical' }
   );

   // Low priority (executed last)
   await rateLimiter.execute(
     () => backgroundTask(),
     { priority: 1, operationName: 'background' }
   );
   ```

4. **Monitor and adjust**:
   - Watch for 429 rate limit errors
   - Increase delays if errors occur
   - Decrease delays if underutilized

---

## 11. Git Workflow and Branching

### 11.1 Branch Naming Conventions

Follow the Git Flow model:

```
Production Branches:
├── master              (production-ready code)
└── develop             (integration branch)

Supporting Branches:
├── feature/<name>      (new features)
├── bugfix/<name>       (bug fixes)
├── hotfix/<name>       (critical production fixes)
└── release/<version>   (release preparation)
```

Examples:
```bash
# Feature development
feature/add-file-operations
feature/issue-tracking-tools
feature/webhook-support

# Bug fixes
bugfix/auth-header-encoding
bugfix/rate-limiter-overflow
bugfix/missing-error-details

# Hotfixes (for production)
hotfix/critical-auth-bug
hotfix/memory-leak

# Releases
release/v2.1.0
release/v2.2.0
```

### 11.2 Feature Branch Workflow

```
1. Create feature branch from develop
   git checkout develop
   git pull origin develop
   git checkout -b feature/my-new-feature

2. Develop feature
   - Write code
   - Add tests
   - Update documentation
   - Commit regularly

3. Keep branch up to date
   git checkout develop
   git pull origin develop
   git checkout feature/my-new-feature
   git merge develop

4. Push to remote
   git push -u origin feature/my-new-feature

5. Create pull request
   - Target: develop
   - Title: Clear description
   - Description: Detailed explanation
   - Reviewers: Assign team members

6. Address review feedback
   - Make changes
   - Commit and push
   - PR updates automatically

7. Merge to develop
   - Squash commits (optional)
   - Delete branch after merge
```

### 11.3 Pull Request Process

#### Creating a Pull Request

```bash
# Using Bitbucket MCP tools
mcp__bitbucket__create_pull_request \
  workspace="gohcl" \
  repo_slug="bitbucket-mcp" \
  title="Add file operations tools" \
  source_branch="feature/file-operations" \
  destination_branch="develop" \
  description="Implements tools for reading, writing, and managing repository files"
```

Or via Bitbucket web interface:
1. Go to repository page
2. Click "Create pull request"
3. Select source and destination branches
4. Fill in title and description
5. Assign reviewers
6. Create PR

#### Pull Request Template

```markdown
## Summary
Brief description of what this PR does.

## Changes
- Bullet list of key changes
- New features added
- Bug fixes
- Breaking changes (if any)

## Testing
- [ ] Unit tests added/updated
- [ ] Manual testing performed
- [ ] All tests passing

## Documentation
- [ ] Code documented with JSDoc
- [ ] README updated (if needed)
- [ ] CLAUDE.md updated (if needed)

## Checklist
- [ ] Code follows style guidelines
- [ ] No ESLint errors
- [ ] TypeScript compilation successful
- [ ] Commit messages are clear
```

### 11.4 Commit Message Guidelines

Follow conventional commits format:

```
<type>(<scope>): <subject>

<body>

<footer>
```

Types:
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation only
- `style`: Code style (formatting, no logic change)
- `refactor`: Code refactoring
- `perf`: Performance improvement
- `test`: Add/update tests
- `chore`: Build process or auxiliary tools

Examples:
```bash
# Feature
feat(tools): add file operations tools

Implements new tools for reading, writing, and managing repository files.
Includes support for creating, updating, and deleting files via Bitbucket API.

Closes #123

# Bug fix
fix(auth): correct Basic Auth header encoding

The username and password were not properly base64 encoded, causing
authentication failures. This fix ensures proper encoding.

Fixes #456

# Documentation
docs(readme): update authentication setup instructions

Add clearer instructions for obtaining Bitbucket API tokens and configuring
the .env file for both authentication methods.

# Refactoring
refactor(error-handler): simplify retry logic

Consolidate retry logic into a single method and remove duplicate code.
No functional changes.
```

---

## 12. Testing Strategy

### 12.1 Unit Tests for Core Components

Create unit tests for individual functions and classes:

```typescript
// src/__tests__/auth-service.test.ts
import { AuthService } from '../auth-service';
import { AuthMethod } from '../types';

describe('AuthService', () => {
  describe('API Token Authentication', () => {
    it('should generate correct Basic Auth header', () => {
      const authService = new AuthService({
        method: AuthMethod.API_TOKEN,
        username: 'testuser',
        apiToken: 'ATBBT123'
      });

      const header = authService.getAuthHeader();

      expect(header.name).toBe('Authorization');
      expect(header.value).toMatch(/^Basic /);

      // Decode and verify
      const encoded = header.value.split(' ')[1];
      const decoded = Buffer.from(encoded, 'base64').toString('utf-8');
      expect(decoded).toBe('testuser:ATBBT123');
    });

    it('should throw error when username is missing', () => {
      expect(() => {
        new AuthService({
          method: AuthMethod.API_TOKEN,
          username: '',
          apiToken: 'ATBBT123'
        });
      }).toThrow();
    });
  });

  describe('Repository Token Authentication', () => {
    it('should generate correct Bearer token header', () => {
      const authService = new AuthService({
        method: AuthMethod.REPOSITORY_TOKEN,
        repositoryToken: 'repo_token_123'
      });

      const header = authService.getAuthHeader();

      expect(header.name).toBe('Authorization');
      expect(header.value).toBe('Bearer repo_token_123');
    });
  });
});
```

### 12.2 Integration Testing for API Operations

Test API clients with mock responses:

```typescript
// src/__tests__/repository-client.test.ts
import { RepositoryClient } from '../clients/repository-client';
import { AuthService } from '../auth-service';
import { AuthMethod } from '../types';
import axios from 'axios';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('RepositoryClient', () => {
  let client: RepositoryClient;
  let authService: AuthService;

  beforeEach(() => {
    authService = new AuthService({
      method: AuthMethod.API_TOKEN,
      username: 'test',
      apiToken: 'ATBBT123'
    });
    client = new RepositoryClient(authService);
  });

  it('should list repositories in workspace', async () => {
    const mockResponse = {
      data: {
        values: [
          { uuid: '{123}', name: 'repo1', full_name: 'workspace/repo1' },
          { uuid: '{456}', name: 'repo2', full_name: 'workspace/repo2' }
        ]
      }
    };

    mockedAxios.request.mockResolvedValue(mockResponse);

    const repos = await client.listRepositories('workspace');

    expect(repos).toHaveLength(2);
    expect(repos[0].name).toBe('repo1');
    expect(mockedAxios.request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'GET',
        url: expect.stringContaining('/repositories/workspace')
      })
    );
  });
});
```

### 12.3 Manual Testing Procedures

#### Testing Tool Execution

1. **Build and start server**:
   ```bash
   npm run build
   npm start
   ```

2. **Use MCP Inspector** (if available):
   ```bash
   npx @modelcontextprotocol/inspector dist/index.js
   ```

3. **Test with Claude Desktop**:
   - Add server to Claude config
   - Test each tool manually
   - Verify responses

#### Testing Authentication

```bash
# Test API Token auth
BITBUCKET_USERNAME=testuser \
BITBUCKET_API_TOKEN=ATBBT123 \
npm start

# Test Repository Token auth
BITBUCKET_REPOSITORY_ACCESS_TOKEN=token123 \
npm start

# Should see: "Authentication token validated successfully"
```

#### Testing Error Handling

```bash
# Test invalid token
BITBUCKET_USERNAME=testuser \
BITBUCKET_API_TOKEN=invalid_token \
npm start

# Should see: "Token validation failed: Authentication failed"

# Test network error handling
# (disconnect network)
npm start

# Should see retry attempts and eventual failure
```

### 12.4 Performance Testing

#### Load Testing

```typescript
// Performance test script
async function loadTest() {
  const promises = [];
  const startTime = Date.now();

  // Create 100 concurrent requests
  for (let i = 0; i < 100; i++) {
    promises.push(
      listRepositories('gohcl')
    );
  }

  await Promise.all(promises);

  const duration = Date.now() - startTime;
  console.log(`Completed 100 requests in ${duration}ms`);
  console.log(`Average: ${duration / 100}ms per request`);
}
```

#### Memory Profiling

```bash
# Run with Node.js memory profiling
node --inspect --max-old-space-size=512 dist/index.js

# Open Chrome DevTools
# chrome://inspect
# Take heap snapshots before/after operations
```

---

## 13. Contribution Guidelines

### 13.1 How to Contribute

1. **Fork and clone** (for external contributors):
   ```bash
   # Fork on Bitbucket
   git clone git@bitbucket.org:yourname/bitbucket-mcp.git
   cd bitbucket-mcp
   git remote add upstream git@bitbucket.org:gohcl/bitbucket-mcp.git
   ```

2. **Create feature branch**:
   ```bash
   git checkout -b feature/my-contribution
   ```

3. **Make changes**:
   - Follow code standards
   - Add tests
   - Update documentation

4. **Test locally**:
   ```bash
   npm run lint
   npm run build
   npm test
   ```

5. **Commit with clear messages**:
   ```bash
   git add .
   git commit -m "feat(tools): add new feature"
   ```

6. **Push and create PR**:
   ```bash
   git push origin feature/my-contribution
   # Create pull request on Bitbucket
   ```

### 13.2 Code Review Process

#### For Authors

1. **Self-review first**:
   - Read through all changes
   - Test functionality
   - Check for typos

2. **Respond to feedback**:
   - Address all comments
   - Ask for clarification if needed
   - Make requested changes

3. **Keep PR updated**:
   - Merge develop regularly
   - Resolve conflicts promptly
   - Re-test after changes

#### For Reviewers

1. **Review checklist**:
   - [ ] Code follows style guidelines
   - [ ] Logic is clear and correct
   - [ ] Error handling is appropriate
   - [ ] Tests are comprehensive
   - [ ] Documentation is updated
   - [ ] No security vulnerabilities

2. **Provide constructive feedback**:
   - Be specific and actionable
   - Explain reasoning
   - Suggest improvements
   - Approve when satisfied

### 13.3 Testing Requirements

All contributions must include:

1. **Unit tests** for new functions
2. **Integration tests** for API operations
3. **Documentation** updates
4. **Manual testing** verification

Minimum coverage requirements:
- Core services: 80%
- API clients: 70%
- Tool modules: 70%
- Utility functions: 90%

### 13.4 Documentation Updates

Update documentation when:

1. **Adding features**:
   - Update CLAUDE.md with new tools
   - Update README.md with usage examples
   - Add JSDoc comments to code

2. **Changing APIs**:
   - Update type definitions
   - Update DEVELOPER.md if architecture changes
   - Note breaking changes in PR description

3. **Fixing bugs**:
   - Add troubleshooting entry if relevant
   - Update examples if they were wrong

### 13.5 Commit Message Format

Required format:
```
<type>(<scope>): <subject>

<body>

<footer>
```

**Type** (required):
- feat, fix, docs, style, refactor, perf, test, chore

**Scope** (optional):
- tools, clients, auth, error-handler, logger, config, types

**Subject** (required):
- Clear, concise description
- Present tense ("add" not "added")
- No period at end

**Body** (optional):
- Detailed explanation
- Motivation for changes
- Implementation notes

**Footer** (optional):
- Breaking changes: `BREAKING CHANGE: description`
- Issue references: `Fixes #123`, `Closes #456`

---

## 14. Troubleshooting for Developers

### 14.1 Common Development Issues

#### TypeScript Compilation Errors

**Problem**: `Cannot find module` errors

```bash
# Solution: Ensure .js extension in imports
import { MyModule } from './my-module.js';  // ✅ Correct
import { MyModule } from './my-module';     // ❌ Wrong
```

**Problem**: `Type 'X' is not assignable to type 'Y'`

```bash
# Solution: Check Zod schema matches TypeScript interface
# Ensure z.infer<typeof Schema> matches manual type definition
```

#### Runtime Module Errors

**Problem**: `ERR_MODULE_NOT_FOUND`

```bash
# Solution: Check package.json has "type": "module"
# Ensure all imports use .js extension
# Rebuild: npm run build
```

#### Authentication Failures

**Problem**: Token validation fails on startup

```bash
# Check token format
echo $BITBUCKET_API_TOKEN
# Should start with ATBBT

# Test token manually
curl -u "username:$BITBUCKET_API_TOKEN" \
  https://api.bitbucket.org/2.0/user

# Check environment variables
printenv | grep BITBUCKET
```

### 14.2 Debug Logging

Enable detailed logging:

```bash
# Debug level logging
LOG_LEVEL=debug npm start

# Structured logging with all metadata
ENABLE_STRUCTURED_LOGGING=true npm start

# File logging for analysis
ENABLE_FILE_LOGGING=true \
LOG_FILE_PATH=./debug.log \
npm start

# Then analyze logs
cat debug.log | jq '.operation' | sort | uniq -c
```

### 14.3 Performance Profiling

#### CPU Profiling

```bash
# Run with profiling
node --prof dist/index.js

# Generate report
node --prof-process isolate-0x*.log > profile.txt

# Analyze profile.txt for hot spots
```

#### Memory Profiling

```bash
# Monitor memory usage
node --trace-gc dist/index.js

# Heap snapshot
node --inspect dist/index.js
# Open chrome://inspect
# Take heap snapshots
```

#### Request Timing

Add timing to tools:
```typescript
const startTime = Date.now();
const result = await operation();
const duration = Date.now() - startTime;
this.logger.info('Operation completed', { duration });
```

### 14.4 Build Errors and Solutions

#### Common Build Errors

**Error**: `TS2307: Cannot find module`
```bash
# Solution: Check import paths have .js extension
# Rebuild node_modules if needed
rm -rf node_modules package-lock.json
npm install
```

**Error**: `TS2345: Argument of type 'X' is not assignable`
```bash
# Solution: Check Zod schema validation
# Ensure types match schemas
# Use z.infer<typeof Schema> for type safety
```

**Error**: `SyntaxError: Unexpected token`
```bash
# Solution: Check tsconfig.json target/module settings
# Ensure ES2022 and ESNext are set
# Clear dist and rebuild
rm -rf dist
npm run build
```

#### ESLint Errors

```bash
# Auto-fix simple issues
npm run lint -- --fix

# Check specific files
npx eslint src/tools/my-tool.ts

# Disable specific rule (use sparingly)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const data: any = unknownData;
```

---

## 15. Resources and References

### 15.1 Bitbucket API Documentation

- **REST API v2.0**: https://developer.atlassian.com/cloud/bitbucket/rest/
- **API Reference**: https://developer.atlassian.com/cloud/bitbucket/rest/api-group-repositories/
- **Authentication**: https://developer.atlassian.com/cloud/bitbucket/rest/intro/#authentication
- **Rate Limiting**: https://developer.atlassian.com/cloud/bitbucket/rest/intro/#rate-limiting
- **Webhooks**: https://developer.atlassian.com/cloud/bitbucket/webhooks/

### 15.2 MCP SDK Documentation

- **MCP Specification**: https://modelcontextprotocol.io/
- **TypeScript SDK**: https://github.com/modelcontextprotocol/typescript-sdk
- **Tool Development**: https://modelcontextprotocol.io/docs/tools
- **Best Practices**: https://modelcontextprotocol.io/docs/best-practices

### 15.3 TypeScript Resources

- **TypeScript Handbook**: https://www.typescriptlang.org/docs/handbook/
- **Advanced Types**: https://www.typescriptlang.org/docs/handbook/2/types-from-types.html
- **Module Resolution**: https://www.typescriptlang.org/docs/handbook/module-resolution.html
- **Decorators**: https://www.typescriptlang.org/docs/handbook/decorators.html

### 15.4 Dependencies

Key libraries used in this project:

| Library | Version | Purpose | Documentation |
|---------|---------|---------|---------------|
| `@modelcontextprotocol/sdk` | ^1.0.0 | MCP protocol implementation | https://github.com/modelcontextprotocol/typescript-sdk |
| `axios` | ^1.7.0 | HTTP client | https://axios-http.com/docs/intro |
| `bottleneck` | ^2.19.5 | Rate limiting | https://github.com/SGrondin/bottleneck |
| `zod` | ^3.23.0 | Schema validation | https://zod.dev/ |
| `pino` | ^9.10.0 | Fast JSON logger | https://getpino.io/ |
| `winston` | ^3.17.0 | Versatile logger | https://github.com/winstonjs/winston |
| `dotenv` | ^17.2.2 | Environment variables | https://github.com/motdotla/dotenv |

### 15.5 Related Projects

- **Bitbucket Cloud REST API Examples**: https://bitbucket.org/atlassian/bbcrestapiexamples
- **Atlassian API Token Management**: https://support.atlassian.com/bitbucket-cloud/docs/app-passwords/
- **MCP Servers**: https://github.com/modelcontextprotocol/servers

### 15.6 Community and Support

- **Bitbucket Community**: https://community.atlassian.com/t5/Bitbucket/ct-p/bitbucket
- **Stack Overflow**: Tag `bitbucket` or `bitbucket-api`
- **MCP Discord**: https://discord.gg/modelcontextprotocol

---

## Appendix: Quick Reference

### Environment Variables

```bash
# Authentication (choose one method)
BITBUCKET_USERNAME=your_username
BITBUCKET_API_TOKEN=ATBBT...
# OR
BITBUCKET_REPOSITORY_ACCESS_TOKEN=token

# Optional
BITBUCKET_WORKSPACE=gohcl

# Logging
LOG_LEVEL=info
ENABLE_CONSOLE_LOGGING=true
ENABLE_FILE_LOGGING=false
LOG_FILE_PATH=./logs/bitbucket-mcp.log
ENABLE_STRUCTURED_LOGGING=true

# Rate Limiting
RATE_LIMIT_MAX_CONCURRENT=10
RATE_LIMIT_MIN_TIME=100
RATE_LIMIT_RESERVOIR=100
RATE_LIMIT_RESERVOIR_REFRESH_AMOUNT=100
RATE_LIMIT_RESERVOIR_REFRESH_INTERVAL=60000

# Pull Requests
AUTO_CLOSE_BRANCH_ON_PR_MERGE=true

# Environment
NODE_ENV=development
```

### Common Commands

```bash
# Development
npm install              # Install dependencies
npm run build           # Compile TypeScript
npm run dev             # Watch mode
npm start               # Run server
npm run lint            # Lint code
npm test                # Run tests

# Git
git checkout develop                        # Switch to develop
git checkout -b feature/my-feature         # Create feature branch
git add .                                  # Stage changes
git commit -m "feat: description"          # Commit
git push -u origin feature/my-feature      # Push branch

# Troubleshooting
rm -rf dist && npm run build               # Clean build
rm -rf node_modules && npm install         # Reinstall deps
LOG_LEVEL=debug npm start                  # Debug mode
```

### File Locations

```
Configuration:    .env, tsconfig.json, package.json
Source Code:      src/
Compiled Output:  dist/
Logs:            logs/
Documentation:   CLAUDE.md, README.md, DEVELOPER.md
Tests:           src/__tests__/
```

---

**End of Developer Documentation**

For user-facing documentation, see [README.md](README.md).
For Claude-specific instructions, see [CLAUDE.md](CLAUDE.md).

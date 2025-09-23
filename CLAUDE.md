# Bitbucket MCP Server

This is a Model Context Protocol (MCP) server that provides comprehensive integration with Bitbucket's API. It enables Claude to interact with Bitbucket repositories, pull requests, branches, commits, issues, and workspace management through a standardized interface.

## Repository Configuration & Context

### Repository Information
- **Repository**: `bitbucket-mcp`
- **Workspace**: `gohcl` (Health Care Logistics)
- **Project**: `SOLN` (Stat Solutions)
- **Owner**: Kurt Wolf
- **Type**: Private Repository
- **Language**: TypeScript
- **Version**: 1.0.0
- **Created**: 2025-09-22

### URLs and Access
- **Repository URL**: `https://bitbucket.org/gohcl/bitbucket-mcp`
- **Git Clone (SSH)**: `git@bitbucket.org:gohcl/bitbucket-mcp.git`
- **Git Clone (HTTPS)**: `https://kurtwolf@bitbucket.org/gohcl/bitbucket-mcp.git`
- **API Base**: `https://api.bitbucket.org/2.0/repositories/gohcl/bitbucket-mcp`

### Branching Model & Strategy
**Primary Branches**:
- **Main Branch**: `master` (production-ready code)
- **Development Branch**: `develop` (active development)

**Branch Types & Prefixes** (Git Flow model):
- `feature/` - New features (branch from develop)
- `bugfix/` - Bug fixes (branch from develop)
- `hotfix/` - Critical fixes for production (branch from master)
- `release/` - Release preparation (branch from develop)

**Current Active Branches**:
- `master` - Production-ready code
- `develop` - Latest development changes (target for most PRs)
- `commits` - Feature branch for commit management tools
- `logging` - Feature branch for logging enhancements
- `branch` - Current working branch

**Merge Strategies** (default: merge_commit):
- `merge_commit`, `squash`, `fast_forward`, `squash_fast_forward`, `rebase_fast_forward`, `rebase_merge`

## Project Overview

The Bitbucket MCP Server provides Claude with comprehensive Bitbucket API capabilities:

### Core Capabilities
- **OAuth 2.0 Authentication** - Secure token-based authentication
- **Workspace Management** - Organization-level operations
- **Repository Operations** - Full CRUD repository management
- **Branch Management** - Complete branch lifecycle and Git Flow support
- **Pull Request Workflows** - Code review and collaboration
- **Commit Analysis** - History, diffs, and patch generation
- **Comment System** - Pull request discussions and reviews

## Architecture

The server is built with modern TypeScript and follows a modular architecture:

### Core Infrastructure
- **`src/index.ts`** - Main MCP server with tool orchestration
- **`src/bitbucket-client.ts`** - HTTP API client for Bitbucket integration
- **`src/oauth-service.ts`** - OAuth 2.0 authentication and token management
- **`src/types.ts`** - TypeScript types and Zod validation schemas
- **`src/config.ts`** - Configuration management
- **`src/logger.ts`** - Structured logging system with multiple transports
- **`src/token-storage.ts`** - Encrypted token storage
- **`src/rate-limiter.ts`** - API rate limiting and throttling
- **`src/error-handler.ts`** - Centralized error handling

### Web Interface
- **`src/web-server.ts`** - Express web server for OAuth callbacks
- **`src/web-oauth.ts`** - OAuth web endpoints and flows
- **`src/web-log-viewer.ts`** - Web-based log viewer interface
- **`src/web-interfaces.ts`** - Web interface type definitions

### Tool System Architecture
- **`src/tools/base-tool.ts`** - Abstract base class for all tools
- **`src/tools/oauth-tools.ts`** - OAuth authentication tools
- **`src/tools/workspace-tools.ts`** - Workspace management
- **`src/tools/repository-tools.ts`** - Repository CRUD operations
- **`src/tools/branch-tools.ts`** - Branch management and Git Flow
- **`src/tools/pull-request-tools.ts`** - PR workflows and reviews
- **`src/tools/commit-tools.ts`** - Commit history and analysis
- **`src/tools/index.ts`** - Centralized tool exports and documentation

### Key Features
1. **OAuth 2.0 Security** - Industry-standard authentication with automatic token refresh
2. **Type Safety** - Full TypeScript implementation with Zod validation
3. **Modular Design** - Extensible tool system with clean separation of concerns
4. **Comprehensive Error Handling** - Robust error management across all operations
5. **Rate Limiting** - Built-in API throttling to respect Bitbucket limits
6. **Structured Logging** - Multi-transport logging with web viewer
7. **Encrypted Storage** - Secure token storage with encryption

## Available Tools (26 Total)

### OAuth Authentication (2 tools)
- **`get_auth_url`** - Generate OAuth authorization URL with proper scopes
- **`exchange_code_for_token`** - Exchange authorization code for access tokens

### Workspace Management (2 tools)
- **`list_workspaces`** - List all accessible workspaces
- **`get_workspace`** - Get detailed workspace information

### Repository Management (4 tools)
- **`list_repositories`** - List repositories in a workspace
- **`get_repository`** - Get detailed repository information
- **`create_repository`** - Create new repositories with privacy settings
- **`delete_repository`** - Delete repositories (use with caution)

### Branch Management (6 tools)
- **`list_branches`** - List all branches with commit information
- **`get_branch`** - Get detailed branch information
- **`create_branch`** - Create new branches from existing branches
- **`delete_branch`** - Delete branches (with safety checks)
- **`get_branching_model`** - Get Git Flow/branching model configuration
- **`get_branch_permissions`** - Get branch protection rules and restrictions
- **`get_default_reviewers`** - View automatic reviewer assignments

### Pull Request Operations (8 tools)
- **`list_pull_requests`** - List PRs with state filtering (OPEN, MERGED, DECLINED, SUPERSEDED)
- **`get_pull_request`** - Get detailed PR information and metadata
- **`create_pull_request`** - Create new pull requests between branches
- **`approve_pull_request`** - Approve pull requests for merge workflows
- **`unapprove_pull_request`** - Remove approval from pull requests
- **`merge_pull_request`** - Merge approved pull requests
- **`decline_pull_request`** - Decline pull requests
- **`add_comment`** - Add comments and discussions to pull requests
- **`get_comments`** - Retrieve all comments for pull requests

### Commit Management (4 tools)
- **`list_commits`** - List commits with branch filtering and pagination
- **`get_commit`** - Get detailed commit information and metadata
- **`get_commit_diff`** - Generate diffs showing commit changes
- **`get_commit_patch`** - Generate Git-compatible patches

## Development Environment

### Requirements
- **Node.js**: >=18.0.0
- **TypeScript**: ^5.4.0
- **Package Manager**: npm

### Key Dependencies
- `@modelcontextprotocol/sdk` - Official MCP SDK
- `axios` - HTTP client for API requests
- `zod` - Runtime type validation
- `simple-oauth2` - OAuth 2.0 implementation
- `winston` / `pino` - Structured logging
- `express` - Web server for OAuth callbacks
- `crypto-js` - Encryption for token storage
- `bottleneck` - Rate limiting

### Available Scripts
```bash
npm run build      # Compile TypeScript to dist/
npm run dev        # Watch mode compilation
npm start          # Run compiled server
npm run lint       # ESLint code checking
npm test           # Run Jest tests
```

## Configuration

### Required Environment Variables
```bash
BITBUCKET_CLIENT_ID=your_oauth_client_id
BITBUCKET_CLIENT_SECRET=your_oauth_client_secret
```

### Optional Environment Variables
```bash
# Authentication
BITBUCKET_ACCESS_TOKEN=pre_obtained_token
BITBUCKET_REFRESH_TOKEN=refresh_token

# Server Configuration
MCP_SERVER_PORT=8081
NODE_ENV=development

# Logging Configuration
LOG_LEVEL=info
ENABLE_LOG_VIEWER=true
ENABLE_CONSOLE_LOGGING=false
ENABLE_FILE_LOGGING=false
LOG_FILE_PATH=./logs/bitbucket-mcp.log
LOG_VIEWER_MAX_ENTRIES=1000
ENABLE_STRUCTURED_LOGGING=true

# Security
TOKEN_ENCRYPTION_KEY=secure_key_for_token_storage
TOKEN_STORAGE_FILE_PATH=.claude/tokens.enc
```

### OAuth Consumer Setup
1. Go to **Bitbucket Settings** → **OAuth** → **Add consumer**
2. Set callback URL to `http://localhost:8080/callback`
3. Grant required permissions: `Repositories (Read/Write)`, `Pull requests (Read/Write)`
4. Copy the generated Client ID and Secret to environment variables

## Authentication Method

This implementation uses **OAuth 2.0** for secure authentication, providing:

- Fine-grained permission scopes
- Secure token-based authentication
- Automatic token refresh capabilities
- Industry-standard security practices
- No need to store passwords or app passwords

### Authentication Flow
1. Use `get_auth_url` to generate authorization URL
2. Visit URL and authorize the application in browser
3. Use `exchange_code_for_token` with the callback code
4. Server automatically handles token refresh when needed

## Git Workflow Guidelines

### For New Features
1. Create feature branch from `develop`: `git checkout -b feature/feature-name develop`
2. Develop and commit changes
3. Create pull request to `develop` branch
4. After approval and merge, feature branch can be deleted

### For Bug Fixes
1. Create bugfix branch from `develop`: `git checkout -b bugfix/bug-description develop`
2. Fix and commit changes
3. Create pull request to `develop` branch

### For Hotfixes
1. Create hotfix branch from `master`: `git checkout -b hotfix/critical-fix master`
2. Fix and commit changes
3. Create pull request to both `master` and `develop`

### Pull Request Guidelines
- **Target Branch**: Always target `develop` branch unless it's a hotfix
- **Descriptive Titles**: Use clear, descriptive PR titles
- **Detailed Descriptions**: Include comprehensive PR descriptions
- **Default Merge Strategy**: merge_commit (can be overridden per PR)
- **No Automatic Reviewers**: Manual reviewer assignment required

## Working with Claude

### Essential Guidelines for Claude
1. **Always use workspace**: `gohcl`
2. **Repository name**: `bitbucket-mcp`
3. **Create PRs to**: `develop` branch (unless hotfix)
4. **Use Bitbucket MCP tools** for all git operations when possible
5. **Follow TypeScript patterns** established in existing code
6. **Run linting**: `npm run lint` before committing
7. **Build project**: `npm run build` to verify compilation
8. **Use Git Flow**: Follow the established branching model

### Common MCP Operations
```bash
# List current branches
mcp__bitbucket__list_branches gohcl bitbucket-mcp

# Create new feature branch
mcp__bitbucket__create_branch gohcl bitbucket-mcp feature/new-feature develop

# Create pull request
mcp__bitbucket__create_pull_request gohcl bitbucket-mcp "Feature Title" feature/new-feature develop

# List open pull requests
mcp__bitbucket__list_pull_requests gohcl bitbucket-mcp OPEN

# Get commit history
mcp__bitbucket__list_commits gohcl bitbucket-mcp develop

# Analyze commit changes
mcp__bitbucket__get_commit_diff gohcl bitbucket-mcp <commit-hash>
```

## Usage Examples

### Workspace & Repository Operations
```typescript
// List all accessible workspaces
await listWorkspaces();

// Show repositories in gohcl workspace
await listRepositories("gohcl");

// Create a new private repository
await createRepository("gohcl", "my-project", "Project description", true);

// Get repository details
await getRepository("gohcl", "bitbucket-mcp");
```

### Branch Operations
```typescript
// List all branches
await listBranches("gohcl", "bitbucket-mcp");

// Create feature branch from develop
await createBranch("gohcl", "bitbucket-mcp", "feature/auth", "develop");

// Get branching model configuration
await getBranchingModel("gohcl", "bitbucket-mcp");

// Check branch permissions
await getBranchPermissions("gohcl", "bitbucket-mcp");
```

### Pull Request Workflows
```typescript
// Create pull request
await createPullRequest("gohcl", "bitbucket-mcp", "Add authentication", "feature/auth", "develop");

// List open pull requests
await listPullRequests("gohcl", "bitbucket-mcp", "OPEN");

// Approve pull request
await approvePullRequest("gohcl", "bitbucket-mcp", 15);

// Add review comment
await addComment("gohcl", "bitbucket-mcp", 15, "Looks good to me!");

// Merge approved PR
await mergePullRequest("gohcl", "bitbucket-mcp", 15);
```

### Commit Analysis
```typescript
// List recent commits on develop
await listCommits("gohcl", "bitbucket-mcp", "develop");

// Get specific commit details
await getCommit("gohcl", "bitbucket-mcp", "abc123def456");

// Generate commit diff
await getCommitDiff("gohcl", "bitbucket-mcp", "abc123def456");

// Create Git patch
await getCommitPatch("gohcl", "bitbucket-mcp", "abc123def456");
```

## Bitbucket API Integration

The server integrates with Bitbucket Cloud REST API v2.0:

- **Base URL**: `https://api.bitbucket.org/2.0`
- **Authentication**: OAuth 2.0 Bearer tokens
- **Rate Limiting**: Built-in throttling and backoff
- **Error Handling**: Comprehensive HTTP error management

## Planning and Architecture

When working on MCP server enhancements or implementing new features:

### Use the Architect Agent
For designing, implementing, or enhancing MCP servers that integrate with third-party APIs like Bitbucket. The architect agent specializes in:
- Creating new MCP tools
- Implementing OAuth flows
- Designing API client wrappers
- Handling authentication mechanisms
- Structuring TypeScript projects for MCP servers
- Troubleshooting integration issues with Atlassian APIs

### Examples of Architect Usage
- Adding new Bitbucket API features (file operations, issue tracking)
- Implementing OAuth 2.0 improvements
- Creating new tool modules
- Enhancing error handling and validation
- Designing API client architecture

## Security Notes

- **OAuth 2.0 Authentication**: Industry-standard secure authentication
- **Encrypted Token Storage**: Tokens stored encrypted in `.claude/tokens.enc`
- **No Password Storage**: OAuth eliminates need for password management
- **Private Repository**: Workspace-only access with no public forks
- **Environment Variables**: Sensitive configuration via environment variables
- **Rate Limiting**: Prevents API abuse and respects Bitbucket limits

## Recent Development Activity

- **Latest Feature**: Comprehensive commit management tools (PR #4)
- **Recent Enhancement**: Advanced logging system with web viewer (PR #3)
- **Active Development**: Branch on `develop` with recent commit tool integration
- **Current State**: All major tool categories implemented and functional

## Future Enhancement Opportunities

Potential areas for expansion:
- **Issue Tracking Integration** - Bitbucket Issues API
- **Pipeline/Build Status** - CI/CD pipeline monitoring
- **Webhook Management** - Event subscription and handling
- **File Content Operations** - Read, write, and diff file contents
- **Advanced Search** - Repository and code search capabilities
- **Team Management** - User and permission management
- **Repository Settings** - Advanced repository configuration

## Important Reminders

- **Use git and bitbucket-mcp tools** for all git functions
- **Always use the bitbucket workspace**: `gohcl`
- **Repository context**: This repo is `bitbucket-mcp` in the `gohcl` workspace, hosted on Bitbucket
- **Target branch for PRs**: `develop` (unless hotfix to `master`)
- **Follow Git Flow**: Use proper branch prefixes and workflow

This server provides a comprehensive foundation for Bitbucket integration with full OAuth 2.0 support and can be extended based on specific workflow requirements.
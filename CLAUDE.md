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
- **Version**: 2.1.0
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
- **Token-Based Authentication** - API Token or Repository Token authentication
- **Workspace Management** - Organization-level operations
- **Repository Operations** - Full CRUD repository management
- **Branch Management** - Complete branch lifecycle and Git Flow support
- **Pull Request Workflows** - Code review and collaboration
- **Commit Analysis** - History, diffs, and patch generation
- **Issue Tracking** - Full issue lifecycle management
- **Capability-Based Tool Filtering** - Dynamic tool availability based on authentication scope
- **Consolidated Tool Architecture** - Action-based routing reduces complexity while maintaining full functionality

## Architecture

The server is built with modern TypeScript and follows a modular architecture with v2.1 consolidated tools:

### Core Infrastructure
- **`src/index.ts`** - Main MCP server with tool orchestration and capability filtering
- **`src/auth-service.ts`** - Token-based authentication (API Token or Repository Token)
- **`src/auth-capabilities.ts`** - Authentication capability detection and tool filtering
- **`src/clients/index.ts`** - HTTP API client for Bitbucket integration
- **`src/types.ts`** - TypeScript types and Zod validation schemas
- **`src/types/consolidated-tools.ts`** - Discriminated union types for consolidated tool actions
- **`src/config.ts`** - Configuration management
- **`src/logger.ts`** - Structured logging system
- **`src/rate-limiter.ts`** - API rate limiting and throttling
- **`src/error-handler.ts`** - Centralized error handling
- **`src/token-validator.ts`** - Authentication token validation

### Tool System Architecture (v2.1 Consolidation)

The v2.1 release introduces a consolidated tool architecture that groups related operations under single tools with action-based routing:

- **`src/tools/base-tool.ts`** - Abstract base class with capability requirements
- **`src/tools/consolidated-base-tool.ts`** - Base class for action-based consolidated tools
- **`src/tools/workspace-tools.ts`** - Consolidated workspace management (2 actions)
- **`src/tools/repository-tools.ts`** - Consolidated repository CRUD operations (5 actions)
- **`src/tools/branch-tools.ts`** - Consolidated branch management and Git Flow (7 actions)
- **`src/tools/pull-request-tools.ts`** - Consolidated PR workflows and reviews (9 actions)
- **`src/tools/commit-tools.ts`** - Consolidated commit history and analysis (4 actions)
- **`src/tools/issue-tools.ts`** - Consolidated issue tracking and management (21 actions)
- **`src/tools/index.ts`** - Centralized tool exports and documentation

**Consolidation Benefits:**
- **Reduced Complexity**: 6 consolidated tools instead of 48 individual tools
- **Action-Based Routing**: Single tool handles multiple related operations via `action` parameter
- **Type Safety**: Discriminated union types ensure compile-time validation
- **Consistent Patterns**: All consolidated tools follow the same action-routing architecture
- **Easier Discovery**: Related operations grouped together for better UX
- **Backward Compatible**: Internal handlers maintain same logic as v2.0 tools

### Key Features
1. **Token-Based Authentication** - Support for API Token and Repository Token methods
2. **Capability-Based Tool Filtering** - Dynamic tool availability based on authentication scope
3. **Type Safety** - Full TypeScript implementation with Zod validation and discriminated unions
4. **Consolidated Tools** - Action-based routing reduces tool count while maintaining functionality
5. **Modular Design** - Extensible tool system with clean separation of concerns
6. **Comprehensive Error Handling** - Robust error management across all operations
7. **Rate Limiting** - Built-in API throttling to respect Bitbucket limits
8. **Structured Logging** - Comprehensive logging for monitoring and debugging

## Available Tools

The v2.1 release consolidates 48 individual operations into **6 consolidated tools** with **48 total actions**, using action-based routing for simplified tool management.

### Workspace Management - `manage_workspaces` (2 actions)
Consolidated tool for workspace operations with action-based routing.

**Actions:**
- **`list`** - List all accessible workspaces
- **`get`** - Get detailed workspace information

**Example:**
```typescript
// List workspaces
{ action: 'list' }

// Get specific workspace
{ action: 'get', workspace: 'gohcl' }
```

### Repository Management - `manage_repositories` (5 actions)
Consolidated tool for repository lifecycle management with action-based routing.

**Actions:**
- **`list`** - List repositories in a workspace
- **`get`** - Get detailed repository information
- **`create`** - Create new repositories with privacy settings
- **`update`** - Update repository settings and metadata
- **`delete`** - Delete repositories (use with caution)

**Example:**
```typescript
// List repositories
{ action: 'list', workspaceSlug: 'gohcl' }

// Get repository details
{ action: 'get', workspaceSlug: 'gohcl', repoSlug: 'bitbucket-mcp' }

// Create repository
{ action: 'create', workspaceSlug: 'gohcl', name: 'new-repo', isPrivate: true }
```

### Branch Management - `manage_branches` (7 actions)
Consolidated tool for branch lifecycle and configuration with action-based routing.

**Actions:**
- **`list`** - List all branches with commit information
- **`get`** - Get detailed branch information
- **`create`** - Create new branches from existing branches
- **`delete`** - Delete branches (with safety checks)
- **`get_model`** - Get Git Flow/branching model configuration
- **`get_permissions`** - Get branch protection rules and restrictions
- **`get_reviewers`** - View automatic reviewer assignments

**Example:**
```typescript
// List branches
{ action: 'list', workspaceSlug: 'gohcl', repoSlug: 'bitbucket-mcp' }

// Create feature branch
{ action: 'create', workspaceSlug: 'gohcl', repoSlug: 'bitbucket-mcp',
  branchName: 'feature/new-feature', sourceBranch: 'develop' }
```

### Pull Request Operations - `manage_pull_requests` (9 actions)
Consolidated tool for PR workflows and comment management with action-based routing.

**Actions:**
- **`list`** - List PRs with state filtering (OPEN, MERGED, DECLINED, SUPERSEDED)
- **`get`** - Get detailed PR information and metadata
- **`create`** - Create new pull requests between branches
- **`approve`** - Approve pull requests for merge workflows
- **`unapprove`** - Remove approval from pull requests
- **`merge`** - Merge approved pull requests
- **`decline`** - Decline pull requests
- **`list_comments`** - Retrieve all comments for pull requests
- **`add_comment`** - Add comments and discussions to pull requests

**Example:**
```typescript
// List open PRs
{ action: 'list', workspaceSlug: 'gohcl', repoSlug: 'bitbucket-mcp', state: 'OPEN' }

// Create PR
{ action: 'create', workspaceSlug: 'gohcl', repoSlug: 'bitbucket-mcp',
  title: 'New Feature', sourceBranch: 'feature/auth', destinationBranch: 'develop' }

// Approve PR
{ action: 'approve', workspaceSlug: 'gohcl', repoSlug: 'bitbucket-mcp', pullRequestId: 15 }
```

### Commit Management - `query_commits` (4 actions)
Consolidated tool for commit querying and analysis with action-based routing.

**Actions:**
- **`list`** - List commits with branch filtering and pagination
- **`get`** - Get detailed commit information and metadata
- **`get_diff`** - Generate diffs showing commit changes
- **`get_patch`** - Generate Git-compatible patches

**Example:**
```typescript
// List commits on develop
{ action: 'list', workspaceSlug: 'gohcl', repoSlug: 'bitbucket-mcp', branch: 'develop' }

// Get commit diff
{ action: 'get_diff', workspaceSlug: 'gohcl', repoSlug: 'bitbucket-mcp',
  commitHash: 'abc123def456' }
```

### Issue Tracking - `manage_issues` (21 actions)
Consolidated tool for issue tracking, comments, and metadata with action-based routing.

**Actions:**
- **Issue CRUD**: `list`, `get`, `create`, `update`, `delete`
- **Issue Search**: `search`, `get_changes`, `get_watchers`
- **Comments**: `list_comments`, `get_comment`, `add_comment`, `update_comment`, `delete_comment`
- **Issue Actions**: `assign`, `vote`, `watch`
- **Metadata**: `list_components`, `get_component`, `list_milestones`, `get_milestone`, `list_versions`, `get_version`

**Example:**
```typescript
// List issues
{ action: 'list', workspaceSlug: 'gohcl', repoSlug: 'bitbucket-mcp' }

// Create issue
{ action: 'create', workspaceSlug: 'gohcl', repoSlug: 'bitbucket-mcp',
  title: 'Bug fix needed', content: 'Description...', kind: 'bug' }

// Add comment
{ action: 'add_comment', workspaceSlug: 'gohcl', repoSlug: 'bitbucket-mcp',
  issueId: 123, content: 'Working on this...' }
```

> **Note**: Issue tools require API Token authentication. Repository tokens do not have access to issue tracking.

## Development Environment

### Requirements
- **Node.js**: >=18.0.0
- **TypeScript**: ^5.4.0
- **Package Manager**: npm

### Key Dependencies
- `@modelcontextprotocol/sdk` - Official MCP SDK
- `axios` - HTTP client for Bitbucket API requests
- `zod` - Runtime type validation and schema validation
- `pino` - Structured logging with high performance
- `pino-pretty` - Pretty-printed console output for development
- `winston` - Additional logging support
- `bottleneck` - Rate limiting and throttling for API requests
- `dotenv` - Environment variable management for local development

### Available Scripts
```bash
npm run build      # Compile TypeScript to dist/
npm run dev        # Watch mode compilation
npm start          # Run compiled server
npm run lint       # ESLint code checking
npm test           # Run Jest tests
```

## Configuration

### Environment Variables

Environment variables should be set in your MCP server configuration, not in `.env`. The `.env` file is provided for local development only and should not be used in production.

#### Authentication (Choose one method)

**Method 1: API Token Authentication (username + token)**
```
BITBUCKET_USERNAME=your_bitbucket_username
BITBUCKET_API_TOKEN=<your_api_token>
```

**Method 2: Repository Token Authentication**
```
BITBUCKET_REPOSITORY_ACCESS_TOKEN=<your_repo_token>
```

#### Optional Configuration

```
# Server & Logging
LOG_LEVEL=info
NODE_ENV=production

# Optional defaults
BITBUCKET_WORKSPACE=your_workspace_slug
```

### Authentication Methods

The server supports two authentication methods:

**1. API Token (username + token)**
- User-account level access
- Can access all workspaces and repositories the user has permission to
- Access to all tool categories (workspace, repository, branch, PR, commit, issue)
- Recommended for full-featured integration

**2. Repository Token**
- Single repository access only
- Limited to the specific repository it was created for
- Access to repository, branch, PR, and commit tools only
- Cannot access workspace management or issue tools
- Recommended for single-repository automation

### Token Configuration

1. **Create API Token** (for API Token authentication):
   - Go to Bitbucket → Personal Settings → App passwords
   - Create new app password with permissions: Repositories (Read/Write), Pull requests (Read/Write)
   - Format: `BITBUCKET_USERNAME=username` and `BITBUCKET_API_TOKEN=<your_token>`

2. **Create Repository Token** (for Repository Token authentication):
   - Go to Bitbucket → Repository → Settings → App Passwords
   - Create new app password limited to that repository
   - Format: `BITBUCKET_REPOSITORY_ACCESS_TOKEN=<token>`

### MCP Server Configuration

Add this to your Claude MCP configuration file (`.claude/mcp.json` or similar):

```json
{
  "mcpServers": {
    "bitbucket": {
      "command": "node",
      "args": ["path/to/bitbucket-mcp/dist/index.js"],
      "env": {
        "BITBUCKET_USERNAME": "your_username",
        "BITBUCKET_API_TOKEN": "your_api_token",
        "LOG_LEVEL": "info",
        "NODE_ENV": "production"
      }
    }
  }
}
```

### Tool Availability by Authentication Method

The server intelligently filters which tools are available based on your authentication method:

- **API Token**: All 6 consolidated tools available (48 total actions)
- **Repository Token**: Only repository, branch, PR, and commit tools available (25 actions)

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
9. **Use action-based tools**: All tools in v2.1 use `action` parameter for routing

### Common MCP Operations (v2.1 Action-Based)
```bash
# List current branches
mcp__bitbucket__manage_branches { action: 'list', workspaceSlug: 'gohcl', repoSlug: 'bitbucket-mcp' }

# Create new feature branch
mcp__bitbucket__manage_branches { action: 'create', workspaceSlug: 'gohcl', repoSlug: 'bitbucket-mcp',
  branchName: 'feature/new-feature', sourceBranch: 'develop' }

# Create pull request
mcp__bitbucket__manage_pull_requests { action: 'create', workspaceSlug: 'gohcl', repoSlug: 'bitbucket-mcp',
  title: 'Feature Title', sourceBranch: 'feature/new-feature', destinationBranch: 'develop' }

# List open pull requests
mcp__bitbucket__manage_pull_requests { action: 'list', workspaceSlug: 'gohcl', repoSlug: 'bitbucket-mcp',
  state: 'OPEN' }

# Get commit history
mcp__bitbucket__query_commits { action: 'list', workspaceSlug: 'gohcl', repoSlug: 'bitbucket-mcp',
  branch: 'develop' }

# Analyze commit changes
mcp__bitbucket__query_commits { action: 'get_diff', workspaceSlug: 'gohcl', repoSlug: 'bitbucket-mcp',
  commitHash: '<commit-hash>' }
```

## Usage Examples

### Workspace & Repository Operations (Action-Based)
```typescript
// List all accessible workspaces
await manageWorkspaces({ action: 'list' });

// Show repositories in gohcl workspace
await manageRepositories({ action: 'list', workspaceSlug: 'gohcl' });

// Create a new private repository
await manageRepositories({
  action: 'create',
  workspaceSlug: 'gohcl',
  name: 'my-project',
  description: 'Project description',
  isPrivate: true
});

// Get repository details
await manageRepositories({
  action: 'get',
  workspaceSlug: 'gohcl',
  repoSlug: 'bitbucket-mcp'
});
```

### Branch Operations (Action-Based)
```typescript
// List all branches
await manageBranches({
  action: 'list',
  workspaceSlug: 'gohcl',
  repoSlug: 'bitbucket-mcp'
});

// Create feature branch from develop
await manageBranches({
  action: 'create',
  workspaceSlug: 'gohcl',
  repoSlug: 'bitbucket-mcp',
  branchName: 'feature/auth',
  sourceBranch: 'develop'
});

// Get branching model configuration
await manageBranches({
  action: 'get_model',
  workspaceSlug: 'gohcl',
  repoSlug: 'bitbucket-mcp'
});

// Check branch permissions
await manageBranches({
  action: 'get_permissions',
  workspaceSlug: 'gohcl',
  repoSlug: 'bitbucket-mcp'
});
```

### Pull Request Workflows (Action-Based)
```typescript
// Create pull request
await managePullRequests({
  action: 'create',
  workspaceSlug: 'gohcl',
  repoSlug: 'bitbucket-mcp',
  title: 'Add authentication',
  sourceBranch: 'feature/auth',
  destinationBranch: 'develop'
});

// List open pull requests
await managePullRequests({
  action: 'list',
  workspaceSlug: 'gohcl',
  repoSlug: 'bitbucket-mcp',
  state: 'OPEN'
});

// Approve pull request
await managePullRequests({
  action: 'approve',
  workspaceSlug: 'gohcl',
  repoSlug: 'bitbucket-mcp',
  pullRequestId: 15
});

// Add review comment
await managePullRequests({
  action: 'add_comment',
  workspaceSlug: 'gohcl',
  repoSlug: 'bitbucket-mcp',
  pullRequestId: 15,
  content: 'Looks good to me!'
});

// Merge approved PR
await managePullRequests({
  action: 'merge',
  workspaceSlug: 'gohcl',
  repoSlug: 'bitbucket-mcp',
  pullRequestId: 15
});
```

### Commit Analysis (Action-Based)
```typescript
// List recent commits on develop
await queryCommits({
  action: 'list',
  workspaceSlug: 'gohcl',
  repoSlug: 'bitbucket-mcp',
  branch: 'develop'
});

// Get specific commit details
await queryCommits({
  action: 'get',
  workspaceSlug: 'gohcl',
  repoSlug: 'bitbucket-mcp',
  commitHash: 'abc123def456'
});

// Generate commit diff
await queryCommits({
  action: 'get_diff',
  workspaceSlug: 'gohcl',
  repoSlug: 'bitbucket-mcp',
  commitHash: 'abc123def456'
});

// Create Git patch
await queryCommits({
  action: 'get_patch',
  workspaceSlug: 'gohcl',
  repoSlug: 'bitbucket-mcp',
  commitHash: 'abc123def456'
});
```

## Bitbucket API Integration

The server integrates with Bitbucket Cloud REST API v2.0:

- **Base URL**: `https://api.bitbucket.org/2.0`
- **Authentication**: API Token (HTTP Basic Auth) or Repository Token (Bearer token)
- **Rate Limiting**: Built-in throttling and backoff using token bucket algorithm
- **Error Handling**: Comprehensive HTTP error management with retry logic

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
- Adding new Bitbucket API features (file operations, pipeline tracking)
- Implementing OAuth 2.0 improvements
- Creating new consolidated tool categories
- Enhancing error handling and validation
- Designing API client architecture
- Consolidating tools using action-based routing

## Security Notes

- **Token-Based Authentication**: Supports API Token and Repository Token methods
- **No Token Storage**: Tokens are configured via environment variables, not persisted
- **No Password Storage**: Never store or transmit Bitbucket passwords
- **MCP Configuration**: Set authentication credentials in MCP server configuration, not `.env`
- **Environment Variables**: For local development only - use MCP config for production
- **Private Repository**: Workspace-only access with no public forks
- **Capability-Based Access**: Tools are filtered based on authentication scope
- **Rate Limiting**: Built-in throttling prevents API abuse and respects Bitbucket limits

## Recent Development Activity

- **v2.1 Tool Consolidation**: Reduced 48 individual tools to 6 consolidated tools with action-based routing
- **Latest Architecture**: Discriminated union types and action-routing pattern for type safety
- **Simplified Interface**: Action-based consolidation improves discoverability and reduces complexity
- **Previous Feature**: Capability-based tool filtering based on authentication method (v2.0)
- **Recent Enhancement**: Migration from OAuth 2.0 to token-based authentication (v2.0)
- **Current State**: All tool categories consolidated with intelligent capability filtering
- **Next Phase**: Publishing to npm with bin configuration for easy installation

## Future Enhancement Opportunities

Potential areas for expansion:
- **Pipeline/Build Status** - CI/CD pipeline monitoring and build logs
- **Webhook Management** - Event subscription and webhook handling
- **File Content Operations** - Read, write, and diff file contents directly
- **Advanced Search** - Repository-wide and code search capabilities
- **Team Management** - User and permission management for workspaces
- **Repository Settings** - Advanced configuration and security settings
- **Deployment Integration** - Track and manage deployments

## Important Reminders

- **Use git and bitbucket-mcp tools** for all git functions
- **Always use the bitbucket workspace**: `gohcl`
- **Repository context**: This repo is `bitbucket-mcp` in the `gohcl` workspace, hosted on Bitbucket
- **Target branch for PRs**: `develop` (unless hotfix to `master`)
- **Follow Git Flow**: Use proper branch prefixes and workflow
- **Use action-based tools**: All v2.1 tools require an `action` parameter
- **App passwords replaced**: Use API tokens instead

This server provides a comprehensive foundation for Bitbucket integration with token-based authentication, capability-based tool filtering, consolidated action-based tools, and full issue tracking support. It can be extended based on specific workflow requirements and is ready for npm distribution.

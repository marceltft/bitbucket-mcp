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
- **Token-Based Authentication** - API Token or Repository Token authentication
- **Workspace Management** - Organization-level operations
- **Repository Operations** - Full CRUD repository management
- **Branch Management** - Complete branch lifecycle and Git Flow support
- **Pull Request Workflows** - Code review and collaboration
- **Commit Analysis** - History, diffs, and patch generation
- **Issue Tracking** - Full issue lifecycle management
- **Capability-Based Tool Filtering** - Dynamic tool availability based on authentication scope

## Architecture

The server is built with modern TypeScript and follows a modular architecture:

### Core Infrastructure
- **`src/index.ts`** - Main MCP server with tool orchestration and capability filtering
- **`src/auth-service.ts`** - Token-based authentication (API Token or Repository Token)
- **`src/auth-capabilities.ts`** - Authentication capability detection and tool filtering
- **`src/clients/index.ts`** - HTTP API client for Bitbucket integration
- **`src/types.ts`** - TypeScript types and Zod validation schemas
- **`src/config.ts`** - Configuration management
- **`src/logger.ts`** - Structured logging system
- **`src/rate-limiter.ts`** - API rate limiting and throttling
- **`src/error-handler.ts`** - Centralized error handling
- **`src/token-validator.ts`** - Authentication token validation

### Tool System Architecture
- **`src/tools/base-tool.ts`** - Abstract base class with capability requirements
- **`src/tools/workspace-tools.ts`** - Workspace management
- **`src/tools/repository-tools.ts`** - Repository CRUD operations
- **`src/tools/branch-tools.ts`** - Branch management and Git Flow
- **`src/tools/pull-request-tools.ts`** - PR workflows and reviews
- **`src/tools/commit-tools.ts`** - Commit history and analysis
- **`src/tools/issue-tools.ts`** - Issue tracking and management
- **`src/tools/index.ts`** - Centralized tool exports and documentation

### Key Features
1. **Token-Based Authentication** - Support for API Token and Repository Token methods
2. **Capability-Based Tool Filtering** - Dynamic tool availability based on authentication scope
3. **Type Safety** - Full TypeScript implementation with Zod validation
4. **Modular Design** - Extensible tool system with clean separation of concerns
5. **Comprehensive Error Handling** - Robust error management across all operations
6. **Rate Limiting** - Built-in API throttling to respect Bitbucket limits
7. **Structured Logging** - Comprehensive logging for monitoring and debugging

## Available Tools

### Workspace Management (2 tools)
- **`list_workspaces`** - List all accessible workspaces
- **`get_workspace`** - Get detailed workspace information

### Repository Management (5 tools)
- **`list_repositories`** - List repositories in a workspace
- **`get_repository`** - Get detailed repository information
- **`create_repository`** - Create new repositories with privacy settings
- **`update_repository`** - Update repository settings and metadata
- **`delete_repository`** - Delete repositories (use with caution)

### Branch Management (7 tools)
- **`list_branches`** - List all branches with commit information
- **`get_branch`** - Get detailed branch information
- **`create_branch`** - Create new branches from existing branches
- **`delete_branch`** - Delete branches (with safety checks)
- **`get_branching_model`** - Get Git Flow/branching model configuration
- **`get_branch_permissions`** - Get branch protection rules and restrictions
- **`get_default_reviewers`** - View automatic reviewer assignments

### Pull Request Operations (9 tools)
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

### Issue Tracking (21 tools)
- **Issue CRUD**: `list_issues`, `get_issue`, `create_issue`, `update_issue`, `delete_issue`
- **Issue Search**: `search_issues`, `get_issue_changes`, `get_issue_watchers`
- **Comments**: `list_comments`, `get_comment`, `add_comment`, `update_comment`, `delete_comment`
- **Issue Actions**: `assign_issue`, `vote_issue`, `watch_issue`
- **Metadata**: `list_components`, `get_component`, `list_milestones`, `get_milestone`, `list_versions`, `get_version`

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

- **API Token**: All 26+ tools available
- **Repository Token**: Only repository, branch, PR, and commit tools available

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
- Adding new Bitbucket API features (file operations, issue tracking)
- Implementing OAuth 2.0 improvements
- Creating new tool modules
- Enhancing error handling and validation
- Designing API client architecture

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

- **Latest Feature**: Capability-based tool filtering based on authentication method
- **Recent Enhancement**: Migration from OAuth 2.0 to token-based authentication (v2.0)
- **Latest Addition**: Issue tracking tools with comprehensive project management
- **Current State**: All tool categories implemented with intelligent capability filtering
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

This server provides a comprehensive foundation for Bitbucket integration with token-based authentication, capability-based tool filtering, and full issue tracking support. It can be extended based on specific workflow requirements and is ready for npm distribution.
- App passwords has been replaced by API tokens.
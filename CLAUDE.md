# Bitbucket MCP Server

This is a Model Context Protocol (MCP) server that provides integration with Bitbucket's API, focusing on pull request operations. It allows Claude to interact with Bitbucket repositories through a standardized interface.

## Project Overview

The Bitbucket MCP Server enables Claude to:

### Workspace Management
- **List workspaces** - View all accessible Bitbucket workspaces
- **Get workspace details** - Retrieve specific workspace information

### Repository Management
- **List repositories** - View all repositories in a workspace
- **Get repository details** - Retrieve specific repository information
- **Create repositories** - Create new repositories with privacy settings
- **Delete repositories** - Remove repositories (use with caution)

### Branch Management
- **List branches** - View all branches in a repository
- **Get branch details** - Retrieve specific branch information and commit history
- **Create branches** - Create new branches from existing ones
- **Delete branches** - Remove branches (use with caution)

### Pull Request Management
- **List pull requests** with optional state filtering (OPEN, MERGED, DECLINED, SUPERSEDED)
- **Get detailed pull request information** including metadata, branches, and status
- **Create new pull requests** from source to destination branches
- **Approve/unapprove pull requests** for code review workflows
- **Merge or decline pull requests** to manage the development lifecycle
- **Add comments and retrieve comments** for collaborative discussions

## Architecture

The server is built with TypeScript and consists of several key components:

### Core Files

- **`src/index.ts`** - Main MCP server with modular tool orchestration
- **`src/bitbucket-client.ts`** - Clean Bitbucket API client focused on HTTP operations
- **`src/oauth-service.ts`** - OAuth 2.0 authentication and token management
- **`src/types.ts`** - TypeScript type definitions and Zod schemas for data validation

### Tool Modules

- **`src/tools/base-tool.ts`** - Abstract base class providing common tool functionality
- **`src/tools/oauth-tools.ts`** - OAuth authentication tools (get_auth_url, exchange_code_for_token)
- **`src/tools/workspace-tools.ts`** - Workspace management tools (list, get details)
- **`src/tools/repository-tools.ts`** - Repository management tools (CRUD operations)
- **`src/tools/branch-tools.ts`** - Branch management tools (CRUD operations)
- **`src/tools/pull-request-tools.ts`** - Pull request and comment management tools
- **`src/tools/index.ts`** - Centralized exports for all tool modules

### Key Features

1. **Authentication**: Uses Bitbucket App Passwords for secure API access
2. **Type Safety**: Full TypeScript implementation with Zod validation
3. **Error Handling**: Comprehensive error handling for API failures
4. **Workspace Scoped**: Operates within a specific Bitbucket workspace

## Configuration

The server uses OAuth 2.0 for authentication and requires:

### Required Environment Variables
- `BITBUCKET_CLIENT_ID` - OAuth client ID from your Bitbucket OAuth consumer
- `BITBUCKET_CLIENT_SECRET` - OAuth client secret from your Bitbucket OAuth consumer

### Optional Environment Variables
- `BITBUCKET_ACCESS_TOKEN` - Pre-obtained access token (to skip OAuth flow)
- `BITBUCKET_REFRESH_TOKEN` - Refresh token for automatic token renewal

### OAuth Consumer Setup
1. Go to **Bitbucket Settings** → **OAuth** → **Add consumer**
2. Set callback URL to `http://localhost:8080/callback`
3. Grant required permissions: `Repositories (Read/Write)`, `Pull requests (Read/Write)`
4. Copy the generated Client ID and Secret

## Available Tools

### OAuth Authentication (23 total tools)
- `get_auth_url` - Generate OAuth authorization URL
- `exchange_code_for_token` - Exchange authorization code for access token

### Workspace Management
- `list_workspaces` - List all accessible workspaces
- `get_workspace` - Get details of a specific workspace

### Repository Management
- `list_repositories` - List repositories in a workspace
- `get_repository` - Get details of a specific repository
- `create_repository` - Create a new repository
- `delete_repository` - Delete a repository

### Branch Management
- `list_branches` - List branches in a repository
- `get_branch` - Get details of a specific branch
- `create_branch` - Create a new branch
- `delete_branch` - Delete a branch

### Pull Request Management
- `list_pull_requests` - List PRs for a repository with optional state filtering
- `get_pull_request` - Get detailed information about a specific PR
- `create_pull_request` - Create a new pull request between branches

### Review Operations
- `approve_pull_request` - Approve a pull request
- `unapprove_pull_request` - Remove your approval from a pull request
- `merge_pull_request` - Merge an approved pull request
- `decline_pull_request` - Decline a pull request

### Collaboration
- `add_comment` - Add a comment to a pull request
- `get_comments` - Retrieve all comments for a pull request

## Authentication Method

This implementation uses **OAuth 2.0** for secure authentication. OAuth 2.0 provides:

- Fine-grained permission scopes
- Secure token-based authentication
- Automatic token refresh capabilities
- Industry-standard security practices
- No need to store passwords

### Authentication Flow
1. Use `get_auth_url` to generate authorization URL
2. Visit URL and authorize the application
3. Use `exchange_code_for_token` with the callback code
4. Server automatically handles token refresh when needed

## Usage with Claude

Once configured, you can ask Claude to:

### Workspace & Repository Operations
- "List all my workspaces"
- "Show me repositories in my-workspace"
- "Create a new repository called 'my-project' in my-workspace"
- "List all branches in my-workspace/my-repo"

### Pull Request Operations
- "List all open pull requests in my-workspace/my-repo"
- "Show me details for pull request #42 in my-workspace/my-project"
- "Create a pull request from feature-branch to main with title 'Add new feature'"
- "Approve pull request #15 in my-workspace/my-repository"
- "Add a comment to PR #8 saying 'Looks good to me!'"

### Branch Operations
- "Create a new branch called 'feature/auth' from main in my-workspace/my-repo"
- "Show me the latest commit on the develop branch"

## Bitbucket API Integration

The server integrates with Bitbucket Cloud REST API v2.0:

- **Base URL**: `https://api.bitbucket.org/2.0`
- **Authentication**: HTTP Basic Auth with username and app password
- **Endpoints**: Primarily uses `/repositories/{workspace}/{repo_slug}/pullrequests/*`

## Development Notes

- **Modular Architecture**: Tools organized into focused modules for better maintainability
- **Clean Separation**: API client focused purely on HTTP operations, business logic in tool modules
- **Extensible Design**: New tool categories can be easily added by extending BaseTool
- **Type Safety**: Full TypeScript implementation with strict type checking
- **Error Handling**: Consistent error handling across all tool modules
- **OAuth Integration**: Secure token-based authentication with automatic refresh
- **Built with official MCP SDK** (@modelcontextprotocol/sdk)

### Planning and Architecture

When working on MCP server enhancements or implementing new features:

- **Use the Architect Agent**: For designing, implementing, or enhancing MCP servers that integrate with third-party APIs like Bitbucket. The architect agent specializes in:
  - Creating new MCP tools
  - Implementing OAuth flows
  - Designing API client wrappers
  - Handling authentication mechanisms
  - Structuring TypeScript projects for MCP servers
  - Troubleshooting integration issues with Atlassian APIs

- **Examples of architect usage**:
  - Adding new Bitbucket API features (commit diffs, file operations)
  - Implementing OAuth 2.0 improvements
  - Creating new tool modules
  - Enhancing error handling and validation
  - Designing API client architecture

## Future Enhancements

Potential areas for expansion:

- Commit and diff viewing
- Issue tracking integration
- Pipeline/build status monitoring
- Webhook management
- File content operations (read, write, diff)
- Advanced search capabilities
- Team and user management
- Repository settings management

This server provides a comprehensive foundation for Bitbucket integration with full OAuth 2.0 support and can be extended based on specific workflow requirements.
- you must use git and bitbucket-mcp for all git functions.
- Always use the bitbucket workspace: gohcl
- Remember this repo is in the gohcl workspace named bitbucket-mcp, hosted in Bitbucket.
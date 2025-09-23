# API Reference

Complete reference documentation for all Bitbucket MCP Server tools, parameters, responses, and usage patterns.

## Table of Contents

- [Overview](#overview)
- [Authentication Flow](#authentication-flow)
- [Tool Categories](#tool-categories)
- [Error Handling](#error-handling)
- [Rate Limiting](#rate-limiting)
- [Tool Reference](#tool-reference)
  - [OAuth Tools](#oauth-tools)
  - [Workspace Tools](#workspace-tools)
  - [Repository Tools](#repository-tools)
  - [Branch Tools](#branch-tools)
  - [Pull Request Tools](#pull-request-tools)
  - [Commit Tools](#commit-tools)
  - [Issue Tools](#issue-tools)
- [Common Parameters](#common-parameters)
- [Response Formats](#response-formats)
- [Usage Examples](#usage-examples)

## Overview

The Bitbucket MCP Server provides **26 tools** organized into **7 categories** for comprehensive Bitbucket API integration. All tools use standardized input validation, error handling, and response formatting for consistent behavior.

### Tool Categories

| Category | Tool Count | Purpose |
|----------|------------|---------|
| [OAuth](#oauth-tools) | 2 | Authentication and token management |
| [Workspace](#workspace-tools) | 2 | Organization-level operations |
| [Repository](#repository-tools) | 5 | Repository lifecycle management |
| [Branch](#branch-tools) | 7 | Branch operations and Git Flow |
| [Pull Request](#pull-request-tools) | 8 | Code review workflows |
| [Commit](#commit-tools) | 4 | Commit history and analysis |
| [Issue](#issue-tools) | 21 | Issue tracking and project management |

## Authentication Flow

Before using any API tools (except OAuth tools), you must authenticate:

1. **Get Authorization URL**: `get_auth_url`
2. **User Authorization**: Visit URL in browser
3. **Exchange Code**: `exchange_code_for_token` with callback code
4. **Use API Tools**: All other tools now work automatically

## Tool Categories

### Security Model

- **OAuth Tools**: No authentication required (used for authentication)
- **All Other Tools**: Require valid OAuth tokens
- **Token Refresh**: Automatic when tokens expire
- **Rate Limiting**: Automatic throttling to respect API limits

## Error Handling

### Error Response Format

```json
{
  "content": [
    {
      "type": "text",
      "text": "Error in tool_name: Detailed error message"
    }
  ],
  "isError": true
}
```

### Common Error Types

| Error Type | Description | Resolution |
|------------|-------------|------------|
| `AuthenticationError` | Invalid or expired tokens | Re-authenticate with OAuth flow |
| `ValidationError` | Invalid input parameters | Check parameter requirements |
| `NotFoundError` | Resource doesn't exist | Verify workspace/repo/branch names |
| `PermissionError` | Insufficient permissions | Check OAuth scopes and repository access |
| `RateLimitError` | API rate limit exceeded | Wait and retry (automatic) |

## Rate Limiting

- **Token Bucket Algorithm**: Burst capacity with sustained rate
- **Default Limits**: 10 concurrent requests, 100ms minimum between requests
- **Automatic Handling**: Built-in queuing and backpressure
- **Configurable**: Adjust limits via environment variables

## Tool Reference

## OAuth Tools

### `get_auth_url`

Generate OAuth authorization URL for Bitbucket authentication.

**Parameters:**
- `scopes` (array, optional): OAuth scopes
  - Default: `["repository", "pullrequest:write"]`
  - Options: `repository`, `pullrequest:write`, `issue:write`, `account`
- `redirect_uri` (string, optional): OAuth callback URL
  - Default: `http://localhost:8080/callback`

**Response:**
```json
{
  "authorization_url": "https://bitbucket.org/site/oauth2/authorize?client_id=...",
  "instructions": "Visit this URL to authorize the application...",
  "scopes": ["repository", "pullrequest:write"],
  "redirect_uri": "http://localhost:8080/callback"
}
```

**Example:**
```typescript
// Basic usage
await get_auth_url({});

// Custom scopes
await get_auth_url({
  scopes: ["repository", "pullrequest:write", "issue:write"],
  redirect_uri: "http://localhost:8081/callback"
});
```

### `exchange_code_for_token`

Exchange OAuth authorization code for access token.

**Parameters:**
- `code` (string, required): Authorization code from OAuth callback
- `redirect_uri` (string, optional): OAuth callback URL (must match authorization)
  - Default: `http://localhost:8080/callback`

**Response:**
```json
{
  "success": true,
  "message": "Access token obtained successfully",
  "token_info": {
    "has_access_token": true,
    "has_refresh_token": true,
    "expires_at": 1640995200000,
    "token_type": "bearer"
  },
  "instructions": "Authentication successful. You can now use all Bitbucket tools."
}
```

**Example:**
```typescript
await exchange_code_for_token({
  code: "ABC123DEF456",
  redirect_uri: "http://localhost:8080/callback"
});
```

## Workspace Tools

### `list_workspaces`

List all accessible workspaces for the authenticated user.

**Parameters:** None

**Response:**
```json
[
  {
    "uuid": "{workspace-uuid}",
    "name": "My Organization",
    "slug": "my-org",
    "is_private": true,
    "created_on": "2023-01-01T00:00:00Z",
    "links": { "self": { "href": "..." } }
  }
]
```

**Example:**
```typescript
const workspaces = await list_workspaces({});
```

### `get_workspace`

Get detailed information about a specific workspace.

**Parameters:**
- `workspace` (string, required): Workspace slug

**Response:**
```json
{
  "uuid": "{workspace-uuid}",
  "name": "My Organization",
  "slug": "my-org",
  "is_private": true,
  "created_on": "2023-01-01T00:00:00Z",
  "links": { "repositories": { "href": "..." } }
}
```

**Example:**
```typescript
await get_workspace({ workspace: "my-org" });
```

## Repository Tools

### `list_repositories`

List repositories in a workspace.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug

**Response:**
```json
[
  {
    "uuid": "{repo-uuid}",
    "name": "my-repo",
    "full_name": "my-org/my-repo",
    "is_private": true,
    "description": "My awesome repository",
    "language": "typescript",
    "size": 1024000,
    "created_on": "2023-01-01T00:00:00Z",
    "updated_on": "2023-12-01T00:00:00Z"
  }
]
```

**Example:**
```typescript
await list_repositories({ workspaceSlug: "my-org" });
```

### `get_repository`

Get details of a specific repository.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name

**Response:**
```json
{
  "uuid": "{repo-uuid}",
  "name": "my-repo",
  "full_name": "my-org/my-repo",
  "is_private": true,
  "description": "My awesome repository",
  "language": "typescript",
  "size": 1024000,
  "has_issues": true,
  "has_wiki": false,
  "fork_policy": "allow_forks",
  "mainbranch": { "name": "main" },
  "links": {
    "clone": [
      { "name": "https", "href": "https://bitbucket.org/my-org/my-repo.git" },
      { "name": "ssh", "href": "git@bitbucket.org:my-org/my-repo.git" }
    ]
  }
}
```

**Example:**
```typescript
await get_repository({
  workspaceSlug: "my-org",
  repoSlug: "my-repo"
});
```

### `create_repository`

Create a new repository.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `name` (string, required): Repository name
- `isPrivate` (boolean, optional): Make repository private (default: true)
- `description` (string, optional): Repository description

**Response:**
```json
{
  "uuid": "{new-repo-uuid}",
  "name": "new-repo",
  "full_name": "my-org/new-repo",
  "is_private": true,
  "description": "A new repository",
  "created_on": "2023-12-01T12:00:00Z",
  "links": { "clone": [...] }
}
```

**Example:**
```typescript
await create_repository({
  workspaceSlug: "my-org",
  name: "awesome-project",
  isPrivate: true,
  description: "My new awesome project"
});
```

### `update_repository`

Update repository settings and metadata.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `name` (string, optional): New repository name
- `description` (string, optional): Repository description
- `isPrivate` (boolean, optional): Make repository private/public
- `forkPolicy` (string, optional): Fork policy
  - Options: `allow_forks`, `no_public_forks`, `no_forks`
- `website` (string, optional): Website URL
- `language` (string, optional): Primary language
- `hasIssues` (boolean, optional): Enable/disable issues
- `hasWiki` (boolean, optional): Enable/disable wiki

**Response:** Updated repository object (same as `get_repository`)

**Example:**
```typescript
await update_repository({
  workspaceSlug: "my-org",
  repoSlug: "my-repo",
  description: "Updated description",
  hasIssues: true,
  forkPolicy: "no_public_forks"
});
```

### `delete_repository`

Delete a repository (irreversible operation).

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name

**Response:**
```json
{
  "content": [
    {
      "type": "text",
      "text": "Repository my-repo deleted successfully"
    }
  ]
}
```

**Example:**
```typescript
await delete_repository({
  workspaceSlug: "my-org",
  repoSlug: "old-repo"
});
```

## Branch Tools

### `list_branches`

List branches in a repository.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name

**Response:**
```json
[
  {
    "name": "main",
    "target": {
      "hash": "abc123def456",
      "date": "2023-12-01T12:00:00Z",
      "message": "Latest commit message",
      "author": { "display_name": "John Doe" }
    },
    "links": { "commits": { "href": "..." } }
  }
]
```

**Example:**
```typescript
await list_branches({
  workspaceSlug: "my-org",
  repoSlug: "my-repo"
});
```

### `get_branch`

Get details of a specific branch.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `branchName` (string, required): Branch name

**Response:**
```json
{
  "name": "feature/auth",
  "target": {
    "hash": "def456abc123",
    "date": "2023-12-01T10:00:00Z",
    "message": "Add OAuth authentication",
    "author": { "display_name": "Jane Smith" }
  },
  "links": { "commits": { "href": "..." } }
}
```

**Example:**
```typescript
await get_branch({
  workspaceSlug: "my-org",
  repoSlug: "my-repo",
  branchName: "feature/auth"
});
```

### `create_branch`

Create a new branch.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `branchName` (string, required): New branch name
- `sourceBranch` (string, optional): Source branch (default: "main")

**Response:** New branch object (same as `get_branch`)

**Example:**
```typescript
await create_branch({
  workspaceSlug: "my-org",
  repoSlug: "my-repo",
  branchName: "feature/new-feature",
  sourceBranch: "develop"
});
```

### `delete_branch`

Delete a branch.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `branchName` (string, required): Branch name to delete

**Response:**
```json
{
  "content": [
    {
      "type": "text",
      "text": "Branch feature/old-feature deleted successfully"
    }
  ]
}
```

**Example:**
```typescript
await delete_branch({
  workspaceSlug: "my-org",
  repoSlug: "my-repo",
  branchName: "feature/old-feature"
});
```

### `get_branching_model`

Retrieve repository's branching model configuration.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name

**Response:**
```json
{
  "type": "git_flow",
  "branch_types": [
    {
      "kind": "feature",
      "prefix": "feature/",
      "enabled": true
    },
    {
      "kind": "bugfix",
      "prefix": "bugfix/",
      "enabled": true
    }
  ],
  "development": { "name": "develop" },
  "production": { "name": "main" }
}
```

**Example:**
```typescript
await get_branching_model({
  workspaceSlug: "my-org",
  repoSlug: "my-repo"
});
```

### `get_branch_permissions`

Get branch protection rules and merge restrictions.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name

**Response:**
```json
[
  {
    "pattern": "main",
    "kind": "push",
    "users": [],
    "groups": ["administrators"],
    "value": null
  }
]
```

**Example:**
```typescript
await get_branch_permissions({
  workspaceSlug: "my-org",
  repoSlug: "my-repo"
});
```

### `get_default_reviewers`

View automatic reviewer assignments by branch pattern.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name

**Response:**
```json
[
  {
    "source_matcher": {
      "pattern": "feature/*",
      "type_name": "glob"
    },
    "destination_matcher": {
      "pattern": "main",
      "type_name": "glob"
    },
    "reviewers": [
      { "display_name": "John Doe", "uuid": "{user-uuid}" }
    ]
  }
]
```

**Example:**
```typescript
await get_default_reviewers({
  workspaceSlug: "my-org",
  repoSlug: "my-repo"
});
```

## Pull Request Tools

### `list_pull_requests`

List pull requests for a repository.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `state` (string, optional): Filter by state
  - Options: `OPEN`, `MERGED`, `DECLINED`, `SUPERSEDED`

**Response:**
```json
[
  {
    "id": 42,
    "title": "Add new authentication system",
    "description": "Implements OAuth 2.0 authentication",
    "state": "OPEN",
    "created_on": "2023-12-01T09:00:00Z",
    "updated_on": "2023-12-01T11:00:00Z",
    "source": { "branch": { "name": "feature/auth" } },
    "destination": { "branch": { "name": "main" } },
    "author": { "display_name": "Jane Smith" },
    "participants": [],
    "comment_count": 3
  }
]
```

**Example:**
```typescript
await list_pull_requests({
  workspaceSlug: "my-org",
  repoSlug: "my-repo",
  state: "OPEN"
});
```

### `get_pull_request`

Get details of a specific pull request.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `pullRequestId` (number, required): Pull request ID

**Response:** Detailed pull request object (similar to list item with more fields)

**Example:**
```typescript
await get_pull_request({
  workspaceSlug: "my-org",
  repoSlug: "my-repo",
  pullRequestId: 42
});
```

### `create_pull_request`

Create a new pull request.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `title` (string, required): Pull request title
- `sourceBranch` (string, required): Source branch name
- `destinationBranch` (string, optional): Destination branch (default: "main")
- `description` (string, optional): Pull request description
- `closeSourceBranch` (boolean, optional): Auto-close source branch on merge

**Response:** New pull request object

**Example:**
```typescript
await create_pull_request({
  workspaceSlug: "my-org",
  repoSlug: "my-repo",
  title: "Add user authentication",
  sourceBranch: "feature/auth",
  destinationBranch: "main",
  description: "Implements OAuth 2.0 authentication system"
});
```

### `approve_pull_request`

Approve a pull request.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `pullRequestId` (number, required): Pull request ID

**Response:**
```json
{
  "content": [
    {
      "type": "text",
      "text": "Pull request #42 approved successfully"
    }
  ]
}
```

**Example:**
```typescript
await approve_pull_request({
  workspaceSlug: "my-org",
  repoSlug: "my-repo",
  pullRequestId: 42
});
```

### `unapprove_pull_request`

Remove approval from a pull request.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `pullRequestId` (number, required): Pull request ID

**Response:**
```json
{
  "content": [
    {
      "type": "text",
      "text": "Approval removed from pull request #42"
    }
  ]
}
```

**Example:**
```typescript
await unapprove_pull_request({
  workspaceSlug: "my-org",
  repoSlug: "my-repo",
  pullRequestId: 42
});
```

### `merge_pull_request`

Merge a pull request.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `pullRequestId` (number, required): Pull request ID

**Response:**
```json
{
  "content": [
    {
      "type": "text",
      "text": "Pull request #42 merged successfully"
    }
  ]
}
```

**Example:**
```typescript
await merge_pull_request({
  workspaceSlug: "my-org",
  repoSlug: "my-repo",
  pullRequestId: 42
});
```

### `decline_pull_request`

Decline a pull request.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `pullRequestId` (number, required): Pull request ID

**Response:**
```json
{
  "content": [
    {
      "type": "text",
      "text": "Pull request #42 declined"
    }
  ]
}
```

**Example:**
```typescript
await decline_pull_request({
  workspaceSlug: "my-org",
  repoSlug: "my-repo",
  pullRequestId: 42
});
```

### `add_comment`

Add a comment to a pull request.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `pullRequestId` (number, required): Pull request ID
- `content` (string, required): Comment content (supports markdown)

**Response:**
```json
{
  "id": 123,
  "content": {
    "raw": "This looks great! LGTM 👍",
    "markup": "markdown"
  },
  "created_on": "2023-12-01T12:00:00Z",
  "user": { "display_name": "John Doe" }
}
```

**Example:**
```typescript
await add_comment({
  workspaceSlug: "my-org",
  repoSlug: "my-repo",
  pullRequestId: 42,
  content: "This looks great! Just one small suggestion on line 45."
});
```

### `get_comments`

Get comments for a pull request.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `pullRequestId` (number, required): Pull request ID

**Response:**
```json
[
  {
    "id": 123,
    "content": {
      "raw": "This looks great! LGTM 👍",
      "markup": "markdown"
    },
    "created_on": "2023-12-01T12:00:00Z",
    "updated_on": "2023-12-01T12:01:00Z",
    "user": { "display_name": "John Doe" }
  }
]
```

**Example:**
```typescript
await get_comments({
  workspaceSlug: "my-org",
  repoSlug: "my-repo",
  pullRequestId: 42
});
```

## Commit Tools

### `list_commits`

List commits in a repository with optional branch filtering.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `branch` (string, optional): Branch name to filter commits
- `include` (string, optional): Include commits reachable from this commit/branch
- `exclude` (string, optional): Exclude commits reachable from this commit/branch

**Response:**
```json
[
  {
    "hash": "abc123def456",
    "date": "2023-12-01T12:00:00Z",
    "message": "Add user authentication system",
    "author": {
      "display_name": "Jane Smith",
      "user": { "uuid": "{user-uuid}" }
    },
    "parents": [{ "hash": "def456abc123" }],
    "links": { "self": { "href": "..." } }
  }
]
```

**Example:**
```typescript
await list_commits({
  workspaceSlug: "my-org",
  repoSlug: "my-repo",
  branch: "main"
});
```

### `get_commit`

Get detailed information about a specific commit.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `commitHash` (string, required): SHA-1 hash of the commit (40 hex characters)

**Response:**
```json
{
  "hash": "abc123def456789abc123def456789abc123def4",
  "date": "2023-12-01T12:00:00Z",
  "message": "Add user authentication system\n\nImplements OAuth 2.0 with secure token storage",
  "author": {
    "display_name": "Jane Smith",
    "user": { "uuid": "{user-uuid}" }
  },
  "parents": [{ "hash": "def456abc123..." }],
  "participants": [],
  "links": { "diff": { "href": "..." } }
}
```

**Example:**
```typescript
await get_commit({
  workspaceSlug: "my-org",
  repoSlug: "my-repo",
  commitHash: "abc123def456789abc123def456789abc123def4"
});
```

### `get_commit_diff`

Get the diff/changes introduced by a specific commit.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `commitHash` (string, required): SHA-1 hash of the commit
- `context` (number, optional): Number of context lines to include in diff
- `path` (string, optional): Filter diff to specific file path

**Response:**
```text
diff --git a/src/auth.ts b/src/auth.ts
new file mode 100644
index 0000000..abc123d
--- /dev/null
+++ b/src/auth.ts
@@ -0,0 +1,25 @@
+import { OAuth2Service } from './oauth';
+
+export class AuthenticationService {
+  private oauth: OAuth2Service;
+
+  constructor() {
+    this.oauth = new OAuth2Service();
+  }
+}
```

**Example:**
```typescript
await get_commit_diff({
  workspaceSlug: "my-org",
  repoSlug: "my-repo",
  commitHash: "abc123def456",
  context: 3
});
```

### `get_commit_patch`

Get the patch format of commit changes.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `commitHash` (string, required): SHA-1 hash of the commit

**Response:**
```text
From abc123def456789abc123def456789abc123def4 Mon Sep 17 00:00:00 2001
From: Jane Smith <jane@example.com>
Date: Fri, 1 Dec 2023 12:00:00 +0000
Subject: [PATCH] Add user authentication system

Implements OAuth 2.0 with secure token storage

diff --git a/src/auth.ts b/src/auth.ts
new file mode 100644
index 0000000..abc123d
--- /dev/null
+++ b/src/auth.ts
@@ -0,0 +1,25 @@
+import { OAuth2Service } from './oauth';
```

**Example:**
```typescript
await get_commit_patch({
  workspaceSlug: "my-org",
  repoSlug: "my-repo",
  commitHash: "abc123def456"
});
```

## Issue Tools

The issue tracking system provides 21 comprehensive tools for complete issue lifecycle management.

### Core Issue Operations

#### `list_issues`

List repository issues with filtering and sorting options.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `state` (string, optional): Filter by issue state
  - Options: `new`, `open`, `resolved`, `on hold`, `invalid`, `duplicate`, `wontfix`, `closed`
- `kind` (string, optional): Filter by issue kind/type
  - Options: `bug`, `enhancement`, `proposal`, `task`
- `priority` (string, optional): Filter by issue priority
  - Options: `trivial`, `minor`, `major`, `critical`, `blocker`
- `assignee` (string, optional): Filter by assignee username
- `reporter` (string, optional): Filter by reporter username
- `component` (string, optional): Filter by component name
- `milestone` (string, optional): Filter by milestone name
- `version` (string, optional): Filter by version name
- `sort` (string, optional): Sort order
  - Options: `created_on`, `updated_on`, `priority`, `votes`
- `limit` (number, optional): Maximum issues to return (1-100, default: 50)

**Example:**
```typescript
await list_issues({
  workspaceSlug: "my-org",
  repoSlug: "my-repo",
  state: "open",
  kind: "bug",
  priority: "major",
  limit: 25
});
```

#### `get_issue`

Get detailed information about a specific issue.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `issueId` (number, required): Issue ID number

**Example:**
```typescript
await get_issue({
  workspaceSlug: "my-org",
  repoSlug: "my-repo",
  issueId: 123
});
```

#### `create_issue`

Create a new issue with title, content, and metadata.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `title` (string, required): Issue title (1-255 characters)
- `content` (string, optional): Issue description/content in markdown
- `kind` (string, optional): Issue type (default: task)
- `priority` (string, optional): Issue priority (default: minor)
- `assignee` (string, optional): Username to assign issue to
- `component` (string, optional): Component name for categorization
- `milestone` (string, optional): Milestone name for project tracking
- `version` (string, optional): Version name for release tracking

**Example:**
```typescript
await create_issue({
  workspaceSlug: "my-org",
  repoSlug: "my-repo",
  title: "Add dark mode support",
  content: "Users have requested dark mode for better usability",
  kind: "enhancement",
  priority: "minor",
  assignee: "jane-smith"
});
```

#### `update_issue`

Update an existing issue with new information or state changes.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `issueId` (number, required): Issue ID number
- `title` (string, optional): Updated issue title
- `content` (string, optional): Updated issue description/content
- `state` (string, optional): Updated issue state
- `kind` (string, optional): Updated issue type/kind
- `priority` (string, optional): Updated issue priority
- `assignee` (string, optional): Updated assignee username
- `component` (string, optional): Updated component name
- `milestone` (string, optional): Updated milestone name
- `version` (string, optional): Updated version name

**Example:**
```typescript
await update_issue({
  workspaceSlug: "my-org",
  repoSlug: "my-repo",
  issueId: 123,
  state: "resolved",
  assignee: "john-doe"
});
```

#### `delete_issue`

Delete an issue permanently (WARNING: irreversible operation).

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `issueId` (number, required): Issue ID number

**Example:**
```typescript
await delete_issue({
  workspaceSlug: "my-org",
  repoSlug: "my-repo",
  issueId: 123
});
```

#### `search_issues`

Search issues using text queries with optional filtering.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `query` (string, required): Search query text
- `state` (string, optional): Filter results by issue state
- `kind` (string, optional): Filter results by issue kind
- `priority` (string, optional): Filter results by priority
- `limit` (number, optional): Maximum results (1-100, default: 50)

**Example:**
```typescript
await search_issues({
  workspaceSlug: "my-org",
  repoSlug: "my-repo",
  query: "authentication oauth",
  state: "open",
  kind: "bug"
});
```

### Issue Comments

#### `list_comments`

List comments for an issue with pagination support.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `issueId` (number, required): Issue ID number
- `limit` (number, optional): Maximum comments to return (1-100, default: 50)

#### `get_comment`

Get detailed information about a specific issue comment.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `issueId` (number, required): Issue ID number
- `commentId` (number, required): Comment ID number

#### `add_comment`

Add a new comment to an issue.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `issueId` (number, required): Issue ID number
- `content` (string, required): Comment content (supports markdown)

#### `update_comment`

Update an existing issue comment (author permissions required).

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `issueId` (number, required): Issue ID number
- `commentId` (number, required): Comment ID number
- `content` (string, required): Updated comment content

#### `delete_comment`

Delete an issue comment permanently (WARNING: irreversible).

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `issueId` (number, required): Issue ID number
- `commentId` (number, required): Comment ID number

### Project Management

#### `list_components`

List repository components for issue categorization (read-only).

#### `get_component`

Get detailed information about a specific component (read-only).

#### `list_milestones`

List project milestones with state filtering (read-only).

#### `get_milestone`

Get detailed information about a specific milestone (read-only).

#### `list_versions`

List project versions with release status filtering (read-only).

#### `get_version`

Get detailed information about a specific version (read-only).

### Issue Operations

#### `assign_issue`

Assign an issue to a specific user for resolution.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `issueId` (number, required): Issue ID number
- `assignee` (string, required): Username to assign the issue to

#### `vote_issue`

Vote on an issue to show interest and support.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `issueId` (number, required): Issue ID number

#### `watch_issue`

Watch or unwatch an issue for notifications about changes.

**Parameters:**
- `workspaceSlug` (string, required): Workspace slug
- `repoSlug` (string, required): Repository slug/name
- `issueId` (number, required): Issue ID number
- `watch` (boolean, optional): True to watch, false to unwatch (default: true)

## Common Parameters

### Standard Parameters

| Parameter | Type | Description | Used In |
|-----------|------|-------------|---------|
| `workspaceSlug` | string | Workspace identifier | Most tools |
| `repoSlug` | string | Repository identifier | Repository-scoped tools |
| `branchName` | string | Branch identifier | Branch operations |
| `pullRequestId` | number | Pull request identifier | PR operations |
| `commitHash` | string | 40-character SHA-1 hash | Commit operations |
| `issueId` | number | Issue identifier | Issue operations |

### Pagination Parameters

| Parameter | Type | Description | Default |
|-----------|------|-------------|---------|
| `limit` | number | Maximum items to return | 50 |
| `page` | number | Page number (1-based) | 1 |

### Filtering Parameters

| Parameter | Type | Options | Used In |
|-----------|------|---------|---------|
| `state` | string | Varies by context | PRs, Issues |
| `kind` | string | `bug`, `enhancement`, `proposal`, `task` | Issues |
| `priority` | string | `trivial`, `minor`, `major`, `critical`, `blocker` | Issues |

## Response Formats

### Success Response

```json
{
  "content": [
    {
      "type": "text",
      "text": "JSON formatted response data"
    }
  ]
}
```

### Error Response

```json
{
  "content": [
    {
      "type": "text",
      "text": "Error in tool_name: Detailed error message"
    }
  ],
  "isError": true
}
```

### Text Response

```json
{
  "content": [
    {
      "type": "text",
      "text": "Human-readable message"
    }
  ]
}
```

## Usage Examples

### Complete Workflow Examples

#### Repository Setup Workflow

```typescript
// 1. List workspaces
const workspaces = await list_workspaces({});

// 2. Create repository
const repo = await create_repository({
  workspaceSlug: "my-org",
  name: "new-project",
  isPrivate: true,
  description: "A new project repository"
});

// 3. Create development branch
const branch = await create_branch({
  workspaceSlug: "my-org",
  repoSlug: "new-project",
  branchName: "develop",
  sourceBranch: "main"
});
```

#### Feature Development Workflow

```typescript
// 1. Create feature branch
await create_branch({
  workspaceSlug: "my-org",
  repoSlug: "my-project",
  branchName: "feature/user-auth",
  sourceBranch: "develop"
});

// 2. Create pull request
const pr = await create_pull_request({
  workspaceSlug: "my-org",
  repoSlug: "my-project",
  title: "Add user authentication",
  sourceBranch: "feature/user-auth",
  destinationBranch: "develop",
  description: "Implements OAuth 2.0 authentication"
});

// 3. Add review comment
await add_comment({
  workspaceSlug: "my-org",
  repoSlug: "my-project",
  pullRequestId: pr.id,
  content: "Code looks good! Just one suggestion on error handling."
});

// 4. Approve and merge
await approve_pull_request({
  workspaceSlug: "my-org",
  repoSlug: "my-project",
  pullRequestId: pr.id
});

await merge_pull_request({
  workspaceSlug: "my-org",
  repoSlug: "my-project",
  pullRequestId: pr.id
});
```

#### Issue Tracking Workflow

```typescript
// 1. Create bug report
const issue = await create_issue({
  workspaceSlug: "my-org",
  repoSlug: "my-project",
  title: "Login page crashes on mobile",
  content: "The login page crashes when accessed from mobile browsers",
  kind: "bug",
  priority: "major"
});

// 2. Assign to developer
await assign_issue({
  workspaceSlug: "my-org",
  repoSlug: "my-project",
  issueId: issue.id,
  assignee: "mobile-dev"
});

// 3. Add progress update
await add_comment({
  workspaceSlug: "my-org",
  repoSlug: "my-project",
  issueId: issue.id,
  content: "Investigating the issue. Appears to be related to viewport handling."
});

// 4. Close issue
await update_issue({
  workspaceSlug: "my-org",
  repoSlug: "my-project",
  issueId: issue.id,
  state: "resolved"
});
```

This comprehensive API reference provides everything needed to effectively use the Bitbucket MCP Server tools with Claude for repository management, code review workflows, and project collaboration.
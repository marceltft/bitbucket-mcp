# Bitbucket MCP Server - Tools Reference Guide

**Version 2.1** | Consolidated Action-Based MCP Tools Documentation

This document provides complete reference documentation for all 6 consolidated MCP tools with 46 total actions available in the Bitbucket MCP Server. Tools are organized by functional category with detailed parameter specifications, return values, use cases, and practical examples.

## What's New in v2.1: Action-Based Tool Consolidation

Version 2.1 introduces a major architectural improvement: **action-based tool routing**. Instead of 24+ individual tools, the server now provides 6 consolidated tools that route to specific actions:

- **workspace_tool** - 2 actions for workspace management
- **repository_tool** - 5 actions for repository operations
- **branch_tool** - 7 actions for branch management
- **pull_request_tool** - 9 actions for PR workflows
- **commit_tool** - 4 actions for commit analysis
- **issue_tool** - 19 actions for issue tracking

### How Action-Based Tools Work

Each consolidated tool accepts an `action` parameter that determines which operation to perform:

```javascript
// Old v2.0 approach - separate tools
await mcp.callTool("list_branches", { workspaceSlug, repoSlug });
await mcp.callTool("create_branch", { workspaceSlug, repoSlug, branchName, sourceBranch });

// New v2.1 approach - action-based routing
await mcp.callTool("branch_tool", {
  action: "list",
  workspaceSlug,
  repoSlug
});
await mcp.callTool("branch_tool", {
  action: "create",
  workspaceSlug,
  repoSlug,
  branchName,
  sourceBranch
});
```

### Benefits of Action-Based Architecture

- **Simplified Tool Discovery** - 6 tools instead of 24+
- **Better Organization** - Related operations grouped together
- **Easier Maintenance** - Centralized validation and error handling
- **Improved Performance** - Reduced tool registration overhead
- **Consistent Interface** - Uniform parameter patterns across all tools

---

## Table of Contents

1. [Workspace Tools](#workspace-tools) (1 tool with 2 actions)
2. [Repository Tools](#repository-tools) (1 tool with 5 actions)
3. [Branch Tools](#branch-tools) (1 tool with 7 actions)
4. [Pull Request Tools](#pull-request-tools) (1 tool with 9 actions)
5. [Commit Tools](#commit-tools) (1 tool with 4 actions)
6. [Issue Tools](#issue-tools) (1 tool with 19 actions)
7. [Common Workflows](#common-workflows)
8. [Error Handling](#error-handling)
9. [Best Practices](#best-practices)

---

## Workspace Tools

Workspace tools provide organizational-level operations for discovering and managing Bitbucket workspaces. Workspaces are the top-level organizational unit containing repositories, teams, and permissions.

### workspace_tool

The workspace tool provides 2 actions for workspace management.

#### Action: list

List all workspaces accessible to the authenticated user.

**Parameters:**
- `action` (string, required) - Must be "list"

**Returns:**
```json
{
  "workspaces": [
    {
      "uuid": "{workspace-uuid}",
      "name": "My Organization",
      "slug": "my-organization",
      "type": "team",
      "links": {
        "repositories": { "href": "..." },
        "projects": { "href": "..." }
      }
    }
  ],
  "count": 5,
  "page": 1,
  "size": 5
}
```

**Use Cases:**
- Initial workspace discovery and selection
- Multi-workspace application support
- Permission and access verification
- Organizational resource management

**Example:**
```javascript
// Discover all accessible workspaces
const result = await mcp.callTool("workspace_tool", {
  action: "list"
});
console.log(`Found ${result.count} workspaces`);
```

**Common Errors:**
- `401 Unauthorized` - Invalid or expired authentication token
- `403 Forbidden` - Insufficient permissions

---

#### Action: get

Get detailed information about a specific workspace.

**Parameters:**
- `action` (string, required) - Must be "get"
- `workspace` (string, required) - Workspace slug (alphanumeric, hyphens, and underscores only)

**Returns:**
```json
{
  "uuid": "{workspace-uuid}",
  "name": "Health Care Logistics",
  "slug": "gohcl",
  "type": "team",
  "created_on": "2020-01-15T10:30:00.000Z",
  "links": {
    "repositories": { "href": "..." },
    "members": { "href": "..." },
    "projects": { "href": "..." }
  }
}
```

**Use Cases:**
- Understanding workspace capabilities and structure
- Verifying workspace existence before operations
- Accessing workspace metadata and settings
- Getting navigation links for related resources

**Example:**
```javascript
// Get detailed workspace information
const workspace = await mcp.callTool("workspace_tool", {
  action: "get",
  workspace: "gohcl"
});
console.log(`Workspace: ${workspace.name}`);
```

**Common Errors:**
- `404 Not Found` - Workspace does not exist or no access
- `400 Bad Request` - Invalid workspace slug format

**Related Actions:**
- `repository_tool.list` - List repositories in this workspace

---

## Repository Tools

Repository tools provide complete CRUD operations for Bitbucket repositories, enabling lifecycle management from creation to deletion.

### repository_tool

The repository tool provides 5 actions for repository management.

#### Action: list

List all repositories in a workspace.

**Parameters:**
- `action` (string, required) - Must be "list"
- `workspaceSlug` (string, required) - Workspace slug

**Returns:**
```json
[
  {
    "uuid": "{repo-uuid}",
    "name": "bitbucket-mcp",
    "slug": "bitbucket-mcp",
    "full_name": "gohcl/bitbucket-mcp",
    "is_private": true,
    "description": "MCP server for Bitbucket integration",
    "created_on": "2025-09-22T14:30:00.000Z",
    "updated_on": "2025-10-23T08:15:00.000Z",
    "size": 2048576,
    "language": "TypeScript",
    "links": {
      "clone": [
        { "name": "https", "href": "https://..." },
        { "name": "ssh", "href": "git@..." }
      ]
    }
  }
]
```

**Use Cases:**
- Workspace exploration and repository discovery
- Repository inventory and auditing
- Identifying repositories for operations
- Generating repository reports

**Example:**
```javascript
// List all repositories in gohcl workspace
const repos = await mcp.callTool("repository_tool", {
  action: "list",
  workspaceSlug: "gohcl"
});
console.log(`Found ${repos.length} repositories`);
```

---

#### Action: get

Get detailed information about a specific repository.

**Parameters:**
- `action` (string, required) - Must be "get"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug (name)

**Returns:**
```json
{
  "uuid": "{repo-uuid}",
  "name": "bitbucket-mcp",
  "slug": "bitbucket-mcp",
  "full_name": "gohcl/bitbucket-mcp",
  "is_private": true,
  "description": "Model Context Protocol server for Bitbucket",
  "created_on": "2025-09-22T14:30:00.000Z",
  "updated_on": "2025-10-23T08:15:00.000Z",
  "size": 2048576,
  "language": "TypeScript",
  "has_issues": true,
  "has_wiki": false,
  "fork_policy": "no_public_forks",
  "mainbranch": { "name": "master" },
  "project": {
    "key": "SOLN",
    "name": "Stat Solutions"
  }
}
```

**Use Cases:**
- Repository inspection and settings verification
- Understanding repository configuration
- Checking privacy and access settings
- Getting repository statistics

**Example:**
```javascript
// Get repository details
const repo = await mcp.callTool("repository_tool", {
  action: "get",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp"
});
console.log(`Language: ${repo.language}, Private: ${repo.is_private}`);
```

**Common Errors:**
- `404 Not Found` - Repository does not exist or no access
- `403 Forbidden` - Insufficient permissions to view repository

---

#### Action: create

Create a new repository in a workspace.

**Parameters:**
- `action` (string, required) - Must be "create"
- `workspaceSlug` (string, required) - Workspace slug
- `name` (string, required) - Repository name
- `isPrivate` (boolean, optional) - Make repository private (default: true)
- `description` (string, optional) - Repository description

**Returns:**
```json
{
  "uuid": "{repo-uuid}",
  "name": "new-project",
  "slug": "new-project",
  "full_name": "gohcl/new-project",
  "is_private": true,
  "description": "A new repository",
  "created_on": "2025-10-23T10:00:00.000Z",
  "fork_policy": "no_public_forks",
  "links": {
    "clone": [...]
  }
}
```

**Use Cases:**
- Project initialization and setup
- Creating new repositories for teams
- Automating repository creation workflows
- Workspace organization and structure

**Example:**
```javascript
// Create a new private repository
const newRepo = await mcp.callTool("repository_tool", {
  action: "create",
  workspaceSlug: "gohcl",
  name: "awesome-new-project",
  isPrivate: true,
  description: "A revolutionary new project"
});
console.log(`Created repository: ${newRepo.full_name}`);
```

**Common Errors:**
- `400 Bad Request` - Invalid repository name or duplicate name
- `403 Forbidden` - Insufficient permissions to create repositories
- `409 Conflict` - Repository with this name already exists

**Security Notes:**
- Defaults to private repositories for enhanced security
- Fork policy automatically set to `no_public_forks`
- Can be changed later using the `update` action

---

#### Action: update

Update repository settings and metadata.

**Parameters:**
- `action` (string, required) - Must be "update"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug (name)
- `name` (string, optional) - New repository name
- `description` (string, optional) - Repository description
- `isPrivate` (boolean, optional) - Make repository private/public
- `forkPolicy` (string, optional) - Fork policy: `allow_forks`, `no_public_forks`, `no_forks`
- `website` (string, optional) - Website URL (null to remove)
- `language` (string, optional) - Primary language
- `hasIssues` (boolean, optional) - Enable/disable issues
- `hasWiki` (boolean, optional) - Enable/disable wiki

**Returns:**
```json
{
  "uuid": "{repo-uuid}",
  "name": "updated-name",
  "description": "Updated description",
  "is_private": false,
  "fork_policy": "allow_forks",
  "has_issues": true,
  "has_wiki": true,
  "website": "https://example.com"
}
```

**Use Cases:**
- Configuration updates and maintenance
- Privacy changes (public/private)
- Feature management (issues, wiki)
- Metadata and documentation updates

**Example:**
```javascript
// Update repository settings
const updated = await mcp.callTool("repository_tool", {
  action: "update",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  description: "Enhanced MCP server for Bitbucket with v2.1 features",
  hasIssues: true,
  website: "https://github.com/anthropics/mcp"
});
```

**Common Errors:**
- `404 Not Found` - Repository does not exist
- `403 Forbidden` - Insufficient permissions to update
- `400 Bad Request` - Invalid settings or values

---

#### Action: delete

Permanently delete a repository.

**Parameters:**
- `action` (string, required) - Must be "delete"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug (name)

**Returns:**
```json
{
  "isError": false,
  "content": [
    {
      "type": "text",
      "text": "Repository bitbucket-mcp deleted successfully"
    }
  ]
}
```

**Use Cases:**
- Project cleanup and decommissioning
- Removing obsolete or test repositories
- Workspace maintenance and organization
- Correcting repository creation mistakes

**Example:**
```javascript
// Delete a repository (use with caution!)
const result = await mcp.callTool("repository_tool", {
  action: "delete",
  workspaceSlug: "gohcl",
  repoSlug: "old-test-repo"
});
console.log(result.content[0].text);
```

**⚠️ WARNING:**
- This operation is **IRREVERSIBLE**
- All repository data, history, issues, and PRs will be permanently deleted
- Cannot be undone - use with extreme caution
- Consider archiving instead if data might be needed later

**Common Errors:**
- `404 Not Found` - Repository does not exist
- `403 Forbidden` - Insufficient permissions to delete

---

## Branch Tools

Branch tools provide comprehensive Git branch operations and branching model management for repositories.

### branch_tool

The branch tool provides 7 actions for branch management.

#### Action: list

List all branches in a repository.

**Parameters:**
- `action` (string, required) - Must be "list"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug (name)

**Returns:**
```json
[
  {
    "name": "master",
    "type": "branch",
    "target": {
      "hash": "abc123def456",
      "date": "2025-10-23T08:00:00.000Z",
      "author": {
        "user": {
          "display_name": "Kurt Wolf",
          "uuid": "{user-uuid}"
        }
      },
      "message": "Add v2.1 tool consolidation features"
    },
    "links": {
      "commits": { "href": "..." },
      "html": { "href": "..." }
    }
  },
  {
    "name": "develop",
    "type": "branch",
    "target": { ... }
  }
]
```

**Use Cases:**
- Branch discovery and inventory
- Understanding repository structure
- Identifying active development branches
- Branch cleanup and maintenance planning

**Example:**
```javascript
// List all branches
const branches = await mcp.callTool("branch_tool", {
  action: "list",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp"
});
console.log(`Found ${branches.length} branches`);
branches.forEach(b => console.log(`- ${b.name}: ${b.target.message}`));
```

---

#### Action: get

Get detailed information about a specific branch.

**Parameters:**
- `action` (string, required) - Must be "get"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug (name)
- `branchName` (string, required) - Branch name

**Returns:**
```json
{
  "name": "feature/v2.1-tool-consolidation",
  "type": "branch",
  "target": {
    "hash": "ce2dfae...",
    "date": "2025-10-23T08:00:00.000Z",
    "author": {
      "user": {
        "display_name": "Kurt Wolf",
        "uuid": "{user-uuid}"
      },
      "raw": "Kurt Wolf <kurt@example.com>"
    },
    "message": "Phase 4: High Complexity Consolidations for v2.1 Tool Consolidation",
    "parents": [
      { "hash": "eac29df..." }
    ]
  }
}
```

**Use Cases:**
- Understanding branch state before operations
- Getting latest commit information
- Verifying branch existence
- Branch metadata inspection

**Example:**
```javascript
// Get branch details
const branch = await mcp.callTool("branch_tool", {
  action: "get",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  branchName: "develop"
});
console.log(`Latest commit: ${branch.target.hash}`);
console.log(`Message: ${branch.target.message}`);
```

**Common Errors:**
- `404 Not Found` - Branch does not exist
- `403 Forbidden` - No access to repository

---

#### Action: create

Create a new branch from an existing branch.

**Parameters:**
- `action` (string, required) - Must be "create"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug (name)
- `branchName` (string, required) - New branch name
- `sourceBranch` (string, optional) - Source branch to create from (default: "main")

**Returns:**
```json
{
  "name": "feature/new-authentication",
  "type": "branch",
  "target": {
    "hash": "abc123def456",
    "date": "2025-10-23T09:00:00.000Z"
  },
  "links": {
    "commits": { "href": "..." },
    "html": { "href": "..." }
  }
}
```

**Use Cases:**
- Feature branch creation from main/develop
- Creating release or hotfix branches
- Starting new development work
- Following Git Flow branching model

**Example:**
```javascript
// Create a feature branch from develop
const newBranch = await mcp.callTool("branch_tool", {
  action: "create",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  branchName: "feature/oauth-improvements",
  sourceBranch: "develop"
});
console.log(`Created branch: ${newBranch.name}`);
```

**Common Errors:**
- `400 Bad Request` - Invalid branch name or branch already exists
- `404 Not Found` - Source branch does not exist
- `403 Forbidden` - Insufficient permissions to create branches

**Best Practices:**
- Use descriptive branch names with prefixes (feature/, bugfix/, hotfix/)
- Create from `develop` for new features
- Create from `master` for hotfixes
- Follow your repository's branching model conventions

---

#### Action: delete

Permanently delete a branch from the repository.

**Parameters:**
- `action` (string, required) - Must be "delete"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug (name)
- `branchName` (string, required) - Branch name to delete

**Returns:**
```json
{
  "isError": false,
  "content": [
    {
      "type": "text",
      "text": "Branch feature/completed-feature deleted successfully"
    }
  ]
}
```

**Use Cases:**
- Cleanup after PR merge
- Removing obsolete feature branches
- Repository maintenance
- Enforcing branch lifecycle policies

**Example:**
```javascript
// Delete a merged feature branch
const result = await mcp.callTool("branch_tool", {
  action: "delete",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  branchName: "feature/old-feature"
});
```

**⚠️ WARNING:**
- This operation is **IRREVERSIBLE**
- The branch reference will be permanently deleted
- Commits may still exist if merged into other branches
- Cannot delete protected branches (e.g., master, main, develop)

**Common Errors:**
- `404 Not Found` - Branch does not exist
- `403 Forbidden` - Branch is protected or insufficient permissions
- `409 Conflict` - Branch has unmerged changes or is protected

---

#### Action: get_branching_model

Retrieve repository's branching model configuration (Git Flow, GitHub Flow, etc.).

**Parameters:**
- `action` (string, required) - Must be "get_branching_model"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug (name)

**Returns:**
```json
{
  "type": "git_flow",
  "development": {
    "branch": {
      "name": "develop"
    },
    "use_mainbranch": false
  },
  "production": {
    "branch": {
      "name": "master"
    },
    "use_mainbranch": true
  },
  "branch_types": [
    {
      "kind": "feature",
      "prefix": "feature/"
    },
    {
      "kind": "bugfix",
      "prefix": "bugfix/"
    },
    {
      "kind": "release",
      "prefix": "release/"
    },
    {
      "kind": "hotfix",
      "prefix": "hotfix/"
    }
  ]
}
```

**Use Cases:**
- Understanding repository branching strategy
- Discovering branch naming conventions
- Identifying production and development branches
- Automating branch creation with proper prefixes
- Code review workflow planning

**Example:**
```javascript
// Get branching model configuration
const model = await mcp.callTool("branch_tool", {
  action: "get_branching_model",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp"
});

console.log(`Model Type: ${model.type}`);
console.log(`Development Branch: ${model.development.branch.name}`);
console.log(`Production Branch: ${model.production.branch.name}`);
model.branch_types.forEach(bt => {
  console.log(`- ${bt.kind}: ${bt.prefix}*`);
});
```

**Common Errors:**
- `404 Not Found` - Repository does not exist or no branching model configured
- `403 Forbidden` - Insufficient permissions

---

#### Action: get_permissions

Get branch protection rules and merge restrictions.

**Parameters:**
- `action` (string, required) - Must be "get_permissions"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug (name)

**Returns:**
```json
[
  {
    "id": 123,
    "kind": "restrict_merges",
    "pattern": "master",
    "users": [],
    "groups": [
      {
        "name": "Administrators",
        "slug": "administrators"
      }
    ],
    "value": 2
  },
  {
    "id": 124,
    "kind": "push",
    "pattern": "master",
    "users": [],
    "groups": [
      {
        "name": "Developers",
        "slug": "developers"
      }
    ]
  }
]
```

**Use Cases:**
- Understanding branch protection policies
- Identifying who can merge to protected branches
- Analyzing merge requirement enforcement
- Planning permission changes
- Troubleshooting access issues

**Example:**
```javascript
// Get branch protection rules
const permissions = await mcp.callTool("branch_tool", {
  action: "get_permissions",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp"
});

permissions.forEach(perm => {
  console.log(`${perm.kind} on ${perm.pattern}`);
  console.log(`  Groups: ${perm.groups.map(g => g.name).join(', ')}`);
});
```

**Permission Types:**
- `restrict_merges` - Controls who can merge pull requests
- `push` - Controls who can push directly to branch
- `delete` - Controls who can delete the branch
- `force` - Controls who can force push

---

#### Action: get_default_reviewers

View automatic reviewer assignments by branch pattern.

**Parameters:**
- `action` (string, required) - Must be "get_default_reviewers"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug (name)

**Returns:**
```json
[
  {
    "id": 456,
    "source_branch": "feature/*",
    "destination_branch": "develop",
    "reviewers": [
      {
        "uuid": "{user-uuid}",
        "display_name": "Kurt Wolf",
        "account_id": "..."
      },
      {
        "uuid": "{user-uuid-2}",
        "display_name": "Jane Developer",
        "account_id": "..."
      }
    ]
  }
]
```

**Use Cases:**
- Understanding code review workflow
- Identifying who reviews specific branches
- Planning PR submission strategy
- Automating reviewer assignment
- Code review process documentation

**Example:**
```javascript
// Get default reviewer assignments
const reviewers = await mcp.callTool("branch_tool", {
  action: "get_default_reviewers",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp"
});

reviewers.forEach(rule => {
  console.log(`${rule.source_branch} → ${rule.destination_branch}`);
  console.log(`  Reviewers: ${rule.reviewers.map(r => r.display_name).join(', ')}`);
});
```

---

## Pull Request Tools

Pull request tools implement the complete code review lifecycle from creation through merge or decline.

### pull_request_tool

The pull request tool provides 9 actions for PR workflows.

#### Action: list

List pull requests for a repository with optional state filtering.

**Parameters:**
- `action` (string, required) - Must be "list"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug (name)
- `state` (string, optional) - Filter by state: `OPEN`, `MERGED`, `DECLINED`, `SUPERSEDED`

**Returns:**
```json
[
  {
    "id": 15,
    "title": "Add v2.1 tool consolidation features",
    "description": "Implements action-based tool routing...",
    "state": "OPEN",
    "created_on": "2025-10-20T10:00:00.000Z",
    "updated_on": "2025-10-22T14:30:00.000Z",
    "author": {
      "display_name": "Kurt Wolf",
      "uuid": "{user-uuid}"
    },
    "source": {
      "branch": { "name": "feature/v2.1-tool-consolidation" },
      "commit": { "hash": "abc123..." }
    },
    "destination": {
      "branch": { "name": "develop" },
      "commit": { "hash": "def456..." }
    },
    "reviewers": [...],
    "participants": [...],
    "comment_count": 5,
    "task_count": 2
  }
]
```

**Use Cases:**
- Discovering open pull requests needing review
- Finding merged PRs for release notes
- Tracking declined or superseded PRs
- Code review dashboard creation
- PR workflow monitoring

**Example:**
```javascript
// List all open pull requests
const openPRs = await mcp.callTool("pull_request_tool", {
  action: "list",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  state: "OPEN"
});

console.log(`${openPRs.length} open pull requests:`);
openPRs.forEach(pr => {
  console.log(`#${pr.id}: ${pr.title} (${pr.source.branch.name} → ${pr.destination.branch.name})`);
});
```

**State Values:**
- `OPEN` - Active pull requests awaiting review/merge
- `MERGED` - Successfully merged pull requests
- `DECLINED` - Rejected or closed without merging
- `SUPERSEDED` - Replaced by another pull request

---

#### Action: get

Get detailed information about a specific pull request.

**Parameters:**
- `action` (string, required) - Must be "get"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug (name)
- `pullRequestId` (number, required) - Pull request ID

**Returns:**
```json
{
  "id": 15,
  "title": "Add v2.1 tool consolidation features",
  "description": "# Tool Consolidation Implementation\n\nThis PR adds...",
  "state": "OPEN",
  "created_on": "2025-10-20T10:00:00.000Z",
  "updated_on": "2025-10-22T14:30:00.000Z",
  "author": {
    "display_name": "Kurt Wolf",
    "uuid": "{user-uuid}"
  },
  "source": {
    "branch": { "name": "feature/v2.1-tool-consolidation" },
    "commit": { "hash": "abc123..." },
    "repository": { "full_name": "gohcl/bitbucket-mcp" }
  },
  "destination": {
    "branch": { "name": "develop" },
    "commit": { "hash": "def456..." }
  },
  "reviewers": [
    {
      "user": { "display_name": "Jane Reviewer" },
      "approved": true
    }
  ],
  "participants": [...],
  "comment_count": 5,
  "task_count": 2,
  "close_source_branch": true,
  "merge_commit": null
}
```

**Use Cases:**
- Detailed PR inspection before review
- Understanding PR context and changes
- Checking approval status
- Analyzing PR discussion and comments
- Verifying PR readiness for merge

**Example:**
```javascript
// Get PR details
const pr = await mcp.callTool("pull_request_tool", {
  action: "get",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  pullRequestId: 15
});

console.log(`PR #${pr.id}: ${pr.title}`);
console.log(`State: ${pr.state}`);
console.log(`${pr.source.branch.name} → ${pr.destination.branch.name}`);
console.log(`Comments: ${pr.comment_count}, Tasks: ${pr.task_count}`);
```

---

#### Action: create

Create a new pull request between branches.

**Parameters:**
- `action` (string, required) - Must be "create"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug (name)
- `title` (string, required) - Pull request title
- `sourceBranch` (string, required) - Source branch name
- `destinationBranch` (string, optional) - Destination branch name (default: "main")
- `description` (string, optional) - Pull request description
- `closeSourceBranch` (boolean, optional) - Automatically close source branch when PR is merged

**Returns:**
```json
{
  "id": 16,
  "title": "Implement user authentication",
  "description": "Adds OAuth 2.0 authentication...",
  "state": "OPEN",
  "created_on": "2025-10-23T10:30:00.000Z",
  "source": {
    "branch": { "name": "feature/auth" }
  },
  "destination": {
    "branch": { "name": "develop" }
  },
  "links": {
    "html": { "href": "https://bitbucket.org/..." }
  }
}
```

**Use Cases:**
- Submitting code for review
- Starting code review process
- Proposing changes for merge
- Collaborative development workflows
- Feature integration into main branches

**Example:**
```javascript
// Create a pull request
const pr = await mcp.callTool("pull_request_tool", {
  action: "create",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  title: "Add comprehensive logging system",
  sourceBranch: "feature/logging",
  destinationBranch: "develop",
  description: `## Changes
- Implement Winston logger
- Add log rotation
- Create web-based log viewer

## Testing
- All unit tests passing
- Manual testing completed`,
  closeSourceBranch: true
});

console.log(`Created PR #${pr.id}: ${pr.links.html.href}`);
```

**Common Errors:**
- `400 Bad Request` - Invalid branch names or PR already exists
- `404 Not Found` - Source or destination branch does not exist
- `409 Conflict` - Cannot create PR (no differences, conflicts, etc.)

---

#### Action: approve

Approve a pull request for merge.

**Parameters:**
- `action` (string, required) - Must be "approve"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug (name)
- `pullRequestId` (number, required) - Pull request ID

**Returns:**
```json
{
  "user": {
    "display_name": "Kurt Wolf",
    "uuid": "{user-uuid}"
  },
  "pull_request": {
    "id": 15,
    "title": "Add v2.1 tool consolidation"
  },
  "approved": true,
  "date": "2025-10-23T11:00:00.000Z"
}
```

**Use Cases:**
- Approving code changes after review
- Signaling readiness for merge
- Multi-reviewer approval workflows
- Code quality gate enforcement
- Team collaboration and sign-off

**Example:**
```javascript
// Approve a pull request
const approval = await mcp.callTool("pull_request_tool", {
  action: "approve",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  pullRequestId: 15
});

console.log(`${approval.user.display_name} approved PR #${approval.pull_request.id}`);
```

**Common Errors:**
- `404 Not Found` - Pull request does not exist
- `403 Forbidden` - Cannot approve own pull request
- `409 Conflict` - Already approved by this user

---

#### Action: unapprove

Remove approval from a pull request.

**Parameters:**
- `action` (string, required) - Must be "unapprove"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug (name)
- `pullRequestId` (number, required) - Pull request ID

**Returns:**
```json
{
  "isError": false,
  "content": [
    {
      "type": "text",
      "text": "Approval removed from pull request #15"
    }
  ]
}
```

**Use Cases:**
- Revoking approval after new changes
- Indicating concerns with updated code
- Requesting additional changes
- Managing approval workflow

**Example:**
```javascript
// Remove approval from PR
await mcp.callTool("pull_request_tool", {
  action: "unapprove",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  pullRequestId: 15
});
```

---

#### Action: merge

Merge an approved pull request into the destination branch.

**Parameters:**
- `action` (string, required) - Must be "merge"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug (name)
- `pullRequestId` (number, required) - Pull request ID

**Returns:**
```json
{
  "id": 15,
  "title": "Add v2.1 tool consolidation",
  "state": "MERGED",
  "merged_by": {
    "display_name": "Kurt Wolf",
    "uuid": "{user-uuid}"
  },
  "closed_on": "2025-10-23T12:00:00.000Z",
  "merge_commit": {
    "hash": "xyz789..."
  }
}
```

**Use Cases:**
- Integrating approved changes
- Completing code review workflow
- Merging feature branches to develop
- Release preparation
- Continuous integration workflows

**Example:**
```javascript
// Merge an approved pull request
const merged = await mcp.callTool("pull_request_tool", {
  action: "merge",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  pullRequestId: 15
});

console.log(`Merged PR #${merged.id}: ${merged.merge_commit.hash}`);
```

**Common Errors:**
- `404 Not Found` - Pull request does not exist
- `403 Forbidden` - Insufficient permissions or required approvals not met
- `409 Conflict` - Merge conflicts exist or build checks failing

**Prerequisites:**
- PR must be in OPEN state
- Required approvals must be met
- No merge conflicts
- Build checks must pass (if configured)

---

#### Action: decline

Decline (reject) a pull request without merging.

**Parameters:**
- `action` (string, required) - Must be "decline"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug (name)
- `pullRequestId` (number, required) - Pull request ID

**Returns:**
```json
{
  "id": 15,
  "title": "Add v2.1 tool consolidation",
  "state": "DECLINED",
  "closed_by": {
    "display_name": "Kurt Wolf"
  },
  "closed_on": "2025-10-23T13:00:00.000Z"
}
```

**Use Cases:**
- Rejecting unwanted changes
- Closing obsolete pull requests
- Superseding with better implementation
- Managing stale or invalid PRs
- Code review rejection

**Example:**
```javascript
// Decline a pull request
const declined = await mcp.callTool("pull_request_tool", {
  action: "decline",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  pullRequestId: 15
});

console.log(`Declined PR #${declined.id}`);
```

**Note:** Consider adding a comment explaining the decline reason before declining.

---

#### Action: add_comment

Add a comment to a pull request for discussion.

**Parameters:**
- `action` (string, required) - Must be "add_comment"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug (name)
- `pullRequestId` (number, required) - Pull request ID
- `content` (string, required) - Comment content

**Returns:**
```json
{
  "id": 789,
  "created_on": "2025-10-23T14:00:00.000Z",
  "updated_on": "2025-10-23T14:00:00.000Z",
  "content": {
    "raw": "This looks great! Just one suggestion...",
    "markup": "markdown",
    "html": "<p>This looks great!...</p>"
  },
  "user": {
    "display_name": "Kurt Wolf",
    "uuid": "{user-uuid}"
  },
  "pull_request": {
    "id": 15,
    "title": "Add v2.1 tool consolidation"
  }
}
```

**Use Cases:**
- Code review feedback and suggestions
- Asking questions about implementation
- Approving with minor comments
- Requesting changes
- General PR discussion
- Documenting decisions

**Example:**
```javascript
// Add a review comment
const comment = await mcp.callTool("pull_request_tool", {
  action: "add_comment",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  pullRequestId: 15,
  content: `Great work on the tool consolidation!

A few suggestions:
- Consider adding more JSDoc comments
- Add integration tests for action routing
- Update the migration guide for v2.1

Otherwise LGTM! 👍`
});

console.log(`Added comment #${comment.id}`);
```

**Supports:** Markdown formatting, code blocks, lists, links, etc.

---

#### Action: get_comments

Retrieve all comments for a pull request.

**Parameters:**
- `action` (string, required) - Must be "get_comments"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug (name)
- `pullRequestId` (number, required) - Pull request ID

**Returns:**
```json
[
  {
    "id": 789,
    "created_on": "2025-10-23T14:00:00.000Z",
    "updated_on": "2025-10-23T14:00:00.000Z",
    "content": {
      "raw": "This looks great!",
      "markup": "markdown",
      "html": "<p>This looks great!</p>"
    },
    "user": {
      "display_name": "Kurt Wolf",
      "uuid": "{user-uuid}"
    },
    "inline": {
      "to": 45,
      "from": 42,
      "path": "src/tools/base-tool.ts"
    }
  }
]
```

**Use Cases:**
- Reading code review feedback
- Understanding discussion history
- Tracking action items and decisions
- Generating review summaries
- Analyzing collaboration patterns

**Example:**
```javascript
// Get all PR comments
const comments = await mcp.callTool("pull_request_tool", {
  action: "get_comments",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  pullRequestId: 15
});

console.log(`${comments.length} comments:`);
comments.forEach(c => {
  console.log(`[${c.user.display_name}] ${c.content.raw}`);
  if (c.inline) {
    console.log(`  → ${c.inline.path}:${c.inline.from}-${c.inline.to}`);
  }
});
```

**Comment Types:**
- General comments (no inline property)
- Inline comments (specific to code lines)
- File comments (specific to entire file)

---

## Commit Tools

Commit tools provide Git commit history analysis, diff generation, and patch creation capabilities.

### commit_tool

The commit tool provides 4 actions for commit management.

#### Action: list

List commits in a repository with optional branch filtering.

**Parameters:**
- `action` (string, required) - Must be "list"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug (name)
- `branch` (string, optional) - Branch name to filter commits
- `include` (string, optional) - Include commits reachable from this commit/branch
- `exclude` (string, optional) - Exclude commits reachable from this commit/branch

**Returns:**
```json
[
  {
    "hash": "ce2dfae...",
    "date": "2025-10-23T08:00:00.000Z",
    "message": "Phase 4: High Complexity Consolidations for v2.1 Tool Consolidation",
    "author": {
      "user": {
        "display_name": "Kurt Wolf",
        "uuid": "{user-uuid}"
      },
      "raw": "Kurt Wolf <kurt@example.com>"
    },
    "parents": [
      { "hash": "eac29df..." }
    ],
    "repository": {
      "full_name": "gohcl/bitbucket-mcp"
    },
    "links": {
      "diff": { "href": "..." },
      "html": { "href": "..." }
    }
  }
]
```

**Use Cases:**
- Analyzing commit history and timeline
- Generating change logs and release notes
- Tracking code evolution over time
- Finding specific changes or bug introductions
- Branch comparison and analysis
- Contributor activity tracking

**Example:**
```javascript
// List recent commits on develop branch
const commits = await mcp.callTool("commit_tool", {
  action: "list",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  branch: "develop"
});

console.log(`Recent commits on develop:`);
commits.slice(0, 10).forEach(c => {
  const date = new Date(c.date).toLocaleDateString();
  console.log(`${c.hash.substring(0, 7)} - ${date} - ${c.message}`);
  console.log(`  by ${c.author.user.display_name}`);
});
```

**Advanced Filtering:**
```javascript
// Get commits between two branches (feature branch changes)
const featureCommits = await mcp.callTool("commit_tool", {
  action: "list",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  include: "feature/new-feature",
  exclude: "develop"
});
console.log(`${featureCommits.length} commits in feature branch`);
```

---

#### Action: get

Get detailed information about a specific commit.

**Parameters:**
- `action` (string, required) - Must be "get"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug (name)
- `commitHash` (string, required) - Commit SHA-1 hash

**Returns:**
```json
{
  "hash": "ce2dfae1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7",
  "date": "2025-10-23T08:00:00.000Z",
  "message": "Phase 4: High Complexity Consolidations for v2.1 Tool Consolidation\n\nDetailed description...",
  "author": {
    "user": {
      "display_name": "Kurt Wolf",
      "uuid": "{user-uuid}",
      "account_id": "..."
    },
    "raw": "Kurt Wolf <kurt@example.com>"
  },
  "parents": [
    {
      "hash": "eac29df...",
      "links": { "self": { "href": "..." } }
    }
  ],
  "repository": {
    "full_name": "gohcl/bitbucket-mcp",
    "name": "bitbucket-mcp"
  },
  "summary": {
    "raw": "Phase 4: High Complexity Consolidations...",
    "markup": "markdown",
    "html": "<p>Phase 4...</p>"
  },
  "links": {
    "diff": { "href": "..." },
    "approve": { "href": "..." },
    "comments": { "href": "..." },
    "html": { "href": "..." }
  }
}
```

**Use Cases:**
- Understanding specific commit changes
- Analyzing commit metadata and context
- Tracking who made specific changes
- Identifying merge commits
- Debugging and troubleshooting
- Code archaeology and history analysis

**Example:**
```javascript
// Get detailed commit information
const commit = await mcp.callTool("commit_tool", {
  action: "get",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  commitHash: "ce2dfae1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7"
});

console.log(`Commit: ${commit.hash.substring(0, 7)}`);
console.log(`Author: ${commit.author.user.display_name}`);
console.log(`Date: ${new Date(commit.date).toLocaleString()}`);
console.log(`Message: ${commit.message}`);
console.log(`Parents: ${commit.parents.map(p => p.hash.substring(0, 7)).join(', ')}`);
```

**Commit Types:**
- Regular commits: 1 parent
- Merge commits: 2+ parents
- Initial commit: 0 parents

---

#### Action: get_diff

Generate a diff showing changes introduced by a commit.

**Parameters:**
- `action` (string, required) - Must be "get_diff"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug (name)
- `commitHash` (string, required) - Commit SHA-1 hash
- `context` (number, optional) - Number of context lines around changes (default: 3)
- `path` (string, optional) - Filter diff to specific file path

**Returns:**
```diff
diff --git a/src/tools/base-tool.ts b/src/tools/base-tool.ts
index abc123..def456 100644
--- a/src/tools/base-tool.ts
+++ b/src/tools/base-tool.ts
@@ -45,7 +45,12 @@ export abstract class BaseTool {
   async execute(params: unknown): Promise<unknown> {
-    // Old implementation
+    // New action-based routing implementation
+    const action = (params as any).action;
+    if (!action) {
+      throw new Error('Action parameter is required');
+    }
+    return this.handleAction(action, params);
   }
 }
```

**Use Cases:**
- Code review and understanding changes
- Analyzing what a commit modified
- Generating documentation of changes
- Troubleshooting regressions
- Creating change summaries
- Understanding code evolution

**Example:**
```javascript
// Get commit diff
const diff = await mcp.callTool("commit_tool", {
  action: "get_diff",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  commitHash: "ce2dfae1a2b3c4d5",
  context: 5  // 5 lines of context
});

console.log("Commit changes:");
console.log(diff);
```

**File-specific diff:**
```javascript
// Get diff for specific file only
const fileDiff = await mcp.callTool("commit_tool", {
  action: "get_diff",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  commitHash: "ce2dfae1a2b3c4d5",
  path: "src/tools/base-tool.ts"
});
```

**Diff Format:**
- Standard unified diff format
- Shows additions (+), deletions (-), and context
- Includes file paths and line numbers
- Compatible with standard diff tools

---

#### Action: get_patch

Generate a Git-compatible patch for a commit.

**Parameters:**
- `action` (string, required) - Must be "get_patch"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug (name)
- `commitHash` (string, required) - Commit SHA-1 hash

**Returns:**
```patch
From ce2dfae1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7 Mon Sep 17 00:00:00 2001
From: Kurt Wolf <kurt@example.com>
Date: Wed, 23 Oct 2025 08:00:00 +0000
Subject: [PATCH] Phase 4: High Complexity Consolidations for v2.1 Tool Consolidation

Detailed commit message body...
---
 docs/v2.1-migration.md | 150 ++++++++++++++++++++++++++++++++++++++
 1 file changed, 150 insertions(+)
 create mode 100644 docs/v2.1-migration.md

diff --git a/docs/v2.1-migration.md b/docs/v2.1-migration.md
new file mode 100644
index 0000000..abc123
--- /dev/null
+++ b/docs/v2.1-migration.md
@@ -0,0 +1,150 @@
+# Migration Guide to v2.1
+...
```

**Use Cases:**
- Creating patches for external application
- Cherry-picking commits to other repositories
- Backporting fixes to release branches
- Sharing changes without direct repository access
- Integration with external tooling
- Repository migration workflows

**Example:**
```javascript
// Generate Git patch
const patch = await mcp.callTool("commit_tool", {
  action: "get_patch",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  commitHash: "ce2dfae1a2b3c4d5"
});

// Save patch to file or apply with: git apply patch_content
console.log("Generated patch:");
console.log(patch);
```

**Applying Patches:**
```bash
# Save patch to file
echo "$PATCH_CONTENT" > my-changes.patch

# Apply patch to another repository
git apply my-changes.patch

# Or use git am for full commit application
git am < my-changes.patch
```

**Patch Format:**
- Git mailbox format
- Includes commit metadata (author, date, message)
- Contains full diff with file changes
- Can be applied with `git apply` or `git am`

---

## Issue Tools

Issue tools provide comprehensive issue tracking and project management capabilities for Bitbucket repositories.

### issue_tool

The issue tool provides 19 actions organized into four categories: core issue management, comment operations, metadata management, and advanced operations.

#### Action: list

List repository issues with filtering and sorting options.

**Parameters:**
- `action` (string, required) - Must be "list"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug
- `state` (string, optional) - Filter by state: `new`, `open`, `resolved`, `on hold`, `invalid`, `duplicate`, `wontfix`, `closed`
- `kind` (string, optional) - Filter by kind: `bug`, `enhancement`, `proposal`, `task`
- `priority` (string, optional) - Filter by priority: `trivial`, `minor`, `major`, `critical`, `blocker`
- `assignee` (string, optional) - Filter by assignee username
- `reporter` (string, optional) - Filter by reporter username
- `component` (string, optional) - Filter by component name
- `milestone` (string, optional) - Filter by milestone name
- `version` (string, optional) - Filter by version name
- `sort` (string, optional) - Sort by: `created_on`, `updated_on`, `priority`, `votes`
- `limit` (number, optional) - Maximum results (1-100, default: 50)

**Returns:**
```json
[
  {
    "id": 123,
    "title": "Fix OAuth token refresh bug",
    "state": "open",
    "kind": "bug",
    "priority": "major",
    "created_on": "2025-10-20T10:00:00.000Z",
    "updated_on": "2025-10-22T14:30:00.000Z",
    "reporter": {
      "display_name": "Kurt Wolf",
      "uuid": "{user-uuid}"
    },
    "assignee": {
      "display_name": "Jane Developer",
      "uuid": "{user-uuid-2}"
    },
    "component": {
      "name": "Authentication"
    },
    "milestone": {
      "name": "v2.1"
    },
    "votes": 5,
    "watches": 3
  }
]
```

**Use Cases:**
- Bug tracking and triage
- Feature request management
- Project planning and organization
- Sprint planning and tracking
- Issue dashboard creation

**Example:**
```javascript
// List all open bugs with high priority
const bugs = await mcp.callTool("issue_tool", {
  action: "list",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  state: "open",
  kind: "bug",
  priority: "major",
  sort: "priority"
});

console.log(`${bugs.length} critical bugs:`);
bugs.forEach(bug => {
  console.log(`#${bug.id}: ${bug.title}`);
  console.log(`  Assigned to: ${bug.assignee?.display_name || 'Unassigned'}`);
});
```

---

#### Action: get

Get detailed information about a specific issue.

**Parameters:**
- `action` (string, required) - Must be "get"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug
- `issueId` (number, required) - Issue ID number

**Returns:**
```json
{
  "id": 123,
  "title": "Fix OAuth token refresh bug",
  "content": {
    "raw": "Detailed issue description in markdown...",
    "markup": "markdown",
    "html": "<p>Detailed issue...</p>"
  },
  "state": "open",
  "kind": "bug",
  "priority": "major",
  "created_on": "2025-10-20T10:00:00.000Z",
  "updated_on": "2025-10-22T14:30:00.000Z",
  "reporter": { ... },
  "assignee": { ... },
  "component": { ... },
  "milestone": { ... },
  "version": { ... },
  "votes": 5,
  "watches": 3,
  "links": {
    "comments": { "href": "..." },
    "watch": { "href": "..." },
    "vote": { "href": "..." }
  }
}
```

**Example:**
```javascript
// Get issue details
const issue = await mcp.callTool("issue_tool", {
  action: "get",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  issueId: 123
});

console.log(`Issue #${issue.id}: ${issue.title}`);
console.log(`State: ${issue.state}, Priority: ${issue.priority}`);
console.log(`Description: ${issue.content.raw}`);
```

---

#### Action: create

Create a new issue with title, content, and metadata.

**Parameters:**
- `action` (string, required) - Must be "create"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug
- `title` (string, required) - Issue title (1-255 characters)
- `content` (string, optional) - Issue description in markdown
- `kind` (string, optional) - Issue type: `bug`, `enhancement`, `proposal`, `task` (default: task)
- `priority` (string, optional) - Priority level: `trivial`, `minor`, `major`, `critical`, `blocker` (default: minor)
- `assignee` (string, optional) - Username to assign
- `component` (string, optional) - Component name
- `milestone` (string, optional) - Milestone name
- `version` (string, optional) - Version name

**Returns:**
```json
{
  "id": 124,
  "title": "Add dark mode support",
  "content": {
    "raw": "Users have requested dark mode...",
    "markup": "markdown"
  },
  "state": "new",
  "kind": "enhancement",
  "priority": "minor",
  "created_on": "2025-10-23T10:00:00.000Z",
  "reporter": { ... }
}
```

**Example:**
```javascript
// Create a new bug report
const newIssue = await mcp.callTool("issue_tool", {
  action: "create",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  title: "Action parameter validation missing",
  content: `## Problem
Action-based tools don't validate that the action parameter is provided.

## Steps to Reproduce
1. Call a consolidated tool without action parameter
2. Observe unclear error message

## Expected Behavior
Clear error message indicating action is required.`,
  kind: "bug",
  priority: "major",
  assignee: "janedeveloper",
  component: "Tools",
  milestone: "v2.1.1"
});

console.log(`Created issue #${newIssue.id}`);
```

---

#### Action: update

Update an existing issue with new information or state changes.

**Parameters:**
- `action` (string, required) - Must be "update"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug
- `issueId` (number, required) - Issue ID number
- `title` (string, optional) - Updated title
- `content` (string, optional) - Updated description
- `state` (string, optional) - Updated state
- `kind` (string, optional) - Updated type
- `priority` (string, optional) - Updated priority
- `assignee` (string, optional) - Updated assignee
- `component` (string, optional) - Updated component
- `milestone` (string, optional) - Updated milestone
- `version` (string, optional) - Updated version

**Example:**
```javascript
// Update issue state and priority
const updated = await mcp.callTool("issue_tool", {
  action: "update",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  issueId: 123,
  state: "resolved",
  priority: "minor",
  content: "Fixed in PR #15. Action validation now in place."
});
```

---

#### Action: delete

Delete an issue permanently.

**Parameters:**
- `action` (string, required) - Must be "delete"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug
- `issueId` (number, required) - Issue ID number

**⚠️ WARNING:** This operation is IRREVERSIBLE.

**Example:**
```javascript
// Delete a duplicate or spam issue
await mcp.callTool("issue_tool", {
  action: "delete",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  issueId: 999
});
```

---

#### Action: search

Search issues using text queries with optional filtering.

**Parameters:**
- `action` (string, required) - Must be "search"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug
- `query` (string, required) - Search query text
- `state` (string, optional) - Filter by state
- `kind` (string, optional) - Filter by kind
- `priority` (string, optional) - Filter by priority
- `limit` (number, optional) - Maximum results (default: 50)

**Example:**
```javascript
// Search for tool consolidation related issues
const results = await mcp.callTool("issue_tool", {
  action: "search",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  query: "action-based tool consolidation routing",
  kind: "bug",
  state: "open"
});

console.log(`Found ${results.length} matching issues`);
```

---

#### Action: get_changes

View the complete change history for an issue.

**Parameters:**
- `action` (string, required) - Must be "get_changes"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug
- `issueId` (number, required) - Issue ID number

**Returns:** Array of change records showing field updates, state transitions, and modifications.

**Example:**
```javascript
// Get issue change history
const changes = await mcp.callTool("issue_tool", {
  action: "get_changes",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  issueId: 123
});

console.log("Issue history:");
changes.forEach(change => {
  console.log(`${change.created_on}: ${change.changes.field} changed from ${change.changes.old} to ${change.changes.new}`);
});
```

---

#### Action: get_watchers

List all users currently watching an issue.

**Parameters:**
- `action` (string, required) - Must be "get_watchers"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug
- `issueId` (number, required) - Issue ID number

**Example:**
```javascript
// Get issue watchers
const watchers = await mcp.callTool("issue_tool", {
  action: "get_watchers",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  issueId: 123
});

console.log(`${watchers.length} watchers:`);
watchers.forEach(w => console.log(`- ${w.display_name}`));
```

---

#### Action: list_comments

List comments for an issue with pagination support.

**Parameters:**
- `action` (string, required) - Must be "list_comments"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug
- `issueId` (number, required) - Issue ID number
- `limit` (number, optional) - Maximum comments (1-100, default: 50)

**Example:**
```javascript
// Get issue comments
const comments = await mcp.callTool("issue_tool", {
  action: "list_comments",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  issueId: 123
});

console.log(`${comments.length} comments:`);
comments.forEach(c => {
  console.log(`[${c.user.display_name}] ${c.content.raw}`);
});
```

---

#### Action: get_comment

Get detailed information about a specific issue comment.

**Parameters:**
- `action` (string, required) - Must be "get_comment"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug
- `issueId` (number, required) - Issue ID number
- `commentId` (number, required) - Comment ID number

---

#### Action: add_comment

Add a new comment to an issue with markdown support.

**Parameters:**
- `action` (string, required) - Must be "add_comment"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug
- `issueId` (number, required) - Issue ID number
- `content` (string, required) - Comment content (supports markdown)

**Example:**
```javascript
// Add a comment to an issue
const comment = await mcp.callTool("issue_tool", {
  action: "add_comment",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  issueId: 123,
  content: `I can confirm this bug. Here's the stack trace:

\`\`\`
Error: Action parameter missing
  at BaseTool.execute (base-tool.ts:45)
  at ToolHandler.invoke (tool-handler.ts:120)
\`\`\`

Working on a fix in the \`bugfix/action-validation\` branch.`
});
```

---

#### Action: update_comment

Update an existing issue comment (requires author permissions).

**Parameters:**
- `action` (string, required) - Must be "update_comment"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug
- `issueId` (number, required) - Issue ID number
- `commentId` (number, required) - Comment ID number
- `content` (string, required) - Updated comment content

---

#### Action: delete_comment

Delete an issue comment permanently.

**Parameters:**
- `action` (string, required) - Must be "delete_comment"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug
- `issueId` (number, required) - Issue ID number
- `commentId` (number, required) - Comment ID number

**⚠️ WARNING:** This operation is IRREVERSIBLE.

---

#### Action: list_components

List repository components for issue categorization.

**Parameters:**
- `action` (string, required) - Must be "list_components"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug

**Example:**
```javascript
// List available components
const components = await mcp.callTool("issue_tool", {
  action: "list_components",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp"
});

console.log("Available components:");
components.forEach(c => console.log(`- ${c.name}`));
```

---

#### Action: get_component

Get detailed information about a specific component.

**Parameters:**
- `action` (string, required) - Must be "get_component"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug
- `componentId` (number, required) - Component ID number

---

#### Action: list_milestones

List project milestones with state filtering.

**Parameters:**
- `action` (string, required) - Must be "list_milestones"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug
- `state` (string, optional) - Filter by state: `open`, `closed`

**Example:**
```javascript
// List open milestones
const milestones = await mcp.callTool("issue_tool", {
  action: "list_milestones",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  state: "open"
});

console.log("Upcoming milestones:");
milestones.forEach(m => console.log(`- ${m.name}`));
```

---

#### Action: get_milestone

Get detailed information about a specific milestone.

**Parameters:**
- `action` (string, required) - Must be "get_milestone"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug
- `milestoneId` (number, required) - Milestone ID number

---

#### Action: list_versions

List project versions with release status filtering.

**Parameters:**
- `action` (string, required) - Must be "list_versions"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug
- `released` (boolean, optional) - Filter by release status (true/false)

**Example:**
```javascript
// List unreleased versions
const versions = await mcp.callTool("issue_tool", {
  action: "list_versions",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  released: false
});

console.log("Unreleased versions:");
versions.forEach(v => console.log(`- ${v.name}`));
```

---

#### Action: get_version

Get detailed information about a specific version.

**Parameters:**
- `action` (string, required) - Must be "get_version"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug
- `versionId` (number, required) - Version ID number

---

#### Action: assign

Assign an issue to a specific user for resolution.

**Parameters:**
- `action` (string, required) - Must be "assign"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug
- `issueId` (number, required) - Issue ID number
- `assignee` (string, required) - Username of user to assign

**Example:**
```javascript
// Assign issue to developer
await mcp.callTool("issue_tool", {
  action: "assign",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  issueId: 123,
  assignee: "janedeveloper"
});
```

---

#### Action: vote

Vote on an issue to show interest and support.

**Parameters:**
- `action` (string, required) - Must be "vote"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug
- `issueId` (number, required) - Issue ID number

**Example:**
```javascript
// Vote for a feature request
await mcp.callTool("issue_tool", {
  action: "vote",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  issueId: 456
});
```

---

#### Action: watch

Watch or unwatch an issue for notifications about changes.

**Parameters:**
- `action` (string, required) - Must be "watch"
- `workspaceSlug` (string, required) - Workspace slug
- `repoSlug` (string, required) - Repository slug
- `issueId` (number, required) - Issue ID number
- `watch` (boolean, optional) - True to watch, false to unwatch (default: true)

**Example:**
```javascript
// Start watching an issue
await mcp.callTool("issue_tool", {
  action: "watch",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  issueId: 123,
  watch: true
});

// Stop watching an issue
await mcp.callTool("issue_tool", {
  action: "watch",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  issueId: 123,
  watch: false
});
```

---

## Common Workflows

### Workflow 1: Complete Feature Development (v2.1 Action-Based)

```javascript
// 1. Create feature branch from develop
const branch = await mcp.callTool("branch_tool", {
  action: "create",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  branchName: "feature/user-authentication",
  sourceBranch: "develop"
});

// 2. Make changes and commit (via git)
// ... development work ...

// 3. Create pull request
const pr = await mcp.callTool("pull_request_tool", {
  action: "create",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  title: "Add user authentication system",
  sourceBranch: "feature/user-authentication",
  destinationBranch: "develop",
  description: "Implements OAuth 2.0 authentication with token refresh",
  closeSourceBranch: true
});

// 4. Request review (via comments)
await mcp.callTool("pull_request_tool", {
  action: "add_comment",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  pullRequestId: pr.id,
  content: "@janedeveloper Ready for review!"
});

// 5. After approval, merge
const merged = await mcp.callTool("pull_request_tool", {
  action: "merge",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  pullRequestId: pr.id
});

console.log(`Feature merged! Commit: ${merged.merge_commit.hash}`);
```

---

### Workflow 2: Bug Tracking and Resolution (v2.1 Action-Based)

```javascript
// 1. Create bug issue
const bug = await mcp.callTool("issue_tool", {
  action: "create",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  title: "Action parameter validation missing",
  content: "Consolidated tools don't validate action parameter...",
  kind: "bug",
  priority: "major",
  component: "Tools"
});

// 2. Assign to developer
await mcp.callTool("issue_tool", {
  action: "assign",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  issueId: bug.id,
  assignee: "janedeveloper"
});

// 3. Create bugfix branch
const bugfixBranch = await mcp.callTool("branch_tool", {
  action: "create",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  branchName: `bugfix/action-validation-issue-${bug.id}`,
  sourceBranch: "develop"
});

// 4. After fix, create PR with issue reference
const fixPR = await mcp.callTool("pull_request_tool", {
  action: "create",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  title: `Fix action validation (closes #${bug.id})`,
  sourceBranch: `bugfix/action-validation-issue-${bug.id}`,
  destinationBranch: "develop",
  description: `Fixes #${bug.id}\n\nAdded validation for action parameter.`
});

// 5. After merge, resolve issue
await mcp.callTool("issue_tool", {
  action: "update",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  issueId: bug.id,
  state: "resolved"
});

// 6. Add resolution comment
await mcp.callTool("issue_tool", {
  action: "add_comment",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  issueId: bug.id,
  content: `Fixed in PR #${fixPR.id}. Action validation now enforced.`
});
```

---

### Workflow 3: Code Review Process (v2.1 Action-Based)

```javascript
// 1. List open pull requests
const openPRs = await mcp.callTool("pull_request_tool", {
  action: "list",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  state: "OPEN"
});

// 2. Review specific PR
const pr = await mcp.callTool("pull_request_tool", {
  action: "get",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  pullRequestId: openPRs[0].id
});

// 3. Get commits to review
const commits = await mcp.callTool("commit_tool", {
  action: "list",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  include: pr.source.branch.name,
  exclude: pr.destination.branch.name
});

// 4. Review changes in each commit
for (const commit of commits) {
  const diff = await mcp.callTool("commit_tool", {
    action: "get_diff",
    workspaceSlug: "gohcl",
    repoSlug: "bitbucket-mcp",
    commitHash: commit.hash
  });

  console.log(`Reviewing ${commit.hash.substring(0, 7)}: ${commit.message}`);
  // Analyze diff...
}

// 5. Add review comments
await mcp.callTool("pull_request_tool", {
  action: "add_comment",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  pullRequestId: pr.id,
  content: `Reviewed changes. Suggestions:
- Add JSDoc comments for new action methods
- Add unit tests for action routing
- Update TOOLS.md with action examples

Otherwise looks good!`
});

// 6. Approve after changes
await mcp.callTool("pull_request_tool", {
  action: "approve",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  pullRequestId: pr.id
});
```

---

### Workflow 4: Release Preparation (v2.1 Action-Based)

```javascript
// 1. Create release branch
const releaseBranch = await mcp.callTool("branch_tool", {
  action: "create",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  branchName: "release/v2.1",
  sourceBranch: "develop"
});

// 2. Get all commits since last release
const releaseCommits = await mcp.callTool("commit_tool", {
  action: "list",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  include: "develop",
  exclude: "master"
});

// 3. Generate changelog from commits
console.log("## v2.1 Release Notes\n");
releaseCommits.forEach(commit => {
  console.log(`- ${commit.message.split('\n')[0]} (${commit.hash.substring(0, 7)})`);
});

// 4. List resolved issues for release
const resolvedIssues = await mcp.callTool("issue_tool", {
  action: "list",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  state: "resolved",
  milestone: "v2.1"
});

console.log(`\n### Fixed Issues (${resolvedIssues.length})\n`);
resolvedIssues.forEach(issue => {
  console.log(`- #${issue.id}: ${issue.title}`);
});

// 5. Create release PR to master
const releasePR = await mcp.callTool("pull_request_tool", {
  action: "create",
  workspaceSlug: "gohcl",
  repoSlug: "bitbucket-mcp",
  title: "Release v2.1",
  sourceBranch: "release/v2.1",
  destinationBranch: "master",
  description: "Release v2.1 with action-based tool consolidation"
});
```

---

## Error Handling

All MCP tools return standardized error responses:

### Error Response Format

```json
{
  "isError": true,
  "content": [
    {
      "type": "text",
      "text": "Error: Repository not found"
    }
  ]
}
```

### Common HTTP Error Codes

- **400 Bad Request** - Invalid parameters or malformed request
- **401 Unauthorized** - Invalid or expired authentication token
- **403 Forbidden** - Insufficient permissions for operation
- **404 Not Found** - Resource does not exist or not accessible
- **409 Conflict** - Resource conflict (duplicate, merge conflict, etc.)
- **429 Too Many Requests** - Rate limit exceeded
- **500 Internal Server Error** - Bitbucket API error

### Error Handling Best Practices

```javascript
try {
  const result = await mcp.callTool("repository_tool", {
    action: "create",
    workspaceSlug: "gohcl",
    name: "new-repo"
  });

  if (result.isError) {
    console.error("Tool error:", result.content[0].text);
    // Handle specific error types
    if (result.content[0].text.includes("already exists")) {
      console.log("Repository already exists, continuing...");
    } else {
      throw new Error(result.content[0].text);
    }
  }

  console.log("Success:", result);
} catch (error) {
  console.error("Unexpected error:", error.message);
  // Implement retry logic, fallback, or user notification
}
```

---

## Best Practices

### 1. Authentication and Security

- **Secure Token Storage**: Never hardcode tokens in source code
- **Token Refresh**: Implement automatic token refresh for long-running operations
- **Minimal Permissions**: Request only necessary OAuth scopes
- **Audit Logging**: Log all repository-modifying operations

### 2. API Usage Optimization

- **Batch Operations**: Use list operations instead of multiple individual gets
- **Pagination**: Handle paginated results for large datasets
- **Rate Limiting**: Implement client-side rate limiting to avoid 429 errors
- **Caching**: Cache frequently accessed data (workspace info, repository metadata)

### 3. Action-Based Tool Usage (v2.1)

- **Specify Action Parameter**: Always include the `action` parameter in consolidated tools
- **Validate Actions**: Check tool documentation for available actions
- **Type Safety**: Use TypeScript types for action parameters
- **Error Handling**: Handle action-specific errors appropriately

### 4. Branching and Git Flow

- **Follow Conventions**: Use consistent branch naming (feature/, bugfix/, hotfix/)
- **Target Correct Branch**: PRs to develop for features, master for hotfixes
- **Delete Merged Branches**: Clean up branches after successful merge
- **Protection Rules**: Respect branch protection and required approvals

### 5. Code Review Workflow

- **Descriptive PRs**: Write clear titles and comprehensive descriptions
- **Small Changes**: Keep PRs focused and reviewable in size
- **Respond to Comments**: Address all review feedback
- **Test Before Merge**: Ensure all tests pass and builds succeed

### 6. Issue Tracking

- **Clear Titles**: Use descriptive, searchable issue titles
- **Detailed Descriptions**: Provide reproduction steps, expected vs actual behavior
- **Proper Categorization**: Use components, milestones, and versions
- **Regular Updates**: Keep issues updated with progress and findings

### 7. Error Recovery

- **Graceful Degradation**: Handle API failures without crashing
- **Retry Logic**: Implement exponential backoff for transient failures
- **User Feedback**: Provide clear error messages to users
- **Fallback Options**: Have alternative workflows for critical operations

### 8. Documentation

- **Comment Complex Logic**: Use inline comments for non-obvious code
- **Update README**: Keep repository documentation current
- **Changelog Maintenance**: Document all significant changes
- **API Examples**: Provide examples for all public APIs

---

## Additional Resources

- **Bitbucket API Documentation**: https://developer.atlassian.com/cloud/bitbucket/rest/
- **MCP Protocol Specification**: https://modelcontextprotocol.io/
- **OAuth 2.0 Guide**: https://oauth.net/2/
- **Git Flow Workflow**: https://www.atlassian.com/git/tutorials/comparing-workflows/gitflow-workflow

---

**Document Version:** 2.1
**Last Updated:** 2025-10-24
**Repository:** gohcl/bitbucket-mcp
**Major Changes:** Action-based tool consolidation (6 tools with 46 actions)

/**
 * Centralized tool registry and export system for the Bitbucket MCP server.
 *
 * This module serves as the main entry point for the MCP tool system, providing
 * a well-organized architecture for Bitbucket API integration tools. The tool
 * system is designed with modularity and extensibility in mind, allowing easy
 * addition of new tool categories without disrupting existing functionality.
 *
 * ## Tool System Architecture
 *
 * The tool system follows a hierarchical organization pattern:
 * - **Base Layer**: `BaseTool` provides common functionality and interfaces
 * - **Category Layer**: Specialized tool classes for different API domains
 * - **Export Layer**: This module provides unified access to all tools
 *
 * ## Tool Categories
 *
 * Tools are organized into logical categories based on Bitbucket API domains:
 * - **Workspace**: Organization-level operations and workspace management
 * - **Repository**: Repository CRUD operations and metadata management
 * - **Branch**: Git branch lifecycle and branch-specific operations
 * - **Pull Request**: Code review workflows and PR management
 * - **Commit**: Commit history, diffs, and commit-level operations
 * - **Issue**: Issue tracking and project management
 *
 * ## Adding New Tool Categories
 *
 * To add a new tool category to the system:
 *
 * 1. **Create Tool Module**: Create a new file in `src/tools/` (e.g., `pipeline-tools.ts`)
 * 2. **Extend BaseTool**: Inherit from `BaseTool` for common functionality
 * 3. **Implement Tools**: Define MCP tool handlers using the `@tool` decorator pattern
 * 4. **Export Here**: Add the new tool class to this index file with JSDoc
 * 5. **Register in Server**: Import and register tools in the main server (`src/index.ts`)
 *
 * @example Basic tool import pattern
 * ```typescript
 * import {
 *   BaseTool,
 *   BranchTools,
 *   PullRequestTools
 * } from './tools/index.js';
 * ```
 *
 * @example Adding a new tool category
 * ```typescript
 * // 1. Create src/tools/pipeline-tools.ts
 * export class PipelineTools extends BaseTool {
 *   // Implement pipeline-related tools
 * }
 *
 * // 2. Add to this index.ts
 * export { PipelineTools } from './pipeline-tools.js';
 *
 * // 3. Register in src/index.ts
 * const pipelineTools = new PipelineTools(bitbucketClient);
 * server.addToolHandler(pipelineTools);
 * ```
 *
 * @see {@link BaseTool} For the base tool implementation and common patterns
 * @see {@link ../index.ts} For tool registration in the main MCP server
 * @since 1.0.0
 */

// =============================================================================
// BASE TOOL INFRASTRUCTURE
// =============================================================================

/**
 * Core base tool class and type definitions for building MCP tools.
 *
 * Provides the foundational architecture for all MCP tool implementations,
 * including common functionality for error handling, parameter validation,
 * and response formatting. All tool categories should extend BaseTool to
 * ensure consistent behavior and integration with the MCP framework.
 *
 * **Key Components:**
 * - `BaseTool`: Abstract base class with common tool functionality
 * - `ToolHandler`: Type definition for MCP tool handler functions
 * - `ToolResponse`: Standardized response format for tool operations
 *
 * @example Extending BaseTool for a new tool category
 * ```typescript
 * import { BaseTool } from './base-tool.js';
 *
 * export class MyTools extends BaseTool {
 *   async handleMyTool(params: MyToolParams): Promise<ToolResponse> {
 *     // Implementation using inherited BaseTool functionality
 *   }
 * }
 * ```
 */
export { BaseTool, ToolHandler, ToolResponse } from './base-tool.js';

// =============================================================================
// WORKSPACE MANAGEMENT
// =============================================================================

/**
 * Workspace management tools for organizational-level Bitbucket operations.
 *
 * Provides access to workspace-level resources and information in Bitbucket,
 * enabling management of organizational settings, member access, and workspace
 * metadata. Workspaces represent the top-level organizational unit in Bitbucket.
 *
 * **Available Tools:**
 * - `list_workspaces`: Retrieve all accessible workspaces for the authenticated user
 * - `get_workspace`: Get detailed information about a specific workspace
 *
 * **Use Cases:**
 * - Workspace discovery and selection
 * - Organizational resource management
 * - Permission and access verification
 * - Multi-workspace application support
 *
 * @example Workspace operations
 * ```typescript
 * // List all accessible workspaces
 * const workspaces = await workspaceTools.handleListWorkspaces({});
 *
 * // Get specific workspace details
 * const workspace = await workspaceTools.handleGetWorkspace({
 *   workspace: 'my-organization'
 * });
 * ```
 */
export { WorkspaceTools } from './workspace-tools.js';

// =============================================================================
// REPOSITORY MANAGEMENT
// =============================================================================

/**
 * Repository management tools for comprehensive Bitbucket repository operations.
 *
 * Handles the complete lifecycle of repository management, from creation and
 * configuration to deletion and metadata management. Provides CRUD operations
 * for repositories within workspaces, supporting both public and private
 * repository configurations.
 *
 * **Available Tools:**
 * - `list_repositories`: List all repositories in a workspace with filtering
 * - `get_repository`: Get detailed repository information and metadata
 * - `create_repository`: Create new repositories with privacy and configuration options
 * - `update_repository`: Update repository settings including privacy, description, and features
 * - `delete_repository`: Remove repositories (irreversible operation)
 *
 * **Repository Features:**
 * - Privacy settings (public/private)
 * - Description and metadata management
 * - Clone URL generation
 * - Repository statistics and information
 *
 * @example Repository lifecycle management
 * ```typescript
 * // Create a new private repository
 * const repo = await repositoryTools.handleCreateRepository({
 *   workspaceSlug: 'my-workspace',
 *   name: 'my-new-project',
 *   description: 'A new project repository',
 *   isPrivate: true
 * });
 *
 * // List repositories with filtering
 * const repos = await repositoryTools.handleListRepositories({
 *   workspaceSlug: 'my-workspace'
 * });
 * ```
 */
export { RepositoryTools } from './repository-tools.js';

// =============================================================================
// BRANCH MANAGEMENT
// =============================================================================

/**
 * Branch management tools for comprehensive Git branch operations and branching model management.
 *
 * Provides complete branch lifecycle management capabilities and advanced branching model
 * configuration access for Bitbucket repositories. Supports feature branch workflows,
 * branch protection scenarios, and sophisticated branching strategies like Git Flow.
 *
 * **Available Tools:**
 * - `list_branches`: List all branches in a repository with commit information
 * - `get_branch`: Get detailed branch information including latest commit data
 * - `create_branch`: Create new branches from existing branch heads
 * - `delete_branch`: Remove branches (with protection for main branches)
 * - `get_branching_model`: Retrieve repository's branching model configuration (Git Flow, GitHub Flow, etc.)
 * - `get_branch_permissions`: Get branch protection rules and merge restrictions
 * - `get_default_reviewers`: View automatic reviewer assignments by branch pattern
 *
 * **Branch Operations:**
 * - Feature branch creation from main/develop
 * - Branch deletion with safety checks
 * - Commit history and branch head tracking
 * - Branch metadata and protection status
 *
 * **Advanced Branching Model Features:**
 * - Git Flow and GitHub Flow configuration analysis
 * - Branch type definitions (feature, bugfix, release, hotfix)
 * - Branch naming convention discovery
 * - Production and development branch identification
 * - Branch protection policy analysis
 * - Merge requirement enforcement rules
 * - Automatic reviewer assignment patterns
 *
 * @example Branch workflow management
 * ```typescript
 * // Create a feature branch from main
 * const branch = await branchTools.handleCreateBranch({
 *   workspaceSlug: 'my-workspace',
 *   repoSlug: 'my-repository',
 *   branchName: 'feature/new-authentication',
 *   sourceBranch: 'main'
 * });
 *
 * // Get branching model configuration
 * const branchingModel = await branchTools.handleGetBranchingModel({
 *   workspaceSlug: 'my-workspace',
 *   repoSlug: 'my-repository'
 * });
 *
 * // Analyze branch protection rules
 * const permissions = await branchTools.handleGetBranchPermissions({
 *   workspaceSlug: 'my-workspace',
 *   repoSlug: 'my-repository'
 * });
 * ```
 */
export { BranchTools } from './branch-tools.js';

// =============================================================================
// PULL REQUEST & CODE REVIEW
// =============================================================================

/**
 * Pull request and comment management tools for comprehensive code review workflows.
 *
 * Implements the complete pull request lifecycle from creation through merge or
 * decline, including approval workflows, commenting systems, and collaboration
 * features. Supports modern code review practices and team collaboration patterns.
 *
 * **Available Tools:**
 * - `list_pull_requests`: List PRs with state filtering (OPEN, MERGED, DECLINED, SUPERSEDED)
 * - `get_pull_request`: Get detailed PR information including metadata and status
 * - `create_pull_request`: Create new PRs between branches with descriptions
 * - `approve_pull_request`: Approve PRs for merge approval workflows
 * - `unapprove_pull_request`: Remove approval from PRs
 * - `merge_pull_request`: Merge approved PRs into target branches
 * - `decline_pull_request`: Decline PRs that won't be merged
 * - `add_comment`: Add review comments and discussions to PRs
 * - `get_comments`: Retrieve all comments and discussions for PRs
 *
 * **Code Review Features:**
 * - Multi-reviewer approval workflows
 * - Inline and general commenting
 * - PR state management and tracking
 * - Merge conflict detection and resolution
 * - Automated merge capabilities
 *
 * @example Complete PR workflow
 * ```typescript
 * // Create a new pull request
 * const pr = await pullRequestTools.handleCreatePullRequest({
 *   workspaceSlug: 'my-workspace',
 *   repoSlug: 'my-repository',
 *   title: 'Add user authentication system',
 *   description: 'Implements OAuth 2.0 authentication...',
 *   sourceBranch: 'feature/auth',
 *   destinationBranch: 'main'
 * });
 *
 * // Approve the pull request
 * await pullRequestTools.handleApprovePullRequest({
 *   workspaceSlug: 'my-workspace',
 *   repoSlug: 'my-repository',
 *   pullRequestId: pr.id
 * });
 * ```
 */
export { PullRequestTools } from './pull-request-tools.js';

// =============================================================================
// COMMIT MANAGEMENT & HISTORY
// =============================================================================

/**
 * Commit management tools for Git commit operations and repository history analysis.
 *
 * Provides comprehensive access to commit history, individual commit details,
 * diff generation, and patch creation for repositories. Enables detailed
 * analysis of code changes, commit tracking, and integration with CI/CD workflows.
 *
 * **Available Tools:**
 * - `list_commits`: List commits with optional branch filtering and pagination
 * - `get_commit`: Get detailed information about specific commits
 * - `get_commit_diff`: Generate diffs showing changes introduced by commits
 * - `get_commit_patch`: Generate Git-compatible patches for commit changes
 *
 * **Commit Analysis Features:**
 * - Commit history traversal with branch filtering
 * - Detailed commit metadata (author, timestamp, message)
 * - File-level and line-level diff generation
 * - Patch format generation for external tooling
 * - Parent commit relationships and merge tracking
 *
 * @example Commit history analysis
 * ```typescript
 * // List recent commits on main branch
 * const commits = await commitTools.handleListCommits({
 *   workspaceSlug: 'my-workspace',
 *   repoSlug: 'my-repository',
 *   branch: 'main'
 * });
 *
 * // Get detailed diff for a specific commit
 * const diff = await commitTools.handleGetCommitDiff({
 *   workspaceSlug: 'my-workspace',
 *   repoSlug: 'my-repository',
 *   commitHash: 'abc123def456'
 * });
 * ```
 */
export { CommitTools } from './commit-tools.js';

// =============================================================================
// ISSUE TRACKING & PROJECT MANAGEMENT
// =============================================================================

/**
 * Issue management tools for comprehensive Bitbucket Issues API operations.
 *
 * Provides complete issue tracking capabilities that integrate seamlessly with
 * existing workspace, repository, branch, pull request, and commit management tools.
 * Handles the full issue lifecycle from creation to resolution with advanced
 * project management features.
 *
 * **Available Tools:**
 * - `list_issues`: List repository issues with filtering and sorting
 * - `get_issue`: Get detailed issue information with full metadata
 * - `create_issue`: Create new issues with categorization and assignment
 * - `update_issue`: Update existing issues including state transitions
 * - `delete_issue`: Delete issues with safety confirmations
 * - `search_issues`: Text-based search across issue titles and content
 * - `get_issue_changes`: View complete issue change history
 * - `get_issue_watchers`: List users watching an issue
 * - `list_comments`: List comments for an issue with pagination
 * - `get_comment`: Get specific comment details and metadata
 * - `add_comment`: Add new comments with markdown support
 * - `update_comment`: Edit existing comments (author permissions)
 * - `delete_comment`: Remove comments permanently
 * - `list_components`: List repository components for categorization
 * - `get_component`: Get detailed component information
 * - `list_milestones`: List project milestones with state filtering
 * - `get_milestone`: Get specific milestone details
 * - `list_versions`: List project versions with release status
 * - `get_version`: Get detailed version information
 * - `assign_issue`: Assign issues to specific users
 * - `vote_issue`: Vote on issues to show support
 * - `watch_issue`: Watch/unwatch issues for notifications
 *
 * **Issue Features:**
 * - Full CRUD operations with comprehensive filtering
 * - Comment and discussion management with markdown support
 * - Component/milestone/version organization (read-only)
 * - Advanced operations (assignment, voting, watching)
 * - Basic issue-PR integration with cross-reference linking
 * - Support for all issue states, kinds, and priority levels
 * - Project management integration with components, milestones, and versions
 *
 * **Integration with Other Tools:**
 * - Links with pull requests for issue resolution workflows
 * - Integrates with repository and branch management
 * - Supports cross-referencing with commits and PRs
 * - Compatible with existing workspace and authentication systems
 *
 * @example Basic issue management operations
 * ```typescript
 * const issueTools = new IssueTools(bitbucketClient);
 *
 * // List all open bugs with high priority
 * const bugs = await issueTools.handleListIssues({
 *   workspaceSlug: 'my-workspace',
 *   repoSlug: 'my-repository',
 *   state: 'open',
 *   kind: 'bug',
 *   priority: 'major'
 * });
 *
 * // Create a new enhancement request
 * const newIssue = await issueTools.handleCreateIssue({
 *   workspaceSlug: 'my-workspace',
 *   repoSlug: 'my-repository',
 *   title: 'Add dark mode support',
 *   content: 'Users have requested dark mode for better usability',
 *   kind: 'enhancement',
 *   priority: 'minor'
 * });
 *
 * // Add a comment to provide updates
 * const comment = await issueTools.handleAddComment({
 *   workspaceSlug: 'my-workspace',
 *   repoSlug: 'my-repository',
 *   issueId: 123,
 *   content: 'Working on this feature in the ui-improvements branch'
 * });
 * ```
 */
export { IssueTools } from './issue-tools.js';

// =============================================================================
// CONSOLIDATED TOOLS (v2.1)
// =============================================================================

/**
 * Consolidated tool base class for v2.1 action-based routing.
 *
 * Abstract base class providing the foundation for consolidated tools that use
 * action-based routing to group multiple related operations into a single tool.
 * Extends BaseTool with action-specific validation and handler routing.
 *
 * @see {@link ConsolidatedBaseTool} For detailed implementation and usage patterns
 */
export { ConsolidatedBaseTool } from './consolidated-base-tool.js';

/**
 * Consolidated workspace management tool (v2.1).
 *
 * Combines list_workspaces and get_workspace into a single manage_workspaces
 * tool with action-based routing. Provides workspace discovery and detailed
 * workspace information retrieval.
 *
 * **Replaces v2.0 tools:**
 * - list_workspaces
 * - get_workspace
 *
 * **Actions:**
 * - `list`: List all accessible workspaces
 * - `get`: Get detailed workspace information
 */
export { ManageWorkspacesTool } from './consolidated/workspace-tools.js';

/**
 * Consolidated commit management tool (v2.1).
 *
 * Combines list_commits, get_commit, get_commit_diff, and get_commit_patch
 * into a single query_commits tool with action-based routing. Provides
 * comprehensive commit querying and analysis capabilities.
 *
 * **Replaces v2.0 tools:**
 * - list_commits
 * - get_commit
 * - get_commit_diff
 * - get_commit_patch
 *
 * **Actions:**
 * - `list`: List commits with optional filtering
 * - `get`: Get detailed commit information
 * - `get_diff`: Get commit diff showing changes
 * - `get_patch`: Generate Git-compatible patch
 */
export { QueryCommitsTool } from './consolidated/commit-tools.js';

/**
 * Consolidated repository management tool (v2.1).
 *
 * Combines list_repositories, get_repository, create_repository, update_repository,
 * and delete_repository into a single manage_repositories tool with action-based
 * routing. Provides comprehensive repository lifecycle management.
 *
 * **Replaces v2.0 tools:**
 * - list_repositories
 * - get_repository
 * - create_repository
 * - update_repository
 * - delete_repository
 *
 * **Actions:**
 * - `list`: List repositories in a workspace
 * - `get`: Get detailed repository information
 * - `create`: Create a new repository
 * - `update`: Update repository settings
 * - `delete`: Delete a repository
 */
export { ManageRepositoriesTool } from './consolidated/repository-tools.js';

/**
 * Consolidated branch management tool (v2.1).
 *
 * Combines list_branches, get_branch, create_branch, delete_branch, get_branching_model,
 * get_branch_permissions, and get_default_reviewers into a single manage_branches tool
 * with action-based routing. Provides complete branch lifecycle management and configuration.
 *
 * **Replaces v2.0 tools:**
 * - list_branches
 * - get_branch
 * - create_branch
 * - delete_branch
 * - get_branching_model
 * - get_branch_permissions
 * - get_default_reviewers
 *
 * **Actions:**
 * - `list`: List all branches in a repository
 * - `get`: Get detailed branch information
 * - `create`: Create a new branch
 * - `delete`: Delete a branch
 * - `get_model`: Get branching model configuration
 * - `get_permissions`: Get branch protection rules
 * - `get_reviewers`: Get automatic reviewer assignments
 */
export { ManageBranchesTool } from './consolidated/branch-tools.js';

/**
 * Consolidated pull request management tool (v2.1).
 *
 * Combines list_pull_requests, get_pull_request, create_pull_request, approve_pull_request,
 * unapprove_pull_request, merge_pull_request, decline_pull_request, add_comment, and get_comments
 * into a single manage_pull_requests tool with action-based routing. Provides comprehensive PR
 * workflows and comment management.
 *
 * **Replaces v2.0 tools:**
 * - list_pull_requests
 * - get_pull_request
 * - create_pull_request
 * - approve_pull_request
 * - unapprove_pull_request
 * - merge_pull_request
 * - decline_pull_request
 * - add_comment (PR comments)
 * - get_comments (PR comments)
 *
 * **Actions:**
 * - `list`: List pull requests with optional state filtering
 * - `get`: Get detailed pull request information
 * - `create`: Create a new pull request
 * - `approve`: Approve a pull request
 * - `unapprove`: Remove approval from a pull request
 * - `merge`: Merge an approved pull request
 * - `decline`: Decline a pull request
 * - `list_comments`: Get all comments for a pull request
 * - `add_comment`: Add a comment to a pull request
 */
export { ManagePullRequestsTool } from './consolidated/pull-request-tools.js';

/**
 * Consolidated issue management tool (v2.1).
 *
 * Combines list_issues, get_issue, create_issue, update_issue, delete_issue, search_issues,
 * get_issue_changes, get_issue_watchers, list_comments, get_comment, add_comment, update_comment,
 * delete_comment, list_components, get_component, list_milestones, get_milestone, list_versions,
 * and get_version into a single manage_issues tool with action-based routing. Provides comprehensive
 * issue tracking, comment management, and metadata access.
 *
 * **Replaces v2.0 tools:**
 * - list_issues
 * - get_issue
 * - create_issue
 * - update_issue
 * - delete_issue
 * - search_issues
 * - get_issue_changes
 * - get_issue_watchers
 * - list_comments (issue comments)
 * - get_comment (issue comments)
 * - add_comment (issue comments)
 * - update_comment (issue comments)
 * - delete_comment (issue comments)
 * - list_components (metadata)
 * - get_component (metadata)
 * - list_milestones (metadata)
 * - get_milestone (metadata)
 * - list_versions (metadata)
 * - get_version (metadata)
 *
 * **Actions:**
 * - `list`: List issues with optional filtering
 * - `get`: Get detailed issue information
 * - `create`: Create a new issue
 * - `update`: Update issue properties
 * - `delete`: Delete an issue
 * - `search`: Search issues by text query
 * - `get_changes`: Get issue change history
 * - `get_watchers`: Get users watching an issue
 * - `list_comments`: List comments on an issue
 * - `get_comment`: Get a specific comment
 * - `add_comment`: Add a comment to an issue
 * - `update_comment`: Update an existing comment
 * - `delete_comment`: Delete a comment
 * - `list_components`: List all issue components
 * - `get_component`: Get component details
 * - `list_milestones`: List all milestones
 * - `get_milestone`: Get milestone details
 * - `list_versions`: List all versions
 * - `get_version`: Get version details
 */
export { ManageIssuesTool } from './consolidated/issue-tools.js';

// =============================================================================
// ALIAS EXPORTS: V2.1 SHORT NAMES
// =============================================================================

/**
 * Workspace management tool (v2.1 short name).
 * Alias for: ManageWorkspacesTool
 */
export { ManageWorkspacesTool as WorkspaceTool } from './consolidated/workspace-tools.js';

/**
 * Repository management tool (v2.1 short name).
 * Alias for: ManageRepositoriesTool
 */
export { ManageRepositoriesTool as RepoTool } from './consolidated/repository-tools.js';

/**
 * Branch management tool (v2.1 short name).
 * Includes branch operations and branch configuration.
 * Alias for: ManageBranchesTool
 */
export { ManageBranchesTool as BranchTool } from './consolidated/branch-tools.js';

/**
 * Commit management tool (v2.1 short name).
 * Alias for: QueryCommitsTool
 */
export { QueryCommitsTool as CommitTool } from './consolidated/commit-tools.js';

/**
 * Pull request management tool (v2.1 short name).
 * Includes PR operations and PR comments.
 * Alias for: ManagePullRequestsTool
 */
export { ManagePullRequestsTool as PrTool } from './consolidated/pull-request-tools.js';

/**
 * Issue management tool (v2.1 short name).
 * Includes issues, issue comments, and issue metadata.
 * Alias for: ManageIssuesTool
 */
export { ManageIssuesTool as IssueTool } from './consolidated/issue-tools.js';

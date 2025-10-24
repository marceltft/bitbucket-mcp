/**
 * @fileoverview Type definitions for v2.1 consolidated tools.
 *
 * This module defines all TypeScript types and Zod schemas for the 12 consolidated tools
 * using discriminated unions for type-safe action routing.
 *
 * Each consolidated tool has:
 * - Action type union (e.g., WorkspaceAction = 'list' | 'get')
 * - Base argument interface with action field
 * - Action-specific interfaces extending base (discriminated unions)
 * - Union type combining all action variants
 * - Zod schema for runtime validation
 *
 * This ensures full type safety and runtime validation for all tool operations.
 */

import { z } from 'zod';

// =============================================================================
// 1. WORKSPACE MANAGEMENT (manage_workspaces)
// =============================================================================

/** Valid actions for workspace management tool */
export type WorkspaceAction = 'list' | 'get';

/** Base arguments for workspace operations */
interface BaseWorkspaceArgs {
  action: WorkspaceAction;
}

/** List all accessible workspaces */
interface ListWorkspacesArgs extends BaseWorkspaceArgs {
  action: 'list';
}

/** Get detailed workspace information */
interface GetWorkspaceArgs extends BaseWorkspaceArgs {
  action: 'get';
  workspace: string;
}

/** Union type for all workspace action arguments (discriminated union) */
export type ManageWorkspacesArgs = ListWorkspacesArgs | GetWorkspaceArgs;

/** Zod schema for workspace management arguments */
export const ManageWorkspacesArgsSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('list'),
  }),
  z.object({
    action: z.literal('get'),
    workspace: z.string().min(1),
  }),
]);

// =============================================================================
// 2. REPOSITORY MANAGEMENT (manage_repositories)
// =============================================================================

/** Valid actions for repository management tool */
export type RepositoryAction = 'list' | 'get' | 'create' | 'update' | 'delete';

/** Base arguments for repository operations */
interface BaseRepositoryArgs {
  action: RepositoryAction;
  workspaceSlug: string;
}

/** List repositories in a workspace */
interface ListRepositoriesArgs extends BaseRepositoryArgs {
  action: 'list';
}

/** Get detailed repository information */
interface GetRepositoryArgs extends BaseRepositoryArgs {
  action: 'get';
  repoSlug: string;
}

/** Create a new repository */
interface CreateRepositoryArgs extends BaseRepositoryArgs {
  action: 'create';
  name: string;
  description?: string;
  isPrivate?: boolean;
}

/** Update repository settings */
interface UpdateRepositoryArgs extends BaseRepositoryArgs {
  action: 'update';
  repoSlug: string;
  name?: string;
  description?: string;
  isPrivate?: boolean;
  language?: string;
  website?: string;
  hasIssues?: boolean;
  hasWiki?: boolean;
  forkPolicy?: 'allow_forks' | 'no_public_forks' | 'no_forks';
}

/** Delete a repository */
interface DeleteRepositoryArgs extends BaseRepositoryArgs {
  action: 'delete';
  repoSlug: string;
}

/** Union type for all repository action arguments */
export type ManageRepositoriesArgs =
  | ListRepositoriesArgs
  | GetRepositoryArgs
  | CreateRepositoryArgs
  | UpdateRepositoryArgs
  | DeleteRepositoryArgs;

/** Zod schema for repository management arguments */
export const ManageRepositoriesArgsSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('list'),
    workspaceSlug: z.string().min(1),
  }),
  z.object({
    action: z.literal('get'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
  }),
  z.object({
    action: z.literal('create'),
    workspaceSlug: z.string().min(1),
    name: z.string().min(1),
    description: z.string().optional(),
    isPrivate: z.boolean().optional(),
  }),
  z.object({
    action: z.literal('update'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    name: z.string().optional(),
    description: z.string().optional(),
    isPrivate: z.boolean().optional(),
    language: z.string().optional(),
    website: z.string().optional(),
    hasIssues: z.boolean().optional(),
    hasWiki: z.boolean().optional(),
    forkPolicy: z.enum(['allow_forks', 'no_public_forks', 'no_forks']).optional(),
  }),
  z.object({
    action: z.literal('delete'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
  }),
]);

// =============================================================================
// 3. BRANCH MANAGEMENT (manage_branches)
// =============================================================================

/** Valid actions for branch management tool */
export type BranchAction = 'list' | 'get' | 'create' | 'delete';

/** Base arguments for branch operations */
interface BaseBranchArgs {
  action: BranchAction;
  workspaceSlug: string;
  repoSlug: string;
}

/** List all branches in a repository */
interface ListBranchesArgs extends BaseBranchArgs {
  action: 'list';
}

/** Get detailed branch information */
interface GetBranchArgs extends BaseBranchArgs {
  action: 'get';
  branchName: string;
}

/** Create a new branch */
interface CreateBranchArgs extends BaseBranchArgs {
  action: 'create';
  branchName: string;
  sourceBranch?: string;
}

/** Delete a branch */
interface DeleteBranchArgs extends BaseBranchArgs {
  action: 'delete';
  branchName: string;
}

/** Union type for all branch action arguments */
export type ManageBranchesArgs =
  | ListBranchesArgs
  | GetBranchArgs
  | CreateBranchArgs
  | DeleteBranchArgs;

/** Zod schema for branch management arguments */
export const ManageBranchesArgsSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('list'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
  }),
  z.object({
    action: z.literal('get'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    branchName: z.string().min(1),
  }),
  z.object({
    action: z.literal('create'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    branchName: z.string().min(1),
    sourceBranch: z.string().optional(),
  }),
  z.object({
    action: z.literal('delete'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    branchName: z.string().min(1),
  }),
]);

// =============================================================================
// 4. BRANCH CONFIGURATION (get_branch_config)
// =============================================================================

/** Valid actions for branch configuration tool (read-only) */
export type BranchConfigAction = 'get_model' | 'get_permissions' | 'get_reviewers';

/** Base arguments for branch config operations */
interface BaseBranchConfigArgs {
  action: BranchConfigAction;
  workspaceSlug: string;
  repoSlug: string;
}

/** Get branching model configuration */
interface GetBranchingModelArgs extends BaseBranchConfigArgs {
  action: 'get_model';
}

/** Get branch protection rules */
interface GetBranchPermissionsArgs extends BaseBranchConfigArgs {
  action: 'get_permissions';
}

/** Get automatic reviewer assignments */
interface GetDefaultReviewersArgs extends BaseBranchConfigArgs {
  action: 'get_reviewers';
}

/** Union type for all branch config action arguments */
export type GetBranchConfigArgs =
  | GetBranchingModelArgs
  | GetBranchPermissionsArgs
  | GetDefaultReviewersArgs;

/** Zod schema for branch configuration arguments */
export const GetBranchConfigArgsSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('get_model'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
  }),
  z.object({
    action: z.literal('get_permissions'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
  }),
  z.object({
    action: z.literal('get_reviewers'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
  }),
]);

// =============================================================================
// 5. COMMIT MANAGEMENT (query_commits)
// =============================================================================

/** Valid actions for commit management tool */
export type CommitAction = 'list' | 'get' | 'get_diff' | 'get_patch';

/** Base arguments for commit operations */
interface BaseCommitArgs {
  action: CommitAction;
  workspaceSlug: string;
  repoSlug: string;
}

/** List commits in a repository */
interface ListCommitsArgs extends BaseCommitArgs {
  action: 'list';
  branch?: string;
  include?: string;
  exclude?: string;
}

/** Get detailed commit information */
interface GetCommitArgs extends BaseCommitArgs {
  action: 'get';
  commitHash: string;
}

/** Get diff for a commit */
interface GetCommitDiffArgs extends BaseCommitArgs {
  action: 'get_diff';
  commitHash: string;
  path?: string;
  context?: number;
}

/** Get patch format for a commit */
interface GetCommitPatchArgs extends BaseCommitArgs {
  action: 'get_patch';
  commitHash: string;
}

/** Union type for all commit action arguments */
export type QueryCommitsArgs =
  | ListCommitsArgs
  | GetCommitArgs
  | GetCommitDiffArgs
  | GetCommitPatchArgs;

/** Zod schema for commit management arguments */
export const QueryCommitsArgsSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('list'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    branch: z.string().optional(),
    include: z.string().optional(),
    exclude: z.string().optional(),
  }),
  z.object({
    action: z.literal('get'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    commitHash: z.string().min(40).max(40),
  }),
  z.object({
    action: z.literal('get_diff'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    commitHash: z.string().min(40).max(40),
    path: z.string().optional(),
    context: z.number().optional(),
  }),
  z.object({
    action: z.literal('get_patch'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    commitHash: z.string().min(40).max(40),
  }),
]);

// =============================================================================
// 6. PULL REQUEST MANAGEMENT (manage_pull_requests)
// =============================================================================

/** Valid actions for pull request management tool */
export type PullRequestAction = 'list' | 'get' | 'create' | 'approve' | 'unapprove' | 'merge' | 'decline';

/** Base arguments for pull request operations */
interface BasePullRequestArgs {
  action: PullRequestAction;
  workspaceSlug: string;
  repoSlug: string;
}

/** List pull requests */
interface ListPullRequestsArgs extends BasePullRequestArgs {
  action: 'list';
  state?: 'OPEN' | 'MERGED' | 'DECLINED' | 'SUPERSEDED';
}

/** Get detailed pull request information */
interface GetPullRequestArgs extends BasePullRequestArgs {
  action: 'get';
  pullRequestId: number;
}

/** Create a new pull request */
interface CreatePullRequestArgs extends BasePullRequestArgs {
  action: 'create';
  title: string;
  sourceBranch: string;
  destinationBranch?: string;
  description?: string;
  closeSourceBranch?: boolean;
}

/** Approve a pull request */
interface ApprovePullRequestArgs extends BasePullRequestArgs {
  action: 'approve';
  pullRequestId: number;
}

/** Remove approval from a pull request */
interface UnapprovePullRequestArgs extends BasePullRequestArgs {
  action: 'unapprove';
  pullRequestId: number;
}

/** Merge a pull request */
interface MergePullRequestArgs extends BasePullRequestArgs {
  action: 'merge';
  pullRequestId: number;
}

/** Decline a pull request */
interface DeclinePullRequestArgs extends BasePullRequestArgs {
  action: 'decline';
  pullRequestId: number;
}

/** Union type for all PR action arguments */
export type ManagePullRequestsArgs =
  | ListPullRequestsArgs
  | GetPullRequestArgs
  | CreatePullRequestArgs
  | ApprovePullRequestArgs
  | UnapprovePullRequestArgs
  | MergePullRequestArgs
  | DeclinePullRequestArgs;

/** Zod schema for pull request management arguments */
export const ManagePullRequestsArgsSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('list'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    state: z.enum(['OPEN', 'MERGED', 'DECLINED', 'SUPERSEDED']).optional(),
  }),
  z.object({
    action: z.literal('get'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    pullRequestId: z.number().positive(),
  }),
  z.object({
    action: z.literal('create'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    title: z.string().min(1),
    sourceBranch: z.string().min(1),
    destinationBranch: z.string().optional(),
    description: z.string().optional(),
    closeSourceBranch: z.boolean().optional(),
  }),
  z.object({
    action: z.literal('approve'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    pullRequestId: z.number().positive(),
  }),
  z.object({
    action: z.literal('unapprove'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    pullRequestId: z.number().positive(),
  }),
  z.object({
    action: z.literal('merge'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    pullRequestId: z.number().positive(),
  }),
  z.object({
    action: z.literal('decline'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    pullRequestId: z.number().positive(),
  }),
]);

// =============================================================================
// 7. PR COMMENTS (manage_pr_comments)
// =============================================================================

/** Valid actions for PR comment management tool */
export type PRCommentAction = 'list' | 'add';

/** Base arguments for PR comment operations */
interface BasePRCommentArgs {
  action: PRCommentAction;
  workspaceSlug: string;
  repoSlug: string;
  pullRequestId: number;
}

/** List comments on a PR */
interface ListPRCommentsArgs extends BasePRCommentArgs {
  action: 'list';
}

/** Add comment to a PR */
interface AddPRCommentArgs extends BasePRCommentArgs {
  action: 'add';
  content: string;
}

/** Union type for all PR comment action arguments */
export type ManagePRCommentsArgs = ListPRCommentsArgs | AddPRCommentArgs;

/** Zod schema for PR comment management arguments */
export const ManagePRCommentsArgsSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('list'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    pullRequestId: z.number().positive(),
  }),
  z.object({
    action: z.literal('add'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    pullRequestId: z.number().positive(),
    content: z.string().min(1),
  }),
]);

// =============================================================================
// 8. ISSUE MANAGEMENT (manage_issues)
// =============================================================================

/** Valid actions for issue management tool */
export type IssueAction = 'list' | 'get' | 'create' | 'update' | 'delete' | 'search' | 'get_changes' | 'get_watchers';

/** Base arguments for issue operations */
interface BaseIssueArgs {
  action: IssueAction;
  workspaceSlug: string;
  repoSlug: string;
}

/** List issues */
interface ListIssuesArgs extends BaseIssueArgs {
  action: 'list';
  state?: string;
  priority?: string;
  kind?: string;
  assignee?: string;
  reporter?: string;
  component?: string;
  milestone?: string;
  version?: string;
  limit?: number;
}

/** Get detailed issue information */
interface GetIssueArgs extends BaseIssueArgs {
  action: 'get';
  issueId: number;
}

/** Create a new issue */
interface CreateIssueArgs extends BaseIssueArgs {
  action: 'create';
  title: string;
  description?: string;
  kind?: 'bug' | 'enhancement' | 'proposal' | 'task';
  priority?: 'trivial' | 'minor' | 'major' | 'critical' | 'blocker';
  assignee?: string;
  component?: string;
  milestone?: string;
  version?: string;
}

/** Update an issue */
interface UpdateIssueArgs extends BaseIssueArgs {
  action: 'update';
  issueId: number;
  title?: string;
  description?: string;
  kind?: 'bug' | 'enhancement' | 'proposal' | 'task';
  priority?: 'trivial' | 'minor' | 'major' | 'critical' | 'blocker';
  state?: string;
  assignee?: string;
  component?: string;
  milestone?: string;
  version?: string;
}

/** Delete an issue */
interface DeleteIssueArgs extends BaseIssueArgs {
  action: 'delete';
  issueId: number;
}

/** Search for issues */
interface SearchIssuesArgs extends BaseIssueArgs {
  action: 'search';
  query: string;
  state?: string;
  priority?: string;
  kind?: string;
  limit?: number;
}

/** Get issue change history */
interface GetIssueChangesArgs extends BaseIssueArgs {
  action: 'get_changes';
  issueId: number;
}

/** Get issue watchers */
interface GetIssueWatchersArgs extends BaseIssueArgs {
  action: 'get_watchers';
  issueId: number;
}

/** Union type for all issue action arguments */
export type ManageIssuesArgs =
  | ListIssuesArgs
  | GetIssueArgs
  | CreateIssueArgs
  | UpdateIssueArgs
  | DeleteIssueArgs
  | SearchIssuesArgs
  | GetIssueChangesArgs
  | GetIssueWatchersArgs;

/** Zod schema for issue management arguments */
export const ManageIssuesArgsSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('list'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    state: z.string().optional(),
    priority: z.string().optional(),
    kind: z.string().optional(),
    assignee: z.string().optional(),
    reporter: z.string().optional(),
    component: z.string().optional(),
    milestone: z.string().optional(),
    version: z.string().optional(),
    limit: z.number().optional(),
  }),
  z.object({
    action: z.literal('get'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    issueId: z.number().positive(),
  }),
  z.object({
    action: z.literal('create'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    title: z.string().min(1),
    description: z.string().optional(),
    kind: z.enum(['bug', 'enhancement', 'proposal', 'task']).optional(),
    priority: z.enum(['trivial', 'minor', 'major', 'critical', 'blocker']).optional(),
    assignee: z.string().optional(),
    component: z.string().optional(),
    milestone: z.string().optional(),
    version: z.string().optional(),
  }),
  z.object({
    action: z.literal('update'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    issueId: z.number().positive(),
    title: z.string().optional(),
    description: z.string().optional(),
    kind: z.enum(['bug', 'enhancement', 'proposal', 'task']).optional(),
    priority: z.enum(['trivial', 'minor', 'major', 'critical', 'blocker']).optional(),
    state: z.string().optional(),
    assignee: z.string().optional(),
    component: z.string().optional(),
    milestone: z.string().optional(),
    version: z.string().optional(),
  }),
  z.object({
    action: z.literal('delete'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    issueId: z.number().positive(),
  }),
  z.object({
    action: z.literal('search'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    query: z.string().min(1),
    state: z.string().optional(),
    priority: z.string().optional(),
    kind: z.string().optional(),
    limit: z.number().optional(),
  }),
  z.object({
    action: z.literal('get_changes'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    issueId: z.number().positive(),
  }),
  z.object({
    action: z.literal('get_watchers'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    issueId: z.number().positive(),
  }),
]);

// =============================================================================
// 9. ISSUE COMMENTS (manage_issue_comments)
// =============================================================================

/** Valid actions for issue comment management tool */
export type IssueCommentAction = 'list' | 'get' | 'add' | 'update' | 'delete';

/** Base arguments for issue comment operations */
interface BaseIssueCommentArgs {
  action: IssueCommentAction;
  workspaceSlug: string;
  repoSlug: string;
  issueId: number;
}

/** List comments on an issue */
interface ListIssueCommentsArgs extends BaseIssueCommentArgs {
  action: 'list';
  limit?: number;
}

/** Get a specific comment */
interface GetIssueCommentArgs extends BaseIssueCommentArgs {
  action: 'get';
  commentId: number;
}

/** Add comment to an issue */
interface AddIssueCommentArgs extends BaseIssueCommentArgs {
  action: 'add';
  content: string;
}

/** Update an issue comment */
interface UpdateIssueCommentArgs extends BaseIssueCommentArgs {
  action: 'update';
  commentId: number;
  content: string;
}

/** Delete an issue comment */
interface DeleteIssueCommentArgs extends BaseIssueCommentArgs {
  action: 'delete';
  commentId: number;
}

/** Union type for all issue comment action arguments */
export type ManageIssueCommentsArgs =
  | ListIssueCommentsArgs
  | GetIssueCommentArgs
  | AddIssueCommentArgs
  | UpdateIssueCommentArgs
  | DeleteIssueCommentArgs;

/** Zod schema for issue comment management arguments */
export const ManageIssueCommentsArgsSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('list'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    issueId: z.number().positive(),
    limit: z.number().optional(),
  }),
  z.object({
    action: z.literal('get'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    issueId: z.number().positive(),
    commentId: z.number().positive(),
  }),
  z.object({
    action: z.literal('add'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    issueId: z.number().positive(),
    content: z.string().min(1),
  }),
  z.object({
    action: z.literal('update'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    issueId: z.number().positive(),
    commentId: z.number().positive(),
    content: z.string().min(1),
  }),
  z.object({
    action: z.literal('delete'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    issueId: z.number().positive(),
    commentId: z.number().positive(),
  }),
]);

// =============================================================================
// 10. ISSUE METADATA (get_issue_metadata)
// =============================================================================

/** Valid actions for issue metadata tool (read-only) */
export type IssueMetadataAction = 'list_components' | 'get_component' | 'list_milestones' | 'get_milestone' | 'list_versions' | 'get_version';

/** Base arguments for issue metadata operations */
interface BaseIssueMetadataArgs {
  action: IssueMetadataAction;
  workspaceSlug: string;
  repoSlug: string;
}

/** List all components */
interface ListComponentsArgs extends BaseIssueMetadataArgs {
  action: 'list_components';
}

/** Get component details */
interface GetComponentArgs extends BaseIssueMetadataArgs {
  action: 'get_component';
  componentId: number;
}

/** List all milestones */
interface ListMilestonesArgs extends BaseIssueMetadataArgs {
  action: 'list_milestones';
  state?: 'open' | 'closed';
}

/** Get milestone details */
interface GetMilestoneArgs extends BaseIssueMetadataArgs {
  action: 'get_milestone';
  milestoneId: number;
}

/** List all versions */
interface ListVersionsArgs extends BaseIssueMetadataArgs {
  action: 'list_versions';
  released?: boolean;
}

/** Get version details */
interface GetVersionArgs extends BaseIssueMetadataArgs {
  action: 'get_version';
  versionId: number;
}

/** Union type for all issue metadata action arguments */
export type GetIssueMetadataArgs =
  | ListComponentsArgs
  | GetComponentArgs
  | ListMilestonesArgs
  | GetMilestoneArgs
  | ListVersionsArgs
  | GetVersionArgs;

/** Zod schema for issue metadata arguments */
export const GetIssueMetadataArgsSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('list_components'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
  }),
  z.object({
    action: z.literal('get_component'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    componentId: z.number().positive(),
  }),
  z.object({
    action: z.literal('list_milestones'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    state: z.enum(['open', 'closed']).optional(),
  }),
  z.object({
    action: z.literal('get_milestone'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    milestoneId: z.number().positive(),
  }),
  z.object({
    action: z.literal('list_versions'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    released: z.boolean().optional(),
  }),
  z.object({
    action: z.literal('get_version'),
    workspaceSlug: z.string().min(1),
    repoSlug: z.string().min(1),
    versionId: z.number().positive(),
  }),
]);

// =============================================================================
// 11-12. ADDITIONAL TOOLS (to be defined based on design document)
// =============================================================================
// These placeholder exports allow tools 11-12 to be added without breaking imports
// They will be implemented when the consolidated tool design specifies them

/** Placeholder for future consolidated tool 11 */
export type Tool11Action = string;
export type Tool11Args = Record<string, any>;

/** Placeholder for future consolidated tool 12 */
export type Tool12Action = string;
export type Tool12Args = Record<string, any>;

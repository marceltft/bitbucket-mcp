/**
 * @fileoverview Barrel export for all client modules.
 *
 * @author Bitbucket MCP Team
 */

export { BaseClient } from './base-client.js';
export { WorkspaceClient } from './workspace-client.js';
export { RepositoryClient } from './repository-client.js';
export { BranchClient } from './branch-client.js';
export { PullRequestClient } from './pull-request-client.js';
export { CommitClient } from './commit-client.js';
export { IssueClient } from './issue-client.js';
export { BitbucketClient } from './bitbucket-client.js';

// Re-export types for convenience
export type { BitbucketApiResponse, RequestContext } from './base-client.js';
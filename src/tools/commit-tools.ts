/**
 * @fileoverview Comprehensive commit management tools for Bitbucket MCP server.
 *
 * This module provides sophisticated tools for Git commit analysis and management
 * within Bitbucket repositories. It enables Claude to perform detailed code history
 * analysis, change tracking, and commit-level operations through the MCP protocol.
 *
 * ## Core Functionality
 * 
 * - **Commit Discovery**: List and filter commits across repository history
 * - **Detailed Analysis**: Inspect individual commits with comprehensive metadata
 * - **Change Visualization**: Generate diffs to understand what changed between commits
 * - **Patch Generation**: Create Git-compatible patches for external tooling integration
 *
 * ## Integration Capabilities
 * 
 * - **Branch Analysis**: Filter commits by branch for targeted history review
 * - **File-Level Filtering**: Focus on specific files or directories
 * - **Context Control**: Adjust diff context for optimal change visualization
 * - **Format Flexibility**: Support both unified diff and patch formats
 *
 * ## Design Principles
 * 
 * All tools follow established MCP server patterns:
 * - Comprehensive input validation using Zod schemas
 * - Robust error handling with descriptive messages
 * - Consistent response formatting for seamless Claude integration
 * - Extensive logging for debugging and monitoring
 * 
 * @example
 * ```typescript
 * // Analyze recent commits on main branch
 * const commits = await commitTools.listCommits({
 *   workspaceSlug: 'my-org',
 *   repoSlug: 'my-project',
 *   branch: 'main'
 * });
 * 
 * // Get detailed diff for a specific commit
 * const diff = await commitTools.getCommitDiff({
 *   workspaceSlug: 'my-org',
 *   repoSlug: 'my-project',
 *   commitHash: 'abc123def456'
 * });
 * ```
 */

import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { BaseTool, ToolHandler, ToolResponse } from './base-tool.js';
import { BitbucketClient } from '../clients/index.js';
import { ToolCategory } from '../auth-capabilities.js';

/**
 * Comprehensive Git commit management tools for Bitbucket repository analysis.
 *
 * This class provides sophisticated commit analysis and management capabilities,
 * enabling detailed exploration of repository history, change tracking, and
 * code evolution analysis. It serves as the primary interface for commit-level
 * operations within the MCP server architecture.
 *
 * ## Commit Analysis Capabilities
 *
 * ### Historical Analysis
 * - **Commit Listing**: Enumerate commits with flexible filtering options
 * - **Branch-Specific History**: Focus analysis on specific development branches
 * - **Temporal Filtering**: Use include/exclude patterns for targeted analysis
 * - **Pagination Support**: Handle large repositories with efficient data retrieval
 *
 * ### Detailed Inspection
 * - **Commit Metadata**: Access author, timestamp, message, and parent information
 * - **Change Statistics**: Understand the scope and impact of individual commits
 * - **File Modifications**: See which files were added, modified, or deleted
 * - **Merge Analysis**: Identify merge commits and their relationships
 *
 * ### Change Visualization
 * - **Unified Diffs**: Generate standard unified diff format for change review
 * - **Context Control**: Adjust context lines for optimal diff readability
 * - **File-Specific Diffs**: Focus on specific files within large commits
 * - **Syntax-Aware Formatting**: Leverage Bitbucket's enhanced diff presentation
 *
 * ### Integration Support
 * - **Patch Generation**: Create Git-compatible patches for external tooling
 * - **CI/CD Integration**: Support automated workflows and deployment pipelines
 * - **Code Review Tools**: Enable integration with external review systems
 * - **Migration Support**: Facilitate repository migration and synchronization
 *
 * ## Use Cases and Workflows
 *
 * ### Code Review and Analysis
 * - Examine commit history to understand code evolution
 * - Generate diffs for manual or automated code review
 * - Track changes across development branches
 * - Identify problematic commits or regression sources
 *
 * ### Documentation and Reporting
 * - Generate change logs and release notes
 * - Create audit trails for compliance requirements
 * - Analyze development patterns and contributor activity
 * - Support project management and planning activities
 *
 * ### Development Support
 * - Create patches for selective change application
 * - Support cherry-picking and backporting workflows
 * - Enable advanced Git operations through external tooling
 * - Facilitate repository maintenance and cleanup
 *
 * ## Security and Validation
 *
 * All operations include comprehensive security measures:
 * - **Input Validation**: SHA-1 hash format validation and sanitization
 * - **Access Control**: Repository permission verification before operations
 * - **Error Handling**: Graceful handling of invalid commits or missing data
 * - **Audit Logging**: Complete operation tracking for security and debugging
 *
 * @example Basic commit analysis workflow
 * ```typescript
 * const commitTools = new CommitTools(bitbucketClient);
 *
 * // Discover recent commits on main branch
 * const recentCommits = await commitTools.handleListCommits({
 *   workspaceSlug: 'my-organization',
 *   repoSlug: 'my-project',
 *   branch: 'main'
 * });
 *
 * // Analyze a specific commit in detail
 * const commitDetails = await commitTools.handleGetCommit({
 *   workspaceSlug: 'my-organization',
 *   repoSlug: 'my-project',
 *   commitHash: 'abc123def456789'
 * });
 *
 * // Generate diff to understand changes
 * const commitDiff = await commitTools.handleGetCommitDiff({
 *   workspaceSlug: 'my-organization',
 *   repoSlug: 'my-project',
 *   commitHash: 'abc123def456789',
 *   context: 5  // 5 lines of context around changes
 * });
 * ```
 *
 * @example Advanced patch generation
 * ```typescript
 * // Generate Git-compatible patch for external application
 * const patch = await commitTools.handleGetCommitPatch({
 *   workspaceSlug: 'my-organization',
 *   repoSlug: 'my-project',
 *   commitHash: 'abc123def456789'
 * });
 *
 * // Patch can be applied using: git apply patch_content
 * console.log('Generated patch for commit:', patch);
 * ```
 */
export class CommitTools extends BaseTool {
  /**
   * Creates a new CommitTools instance.
   *
   * @param client - Authenticated Bitbucket client for API operations
   */
  constructor(client: BitbucketClient) {
    super(client);
  }

  /**
   * Returns the MCP tool definitions for commit operations.
   *
   * @returns Array of tool definitions for commit management
   */
  getTools(): Tool[] {
    return [
      {
        name: 'list_commits',
        description: 'List commits in a repository with optional branch filtering',
        inputSchema: {
          type: 'object',
          properties: {
            workspaceSlug: {
              type: 'string',
              description: 'Workspace slug (alphanumeric, hyphens, and underscores only)',
            },
            repoSlug: {
              type: 'string', 
              description: 'Repository slug (name)',
            },
            branch: {
              type: 'string',
              description: 'Branch name to filter commits (optional)',
            },
            include: {
              type: 'string',
              description: 'Include commits reachable from this commit/branch (optional)',
            },
            exclude: {
              type: 'string',
              description: 'Exclude commits reachable from this commit/branch (optional)',
            },
          },
          required: ['workspaceSlug', 'repoSlug'],
        },
      },
      {
        name: 'get_commit',
        description: 'Get detailed information about a specific commit',
        inputSchema: {
          type: 'object',
          properties: {
            workspaceSlug: {
              type: 'string',
              description: 'Workspace slug (alphanumeric, hyphens, and underscores only)',
            },
            repoSlug: {
              type: 'string',
              description: 'Repository slug (name)',
            },
            commitHash: {
              type: 'string',
              description: 'SHA-1 hash of the commit (40 hexadecimal characters)',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'commitHash'],
        },
      },
      {
        name: 'get_commit_diff',
        description: 'Get the diff/changes introduced by a specific commit',
        inputSchema: {
          type: 'object',
          properties: {
            workspaceSlug: {
              type: 'string',
              description: 'Workspace slug (alphanumeric, hyphens, and underscores only)',
            },
            repoSlug: {
              type: 'string',
              description: 'Repository slug (name)',
            },
            commitHash: {
              type: 'string',
              description: 'SHA-1 hash of the commit (40 hexadecimal characters)',
            },
            context: {
              type: 'number',
              description: 'Number of context lines to include in diff (optional)',
            },
            path: {
              type: 'string',
              description: 'Filter diff to specific file path (optional)',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'commitHash'],
        },
      },
      {
        name: 'get_commit_patch',
        description: 'Get the patch format of commit changes that can be applied with git',
        inputSchema: {
          type: 'object',
          properties: {
            workspaceSlug: {
              type: 'string',
              description: 'Workspace slug (alphanumeric, hyphens, and underscores only)',
            },
            repoSlug: {
              type: 'string',
              description: 'Repository slug (name)',
            },
            commitHash: {
              type: 'string',
              description: 'SHA-1 hash of the commit (40 hexadecimal characters)',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'commitHash'],
        },
      },
    ];
  }

  /**
   * Returns a map of tool names to their handler functions.
   *
   * @returns Map from tool name to handler function
   */
  getHandlers(): Map<string, ToolHandler> {
    const handlers = new Map<string, ToolHandler>();
    handlers.set('list_commits', this.handleListCommits.bind(this));
    handlers.set('get_commit', this.handleGetCommit.bind(this));
    handlers.set('get_commit_diff', this.handleGetCommitDiff.bind(this));
    handlers.set('get_commit_patch', this.handleGetCommitPatch.bind(this));
    return handlers;
  }

  /**
   * Handles the list_commits tool request.
   *
   * Lists commits in a repository with optional filtering by branch, include/exclude patterns.
   * Supports pagination and returns commits in reverse chronological order (newest first).
   *
   * @param args - Tool arguments containing workspace, repository, and optional filters
   * @returns Promise resolving to formatted commit list response
   */
  private async handleListCommits(args: {
    workspaceSlug: string;
    repoSlug: string;
    branch?: string;
    include?: string;
    exclude?: string;
  }): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        const { workspaceSlug, repoSlug, branch, include, exclude } = args;

        // Build query parameters for filtering
        const params: Record<string, string> = {};
        if (branch) {
          params.include = branch;
        }
        if (include) {
          params.include = include;
        }
        if (exclude) {
          params.exclude = exclude;
        }

        // Fetch commits from Bitbucket API
        const response = await this.client.getCommits(
          workspaceSlug,
          repoSlug,
          Object.keys(params).length > 0 ? params : undefined
        );

        return response;
      },
      {
        toolName: 'list_commits',
        operationName: 'list_commits',
        args,
      }
    );
  }

  /**
   * Handles the get_commit tool request.
   *
   * Retrieves detailed information about a specific commit including author,
   * message, timestamp, parent commits, and file change statistics.
   *
   * @param args - Tool arguments containing workspace, repository, and commit hash
   * @returns Promise resolving to formatted commit details response
   */
  private async handleGetCommit(args: {
    workspaceSlug: string;
    repoSlug: string;
    commitHash: string;
  }): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        const { workspaceSlug, repoSlug, commitHash } = args;

        // Fetch commit details from Bitbucket API
        const commit = await this.client.getCommit(
          workspaceSlug,
          repoSlug,
          commitHash
        );

        return commit;
      },
      {
        toolName: 'get_commit',
        operationName: 'get_commit_details',
        args,
      }
    );
  }

  /**
   * Handles the get_commit_diff tool request.
   *
   * Retrieves the diff showing what changes were introduced by a specific commit.
   * Includes file additions, deletions, modifications, and renames with line-by-line diffs.
   *
   * @param args - Tool arguments containing workspace, repository, commit hash, and optional filters
   * @returns Promise resolving to formatted commit diff response
   */
  private async handleGetCommitDiff(args: {
    workspaceSlug: string;
    repoSlug: string;
    commitHash: string;
    context?: number;
    path?: string;
  }): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        const { workspaceSlug, repoSlug, commitHash, context, path } = args;

        // Build query parameters for diff options
        const params: Record<string, string> = {};
        if (context && typeof context === 'number') {
          params.context = context.toString();
        }
        if (path && typeof path === 'string') {
          params.path = path;
        }

        // Fetch commit diff from Bitbucket API
        const diff = await this.client.getCommitDiff(
          workspaceSlug,
          repoSlug,
          commitHash,
          Object.keys(params).length > 0 ? params : undefined
        );

        return diff;
      },
      {
        toolName: 'get_commit_diff',
        operationName: 'get_commit_diff',
        args,
      }
    );
  }

  /**
   * Handles the get_commit_patch tool request.
   *
   * Retrieves the commit changes in patch format that can be applied using
   * standard git or patch tools. This is useful for applying changes to other repositories.
   *
   * @param args - Tool arguments containing workspace, repository, and commit hash
   * @returns Promise resolving to formatted patch content response
   */
  private async handleGetCommitPatch(args: {
    workspaceSlug: string;
    repoSlug: string;
    commitHash: string;
  }): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        const { workspaceSlug, repoSlug, commitHash } = args;

        // Fetch commit patch from Bitbucket API
        const patch = await this.client.getCommitPatch(
          workspaceSlug,
          repoSlug,
          commitHash
        );

        return patch;
      },
      {
        toolName: 'get_commit_patch',
        operationName: 'get_commit_patch',
        args,
        formatter: (patch: string) => {
          // Format patch content as text for better readability
          return this.createTextResponse(`Patch for commit ${args.commitHash}:\n\n${patch}`);
        },
      }
    );
  }

  /**
   * Returns the tool category for this tool module.
   *
   * @returns ToolCategory.COMMIT indicating this module provides commit tools
   */
  getToolCategory(): ToolCategory {
    return ToolCategory.COMMIT;
  }
}
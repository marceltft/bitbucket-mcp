/**
 * @fileoverview Commit management tools for Bitbucket MCP server.
 *
 * This module provides tools for working with Git commits in Bitbucket repositories:
 * - List commits with optional branch and filtering
 * - Get detailed information about specific commits
 * - Retrieve commit diffs and patches
 *
 * All tools follow the established patterns for validation, error handling,
 * and response formatting used throughout the MCP server.
 *
 * @author Bitbucket MCP Team
 * @version 1.0.0
 */

import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { BaseTool, ToolHandler, ToolResponse } from './base-tool.js';
import { BitbucketClient } from '../bitbucket-client.js';
import {
  CommitInputSchema,
  ListCommitsInputSchema,
  RepositoryInputSchema,
  Commit,
  CommitDiff,
  BitbucketApiResponse,
} from '../types.js';

/**
 * Tools for managing Git commits in Bitbucket repositories.
 *
 * This class provides comprehensive commit management functionality including:
 * - Listing commits with optional filtering by branch
 * - Retrieving detailed commit information
 * - Getting commit diffs to see what changed
 * - Fetching commit patches for applying changes
 *
 * All operations validate inputs and provide detailed error messages for
 * invalid commit hashes, missing repositories, or access permission issues.
 *
 * @example
 * ```typescript
 * const commitTools = new CommitTools(bitbucketClient);
 * const tools = commitTools.getTools();
 * const handlers = commitTools.getHandlers();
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
  private async handleListCommits(args: Record<string, any>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate required parameters
        const validatedArgs = this.validateAndSanitizeInput(
          ListCommitsInputSchema,
          args,
          'list_commits'
        );

        // Build query parameters for filtering
        const params: Record<string, string> = {};
        if (validatedArgs.branch) {
          params.include = validatedArgs.branch;
        }
        if (validatedArgs.include) {
          params.include = validatedArgs.include;
        }
        if (validatedArgs.exclude) {
          params.exclude = validatedArgs.exclude;
        }

        // Fetch commits from Bitbucket API
        const response = await this.client.getCommits(
          validatedArgs.workspace,
          validatedArgs.repo_slug,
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
  private async handleGetCommit(args: Record<string, any>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate required parameters
        const validatedArgs = this.validateAndSanitizeInput(
          CommitInputSchema,
          args,
          'get_commit'
        );

        // Fetch commit details from Bitbucket API
        const commit = await this.client.getCommit(
          validatedArgs.workspace,
          validatedArgs.repo_slug,
          validatedArgs.commit_hash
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
  private async handleGetCommitDiff(args: Record<string, any>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate required parameters
        const validatedArgs = this.validateAndSanitizeInput(
          CommitInputSchema,
          args,
          'get_commit_diff'
        );

        // Build query parameters for diff options
        const params: Record<string, string> = {};
        if (args.context && typeof args.context === 'number') {
          params.context = args.context.toString();
        }
        if (args.path && typeof args.path === 'string') {
          params.path = args.path;
        }

        // Fetch commit diff from Bitbucket API
        const diff = await this.client.getCommitDiff(
          validatedArgs.workspace,
          validatedArgs.repo_slug,
          validatedArgs.commit_hash,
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
  private async handleGetCommitPatch(args: Record<string, any>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate required parameters
        const validatedArgs = this.validateAndSanitizeInput(
          CommitInputSchema,
          args,
          'get_commit_patch'
        );

        // Fetch commit patch from Bitbucket API
        const patch = await this.client.getCommitPatch(
          validatedArgs.workspace,
          validatedArgs.repo_slug,
          validatedArgs.commit_hash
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
}
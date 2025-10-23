import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { BaseTool, ToolHandler, ToolResponse } from './base-tool.js';
import { getConfig } from '../config.js';
import { ToolCategory } from '../auth-capabilities.js';

/**
 * Pull request and comment management tools for Bitbucket repositories.
 *
 * Provides comprehensive pull request lifecycle management including creation,
 * review operations (approve/unapprove), merging, declining, and comment
 * management. This class is the core of collaborative code review workflows
 * in Bitbucket repositories.
 *
 * Supported operations:
 * - Pull request CRUD operations
 * - Review workflow management (approve, merge, decline)
 * - Comment management for collaborative discussions
 * - State filtering and detailed information retrieval
 *
 * @example
 * ```typescript
 * const prTools = new PullRequestTools(bitbucketClient, oauthService);
 * const tools = prTools.getTools();
 * const handlers = prTools.getHandlers();
 * ```
 *
 * @since 1.0.0
 */
export class PullRequestTools extends BaseTool {
  /**
   * Returns an array of MCP tool definitions for pull request operations.
   *
   * Defines nine core pull request management tools covering the complete
   * lifecycle from creation to merging/declining, plus comment management
   * for collaborative code reviews.
   *
   * Tools include:
   * - list_pull_requests: List PRs with optional state filtering
   * - get_pull_request: Get detailed PR information
   * - create_pull_request: Create new PR between branches
   * - approve_pull_request: Approve PR for merge
   * - unapprove_pull_request: Remove approval
   * - merge_pull_request: Merge approved PR
   * - decline_pull_request: Decline/reject PR
   * - add_comment: Add discussion comments
   * - get_comments: Retrieve all PR comments
   *
   * @returns {Tool[]} Array of tool definitions with comprehensive input schemas
   */
  getTools(): Tool[] {
    return [
      {
        name: 'list_pull_requests',
        description: 'List pull requests for a repository',
        inputSchema: {
          type: 'object',
          properties: {
            workspaceSlug: {
              type: 'string',
              description: 'Workspace slug',
            },
            repoSlug: {
              type: 'string',
              description: 'Repository slug (name)',
            },
            state: {
              type: 'string',
              enum: ['OPEN', 'MERGED', 'DECLINED', 'SUPERSEDED'],
              description: 'Filter by pull request state (optional)',
            },
          },
          required: ['workspaceSlug', 'repoSlug'],
        },
      },
      {
        name: 'get_pull_request',
        description: 'Get details of a specific pull request',
        inputSchema: {
          type: 'object',
          properties: {
            workspaceSlug: {
              type: 'string',
              description: 'Workspace slug',
            },
            repoSlug: {
              type: 'string',
              description: 'Repository slug (name)',
            },
            pullRequestId: {
              type: 'number',
              description: 'Pull request ID',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'pullRequestId'],
        },
      },
      {
        name: 'create_pull_request',
        description: 'Create a new pull request',
        inputSchema: {
          type: 'object',
          properties: {
            workspaceSlug: {
              type: 'string',
              description: 'Workspace slug',
            },
            repoSlug: {
              type: 'string',
              description: 'Repository slug (name)',
            },
            title: {
              type: 'string',
              description: 'Pull request title',
            },
            sourceBranch: {
              type: 'string',
              description: 'Source branch name',
            },
            destinationBranch: {
              type: 'string',
              description: 'Destination branch name (default: main)',
              default: 'main',
            },
            description: {
              type: 'string',
              description: 'Pull request description (optional)',
            },
            closeSourceBranch: {
              type: 'boolean',
              description: 'Automatically close source branch when PR is merged (optional, uses server config default)',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'title', 'sourceBranch'],
        },
      },
      {
        name: 'approve_pull_request',
        description: 'Approve a pull request',
        inputSchema: {
          type: 'object',
          properties: {
            workspaceSlug: {
              type: 'string',
              description: 'Workspace slug',
            },
            repoSlug: {
              type: 'string',
              description: 'Repository slug (name)',
            },
            pullRequestId: {
              type: 'number',
              description: 'Pull request ID',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'pullRequestId'],
        },
      },
      {
        name: 'unapprove_pull_request',
        description: 'Remove approval from a pull request',
        inputSchema: {
          type: 'object',
          properties: {
            workspaceSlug: {
              type: 'string',
              description: 'Workspace slug',
            },
            repoSlug: {
              type: 'string',
              description: 'Repository slug (name)',
            },
            pullRequestId: {
              type: 'number',
              description: 'Pull request ID',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'pullRequestId'],
        },
      },
      {
        name: 'merge_pull_request',
        description: 'Merge a pull request',
        inputSchema: {
          type: 'object',
          properties: {
            workspaceSlug: {
              type: 'string',
              description: 'Workspace slug',
            },
            repoSlug: {
              type: 'string',
              description: 'Repository slug (name)',
            },
            pullRequestId: {
              type: 'number',
              description: 'Pull request ID',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'pullRequestId'],
        },
      },
      {
        name: 'decline_pull_request',
        description: 'Decline a pull request',
        inputSchema: {
          type: 'object',
          properties: {
            workspaceSlug: {
              type: 'string',
              description: 'Workspace slug',
            },
            repoSlug: {
              type: 'string',
              description: 'Repository slug (name)',
            },
            pullRequestId: {
              type: 'number',
              description: 'Pull request ID',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'pullRequestId'],
        },
      },
      {
        name: 'add_comment',
        description: 'Add a comment to a pull request',
        inputSchema: {
          type: 'object',
          properties: {
            workspaceSlug: {
              type: 'string',
              description: 'Workspace slug',
            },
            repoSlug: {
              type: 'string',
              description: 'Repository slug (name)',
            },
            pullRequestId: {
              type: 'number',
              description: 'Pull request ID',
            },
            content: {
              type: 'string',
              description: 'Comment content',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'pullRequestId', 'content'],
        },
      },
      {
        name: 'get_comments',
        description: 'Get comments for a pull request',
        inputSchema: {
          type: 'object',
          properties: {
            workspaceSlug: {
              type: 'string',
              description: 'Workspace slug',
            },
            repoSlug: {
              type: 'string',
              description: 'Repository slug (name)',
            },
            pullRequestId: {
              type: 'number',
              description: 'Pull request ID',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'pullRequestId'],
        },
      },
    ];
  }

  /**
   * Returns a map of handler functions for pull request operations.
   *
   * Each handler implements the business logic for specific PR operations,
   * including proper error handling, input validation, and response formatting.
   * Handlers coordinate between the Bitbucket API client and the MCP protocol.
   *
   * @returns {Map<string, ToolHandler>} Map of tool names to their handler functions
   */
  getHandlers(): Map<string, ToolHandler> {
    const handlers = new Map<string, ToolHandler>();

    /**
     * Handler for listing pull requests in a repository.
     *
     * Retrieves a paginated list of pull requests with optional state filtering.
     * Supports filtering by OPEN, MERGED, DECLINED, or SUPERSEDED states.
     * Without state filter, returns all pull requests regardless of state.
     *
     * @param args - Repository identifiers and optional state filter
     * @returns Promise resolving to an array of pull request objects
     */
    handlers.set('list_pull_requests', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      state?: string;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, state } = args;
        // Build query parameters for optional state filtering
        const params: Record<string, string> = {};
        if (state) {
          params.state = state; // Filter by specific PR state (OPEN, MERGED, etc.)
        }
        // Fetch all pull requests with optional filtering (all pages)
        const pullRequests = await this.client.getAllPullRequests(workspaceSlug, repoSlug, params);
        return this.createSuccessResponse(pullRequests);
      } catch (error) {
        return this.createErrorResponse(error, 'list_pull_requests');
      }
    });

    /**
     * Handler for retrieving detailed information about a specific pull request.
     *
     * Returns comprehensive PR metadata including title, description, source/destination
     * branches, author information, creation/update dates, approval status, and
     * merge state. Essential for understanding PR context before operations.
     *
     * @param args - Repository identifiers and pull request ID
     * @returns Promise resolving to detailed pull request object
     * @throws Will throw an error if the pull request does not exist
     */
    handlers.set('get_pull_request', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      pullRequestId: number;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, pullRequestId } = args;
        // Retrieve comprehensive pull request information
        const pullRequest = await this.client.getPullRequest(workspaceSlug, repoSlug, pullRequestId);
        return this.createSuccessResponse(pullRequest);
      } catch (error) {
        return this.createErrorResponse(error, 'get_pull_request');
      }
    });

    /**
     * Handler for creating a new pull request between branches.
     *
     * Creates a pull request to merge changes from a source branch into a
     * destination branch. Defaults to 'main' as the destination if not specified.
     * The PR will include all commits that exist in the source branch but not
     * in the destination branch.
     *
     * @param args - PR creation parameters including title, branches, and optional description
     * @returns Promise resolving to the newly created pull request object
     * @throws Will throw an error if branches don't exist or cannot be merged
     */
    handlers.set('create_pull_request', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      title: string;
      sourceBranch: string;
      destinationBranch?: string;
      description?: string;
      closeSourceBranch?: boolean;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, title, sourceBranch, destinationBranch = 'main', description, closeSourceBranch } = args;

        // Get the configuration to determine auto-close behavior
        const config = getConfig();
        const shouldCloseSourceBranch = closeSourceBranch ?? config.getServerConfig().pullRequest.autoCloseBranchOnMerge;

        // Construct the pull request payload with branch references
        const payload = {
          title,
          description: description || '', // Empty description if not provided
          source: {
            branch: {
              name: sourceBranch, // Branch containing changes to merge
            },
          },
          destination: {
            branch: {
              name: destinationBranch, // Target branch for the merge
            },
          },
          close_source_branch: shouldCloseSourceBranch, // Bitbucket API field for auto-close
        };

        // Create the pull request via Bitbucket API
        const pullRequest = await this.client.createPullRequest(workspaceSlug, repoSlug, payload);
        return this.createSuccessResponse(pullRequest);
      } catch (error) {
        return this.createErrorResponse(error, 'create_pull_request');
      }
    });

    /**
     * Handler for approving a pull request.
     *
     * Adds the current user's approval to the pull request, indicating that
     * the changes have been reviewed and are acceptable for merging. This is
     * part of the code review workflow and may be required before merging
     * depending on repository settings.
     *
     * @param args - Repository identifiers and pull request ID
     * @returns Promise resolving to a success message
     * @throws Will throw an error if PR doesn't exist or user cannot approve
     */
    handlers.set('approve_pull_request', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      pullRequestId: number;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, pullRequestId } = args;
        // Add the current user's approval to the pull request
        await this.client.approvePullRequest(workspaceSlug, repoSlug, pullRequestId);
        return this.createTextResponse(`Pull request ${pullRequestId} approved successfully`);
      } catch (error) {
        return this.createErrorResponse(error, 'approve_pull_request');
      }
    });

    /**
     * Handler for removing approval from a pull request.
     *
     * Removes the current user's approval from the pull request. This might
     * be necessary if new commits are added that require re-review, or if
     * the reviewer changes their mind about the changes.
     *
     * @param args - Repository identifiers and pull request ID
     * @returns Promise resolving to a success message
     * @throws Will throw an error if PR doesn't exist or user hasn't approved
     */
    handlers.set('unapprove_pull_request', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      pullRequestId: number;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, pullRequestId } = args;
        // Remove the current user's approval from the pull request
        await this.client.unapprovePullRequest(workspaceSlug, repoSlug, pullRequestId);
        return this.createTextResponse(`Pull request ${pullRequestId} approval removed successfully`);
      } catch (error) {
        return this.createErrorResponse(error, 'unapprove_pull_request');
      }
    });

    /**
     * Handler for merging an approved pull request.
     *
     * Merges the changes from the source branch into the destination branch,
     * completing the pull request workflow. This operation permanently
     * integrates the changes and typically updates the destination branch.
     * May require approvals depending on repository settings.
     *
     * @param args - Repository identifiers and pull request ID
     * @returns Promise resolving to the merged pull request object
     * @throws Will throw an error if PR cannot be merged (conflicts, lack of approvals, etc.)
     */
    handlers.set('merge_pull_request', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      pullRequestId: number;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, pullRequestId } = args;
        // Merge the pull request and integrate changes into destination branch
        const mergedPR = await this.client.mergePullRequest(workspaceSlug, repoSlug, pullRequestId);
        return this.createSuccessResponse(mergedPR);
      } catch (error) {
        return this.createErrorResponse(error, 'merge_pull_request');
      }
    });

    /**
     * Handler for declining/rejecting a pull request.
     *
     * Declines the pull request, preventing it from being merged and marking
     * it as rejected. This is typically used when changes are not acceptable
     * or when the PR is no longer needed. The PR remains visible for reference
     * but cannot be merged.
     *
     * @param args - Repository identifiers and pull request ID
     * @returns Promise resolving to the declined pull request object
     * @throws Will throw an error if PR doesn't exist or cannot be declined
     */
    handlers.set('decline_pull_request', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      pullRequestId: number;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, pullRequestId } = args;
        // Decline the pull request, marking it as rejected
        const declinedPR = await this.client.declinePullRequest(workspaceSlug, repoSlug, pullRequestId);
        return this.createSuccessResponse(declinedPR);
      } catch (error) {
        return this.createErrorResponse(error, 'decline_pull_request');
      }
    });

    /**
     * Handler for adding a comment to a pull request.
     *
     * Adds a discussion comment to the pull request for collaborative code
     * review. Comments can include feedback, questions, suggestions, or
     * general discussion about the proposed changes. Supports markdown
     * formatting in the content.
     *
     * @param args - Repository identifiers, pull request ID, and comment content
     * @returns Promise resolving to the created comment object
     * @throws Will throw an error if PR doesn't exist or comment cannot be added
     */
    handlers.set('add_comment', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      pullRequestId: number;
      content: string;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, pullRequestId, content } = args;
        // Construct comment payload with raw content (supports markdown)
        const payload = {
          content: {
            raw: content, // Raw content that may include markdown formatting
          },
        };
        // Add the comment to the pull request
        const comment = await this.client.addComment(workspaceSlug, repoSlug, pullRequestId, payload);
        return this.createSuccessResponse(comment);
      } catch (error) {
        return this.createErrorResponse(error, 'add_comment');
      }
    });

    /**
     * Handler for retrieving all comments from a pull request.
     *
     * Fetches all discussion comments associated with the pull request,
     * including author information, timestamps, and content. Comments are
     * returned in chronological order and include both general comments
     * and inline code review comments.
     *
     * @param args - Repository identifiers and pull request ID
     * @returns Promise resolving to an array of comment objects
     * @throws Will throw an error if the pull request does not exist
     */
    handlers.set('get_comments', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      pullRequestId: number;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, pullRequestId } = args;
        // Retrieve all comments for the specified pull request (all pages)
        const comments = await this.client.getAllComments(workspaceSlug, repoSlug, pullRequestId);
        return this.createSuccessResponse(comments);
      } catch (error) {
        return this.createErrorResponse(error, 'get_comments');
      }
    });

    return handlers;
  }

  /**
   * Returns the tool category for this tool module.
   *
   * @returns ToolCategory.PULL_REQUEST indicating this module provides pull request tools
   */
  getToolCategory(): ToolCategory {
    return ToolCategory.PULL_REQUEST;
  }
}
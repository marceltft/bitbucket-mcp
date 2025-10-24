/**
 * @fileoverview Consolidated pull request comment management tool for v2.1.
 *
 * Replaces v2.0 tools: add_comment, get_comments
 * Consolidates 2 tools into 1 with action-based routing.
 */

import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { ConsolidatedBaseTool } from '../consolidated-base-tool.js';
import { ToolHandler, ToolResponse } from '../base-tool.js';
import { ToolCategory } from '../../auth-capabilities.js';
import {
  PRCommentAction,
  ManagePRCommentsArgsSchema,
} from '../../types/consolidated-tools.js';
import { validateWithSchemaOrThrow, validateRequired } from '../../utils/index.js';

/**
 * Consolidated pull request comment management tool for v2.1.
 *
 * Provides unified PR comment operations with action-based routing.
 *
 * **Replaces v2.0 tools:**
 * - add_comment
 * - get_comments
 *
 * **Actions:**
 * - `list`: Get all comments for a pull request
 * - `add`: Add a comment to a pull request
 *
 * @example
 * ```typescript
 * // List all comments on a PR
 * const response = await tool.execute({
 *   action: 'list',
 *   workspaceSlug: 'my-workspace',
 *   repoSlug: 'my-repo',
 *   pullRequestId: 42
 * });
 *
 * // Add a comment to a PR
 * const response = await tool.execute({
 *   action: 'add',
 *   workspaceSlug: 'my-workspace',
 *   repoSlug: 'my-repo',
 *   pullRequestId: 42,
 *   content: 'Great work! This looks good to merge.'
 * });
 * ```
 */
export class ManagePRCommentsTool extends ConsolidatedBaseTool<PRCommentAction> {
  getTools(): Tool[] {
    return [
      {
        name: 'manage_pr_comments',
        description:
          'Manage pull request comments: list or add comments to a pull request',
        inputSchema: {
          type: 'object',
          properties: {
            action: {
              type: 'string',
              enum: ['list', 'add'],
              description: 'Action to perform: list comments or add a comment',
            },
            workspaceSlug: {
              type: 'string',
              description: 'Workspace slug (required)',
            },
            repoSlug: {
              type: 'string',
              description: 'Repository slug (required)',
            },
            pullRequestId: {
              type: 'number',
              description: 'Pull request ID (required)',
            },
            content: {
              type: 'string',
              description: 'Comment content (required for add action)',
            },
          },
          required: ['action', 'workspaceSlug', 'repoSlug', 'pullRequestId'],
        },
      },
    ];
  }

  getHandlers(): Map<string, ToolHandler> {
    const handlers = new Map<string, ToolHandler>();

    handlers.set('list', this.handleListComments.bind(this));
    handlers.set('add', this.handleAddComment.bind(this));

    return handlers;
  }

  getToolCategory(): ToolCategory {
    return ToolCategory.PULL_REQUEST;
  }

  protected getActionHandler(action: PRCommentAction): ToolHandler | null {
    const handlers = this.getHandlers();
    return handlers.get(action) || null;
  }

  protected validateActionParams(action: PRCommentAction, args: Record<string, any>): void {
    // All actions require workspace, repo, and pullRequestId
    validateRequired(
      args,
      ['workspaceSlug', 'repoSlug', 'pullRequestId'],
      `manage_pr_comments.${action}`
    );

    switch (action) {
      case 'list':
        // Only requires base parameters
        break;
      case 'add':
        validateRequired(args, ['content'], `manage_pr_comments.${action}`);
        break;
    }
  }

  /**
   * Handler for listing all comments on a pull request.
   *
   * @param args - Tool arguments (workspace, repo, pullRequestId)
   * @returns List of comments with metadata
   */
  private async handleListComments(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManagePRCommentsArgsSchema,
          args,
          'manage_pr_comments.list'
        );

        const typedArgs = args as Record<string, string | number>;

        // Fetch comments
        const result = await this.client.getComments(
          typedArgs.workspaceSlug as string,
          typedArgs.repoSlug as string,
          typedArgs.pullRequestId as number
        );

        return {
          comments: result.values,
          count: result.values.length,
          page: result.page || 1,
          pageLen: result.pagelen || result.values.length,
          nextUrl: result.next,
        };
      },
      {
        toolName: 'manage_pr_comments',
        operationName: 'get_comments',
        args,
      }
    );
  }

  /**
   * Handler for adding a comment to a pull request.
   *
   * @param args - Tool arguments (must include content)
   * @returns Created comment information
   */
  private async handleAddComment(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManagePRCommentsArgsSchema,
          args,
          'manage_pr_comments.add'
        );

        const typedArgs = args as Record<string, string | number>;

        // Build comment payload
        const payload = {
          content: {
            raw: typedArgs.content,
          },
        };

        // Add comment
        const comment = await this.client.addComment(
          typedArgs.workspaceSlug as string,
          typedArgs.repoSlug as string,
          typedArgs.pullRequestId as number,
          payload
        );

        return comment;
      },
      {
        toolName: 'manage_pr_comments',
        operationName: 'add_comment',
        args,
      }
    );
  }
}

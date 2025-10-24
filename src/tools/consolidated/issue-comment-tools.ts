/**
 * @fileoverview Consolidated issue comment management tool for v2.1.
 *
 * Replaces v2.0 tools: list_comments, get_comment, add_comment, update_comment, delete_comment
 * Consolidates 5 tools into 1 with action-based routing.
 */

import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { ConsolidatedBaseTool } from '../consolidated-base-tool.js';
import { ToolHandler, ToolResponse } from '../base-tool.js';
import { ToolCategory } from '../../auth-capabilities.js';
import {
  IssueCommentAction,
  ManageIssueCommentsArgsSchema,
} from '../../types/consolidated-tools.js';
import { validateWithSchemaOrThrow, validateRequired } from '../../utils/index.js';

/**
 * Consolidated issue comment management tool for v2.1.
 *
 * Provides unified issue comment operations with action-based routing.
 *
 * **Replaces v2.0 tools:**
 * - list_comments
 * - get_comment
 * - add_comment
 * - update_comment
 * - delete_comment
 *
 * **Actions:**
 * - `list`: List comments on an issue
 * - `get`: Get a specific comment
 * - `add`: Add a new comment to an issue
 * - `update`: Update an existing comment
 * - `delete`: Delete a comment
 *
 * @example
 * ```typescript
 * // List comments on an issue
 * const response = await tool.execute({
 *   action: 'list',
 *   workspaceSlug: 'my-workspace',
 *   repoSlug: 'my-repo',
 *   issueId: 42
 * });
 *
 * // Add a comment
 * const response = await tool.execute({
 *   action: 'add',
 *   workspaceSlug: 'my-workspace',
 *   repoSlug: 'my-repo',
 *   issueId: 42,
 *   content: 'This is a helpful comment'
 * });
 *
 * // Update a comment
 * const response = await tool.execute({
 *   action: 'update',
 *   workspaceSlug: 'my-workspace',
 *   repoSlug: 'my-repo',
 *   issueId: 42,
 *   commentId: 123,
 *   content: 'Updated comment text'
 * });
 * ```
 */
export class ManageIssueCommentsTool extends ConsolidatedBaseTool<IssueCommentAction> {
  getTools(): Tool[] {
    return [
      {
        name: 'manage_issue_comments',
        description:
          'Manage issue comments: list, get, add, update, or delete comments on issues',
        inputSchema: {
          type: 'object',
          properties: {
            action: {
              type: 'string',
              enum: ['list', 'get', 'add', 'update', 'delete'],
              description: 'Action to perform: list, get, add, update, or delete comments',
            },
            workspaceSlug: {
              type: 'string',
              description: 'Workspace slug (required)',
            },
            repoSlug: {
              type: 'string',
              description: 'Repository slug (required)',
            },
            issueId: {
              type: 'number',
              description: 'Issue ID (required)',
            },
            commentId: {
              type: 'number',
              description: 'Comment ID (required for get/update/delete)',
            },
            content: {
              type: 'string',
              description: 'Comment content (required for add/update)',
            },
            limit: {
              type: 'number',
              description: 'Max comments to return (optional for list)',
            },
          },
          required: ['action', 'workspaceSlug', 'repoSlug', 'issueId'],
        },
      },
    ];
  }

  getHandlers(): Map<string, ToolHandler> {
    const handlers = new Map<string, ToolHandler>();

    handlers.set('list', this.handleListComments.bind(this));
    handlers.set('get', this.handleGetComment.bind(this));
    handlers.set('add', this.handleAddComment.bind(this));
    handlers.set('update', this.handleUpdateComment.bind(this));
    handlers.set('delete', this.handleDeleteComment.bind(this));

    return handlers;
  }

  getToolCategory(): ToolCategory {
    return ToolCategory.ISSUE;
  }

  protected getActionHandler(action: IssueCommentAction): ToolHandler | null {
    const handlers = this.getHandlers();
    return handlers.get(action) || null;
  }

  protected validateActionParams(action: IssueCommentAction, args: Record<string, any>): void {
    // All actions require workspace, repo, and issueId
    validateRequired(
      args,
      ['workspaceSlug', 'repoSlug', 'issueId'],
      `manage_issue_comments.${action}`
    );

    switch (action) {
      case 'list':
        // Only requires base parameters
        break;
      case 'get':
      case 'delete':
        validateRequired(args, ['commentId'], `manage_issue_comments.${action}`);
        break;
      case 'add':
        validateRequired(args, ['content'], `manage_issue_comments.${action}`);
        break;
      case 'update':
        validateRequired(args, ['commentId', 'content'], `manage_issue_comments.${action}`);
        break;
    }
  }

  /**
   * Handler for listing comments on an issue.
   *
   * @param args - Tool arguments (workspace, repo, issueId)
   * @returns List of comments with metadata
   */
  private async handleListComments(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageIssueCommentsArgsSchema,
          args,
          'manage_issue_comments.list'
        );

        const typedArgs = args as Record<string, string | number | undefined>;

        // Fetch comments
        const result = await this.client.getIssueComments(
          typedArgs.workspaceSlug as string,
          typedArgs.repoSlug as string,
          typedArgs.issueId as number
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
        toolName: 'manage_issue_comments',
        operationName: 'list_comments',
        args,
      }
    );
  }

  /**
   * Handler for getting a specific comment.
   *
   * @param args - Tool arguments (must include commentId)
   * @returns Comment information
   */
  private async handleGetComment(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageIssueCommentsArgsSchema,
          args,
          'manage_issue_comments.get'
        );

        const typedArgs = args as Record<string, string | number>;

        // Fetch comment
        const comment = await this.client.getIssueComment(
          typedArgs.workspaceSlug as string,
          typedArgs.repoSlug as string,
          typedArgs.issueId as number,
          typedArgs.commentId as number
        );

        return comment;
      },
      {
        toolName: 'manage_issue_comments',
        operationName: 'get_comment',
        args,
      }
    );
  }

  /**
   * Handler for adding a comment to an issue.
   *
   * @param args - Tool arguments (must include content)
   * @returns Created comment information
   */
  private async handleAddComment(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageIssueCommentsArgsSchema,
          args,
          'manage_issue_comments.add'
        );

        const typedArgs = args as Record<string, string | number>;

        // Add comment
        const comment = await this.client.addIssueComment(
          typedArgs.workspaceSlug as string,
          typedArgs.repoSlug as string,
          typedArgs.issueId as number,
          typedArgs.content as string
        );

        return comment;
      },
      {
        toolName: 'manage_issue_comments',
        operationName: 'add_comment',
        args,
      }
    );
  }

  /**
   * Handler for updating a comment.
   *
   * @param args - Tool arguments (must include commentId and content)
   * @returns Updated comment information
   */
  private async handleUpdateComment(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageIssueCommentsArgsSchema,
          args,
          'manage_issue_comments.update'
        );

        const typedArgs = args as Record<string, string | number>;

        // Update comment
        const comment = await this.client.updateIssueComment(
          typedArgs.workspaceSlug as string,
          typedArgs.repoSlug as string,
          typedArgs.issueId as number,
          typedArgs.commentId as number,
          typedArgs.content as string
        );

        return comment;
      },
      {
        toolName: 'manage_issue_comments',
        operationName: 'update_comment',
        args,
      }
    );
  }

  /**
   * Handler for deleting a comment.
   *
   * @param args - Tool arguments (must include commentId)
   * @returns Deletion confirmation
   */
  private async handleDeleteComment(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageIssueCommentsArgsSchema,
          args,
          'manage_issue_comments.delete'
        );

        const typedArgs = args as Record<string, string | number>;

        // Delete comment
        await this.client.deleteIssueComment(
          typedArgs.workspaceSlug as string,
          typedArgs.repoSlug as string,
          typedArgs.issueId as number,
          typedArgs.commentId as number
        );

        return {
          status: 'deleted',
          commentId: typedArgs.commentId,
          message: `Comment ${typedArgs.commentId} deleted successfully`,
        };
      },
      {
        toolName: 'manage_issue_comments',
        operationName: 'delete_comment',
        args,
      }
    );
  }
}

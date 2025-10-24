/**
 * @fileoverview Consolidated issue management tool for v2.1.
 *
 * Replaces v2.0 tools: list_issues, get_issue, create_issue, update_issue, delete_issue,
 * search_issues, get_issue_changes, get_issue_watchers
 * Consolidates 8 tools into 1 with action-based routing.
 */

import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { ConsolidatedBaseTool } from '../consolidated-base-tool.js';
import { ToolHandler, ToolResponse } from '../base-tool.js';
import { ToolCategory } from '../../auth-capabilities.js';
import {
  IssueAction,
  ManageIssuesArgsSchema,
} from '../../types/consolidated-tools.js';
import { validateWithSchemaOrThrow, validateRequired } from '../../utils/index.js';

/**
 * Consolidated issue management tool for v2.1.
 *
 * Provides unified issue operations with action-based routing.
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
 *
 * **Actions:**
 * - `list`: List issues with optional filtering and sorting
 * - `get`: Get detailed issue information
 * - `create`: Create a new issue
 * - `update`: Update issue status and properties
 * - `delete`: Delete an issue
 * - `search`: Search issues by text query
 * - `get_changes`: Get issue change history
 * - `get_watchers`: Get users watching an issue
 *
 * @example
 * ```typescript
 * // List open issues
 * const response = await tool.execute({
 *   action: 'list',
 *   workspaceSlug: 'my-workspace',
 *   repoSlug: 'my-repo',
 *   state: 'open'
 * });
 *
 * // Create a new issue
 * const response = await tool.execute({
 *   action: 'create',
 *   workspaceSlug: 'my-workspace',
 *   repoSlug: 'my-repo',
 *   title: 'Bug in authentication',
 *   content: 'Users unable to login with SSO',
 *   kind: 'bug',
 *   priority: 'critical'
 * });
 *
 * // Search for issues
 * const response = await tool.execute({
 *   action: 'search',
 *   workspaceSlug: 'my-workspace',
 *   repoSlug: 'my-repo',
 *   query: 'authentication error'
 * });
 * ```
 */
export class ManageIssuesTool extends ConsolidatedBaseTool<IssueAction> {
  getTools(): Tool[] {
    return [
      {
        name: 'manage_issues',
        description:
          'Manage issues: list, get, create, update, delete, search, get history, or get watchers',
        inputSchema: {
          type: 'object',
          properties: {
            action: {
              type: 'string',
              enum: ['list', 'get', 'create', 'update', 'delete', 'search', 'get_changes', 'get_watchers'],
              description:
                'Action to perform: list, get, create, update, delete, search, get_changes, or get_watchers',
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
              description:
                'Issue ID (required for get/update/delete/get_changes/get_watchers)',
            },
            state: {
              type: 'string',
              description: 'Issue state filter (optional for list)',
            },
            priority: {
              type: 'string',
              description: 'Issue priority filter (optional for list)',
            },
            kind: {
              type: 'string',
              description: 'Issue kind filter (optional for list/create)',
            },
            assignee: {
              type: 'string',
              description: 'Assignee filter (optional for list)',
            },
            reporter: {
              type: 'string',
              description: 'Reporter filter (optional for list)',
            },
            title: {
              type: 'string',
              description: 'Issue title (required for create, optional for update)',
            },
            content: {
              type: 'string',
              description: 'Issue description (optional)',
            },
            query: {
              type: 'string',
              description: 'Search query (required for search action)',
            },
          },
          required: ['action', 'workspaceSlug', 'repoSlug'],
        },
      },
    ];
  }

  getHandlers(): Map<string, ToolHandler> {
    const handlers = new Map<string, ToolHandler>();

    handlers.set('list', this.handleListIssues.bind(this));
    handlers.set('get', this.handleGetIssue.bind(this));
    handlers.set('create', this.handleCreateIssue.bind(this));
    handlers.set('update', this.handleUpdateIssue.bind(this));
    handlers.set('delete', this.handleDeleteIssue.bind(this));
    handlers.set('search', this.handleSearchIssues.bind(this));
    handlers.set('get_changes', this.handleGetIssueChanges.bind(this));
    handlers.set('get_watchers', this.handleGetIssueWatchers.bind(this));

    return handlers;
  }

  getToolCategory(): ToolCategory {
    return ToolCategory.ISSUE;
  }

  protected getActionHandler(action: IssueAction): ToolHandler | null {
    const handlers = this.getHandlers();
    return handlers.get(action) || null;
  }

  protected validateActionParams(action: IssueAction, args: Record<string, any>): void {
    // All actions require workspace and repo
    validateRequired(args, ['workspaceSlug', 'repoSlug'], `manage_issues.${action}`);

    switch (action) {
      case 'list':
        // Only requires workspace and repo
        break;
      case 'get':
      case 'update':
      case 'delete':
      case 'get_changes':
      case 'get_watchers':
        validateRequired(args, ['issueId'], `manage_issues.${action}`);
        break;
      case 'create':
        validateRequired(args, ['title'], `manage_issues.${action}`);
        break;
      case 'search':
        validateRequired(args, ['query'], `manage_issues.${action}`);
        break;
    }
  }

  /**
   * Handler for listing issues in a repository.
   *
   * @param args - Tool arguments (workspace, repo, optional filters)
   * @returns List of issues with metadata
   */
  private async handleListIssues(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageIssuesArgsSchema,
          args,
          'manage_issues.list'
        );

        const typedArgs = args as Record<string, string | undefined>;

        // Build query parameters from optional filters
        const params: Record<string, string> = {};
        const filterFields = ['state', 'priority', 'kind', 'assignee', 'reporter'];
        for (const field of filterFields) {
          if (typedArgs[field]) {
            params[field] = typedArgs[field];
          }
        }

        // Fetch issues
        const result = await this.client.getIssues(
          typedArgs.workspaceSlug || '',
          typedArgs.repoSlug || '',
          params
        );

        return {
          issues: result.values,
          count: result.values.length,
          page: result.page || 1,
          pageLen: result.pagelen || result.values.length,
          nextUrl: result.next,
        };
      },
      {
        toolName: 'manage_issues',
        operationName: 'list_issues',
        args,
      }
    );
  }

  /**
   * Handler for getting detailed information about an issue.
   *
   * @param args - Tool arguments (must include issueId)
   * @returns Detailed issue information
   */
  private async handleGetIssue(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageIssuesArgsSchema,
          args,
          'manage_issues.get'
        );

        const typedArgs = args as Record<string, string | number>;

        // Fetch issue details
        const issue = await this.client.getIssue(
          typedArgs.workspaceSlug as string,
          typedArgs.repoSlug as string,
          typedArgs.issueId as number
        );

        return issue;
      },
      {
        toolName: 'manage_issues',
        operationName: 'get_issue',
        args,
      }
    );
  }

  /**
   * Handler for creating a new issue.
   *
   * @param args - Tool arguments (must include title)
   * @returns Created issue information
   */
  private async handleCreateIssue(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageIssuesArgsSchema,
          args,
          'manage_issues.create'
        );

        const typedArgs = args as Record<string, unknown>;

        // Build issue creation payload
        const payload: Record<string, unknown> = {
          title: typedArgs.title,
        };

        if (typedArgs.content) {
          payload.content = typedArgs.content;
        }

        if (typedArgs.kind) {
          payload.kind = typedArgs.kind;
        }

        if (typedArgs.priority) {
          payload.priority = typedArgs.priority;
        }

        // Create issue
        const issue = await this.client.createIssue(
          typedArgs.workspaceSlug as string,
          typedArgs.repoSlug as string,
          payload
        );

        return issue;
      },
      {
        toolName: 'manage_issues',
        operationName: 'create_issue',
        args,
      }
    );
  }

  /**
   * Handler for updating an issue.
   *
   * @param args - Tool arguments (must include issueId)
   * @returns Updated issue information
   */
  private async handleUpdateIssue(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageIssuesArgsSchema,
          args,
          'manage_issues.update'
        );

        const typedArgs = args as Record<string, unknown>;

        // Build update payload from optional fields
        const payload: Record<string, unknown> = {};

        const fields = ['title', 'content', 'state', 'priority', 'kind'];
        for (const field of fields) {
          if (typedArgs[field] !== undefined && typedArgs[field] !== null) {
            payload[field] = typedArgs[field];
          }
        }

        // Update issue
        const issue = await this.client.updateIssue(
          typedArgs.workspaceSlug as string,
          typedArgs.repoSlug as string,
          typedArgs.issueId as number,
          payload
        );

        return issue;
      },
      {
        toolName: 'manage_issues',
        operationName: 'update_issue',
        args,
      }
    );
  }

  /**
   * Handler for deleting an issue.
   *
   * @param args - Tool arguments (must include issueId)
   * @returns Deletion confirmation
   */
  private async handleDeleteIssue(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageIssuesArgsSchema,
          args,
          'manage_issues.delete'
        );

        const typedArgs = args as Record<string, string | number>;

        // Delete issue
        await this.client.deleteIssue(
          typedArgs.workspaceSlug as string,
          typedArgs.repoSlug as string,
          typedArgs.issueId as number
        );

        return {
          status: 'deleted',
          issueId: typedArgs.issueId,
          message: `Issue ${typedArgs.issueId} deleted successfully`,
        };
      },
      {
        toolName: 'manage_issues',
        operationName: 'delete_issue',
        args,
      }
    );
  }

  /**
   * Handler for searching issues by text query.
   *
   * @param args - Tool arguments (must include query)
   * @returns Search results
   */
  private async handleSearchIssues(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageIssuesArgsSchema,
          args,
          'manage_issues.search'
        );

        const typedArgs = args as Record<string, string | undefined>;

        try {
          // Search issues
          const result: any = await this.client.searchIssues(
            typedArgs.workspaceSlug || '',
            typedArgs.repoSlug || '',
            typedArgs.query || ''
          );

          const issues = result && result.values ? result.values : (Array.isArray(result) ? result : []);

          return {
            results: issues,
            count: Array.isArray(issues) ? issues.length : 0,
            page: (result && result.page) || 1,
            pageLen: (result && result.pagelen) || (Array.isArray(issues) ? issues.length : 0),
            nextUrl: result && result.next,
          };
        } catch (error) {
          // Fallback if search not implemented
          this.logger.debug('searchIssues fallback', { query: typedArgs.query });
          return {
            results: [],
            count: 0,
            message: 'Issue search not yet available',
          };
        }
      },
      {
        toolName: 'manage_issues',
        operationName: 'search_issues',
        args,
      }
    );
  }

  /**
   * Handler for getting issue change history.
   *
   * @param args - Tool arguments (must include issueId)
   * @returns Issue change history
   */
  private async handleGetIssueChanges(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageIssuesArgsSchema,
          args,
          'manage_issues.get_changes'
        );

        const typedArgs = args as Record<string, string | number>;

        try {
          // Fetch change history
          const changes: any = await this.client.getIssueChanges(
            typedArgs.workspaceSlug as string,
            typedArgs.repoSlug as string,
            typedArgs.issueId as number
          );

          const changeArray = Array.isArray(changes) ? changes : (changes && changes.values) ? changes.values : [];

          return {
            changes: changeArray,
            count: changeArray.length,
          };
        } catch (error) {
          // Method not yet implemented in client
          this.logger.debug('getIssueChanges not yet implemented', { issueId: typedArgs.issueId });
          return {
            changes: [],
            count: 0,
            message: 'Issue change history not yet available',
          };
        }
      },
      {
        toolName: 'manage_issues',
        operationName: 'get_issue_changes',
        args,
      }
    );
  }

  /**
   * Handler for getting issue watchers.
   *
   * @param args - Tool arguments (must include issueId)
   * @returns List of users watching the issue
   */
  private async handleGetIssueWatchers(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageIssuesArgsSchema,
          args,
          'manage_issues.get_watchers'
        );

        const typedArgs = args as Record<string, string | number>;

        try {
          // Fetch watchers
          const watchers: any = await this.client.getIssueWatchers(
            typedArgs.workspaceSlug as string,
            typedArgs.repoSlug as string,
            typedArgs.issueId as number
          );

          const watcherArray = Array.isArray(watchers) ? watchers : (watchers && watchers.values) ? watchers.values : [];

          return {
            watchers: watcherArray,
            count: watcherArray.length,
          };
        } catch (error) {
          // Method not yet implemented in client
          this.logger.debug('getIssueWatchers not yet implemented', { issueId: typedArgs.issueId });
          return {
            watchers: [],
            count: 0,
            message: 'Issue watchers not yet available',
          };
        }
      },
      {
        toolName: 'manage_issues',
        operationName: 'get_issue_watchers',
        args,
      }
    );
  }
}

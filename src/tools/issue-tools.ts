/**
 * @fileoverview Consolidated issue management tool for v2.1.
 *
 * Replaces v2.0 tools: list_issues, get_issue, create_issue, update_issue, delete_issue,
 * search_issues, get_issue_changes, get_issue_watchers, list_comments, get_comment,
 * add_comment, update_comment, delete_comment, list_components, get_component,
 * list_milestones, get_milestone, list_versions, get_version
 * Consolidates 19 tools into 1 with action-based routing.
 */

import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { ConsolidatedBaseTool } from './consolidated-base-tool.js';
import { ToolHandler, ToolResponse } from './base-tool.js';
import { ToolCategory } from '../auth-capabilities.js';
import {
  IssueAction,
  ManageIssuesArgsSchema,
} from '../types/consolidated-tools.js';
import { validateWithSchemaOrThrow, validateRequired } from '../utils/index.js';

/**
 * Consolidated issue management tool for v2.1.
 *
 * Provides unified issue operations with action-based routing.
 *
 * **Replaces v2.0 tools:**
 * - list_issues, get_issue, create_issue, update_issue, delete_issue
 * - search_issues, get_issue_changes, get_issue_watchers
 * - list_comments, get_comment, add_comment, update_comment, delete_comment
 * - list_components, get_component, list_milestones, get_milestone
 * - list_versions, get_version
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
 * - `list_comments`: List comments for an issue
 * - `get_comment`: Get a specific comment
 * - `add_comment`: Add a comment to an issue
 * - `update_comment`: Update an existing comment
 * - `delete_comment`: Delete a comment
 * - `list_components`: List repository components
 * - `get_component`: Get component details
 * - `list_milestones`: List repository milestones
 * - `get_milestone`: Get milestone details
 * - `list_versions`: List repository versions
 * - `get_version`: Get version details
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
          'Manage issues, comments, and metadata: list, get, create, update, delete, search, get history, watchers, comments, components, milestones, and versions',
        inputSchema: {
          type: 'object',
          properties: {
            action: {
              type: 'string',
              enum: [
                'list', 'get', 'create', 'update', 'delete', 'search', 'get_changes', 'get_watchers',
                'list_comments', 'get_comment', 'add_comment', 'update_comment', 'delete_comment',
                'list_components', 'get_component', 'list_milestones', 'get_milestone',
                'list_versions', 'get_version'
              ],
              description:
                'Action to perform: issue operations (list, get, create, update, delete, search, get_changes, get_watchers), comment operations (list_comments, get_comment, add_comment, update_comment, delete_comment), or metadata operations (list_components, get_component, list_milestones, get_milestone, list_versions, get_version)',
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
                'Issue ID (required for get/update/delete/get_changes/get_watchers/list_comments/add_comment)',
            },
            commentId: {
              type: 'number',
              description:
                'Comment ID (required for get_comment/update_comment/delete_comment)',
            },
            componentId: {
              type: 'number',
              description:
                'Component ID (required for get_component)',
            },
            milestoneId: {
              type: 'number',
              description:
                'Milestone ID (required for get_milestone)',
            },
            versionId: {
              type: 'number',
              description:
                'Version ID (required for get_version)',
            },
            state: {
              type: 'string',
              description: 'Issue state filter (optional for list), milestone state filter (optional for list_milestones)',
            },
            released: {
              type: 'boolean',
              description: 'Version release status filter (optional for list_versions)',
            },
            limit: {
              type: 'number',
              description: 'Maximum number of results to return (optional for list_comments)',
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
              description: 'Issue description (optional for create/update), comment content (required for add_comment/update_comment)',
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

  getToolCategory(): ToolCategory {
    return ToolCategory.ISSUE;
  }

  protected getActionHandler(action: IssueAction): ToolHandler | null {
    const actionHandlers: Record<IssueAction, ToolHandler> = {
      // Issue operations
      'list': this.handleListIssues.bind(this),
      'get': this.handleGetIssue.bind(this),
      'create': this.handleCreateIssue.bind(this),
      'update': this.handleUpdateIssue.bind(this),
      'delete': this.handleDeleteIssue.bind(this),
      'search': this.handleSearchIssues.bind(this),
      'get_changes': this.handleGetIssueChanges.bind(this),
      'get_watchers': this.handleGetIssueWatchers.bind(this),

      // Comment operations
      'list_comments': this.handleListComments.bind(this),
      'get_comment': this.handleGetComment.bind(this),
      'add_comment': this.handleAddComment.bind(this),
      'update_comment': this.handleUpdateComment.bind(this),
      'delete_comment': this.handleDeleteComment.bind(this),

      // Metadata operations
      'list_components': this.handleListComponents.bind(this),
      'get_component': this.handleGetComponent.bind(this),
      'list_milestones': this.handleListMilestones.bind(this),
      'get_milestone': this.handleGetMilestone.bind(this),
      'list_versions': this.handleListVersions.bind(this),
      'get_version': this.handleGetVersion.bind(this),
    };
    return actionHandlers[action] || null;
  }

  protected validateActionParams(action: IssueAction, args: Record<string, any>): void {
    // All actions require workspace and repo
    validateRequired(args, ['workspaceSlug', 'repoSlug'], `manage_issues.${action}`);

    switch (action) {
      case 'list':
      case 'list_components':
      case 'list_milestones':
      case 'list_versions':
        // Only requires workspace and repo
        break;
      case 'get':
      case 'update':
      case 'delete':
      case 'get_changes':
      case 'get_watchers':
      case 'list_comments':
      case 'add_comment':
        validateRequired(args, ['issueId'], `manage_issues.${action}`);
        break;
      case 'get_comment':
      case 'update_comment':
      case 'delete_comment':
        validateRequired(args, ['issueId', 'commentId'], `manage_issues.${action}`);
        break;
      case 'get_component':
        validateRequired(args, ['componentId'], `manage_issues.${action}`);
        break;
      case 'get_milestone':
        validateRequired(args, ['milestoneId'], `manage_issues.${action}`);
        break;
      case 'get_version':
        validateRequired(args, ['versionId'], `manage_issues.${action}`);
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
          // Bitbucket API requires content to be an object with raw and markup properties
          payload.content = {
            raw: typedArgs.content as string,
            markup: 'markdown'
          };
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

        const fields = ['title', 'state', 'priority', 'kind'];
        for (const field of fields) {
          if (typedArgs[field] !== undefined && typedArgs[field] !== null) {
            payload[field] = typedArgs[field];
          }
        }

        // Special handling for content field - Bitbucket API requires object format
        if (typedArgs.content !== undefined && typedArgs.content !== null) {
          payload.content = {
            raw: typedArgs.content as string,
            markup: 'markdown'
          };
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

  /**
   * Handler for listing comments for an issue.
   *
   * @param args - Tool arguments (must include issueId)
   * @returns List of comments
   */
  private async handleListComments(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageIssuesArgsSchema,
          args,
          'manage_issues.list_comments'
        );

        const typedArgs = args as Record<string, string | number | undefined>;

        // Build query parameters
        const params: Record<string, string | number> = {};
        if (typedArgs.limit) {
          params.limit = typedArgs.limit as number;
        }

        // Fetch comments
        const result = await this.client.getIssueComments(
          typedArgs.workspaceSlug as string,
          typedArgs.repoSlug as string,
          typedArgs.issueId as number,
          params
        );

        const comments = result && result.values ? result.values : (Array.isArray(result) ? result : []);

        return {
          comments,
          count: Array.isArray(comments) ? comments.length : 0,
          page: (result && result.page) || 1,
          pageLen: (result && result.pagelen) || (Array.isArray(comments) ? comments.length : 0),
          nextUrl: result && result.next,
        };
      },
      {
        toolName: 'manage_issues',
        operationName: 'list_comments',
        args,
      }
    );
  }

  /**
   * Handler for getting a specific comment.
   *
   * @param args - Tool arguments (must include issueId and commentId)
   * @returns Comment details
   */
  private async handleGetComment(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageIssuesArgsSchema,
          args,
          'manage_issues.get_comment'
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
        toolName: 'manage_issues',
        operationName: 'get_comment',
        args,
      }
    );
  }

  /**
   * Handler for adding a comment to an issue.
   *
   * @param args - Tool arguments (must include issueId and content)
   * @returns Created comment
   */
  private async handleAddComment(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageIssuesArgsSchema,
          args,
          'manage_issues.add_comment'
        );

        const typedArgs = args as Record<string, string | number>;

        // Validate content is provided
        validateRequired(args, ['content'], 'manage_issues.add_comment');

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
        toolName: 'manage_issues',
        operationName: 'add_comment',
        args,
      }
    );
  }

  /**
   * Handler for updating a comment.
   *
   * @param args - Tool arguments (must include issueId, commentId, and content)
   * @returns Updated comment
   */
  private async handleUpdateComment(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageIssuesArgsSchema,
          args,
          'manage_issues.update_comment'
        );

        const typedArgs = args as Record<string, string | number>;

        // Validate content is provided
        validateRequired(args, ['content'], 'manage_issues.update_comment');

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
        toolName: 'manage_issues',
        operationName: 'update_comment',
        args,
      }
    );
  }

  /**
   * Handler for deleting a comment.
   *
   * @param args - Tool arguments (must include issueId and commentId)
   * @returns Deletion confirmation
   */
  private async handleDeleteComment(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageIssuesArgsSchema,
          args,
          'manage_issues.delete_comment'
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
        toolName: 'manage_issues',
        operationName: 'delete_comment',
        args,
      }
    );
  }

  /**
   * Handler for listing repository components.
   *
   * @param args - Tool arguments (workspace and repo)
   * @returns List of components
   */
  private async handleListComponents(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageIssuesArgsSchema,
          args,
          'manage_issues.list_components'
        );

        const typedArgs = args as Record<string, string>;

        // Fetch components
        const result = await this.client.getComponents(
          typedArgs.workspaceSlug,
          typedArgs.repoSlug
        );

        const components = result && result.values ? result.values : (Array.isArray(result) ? result : []);

        return {
          components,
          count: Array.isArray(components) ? components.length : 0,
        };
      },
      {
        toolName: 'manage_issues',
        operationName: 'list_components',
        args,
      }
    );
  }

  /**
   * Handler for getting a specific component.
   *
   * @param args - Tool arguments (must include componentId)
   * @returns Component details
   */
  private async handleGetComponent(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageIssuesArgsSchema,
          args,
          'manage_issues.get_component'
        );

        const typedArgs = args as Record<string, string | number>;

        // Fetch component
        const component = await this.client.getComponent(
          typedArgs.workspaceSlug as string,
          typedArgs.repoSlug as string,
          typedArgs.componentId as number
        );

        return component;
      },
      {
        toolName: 'manage_issues',
        operationName: 'get_component',
        args,
      }
    );
  }

  /**
   * Handler for listing repository milestones.
   *
   * @param args - Tool arguments (workspace and repo, optional state filter)
   * @returns List of milestones
   */
  private async handleListMilestones(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageIssuesArgsSchema,
          args,
          'manage_issues.list_milestones'
        );

        const typedArgs = args as Record<string, string | undefined>;

        // Build query parameters
        const params: Record<string, string> = {};
        if (typedArgs.state) {
          params.state = typedArgs.state;
        }

        // Fetch milestones
        const result = await this.client.getMilestones(
          typedArgs.workspaceSlug || '',
          typedArgs.repoSlug || '',
          params
        );

        const milestones = result && result.values ? result.values : (Array.isArray(result) ? result : []);

        return {
          milestones,
          count: Array.isArray(milestones) ? milestones.length : 0,
        };
      },
      {
        toolName: 'manage_issues',
        operationName: 'list_milestones',
        args,
      }
    );
  }

  /**
   * Handler for getting a specific milestone.
   *
   * @param args - Tool arguments (must include milestoneId)
   * @returns Milestone details
   */
  private async handleGetMilestone(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageIssuesArgsSchema,
          args,
          'manage_issues.get_milestone'
        );

        const typedArgs = args as Record<string, string | number>;

        // Fetch milestone
        const milestone = await this.client.getMilestone(
          typedArgs.workspaceSlug as string,
          typedArgs.repoSlug as string,
          typedArgs.milestoneId as number
        );

        return milestone;
      },
      {
        toolName: 'manage_issues',
        operationName: 'get_milestone',
        args,
      }
    );
  }

  /**
   * Handler for listing repository versions.
   *
   * @param args - Tool arguments (workspace and repo, optional released filter)
   * @returns List of versions
   */
  private async handleListVersions(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageIssuesArgsSchema,
          args,
          'manage_issues.list_versions'
        );

        const typedArgs = args as Record<string, string | boolean | undefined>;

        // Build query parameters
        const params: Record<string, string | boolean> = {};
        if (typedArgs.released !== undefined) {
          params.released = typedArgs.released as boolean;
        }

        // Fetch versions
        const result = await this.client.getVersions(
          typedArgs.workspaceSlug as string || '',
          typedArgs.repoSlug as string || '',
          params
        );

        const versions = result && result.values ? result.values : (Array.isArray(result) ? result : []);

        return {
          versions,
          count: Array.isArray(versions) ? versions.length : 0,
        };
      },
      {
        toolName: 'manage_issues',
        operationName: 'list_versions',
        args,
      }
    );
  }

  /**
   * Handler for getting a specific version.
   *
   * @param args - Tool arguments (must include versionId)
   * @returns Version details
   */
  private async handleGetVersion(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageIssuesArgsSchema,
          args,
          'manage_issues.get_version'
        );

        const typedArgs = args as Record<string, string | number>;

        // Fetch version
        const version = await this.client.getVersion(
          typedArgs.workspaceSlug as string,
          typedArgs.repoSlug as string,
          typedArgs.versionId as number
        );

        return version;
      },
      {
        toolName: 'manage_issues',
        operationName: 'get_version',
        args,
      }
    );
  }
}

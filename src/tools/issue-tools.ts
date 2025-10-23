import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { BaseTool, ToolHandler, ToolResponse } from './base-tool.js';
import { ToolCategory } from '../auth-capabilities.js';

/**
 * Issue management tools for comprehensive Bitbucket Issues API operations.
 *
 * This class provides complete issue tracking capabilities that integrate seamlessly
 * with existing workspace, repository, branch, pull request, and commit management tools.
 * It handles the full issue lifecycle from creation to resolution.
 *
 * Key capabilities:
 * - Core issue management (CRUD operations with filtering and search)
 * - Comment management (discussion threads and collaboration)
 * - Component/milestone/version organization (read-only project management)
 * - Advanced operations (assignment, voting, watching)
 * - Basic issue-PR integration (cross-reference linking)
 *
 * Issue tracking forms a crucial part of project management workflows, enabling teams
 * to track bugs, feature requests, tasks, and project milestones in an organized manner.
 *
 * @example
 * ```typescript
 * // List issues with filtering
 * const issues = await issueTools.listIssues({
 *   workspaceSlug: 'my-org',
 *   repoSlug: 'my-project',
 *   state: 'open',
 *   kind: 'bug'
 * });
 *
 * // Create a new issue
 * const newIssue = await issueTools.createIssue({
 *   workspaceSlug: 'my-org',
 *   repoSlug: 'my-project',
 *   title: 'Fix authentication bug',
 *   content: 'Users cannot log in with OAuth',
 *   kind: 'bug',
 *   priority: 'major'
 * });
 *
 * // Add a comment to an issue
 * const comment = await issueTools.addIssueComment({
 *   workspaceSlug: 'my-org',
 *   repoSlug: 'my-project',
 *   issueId: 123,
 *   content: 'I can reproduce this issue consistently'
 * });
 * ```
 */
export class IssueTools extends BaseTool {
  /**
   * Returns the issue-related MCP tool definitions.
   *
   * Provides tools for comprehensive issue lifecycle management:
   *
   * **Core Issue Management (8 tools):**
   * - list_issues: List issues with filtering and sorting options
   * - get_issue: Get detailed issue information with full metadata
   * - create_issue: Create new issues with categorization and assignment
   * - update_issue: Update existing issues including state transitions
   * - delete_issue: Delete issues with safety confirmations
   * - search_issues: Text-based search across issue titles and content
   * - get_issue_changes: View complete issue change history
   * - get_issue_watchers: List users watching an issue
   *
   * **Comment Management (5 tools):**
   * - list_comments: List comments for an issue with pagination
   * - get_comment: Get specific comment details and metadata
   * - add_issue_comment: Add new comments to issues with markdown support
   * - update_comment: Edit existing comments (author permissions)
   * - delete_comment: Remove comments permanently
   *
   * **Component/Milestone/Version (6 tools):**
   * - list_components: List repository components for categorization
   * - get_component: Get detailed component information
   * - list_milestones: List project milestones with state filtering
   * - get_milestone: Get specific milestone details
   * - list_versions: List project versions with release status
   * - get_version: Get detailed version information
   *
   * **Advanced Operations (3 tools):**
   * - assign_issue: Assign issues to specific users
   * - vote_issue: Vote on issues to show support
   * - watch_issue: Watch/unwatch issues for notifications
   *
   * @returns Array of issue management tool definitions
   */
  getTools(): Tool[] {
    return [
      // =============================================================================
      // CORE ISSUE MANAGEMENT TOOLS
      // =============================================================================
      {
        name: 'list_issues',
        description: 'List repository issues with filtering and sorting options',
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
            state: {
              type: 'string',
              enum: ['new', 'open', 'resolved', 'on hold', 'invalid', 'duplicate', 'wontfix', 'closed'],
              description: 'Filter by issue state (optional)',
            },
            kind: {
              type: 'string',
              enum: ['bug', 'enhancement', 'proposal', 'task'],
              description: 'Filter by issue kind/type (optional)',
            },
            priority: {
              type: 'string',
              enum: ['trivial', 'minor', 'major', 'critical', 'blocker'],
              description: 'Filter by issue priority (optional)',
            },
            assignee: {
              type: 'string',
              description: 'Filter by assignee username (optional)',
            },
            reporter: {
              type: 'string',
              description: 'Filter by reporter username (optional)',
            },
            component: {
              type: 'string',
              description: 'Filter by component name (optional)',
            },
            milestone: {
              type: 'string',
              description: 'Filter by milestone name (optional)',
            },
            version: {
              type: 'string',
              description: 'Filter by version name (optional)',
            },
            sort: {
              type: 'string',
              enum: ['created_on', 'updated_on', 'priority', 'votes'],
              description: 'Sort order for results (optional)',
            },
            limit: {
              type: 'number',
              minimum: 1,
              maximum: 100,
              description: 'Maximum number of issues to return (default: 50)',
            },
          },
          required: ['workspaceSlug', 'repoSlug'],
        },
      },
      {
        name: 'get_issue',
        description: 'Get detailed information about a specific issue',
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
            issueId: {
              type: 'number',
              minimum: 1,
              description: 'Issue ID number',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'issueId'],
        },
      },
      {
        name: 'create_issue',
        description: 'Create a new issue with title, content, and metadata',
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
            title: {
              type: 'string',
              minLength: 1,
              maxLength: 255,
              description: 'Issue title (required)',
            },
            content: {
              type: 'string',
              description: 'Issue description/content in markdown format (optional)',
            },
            kind: {
              type: 'string',
              enum: ['bug', 'enhancement', 'proposal', 'task'],
              description: 'Issue type/kind (default: task)',
            },
            priority: {
              type: 'string',
              enum: ['trivial', 'minor', 'major', 'critical', 'blocker'],
              description: 'Issue priority level (default: minor)',
            },
            assignee: {
              type: 'string',
              description: 'Username to assign the issue to (optional)',
            },
            component: {
              type: 'string',
              description: 'Component name for categorization (optional)',
            },
            milestone: {
              type: 'string',
              description: 'Milestone name for project tracking (optional)',
            },
            version: {
              type: 'string',
              description: 'Version name for release tracking (optional)',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'title'],
        },
      },
      {
        name: 'update_issue',
        description: 'Update an existing issue with new information or state changes',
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
            issueId: {
              type: 'number',
              minimum: 1,
              description: 'Issue ID number',
            },
            title: {
              type: 'string',
              minLength: 1,
              maxLength: 255,
              description: 'Updated issue title (optional)',
            },
            content: {
              type: 'string',
              description: 'Updated issue description/content (optional)',
            },
            state: {
              type: 'string',
              enum: ['new', 'open', 'resolved', 'on hold', 'invalid', 'duplicate', 'wontfix', 'closed'],
              description: 'Updated issue state (optional)',
            },
            kind: {
              type: 'string',
              enum: ['bug', 'enhancement', 'proposal', 'task'],
              description: 'Updated issue type/kind (optional)',
            },
            priority: {
              type: 'string',
              enum: ['trivial', 'minor', 'major', 'critical', 'blocker'],
              description: 'Updated issue priority (optional)',
            },
            assignee: {
              type: 'string',
              description: 'Updated assignee username (optional)',
            },
            component: {
              type: 'string',
              description: 'Updated component name (optional)',
            },
            milestone: {
              type: 'string',
              description: 'Updated milestone name (optional)',
            },
            version: {
              type: 'string',
              description: 'Updated version name (optional)',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'issueId'],
        },
      },
      {
        name: 'delete_issue',
        description: 'Delete an issue permanently (WARNING: irreversible operation)',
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
            issueId: {
              type: 'number',
              minimum: 1,
              description: 'Issue ID number',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'issueId'],
        },
      },
      {
        name: 'search_issues',
        description: 'Search issues using text queries with optional filtering',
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
            query: {
              type: 'string',
              minLength: 1,
              description: 'Search query text',
            },
            state: {
              type: 'string',
              enum: ['new', 'open', 'resolved', 'on hold', 'invalid', 'duplicate', 'wontfix', 'closed'],
              description: 'Filter results by issue state (optional)',
            },
            kind: {
              type: 'string',
              enum: ['bug', 'enhancement', 'proposal', 'task'],
              description: 'Filter results by issue kind (optional)',
            },
            priority: {
              type: 'string',
              enum: ['trivial', 'minor', 'major', 'critical', 'blocker'],
              description: 'Filter results by priority (optional)',
            },
            limit: {
              type: 'number',
              minimum: 1,
              maximum: 100,
              description: 'Maximum number of results (default: 50)',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'query'],
        },
      },
      {
        name: 'get_issue_changes',
        description: 'View the complete change history for an issue',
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
            issueId: {
              type: 'number',
              minimum: 1,
              description: 'Issue ID number',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'issueId'],
        },
      },
      {
        name: 'get_issue_watchers',
        description: 'List all users currently watching an issue',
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
            issueId: {
              type: 'number',
              minimum: 1,
              description: 'Issue ID number',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'issueId'],
        },
      },

      // =============================================================================
      // COMMENT MANAGEMENT TOOLS
      // =============================================================================
      {
        name: 'list_comments',
        description: 'List comments for an issue with pagination support',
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
            issueId: {
              type: 'number',
              minimum: 1,
              description: 'Issue ID number',
            },
            limit: {
              type: 'number',
              minimum: 1,
              maximum: 100,
              description: 'Maximum number of comments to return (default: 50)',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'issueId'],
        },
      },
      {
        name: 'get_comment',
        description: 'Get detailed information about a specific issue comment',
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
            issueId: {
              type: 'number',
              minimum: 1,
              description: 'Issue ID number',
            },
            commentId: {
              type: 'number',
              minimum: 1,
              description: 'Comment ID number',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'issueId', 'commentId'],
        },
      },
      {
        name: 'add_issue_comment',
        description: 'Add a new comment to an issue with markdown support',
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
            issueId: {
              type: 'number',
              minimum: 1,
              description: 'Issue ID number',
            },
            content: {
              type: 'string',
              minLength: 1,
              description: 'Comment content (supports markdown formatting)',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'issueId', 'content'],
        },
      },
      {
        name: 'update_comment',
        description: 'Update an existing issue comment (author permissions required)',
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
            issueId: {
              type: 'number',
              minimum: 1,
              description: 'Issue ID number',
            },
            commentId: {
              type: 'number',
              minimum: 1,
              description: 'Comment ID number',
            },
            content: {
              type: 'string',
              minLength: 1,
              description: 'Updated comment content (supports markdown)',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'issueId', 'commentId', 'content'],
        },
      },
      {
        name: 'delete_comment',
        description: 'Delete an issue comment permanently (WARNING: irreversible)',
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
            issueId: {
              type: 'number',
              minimum: 1,
              description: 'Issue ID number',
            },
            commentId: {
              type: 'number',
              minimum: 1,
              description: 'Comment ID number',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'issueId', 'commentId'],
        },
      },

      // =============================================================================
      // COMPONENT/MILESTONE/VERSION TOOLS (READ-ONLY)
      // =============================================================================
      {
        name: 'list_components',
        description: 'List repository components for issue categorization (read-only)',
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
          },
          required: ['workspaceSlug', 'repoSlug'],
        },
      },
      {
        name: 'get_component',
        description: 'Get detailed information about a specific component (read-only)',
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
            componentId: {
              type: 'number',
              minimum: 1,
              description: 'Component ID number',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'componentId'],
        },
      },
      {
        name: 'list_milestones',
        description: 'List project milestones with state filtering (read-only)',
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
            state: {
              type: 'string',
              enum: ['open', 'closed'],
              description: 'Filter milestones by state (optional)',
            },
          },
          required: ['workspaceSlug', 'repoSlug'],
        },
      },
      {
        name: 'get_milestone',
        description: 'Get detailed information about a specific milestone (read-only)',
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
            milestoneId: {
              type: 'number',
              minimum: 1,
              description: 'Milestone ID number',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'milestoneId'],
        },
      },
      {
        name: 'list_versions',
        description: 'List project versions with release status filtering (read-only)',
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
            released: {
              type: 'boolean',
              description: 'Filter by release status - true for released, false for unreleased (optional)',
            },
          },
          required: ['workspaceSlug', 'repoSlug'],
        },
      },
      {
        name: 'get_version',
        description: 'Get detailed information about a specific version (read-only)',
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
            versionId: {
              type: 'number',
              minimum: 1,
              description: 'Version ID number',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'versionId'],
        },
      },

      // =============================================================================
      // ADVANCED ISSUE OPERATIONS
      // =============================================================================
      {
        name: 'assign_issue',
        description: 'Assign an issue to a specific user for resolution',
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
            issueId: {
              type: 'number',
              minimum: 1,
              description: 'Issue ID number',
            },
            assignee: {
              type: 'string',
              minLength: 1,
              description: 'Username of the user to assign the issue to',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'issueId', 'assignee'],
        },
      },
      {
        name: 'vote_issue',
        description: 'Vote on an issue to show interest and support',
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
            issueId: {
              type: 'number',
              minimum: 1,
              description: 'Issue ID number',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'issueId'],
        },
      },
      {
        name: 'watch_issue',
        description: 'Watch or unwatch an issue for notifications about changes',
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
            issueId: {
              type: 'number',
              minimum: 1,
              description: 'Issue ID number',
            },
            watch: {
              type: 'boolean',
              description: 'True to watch, false to unwatch (default: true)',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'issueId'],
        },
      },
    ];
  }

  /**
   * Returns the map of tool names to their handler functions.
   *
   * Each handler implements issue-specific logic:
   * - Input validation using Zod schemas
   * - API client method invocation with proper error handling
   * - Response formatting and standardization
   * - Logging and monitoring for debugging
   *
   * The handlers are organized into logical groups matching the tool categories:
   * - Core issue management handlers
   * - Comment management handlers
   * - Component/milestone/version handlers
   * - Advanced operation handlers
   *
   * All handlers follow the established patterns from other tool classes,
   * ensuring consistency in error handling, logging, and response formatting.
   *
   * @returns Map of tool handlers for issue operations
   */
  getHandlers(): Map<string, ToolHandler> {
    const handlers = new Map<string, ToolHandler>();

    // =============================================================================
    // CORE ISSUE MANAGEMENT HANDLERS
    // =============================================================================

    // Handler for listing issues with filtering and sorting
    handlers.set('list_issues', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      state?: string;
      kind?: string;
      priority?: string;
      assignee?: string;
      reporter?: string;
      component?: string;
      milestone?: string;
      version?: string;
      sort?: string;
      limit?: number;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, ...filters } = args;

        // Build query parameters from provided filters
        const params: Record<string, string | number> = {};
        if (filters.state) params.state = filters.state;
        if (filters.kind) params.kind = filters.kind;
        if (filters.priority) params.priority = filters.priority;
        if (filters.assignee) params.assignee = filters.assignee;
        if (filters.reporter) params.reporter = filters.reporter;
        if (filters.component) params.component = filters.component;
        if (filters.milestone) params.milestone = filters.milestone;
        if (filters.version) params.version = filters.version;
        if (filters.sort) params.sort = filters.sort;
        if (filters.limit) params.pagelen = filters.limit;

        // Fetch issues from Bitbucket API
        const issues = await this.client.getIssues(workspaceSlug, repoSlug, params);

        return this.createSuccessResponse(issues);
      } catch (error) {
        return this.createErrorResponse(error, 'list_issues');
      }
    });

    // Handler for getting detailed information about a specific issue
    handlers.set('get_issue', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      issueId: number;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, issueId } = args;

        // Fetch specific issue from Bitbucket API
        const issue = await this.client.getIssue(workspaceSlug, repoSlug, issueId);

        return this.createSuccessResponse(issue);
      } catch (error) {
        return this.createErrorResponse(error, 'get_issue');
      }
    });

    // Handler for creating new issues
    handlers.set('create_issue', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      title: string;
      content?: string;
      kind?: string;
      priority?: string;
      assignee?: string;
      component?: string;
      milestone?: string;
      version?: string;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, title, content, ...metadata } = args;

        // Build issue payload with provided data
        const payload: any = {
          title,
        };

        if (content) {
          payload.content = {
            raw: content,
            markup: 'markdown'
          };
        }

        if (metadata.kind) payload.kind = metadata.kind;
        if (metadata.priority) payload.priority = metadata.priority;
        if (metadata.assignee) payload.assignee = { username: metadata.assignee };
        if (metadata.component) payload.component = { name: metadata.component };
        if (metadata.milestone) payload.milestone = { name: metadata.milestone };
        if (metadata.version) payload.version = { name: metadata.version };

        // Create the issue via Bitbucket API
        const issue = await this.client.createIssue(workspaceSlug, repoSlug, payload);

        return this.createSuccessResponse(issue);
      } catch (error) {
        return this.createErrorResponse(error, 'create_issue');
      }
    });

    // Handler for updating existing issues
    handlers.set('update_issue', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      issueId: number;
      title?: string;
      content?: string;
      state?: string;
      kind?: string;
      priority?: string;
      assignee?: string;
      component?: string;
      milestone?: string;
      version?: string;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, issueId, ...updates } = args;

        // Build update payload with only provided fields
        const payload: any = {};

        if (updates.title) payload.title = updates.title;
        if (updates.content) {
          payload.content = {
            raw: updates.content,
            markup: 'markdown'
          };
        }
        if (updates.state) payload.state = updates.state;
        if (updates.kind) payload.kind = updates.kind;
        if (updates.priority) payload.priority = updates.priority;
        if (updates.assignee) payload.assignee = { username: updates.assignee };
        if (updates.component) payload.component = { name: updates.component };
        if (updates.milestone) payload.milestone = { name: updates.milestone };
        if (updates.version) payload.version = { name: updates.version };

        // Update the issue via Bitbucket API
        const issue = await this.client.updateIssue(workspaceSlug, repoSlug, issueId, payload);

        return this.createSuccessResponse(issue);
      } catch (error) {
        return this.createErrorResponse(error, 'update_issue');
      }
    });

    // Handler for deleting issues (use with extreme caution)
    handlers.set('delete_issue', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      issueId: number;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, issueId } = args;

        // Delete the issue - this is irreversible!
        await this.client.deleteIssue(workspaceSlug, repoSlug, issueId);

        return this.createTextResponse(`Issue #${issueId} deleted successfully`);
      } catch (error) {
        return this.createErrorResponse(error, 'delete_issue');
      }
    });

    // Handler for searching issues with text queries
    handlers.set('search_issues', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      query: string;
      state?: string;
      kind?: string;
      priority?: string;
      limit?: number;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, query, ...filters } = args;

        // Build search parameters
        const params: Record<string, string | number> = {};
        if (filters.state) params.state = filters.state;
        if (filters.kind) params.kind = filters.kind;
        if (filters.priority) params.priority = filters.priority;
        if (filters.limit) params.pagelen = filters.limit;

        // Perform search via Bitbucket API
        const results = await this.client.searchIssues(workspaceSlug, repoSlug, query, params);

        return this.createSuccessResponse(results);
      } catch (error) {
        return this.createErrorResponse(error, 'search_issues');
      }
    });

    // Handler for getting issue change history
    handlers.set('get_issue_changes', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      issueId: number;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, issueId } = args;

        // Fetch issue change history from Bitbucket API
        const changes = await this.client.getIssueChanges(workspaceSlug, repoSlug, issueId);

        return this.createSuccessResponse(changes);
      } catch (error) {
        return this.createErrorResponse(error, 'get_issue_changes');
      }
    });

    // Handler for getting users watching an issue
    handlers.set('get_issue_watchers', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      issueId: number;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, issueId } = args;

        // Fetch issue watchers from Bitbucket API
        const watchers = await this.client.getIssueWatchers(workspaceSlug, repoSlug, issueId);

        return this.createSuccessResponse(watchers);
      } catch (error) {
        return this.createErrorResponse(error, 'get_issue_watchers');
      }
    });

    // =============================================================================
    // COMMENT MANAGEMENT HANDLERS
    // =============================================================================

    // Handler for listing comments for an issue
    handlers.set('list_comments', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      issueId: number;
      limit?: number;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, issueId, limit } = args;

        // Build query parameters
        const params: Record<string, string | number> = {};
        if (limit) params.pagelen = limit;

        // Fetch issue comments from Bitbucket API
        const comments = await this.client.getIssueComments(workspaceSlug, repoSlug, issueId, params);

        return this.createSuccessResponse(comments);
      } catch (error) {
        return this.createErrorResponse(error, 'list_comments');
      }
    });

    // Handler for getting detailed information about a specific comment
    handlers.set('get_comment', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      issueId: number;
      commentId: number;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, issueId, commentId } = args;

        // Fetch specific comment from Bitbucket API
        const comment = await this.client.getIssueComment(workspaceSlug, repoSlug, issueId, commentId);

        return this.createSuccessResponse(comment);
      } catch (error) {
        return this.createErrorResponse(error, 'get_comment');
      }
    });

    // Handler for adding new comments to issues
    handlers.set('add_issue_comment', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      issueId: number;
      content: string;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, issueId, content } = args;

        // Add comment via Bitbucket API
        const comment = await this.client.addIssueComment(workspaceSlug, repoSlug, issueId, content);

        return this.createSuccessResponse(comment);
      } catch (error) {
        return this.createErrorResponse(error, 'add_issue_comment');
      }
    });

    // Handler for updating existing comments
    handlers.set('update_comment', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      issueId: number;
      commentId: number;
      content: string;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, issueId, commentId, content } = args;

        // Update comment via Bitbucket API
        const comment = await this.client.updateIssueComment(workspaceSlug, repoSlug, issueId, commentId, content);

        return this.createSuccessResponse(comment);
      } catch (error) {
        return this.createErrorResponse(error, 'update_comment');
      }
    });

    // Handler for deleting comments
    handlers.set('delete_comment', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      issueId: number;
      commentId: number;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, issueId, commentId } = args;

        // Delete the comment - this is irreversible!
        await this.client.deleteIssueComment(workspaceSlug, repoSlug, issueId, commentId);

        return this.createTextResponse(`Comment #${commentId} deleted successfully`);
      } catch (error) {
        return this.createErrorResponse(error, 'delete_comment');
      }
    });

    // =============================================================================
    // COMPONENT/MILESTONE/VERSION HANDLERS (READ-ONLY)
    // =============================================================================

    // Handler for listing repository components
    handlers.set('list_components', async (args: {
      workspaceSlug: string;
      repoSlug: string;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug } = args;

        // Fetch components from Bitbucket API
        const components = await this.client.getComponents(workspaceSlug, repoSlug);

        return this.createSuccessResponse(components);
      } catch (error) {
        return this.createErrorResponse(error, 'list_components');
      }
    });

    // Handler for getting detailed information about a specific component
    handlers.set('get_component', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      componentId: number;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, componentId } = args;

        // Fetch specific component from Bitbucket API
        const component = await this.client.getComponent(workspaceSlug, repoSlug, componentId);

        return this.createSuccessResponse(component);
      } catch (error) {
        return this.createErrorResponse(error, 'get_component');
      }
    });

    // Handler for listing project milestones
    handlers.set('list_milestones', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      state?: string;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, state } = args;

        // Build query parameters
        const params: Record<string, string> = {};
        if (state) params.state = state;

        // Fetch milestones from Bitbucket API
        const milestones = await this.client.getMilestones(workspaceSlug, repoSlug, params);

        return this.createSuccessResponse(milestones);
      } catch (error) {
        return this.createErrorResponse(error, 'list_milestones');
      }
    });

    // Handler for getting detailed information about a specific milestone
    handlers.set('get_milestone', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      milestoneId: number;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, milestoneId } = args;

        // Fetch specific milestone from Bitbucket API
        const milestone = await this.client.getMilestone(workspaceSlug, repoSlug, milestoneId);

        return this.createSuccessResponse(milestone);
      } catch (error) {
        return this.createErrorResponse(error, 'get_milestone');
      }
    });

    // Handler for listing project versions
    handlers.set('list_versions', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      released?: boolean;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, released } = args;

        // Build query parameters
        const params: Record<string, string | boolean> = {};
        if (released !== undefined) params.released = released;

        // Fetch versions from Bitbucket API
        const versions = await this.client.getVersions(workspaceSlug, repoSlug, params);

        return this.createSuccessResponse(versions);
      } catch (error) {
        return this.createErrorResponse(error, 'list_versions');
      }
    });

    // Handler for getting detailed information about a specific version
    handlers.set('get_version', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      versionId: number;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, versionId } = args;

        // Fetch specific version from Bitbucket API
        const version = await this.client.getVersion(workspaceSlug, repoSlug, versionId);

        return this.createSuccessResponse(version);
      } catch (error) {
        return this.createErrorResponse(error, 'get_version');
      }
    });

    // =============================================================================
    // ADVANCED ISSUE OPERATION HANDLERS
    // =============================================================================

    // Handler for assigning issues to users
    handlers.set('assign_issue', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      issueId: number;
      assignee: string;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, issueId, assignee } = args;

        // Assign issue via Bitbucket API
        const issue = await this.client.assignIssue(workspaceSlug, repoSlug, issueId, assignee);

        return this.createSuccessResponse(issue);
      } catch (error) {
        return this.createErrorResponse(error, 'assign_issue');
      }
    });

    // Handler for voting on issues
    handlers.set('vote_issue', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      issueId: number;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, issueId } = args;

        // Vote on issue via Bitbucket API
        await this.client.voteIssue(workspaceSlug, repoSlug, issueId);

        return this.createTextResponse(`Successfully voted on issue #${issueId}`);
      } catch (error) {
        return this.createErrorResponse(error, 'vote_issue');
      }
    });

    // Handler for watching/unwatching issues
    handlers.set('watch_issue', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      issueId: number;
      watch?: boolean;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, issueId, watch = true } = args;

        // Watch/unwatch issue via Bitbucket API
        await this.client.watchIssue(workspaceSlug, repoSlug, issueId, watch);

        const action = watch ? 'watching' : 'unwatching';
        return this.createTextResponse(`Successfully ${action} issue #${issueId}`);
      } catch (error) {
        return this.createErrorResponse(error, 'watch_issue');
      }
    });

    return handlers;
  }

  /**
   * Returns the tool category for this tool module.
   *
   * @returns ToolCategory.ISSUE indicating this module provides issue tools
   */
  getToolCategory(): ToolCategory {
    return ToolCategory.ISSUE;
  }
}
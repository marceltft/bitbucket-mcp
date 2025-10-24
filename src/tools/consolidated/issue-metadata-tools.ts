/**
 * @fileoverview Consolidated issue metadata management tool for v2.1.
 *
 * Replaces v2.0 tools: list_components, get_component, list_milestones, get_milestone,
 * list_versions, get_version
 * Consolidates 6 read-only tools into 1 with action-based routing.
 */

import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { ConsolidatedBaseTool } from '../consolidated-base-tool.js';
import { ToolHandler, ToolResponse } from '../base-tool.js';
import { ToolCategory } from '../../auth-capabilities.js';
import {
  IssueMetadataAction,
  GetIssueMetadataArgsSchema,
} from '../../types/consolidated-tools.js';
import { validateWithSchemaOrThrow, validateRequired } from '../../utils/index.js';

/**
 * Consolidated issue metadata management tool for v2.1.
 *
 * Provides unified access to issue metadata (components, milestones, versions) with action-based routing.
 * All actions are read-only and retrieve configuration information without modifying anything.
 *
 * **Replaces v2.0 tools:**
 * - list_components
 * - get_component
 * - list_milestones
 * - get_milestone
 * - list_versions
 * - get_version
 *
 * **Actions (all read-only):**
 * - `list_components`: List all issue components
 * - `get_component`: Get detailed component information
 * - `list_milestones`: List all project milestones
 * - `get_milestone`: Get detailed milestone information
 * - `list_versions`: List all project versions
 * - `get_version`: Get detailed version information
 *
 * @example
 * ```typescript
 * // List all components
 * const response = await tool.execute({
 *   action: 'list_components',
 *   workspaceSlug: 'my-workspace',
 *   repoSlug: 'my-repo'
 * });
 *
 * // List open milestones
 * const response = await tool.execute({
 *   action: 'list_milestones',
 *   workspaceSlug: 'my-workspace',
 *   repoSlug: 'my-repo',
 *   state: 'open'
 * });
 *
 * // List released versions
 * const response = await tool.execute({
 *   action: 'list_versions',
 *   workspaceSlug: 'my-workspace',
 *   repoSlug: 'my-repo',
 *   released: true
 * });
 * ```
 */
export class GetIssueMetadataTool extends ConsolidatedBaseTool<IssueMetadataAction> {
  getTools(): Tool[] {
    return [
      {
        name: 'get_issue_metadata',
        description:
          'Get issue metadata: list or get components, milestones, and versions (read-only)',
        inputSchema: {
          type: 'object',
          properties: {
            action: {
              type: 'string',
              enum: [
                'list_components',
                'get_component',
                'list_milestones',
                'get_milestone',
                'list_versions',
                'get_version',
              ],
              description: 'Action to perform: list/get components, milestones, or versions',
            },
            workspaceSlug: {
              type: 'string',
              description: 'Workspace slug (required)',
            },
            repoSlug: {
              type: 'string',
              description: 'Repository slug (required)',
            },
            componentId: {
              type: 'number',
              description: 'Component ID (required for get_component)',
            },
            milestoneId: {
              type: 'number',
              description: 'Milestone ID (required for get_milestone)',
            },
            versionId: {
              type: 'number',
              description: 'Version ID (required for get_version)',
            },
            state: {
              type: 'string',
              enum: ['open', 'closed'],
              description: 'Milestone state filter (optional for list_milestones)',
            },
            released: {
              type: 'boolean',
              description: 'Version release status filter (optional for list_versions)',
            },
          },
          required: ['action', 'workspaceSlug', 'repoSlug'],
        },
      },
    ];
  }

  getHandlers(): Map<string, ToolHandler> {
    const handlers = new Map<string, ToolHandler>();

    handlers.set('list_components', this.handleListComponents.bind(this));
    handlers.set('get_component', this.handleGetComponent.bind(this));
    handlers.set('list_milestones', this.handleListMilestones.bind(this));
    handlers.set('get_milestone', this.handleGetMilestone.bind(this));
    handlers.set('list_versions', this.handleListVersions.bind(this));
    handlers.set('get_version', this.handleGetVersion.bind(this));

    return handlers;
  }

  getToolCategory(): ToolCategory {
    return ToolCategory.ISSUE;
  }

  protected getActionHandler(action: IssueMetadataAction): ToolHandler | null {
    const handlers = this.getHandlers();
    return handlers.get(action) || null;
  }

  protected validateActionParams(action: IssueMetadataAction, args: Record<string, any>): void {
    // All actions require workspace and repo
    validateRequired(args, ['workspaceSlug', 'repoSlug'], `get_issue_metadata.${action}`);

    switch (action) {
      case 'list_components':
      case 'list_milestones':
      case 'list_versions':
        // Only requires workspace and repo
        break;
      case 'get_component':
        validateRequired(args, ['componentId'], `get_issue_metadata.${action}`);
        break;
      case 'get_milestone':
        validateRequired(args, ['milestoneId'], `get_issue_metadata.${action}`);
        break;
      case 'get_version':
        validateRequired(args, ['versionId'], `get_issue_metadata.${action}`);
        break;
    }
  }

  /**
   * Handler for listing all components in a repository.
   *
   * @param args - Tool arguments (workspace, repo)
   * @returns List of components
   */
  private async handleListComponents(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          GetIssueMetadataArgsSchema,
          args,
          'get_issue_metadata.list_components'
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
          count: components.length,
        };
      },
      {
        toolName: 'get_issue_metadata',
        operationName: 'list_components',
        args,
      }
    );
  }

  /**
   * Handler for getting a specific component.
   *
   * @param args - Tool arguments (must include componentId)
   * @returns Component information
   */
  private async handleGetComponent(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          GetIssueMetadataArgsSchema,
          args,
          'get_issue_metadata.get_component'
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
        toolName: 'get_issue_metadata',
        operationName: 'get_component',
        args,
      }
    );
  }

  /**
   * Handler for listing all milestones in a repository.
   *
   * @param args - Tool arguments (workspace, repo, optional state filter)
   * @returns List of milestones
   */
  private async handleListMilestones(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          GetIssueMetadataArgsSchema,
          args,
          'get_issue_metadata.list_milestones'
        );

        const typedArgs = args as Record<string, string | undefined>;

        // Build query parameters from optional filters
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
          count: milestones.length,
        };
      },
      {
        toolName: 'get_issue_metadata',
        operationName: 'list_milestones',
        args,
      }
    );
  }

  /**
   * Handler for getting a specific milestone.
   *
   * @param args - Tool arguments (must include milestoneId)
   * @returns Milestone information
   */
  private async handleGetMilestone(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          GetIssueMetadataArgsSchema,
          args,
          'get_issue_metadata.get_milestone'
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
        toolName: 'get_issue_metadata',
        operationName: 'get_milestone',
        args,
      }
    );
  }

  /**
   * Handler for listing all versions in a repository.
   *
   * @param args - Tool arguments (workspace, repo, optional released filter)
   * @returns List of versions
   */
  private async handleListVersions(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          GetIssueMetadataArgsSchema,
          args,
          'get_issue_metadata.list_versions'
        );

        const typedArgs = args as Record<string, string | boolean | undefined>;

        // Build query parameters from optional filters
        const params: Record<string, any> = {};
        if (typedArgs.released !== undefined && typedArgs.released !== null) {
          params['released'] = Boolean(typedArgs.released);
        }

        // Fetch versions
        const result: any = await (this.client.getVersions as any)(
          typedArgs.workspaceSlug || '',
          typedArgs.repoSlug || '',
          params
        );

        const versions = result && result.values ? result.values : (Array.isArray(result) ? result : []);

        return {
          versions,
          count: versions.length,
        };
      },
      {
        toolName: 'get_issue_metadata',
        operationName: 'list_versions',
        args,
      }
    );
  }

  /**
   * Handler for getting a specific version.
   *
   * @param args - Tool arguments (must include versionId)
   * @returns Version information
   */
  private async handleGetVersion(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          GetIssueMetadataArgsSchema,
          args,
          'get_issue_metadata.get_version'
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
        toolName: 'get_issue_metadata',
        operationName: 'get_version',
        args,
      }
    );
  }
}

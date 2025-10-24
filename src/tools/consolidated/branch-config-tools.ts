/**
 * @fileoverview Consolidated branch configuration tool for v2.1.
 *
 * Replaces v2.0 tools: get_branching_model, get_branch_permissions, get_default_reviewers
 * Consolidates 3 read-only tools into 1 with action-based routing.
 */

import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { ConsolidatedBaseTool } from '../consolidated-base-tool.js';
import { ToolHandler, ToolResponse } from '../base-tool.js';
import { ToolCategory } from '../../auth-capabilities.js';
import {
  BranchConfigAction,
  GetBranchConfigArgsSchema,
} from '../../types/consolidated-tools.js';
import { validateWithSchemaOrThrow, validateRequired } from '../../utils/index.js';

/**
 * Consolidated branch configuration tool for v2.1.
 *
 * Provides unified read-only access to branch configuration with action-based routing.
 * All actions retrieve configuration information without modifying anything.
 *
 * **Replaces v2.0 tools:**
 * - get_branching_model
 * - get_branch_permissions
 * - get_default_reviewers
 *
 * **Actions (all read-only):**
 * - `get_model`: Get the repository's branching model configuration (Git Flow, GitHub Flow, etc.)
 * - `get_permissions`: Get branch protection rules and merge restrictions
 * - `get_reviewers`: Get automatic reviewer assignments by branch pattern
 *
 * @example
 * ```typescript
 * // Get branching model (Git Flow, GitHub Flow, etc.)
 * const response = await tool.execute({
 *   action: 'get_model',
 *   workspaceSlug: 'my-workspace',
 *   repoSlug: 'my-repo'
 * });
 *
 * // Get branch protection rules
 * const response = await tool.execute({
 *   action: 'get_permissions',
 *   workspaceSlug: 'my-workspace',
 *   repoSlug: 'my-repo'
 * });
 *
 * // Get automatic reviewer assignments
 * const response = await tool.execute({
 *   action: 'get_reviewers',
 *   workspaceSlug: 'my-workspace',
 *   repoSlug: 'my-repo'
 * });
 * ```
 */
export class GetBranchConfigTool extends ConsolidatedBaseTool<BranchConfigAction> {
  getTools(): Tool[] {
    return [
      {
        name: 'get_branch_config',
        description:
          'Get branch configuration: branching model, permissions, or automatic reviewers (read-only)',
        inputSchema: {
          type: 'object',
          properties: {
            action: {
              type: 'string',
              enum: ['get_model', 'get_permissions', 'get_reviewers'],
              description:
                'Action to perform: get branching model, branch permissions, or reviewer assignments',
            },
            workspaceSlug: {
              type: 'string',
              description: 'Workspace slug (required)',
            },
            repoSlug: {
              type: 'string',
              description: 'Repository slug (required)',
            },
          },
          required: ['action', 'workspaceSlug', 'repoSlug'],
        },
      },
    ];
  }

  getHandlers(): Map<string, ToolHandler> {
    const handlers = new Map<string, ToolHandler>();

    handlers.set('get_model', this.handleGetBranchingModel.bind(this));
    handlers.set('get_permissions', this.handleGetBranchPermissions.bind(this));
    handlers.set('get_reviewers', this.handleGetDefaultReviewers.bind(this));

    return handlers;
  }

  getToolCategory(): ToolCategory {
    return ToolCategory.REPOSITORY;
  }

  protected getActionHandler(action: BranchConfigAction): ToolHandler | null {
    const handlers = this.getHandlers();
    return handlers.get(action) || null;
  }

  protected validateActionParams(action: BranchConfigAction, args: Record<string, any>): void {
    // All actions require workspace and repo
    validateRequired(args, ['workspaceSlug', 'repoSlug'], `get_branch_config.${action}`);
  }

  /**
   * Handler for getting the repository's branching model configuration.
   *
   * @param args - Tool arguments (workspace, repo)
   * @returns Branching model configuration (Git Flow, GitHub Flow, etc.)
   */
  private async handleGetBranchingModel(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          GetBranchConfigArgsSchema,
          args,
          'get_branch_config.get_model'
        );

        const typedArgs = args as Record<string, string>;

        // Fetch branching model configuration
        const branchingModel = await this.client.getBranchingModel(
          typedArgs.workspaceSlug,
          typedArgs.repoSlug
        );

        return branchingModel;
      },
      {
        toolName: 'get_branch_config',
        operationName: 'get_branching_model',
        args,
      }
    );
  }

  /**
   * Handler for getting branch protection rules and merge restrictions.
   *
   * @param args - Tool arguments (workspace, repo)
   * @returns Branch permissions and protection rules
   */
  private async handleGetBranchPermissions(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          GetBranchConfigArgsSchema,
          args,
          'get_branch_config.get_permissions'
        );

        const typedArgs = args as Record<string, string>;

        // Fetch branch permissions (all pages)
        const permissions = await this.client.getAllBranchPermissions(
          typedArgs.workspaceSlug,
          typedArgs.repoSlug
        );

        return {
          permissions,
          count: permissions.length,
        };
      },
      {
        toolName: 'get_branch_config',
        operationName: 'get_branch_permissions',
        args,
      }
    );
  }

  /**
   * Handler for getting automatic reviewer assignments by branch pattern.
   *
   * @param args - Tool arguments (workspace, repo)
   * @returns Automatic reviewer assignments
   */
  private async handleGetDefaultReviewers(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          GetBranchConfigArgsSchema,
          args,
          'get_branch_config.get_reviewers'
        );

        const typedArgs = args as Record<string, string>;

        // Fetch default reviewers (all pages)
        const reviewers = await this.client.getAllDefaultReviewers(
          typedArgs.workspaceSlug,
          typedArgs.repoSlug
        );

        return {
          reviewers,
          count: reviewers.length,
        };
      },
      {
        toolName: 'get_branch_config',
        operationName: 'get_default_reviewers',
        args,
      }
    );
  }
}

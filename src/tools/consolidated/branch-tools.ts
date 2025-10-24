/**
 * @fileoverview Consolidated branch management tool for v2.1.
 *
 * Replaces v2.0 tools: list_branches, get_branch, create_branch, delete_branch
 * Consolidates 4 tools into 1 with action-based routing.
 */

import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { ConsolidatedBaseTool } from '../consolidated-base-tool.js';
import { ToolHandler, ToolResponse } from '../base-tool.js';
import { ToolCategory } from '../../auth-capabilities.js';
import {
  BranchAction,
  ManageBranchesArgsSchema,
} from '../../types/consolidated-tools.js';
import { validateWithSchemaOrThrow, validateRequired } from '../../utils/index.js';

/**
 * Consolidated branch management tool for v2.1.
 *
 * Provides unified branch management operations with action-based routing.
 *
 * **Replaces v2.0 tools:**
 * - list_branches
 * - get_branch
 * - create_branch
 * - delete_branch
 *
 * **Actions:**
 * - `list`: List all branches in a repository
 * - `get`: Get detailed branch information
 * - `create`: Create a new branch
 * - `delete`: Delete a branch
 *
 * @example
 * ```typescript
 * // List all branches
 * const response = await tool.execute({
 *   action: 'list',
 *   workspaceSlug: 'my-workspace',
 *   repoSlug: 'my-repo'
 * });
 *
 * // Create a new branch from develop
 * const response = await tool.execute({
 *   action: 'create',
 *   workspaceSlug: 'my-workspace',
 *   repoSlug: 'my-repo',
 *   branchName: 'feature/new-feature',
 *   sourceBranch: 'develop'
 * });
 *
 * // Delete a branch
 * const response = await tool.execute({
 *   action: 'delete',
 *   workspaceSlug: 'my-workspace',
 *   repoSlug: 'my-repo',
 *   branchName: 'feature/old-feature'
 * });
 * ```
 */
export class ManageBranchesTool extends ConsolidatedBaseTool<BranchAction> {
  getTools(): Tool[] {
    return [
      {
        name: 'manage_branches',
        description:
          'Manage branches: list, get, create, or delete branches in a repository',
        inputSchema: {
          type: 'object',
          properties: {
            action: {
              type: 'string',
              enum: ['list', 'get', 'create', 'delete', 'get_model', 'get_permissions', 'get_reviewers'],
              description: 'Action to perform: list, get, create, delete branches or get branch config',
            },
            workspaceSlug: {
              type: 'string',
              description: 'Workspace slug (required)',
            },
            repoSlug: {
              type: 'string',
              description: 'Repository slug (required)',
            },
            branchName: {
              type: 'string',
              description: 'Branch name (required for get/create/delete)',
            },
            sourceBranch: {
              type: 'string',
              description: 'Source branch to create from (optional for create, defaults to main)',
            },
          },
          required: ['action', 'workspaceSlug', 'repoSlug'],
        },
      },
    ];
  }

  getHandlers(): Map<string, ToolHandler> {
    const handlers = new Map<string, ToolHandler>();

    handlers.set('list', this.handleListBranches.bind(this));
    handlers.set('get', this.handleGetBranch.bind(this));
    handlers.set('create', this.handleCreateBranch.bind(this));
    handlers.set('delete', this.handleDeleteBranch.bind(this));
    handlers.set('get_model', this.handleGetBranchingModel.bind(this));
    handlers.set('get_permissions', this.handleGetBranchPermissions.bind(this));
    handlers.set('get_reviewers', this.handleGetDefaultReviewers.bind(this));

    return handlers;
  }

  getToolCategory(): ToolCategory {
    return ToolCategory.REPOSITORY;
  }

  protected getActionHandler(action: BranchAction): ToolHandler | null {
    const handlers = this.getHandlers();
    return handlers.get(action) || null;
  }

  protected validateActionParams(action: BranchAction, args: Record<string, any>): void {
    // All actions require workspace and repo
    validateRequired(args, ['workspaceSlug', 'repoSlug'], `manage_branches.${action}`);

    switch (action) {
      case 'list':
      case 'get_model':
      case 'get_permissions':
      case 'get_reviewers':
        // Only requires workspace and repo
        break;
      case 'get':
      case 'create':
      case 'delete':
        validateRequired(args, ['branchName'], `manage_branches.${action}`);
        break;
    }
  }

  /**
   * Handler for listing all branches in a repository.
   *
   * @param args - Tool arguments (workspace, repo)
   * @returns List of branches with commit information
   */
  private async handleListBranches(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageBranchesArgsSchema,
          args,
          'manage_branches.list'
        );

        const typedArgs = args as Record<string, string>;

        // Fetch branches
        const result = await this.client.getBranches(
          typedArgs.workspaceSlug,
          typedArgs.repoSlug
        );

        return {
          branches: result.values,
          count: result.values.length,
          page: result.page || 1,
          pageLen: result.pagelen || result.values.length,
          nextUrl: result.next,
        };
      },
      {
        toolName: 'manage_branches',
        operationName: 'list_branches',
        args,
      }
    );
  }

  /**
   * Handler for getting detailed information about a specific branch.
   *
   * @param args - Tool arguments (must include branchName)
   * @returns Detailed branch information
   */
  private async handleGetBranch(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageBranchesArgsSchema,
          args,
          'manage_branches.get'
        );

        const typedArgs = args as Record<string, string>;

        // Fetch branch details
        const branch = await this.client.getBranch(
          typedArgs.workspaceSlug,
          typedArgs.repoSlug,
          typedArgs.branchName
        );

        return branch;
      },
      {
        toolName: 'manage_branches',
        operationName: 'get_branch',
        args,
      }
    );
  }

  /**
   * Handler for creating a new branch.
   *
   * @param args - Tool arguments (must include branchName, optional sourceBranch)
   * @returns Created branch information
   */
  private async handleCreateBranch(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageBranchesArgsSchema,
          args,
          'manage_branches.create'
        );

        const typedArgs = args as Record<string, string | undefined>;

        // Build branch creation payload
        const payload: Record<string, unknown> = {
          name: typedArgs.branchName,
          target: {
            hash: typedArgs.sourceBranch || 'main',
          },
        };

        // Create branch
        const branch = await this.client.createBranch(
          typedArgs.workspaceSlug || '',
          typedArgs.repoSlug || '',
          payload
        );

        return branch;
      },
      {
        toolName: 'manage_branches',
        operationName: 'create_branch',
        args,
      }
    );
  }

  /**
   * Handler for deleting a branch.
   *
   * @param args - Tool arguments (must include branchName)
   * @returns Confirmation of deletion
   */
  private async handleDeleteBranch(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageBranchesArgsSchema,
          args,
          'manage_branches.delete'
        );

        const typedArgs = args as Record<string, string>;

        // Delete branch
        await this.client.deleteBranch(
          typedArgs.workspaceSlug,
          typedArgs.repoSlug,
          typedArgs.branchName
        );

        return {
          status: 'deleted',
          workspaceSlug: typedArgs.workspaceSlug,
          repoSlug: typedArgs.repoSlug,
          branchName: typedArgs.branchName,
          message: `Branch ${typedArgs.branchName} deleted successfully`,
        };
      },
      {
        toolName: 'manage_branches',
        operationName: 'delete_branch',
        args,
      }
    );
  }

  /**
   * Handler for getting the branching model configuration.
   *
   * @param args - Tool arguments (workspace, repo)
   * @returns Branching model configuration
   */
  private async handleGetBranchingModel(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageBranchesArgsSchema,
          args,
          'manage_branches.get_model'
        );

        const typedArgs = args as Record<string, string>;

        // Get branching model
        const result = await this.client.getBranchingModel(
          typedArgs.workspaceSlug,
          typedArgs.repoSlug
        );

        return result || { message: 'No branching model configured' };
      },
      {
        toolName: 'manage_branches',
        operationName: 'get_branching_model',
        args,
      }
    );
  }

  /**
   * Handler for getting branch protection rules.
   *
   * @param args - Tool arguments (workspace, repo)
   * @returns Branch protection configuration
   */
  private async handleGetBranchPermissions(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageBranchesArgsSchema,
          args,
          'manage_branches.get_permissions'
        );

        const typedArgs = args as Record<string, string>;

        // Get branch permissions
        const result = await this.client.getBranchPermissions(
          typedArgs.workspaceSlug,
          typedArgs.repoSlug
        );

        return result || { values: [], message: 'No branch permissions configured' };
      },
      {
        toolName: 'manage_branches',
        operationName: 'get_branch_permissions',
        args,
      }
    );
  }

  /**
   * Handler for getting automatic reviewer assignments.
   *
   * @param args - Tool arguments (workspace, repo)
   * @returns Default reviewer configuration
   */
  private async handleGetDefaultReviewers(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageBranchesArgsSchema,
          args,
          'manage_branches.get_reviewers'
        );

        const typedArgs = args as Record<string, string>;

        // Get default reviewers
        const result = await this.client.getDefaultReviewers(
          typedArgs.workspaceSlug,
          typedArgs.repoSlug
        );

        return result || { values: [], message: 'No default reviewers configured' };
      },
      {
        toolName: 'manage_branches',
        operationName: 'get_default_reviewers',
        args,
      }
    );
  }
}

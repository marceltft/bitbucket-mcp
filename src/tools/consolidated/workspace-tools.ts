/**
 * @fileoverview Consolidated workspace management tool for v2.1.
 *
 * Replaces v2.0 tools: list_workspaces, get_workspace
 * Consolidates 2 tools into 1 with action-based routing.
 */

import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { ConsolidatedBaseTool } from '../consolidated-base-tool.js';
import { ToolHandler, ToolResponse } from '../base-tool.js';
import { ToolCategory } from '../../auth-capabilities.js';
import {
  WorkspaceAction,
  ManageWorkspacesArgs,
  ManageWorkspacesArgsSchema,
} from '../../types/consolidated-tools.js';
import { validateWithSchemaOrThrow, validateRequired } from '../../utils/index.js';

/**
 * Consolidated workspace management tool for v2.1.
 *
 * Provides unified workspace management operations with action-based routing.
 *
 * **Replaces v2.0 tools:**
 * - list_workspaces
 * - get_workspace
 *
 * **Actions:**
 * - `list`: List all accessible workspaces
 * - `get`: Get detailed information about a specific workspace
 *
 * @example
 * ```typescript
 * // List all workspaces
 * const response = await tool.execute({
 *   action: 'list'
 * });
 *
 * // Get specific workspace
 * const response = await tool.execute({
 *   action: 'get',
 *   workspace: 'my-organization'
 * });
 * ```
 */
export class ManageWorkspacesTool extends ConsolidatedBaseTool<WorkspaceAction> {
  getTools(): Tool[] {
    return [
      {
        name: 'manage_workspaces',
        description: 'List all accessible workspaces or get details of a specific workspace',
        inputSchema: {
          type: 'object',
          properties: {
            action: {
              type: 'string',
              enum: ['list', 'get'],
              description: 'Action to perform: list all workspaces or get specific workspace details',
            },
            workspace: {
              type: 'string',
              description: 'Workspace slug (required for action: get)',
            },
          },
          required: ['action'],
        },
      },
    ];
  }

  getHandlers(): Map<string, ToolHandler> {
    const handlers = new Map<string, ToolHandler>();

    handlers.set('list', this.handleListWorkspaces.bind(this));
    handlers.set('get', this.handleGetWorkspace.bind(this));

    return handlers;
  }

  getToolCategory(): ToolCategory {
    return ToolCategory.WORKSPACE;
  }

  protected getActionHandler(action: WorkspaceAction): ToolHandler | null {
    const handlers = this.getHandlers();
    return handlers.get(action) || null;
  }

  protected validateActionParams(action: WorkspaceAction, args: Record<string, any>): void {
    switch (action) {
      case 'list':
        // No required parameters for list action
        break;
      case 'get':
        validateRequired(args, ['workspace'], 'get_workspace');
        break;
    }
  }

  /**
   * Handler for listing all accessible workspaces.
   *
   * @param args - Tool arguments (should be empty for list action)
   * @returns List of workspaces with metadata
   */
  private async handleListWorkspaces(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Fetch all workspaces accessible to the authenticated user
        const workspaces = await this.client.getAllWorkspaces();

        return {
          workspaces,
          count: workspaces.length,
          page: 1,
          size: workspaces.length,
        };
      },
      {
        toolName: 'manage_workspaces',
        operationName: 'list_workspaces',
        args,
      }
    );
  }

  /**
   * Handler for getting detailed information about a specific workspace.
   *
   * @param args - Tool arguments (must include workspace slug)
   * @returns Detailed workspace information
   */
  private async handleGetWorkspace(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments against schema
        const validatedArgs = validateWithSchemaOrThrow(
          ManageWorkspacesArgsSchema,
          args,
          'manage_workspaces.get'
        );

        // Type guard to ensure we have the correct args type
        if (validatedArgs.action !== 'get') {
          throw new Error('Expected action: get');
        }

        // Fetch detailed workspace information
        const workspace = await this.client.getWorkspace(validatedArgs.workspace);
        return workspace;
      },
      {
        toolName: 'manage_workspaces',
        operationName: 'get_workspace',
        args,
      }
    );
  }
}

import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { BaseTool, ToolHandler, ToolResponse } from './base-tool.js';
import { WorkspaceInputSchema } from '../types.js';

// Input validation schemas for workspace operations
/**
 * Zod schema for validating get_workspace tool inputs.
 * Extends the base WorkspaceInputSchema with additional validation rules.
 * Workspace slugs must be alphanumeric with hyphens and underscores only.
 */
const GetWorkspaceInputSchema = WorkspaceInputSchema.pick({ workspace: true }).extend({
  workspace: z.string().min(1, 'Workspace slug is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
});

/**
 * Workspace management tools for Bitbucket API operations.
 * 
 * This class provides tools for discovering and inspecting Bitbucket workspaces.
 * Workspaces in Bitbucket are containers that hold repositories, teams, and settings.
 * They represent the top-level organizational unit in Bitbucket.
 * 
 * Key capabilities:
 * - List all accessible workspaces for the authenticated user
 * - Get detailed information about a specific workspace
 * - Handle workspace slug validation and sanitization
 * 
 * Workspace operations are typically the starting point for repository discovery,
 * as all repository operations require a workspace context.
 * 
 * @example
 * ```typescript
 * // List all workspaces
 * const workspaces = await workspaceTools.listWorkspaces();
 * 
 * // Get details for a specific workspace
 * const workspace = await workspaceTools.getWorkspace({ workspace: 'my-org' });
 * ```
 */
export class WorkspaceTools extends BaseTool {
  /**
   * Returns the workspace-related MCP tool definitions.
   * 
   * Provides tools for workspace discovery and inspection:
   * - list_workspaces: Lists all accessible workspaces
   * - get_workspace: Gets detailed information about a specific workspace
   * 
   * @returns Array of workspace tool definitions
   */
  getTools(): Tool[] {
    return [
      {
        name: 'list_workspaces',
        description: 'List all accessible workspaces',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'get_workspace',
        description: 'Get details of a specific workspace',
        inputSchema: {
          type: 'object',
          properties: {
            workspace: {
              type: 'string',
              description: 'Workspace slug (alphanumeric, hyphens, and underscores only)',
            },
          },
          required: ['workspace'],
        },
      },
    ];
  }

  /**
   * Returns the map of tool names to their handler functions.
   * 
   * Each handler implements workspace-specific logic:
   * - Workspace discovery with pagination support
   * - Individual workspace details with metadata
   * - Consistent error handling for workspace access issues
   * 
   * @returns Map of tool handlers for workspace operations
   */
  getHandlers(): Map<string, ToolHandler> {
    const handlers = new Map<string, ToolHandler>();

    // Handler for listing all accessible workspaces
    handlers.set('list_workspaces', async (args: any): Promise<ToolResponse> => {
      return this.createToolResponse(
        async () => {
          // Fetch all workspaces accessible to the authenticated user
          const response = await this.client.getWorkspaces();
          
          // Return structured response with workspace data and metadata
          return {
            workspaces: response.values,
            count: response.values.length,
            page: response.page,
            size: response.size,
          };
        },
        {
          toolName: 'list_workspaces',
          operationName: 'get_workspaces',
          args,
        }
      );
    });

    // Handler for getting detailed information about a specific workspace
    handlers.set('get_workspace', async (args: any): Promise<ToolResponse> => {
      return this.createToolResponse(
        async () => {
          // Validate and sanitize the workspace slug
          const validatedArgs = this.validateAndSanitizeInput(GetWorkspaceInputSchema, args, 'get_workspace');
          
          // Fetch detailed workspace information from Bitbucket API
          const workspace = await this.client.getWorkspace(validatedArgs.workspace);
          return workspace;
        },
        {
          toolName: 'get_workspace',
          operationName: 'get_workspace_details',
          args,
        }
      );
    });

    return handlers;
  }
}
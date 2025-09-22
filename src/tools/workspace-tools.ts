import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { BaseTool, ToolHandler, ToolResponse } from './base-tool.js';
import { WorkspaceInputSchema } from '../types.js';

// Input validation schemas
const GetWorkspaceInputSchema = WorkspaceInputSchema.pick({ workspace: true }).extend({
  workspace: z.string().min(1, 'Workspace slug is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
});

export class WorkspaceTools extends BaseTool {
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

  getHandlers(): Map<string, ToolHandler> {
    const handlers = new Map<string, ToolHandler>();

    handlers.set('list_workspaces', async (args: any): Promise<ToolResponse> => {
      return this.createToolResponse(
        async () => {
          const response = await this.client.getWorkspaces();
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

    handlers.set('get_workspace', async (args: any): Promise<ToolResponse> => {
      return this.createToolResponse(
        async () => {
          const validatedArgs = this.validateAndSanitizeInput(GetWorkspaceInputSchema, args, 'get_workspace');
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
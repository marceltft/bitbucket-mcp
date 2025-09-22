import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { BaseTool, ToolHandler, ToolResponse } from './base-tool.js';

export class RepositoryTools extends BaseTool {
  getTools(): Tool[] {
    return [
      {
        name: 'list_repositories',
        description: 'List repositories in a workspace',
        inputSchema: {
          type: 'object',
          properties: {
            workspaceSlug: {
              type: 'string',
              description: 'Workspace slug',
            },
          },
          required: ['workspaceSlug'],
        },
      },
      {
        name: 'get_repository',
        description: 'Get details of a specific repository',
        inputSchema: {
          type: 'object',
          properties: {
            workspaceSlug: {
              type: 'string',
              description: 'Workspace slug',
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
        name: 'create_repository',
        description: 'Create a new repository',
        inputSchema: {
          type: 'object',
          properties: {
            workspaceSlug: {
              type: 'string',
              description: 'Workspace slug',
            },
            name: {
              type: 'string',
              description: 'Repository name',
            },
            isPrivate: {
              type: 'boolean',
              description: 'Make repository private (default: true)',
              default: true,
            },
            description: {
              type: 'string',
              description: 'Repository description (optional)',
            },
          },
          required: ['workspaceSlug', 'name'],
        },
      },
      {
        name: 'delete_repository',
        description: 'Delete a repository',
        inputSchema: {
          type: 'object',
          properties: {
            workspaceSlug: {
              type: 'string',
              description: 'Workspace slug',
            },
            repoSlug: {
              type: 'string',
              description: 'Repository slug (name)',
            },
          },
          required: ['workspaceSlug', 'repoSlug'],
        },
      },
    ];
  }

  getHandlers(): Map<string, ToolHandler> {
    const handlers = new Map<string, ToolHandler>();

    handlers.set('list_repositories', async (args: { workspaceSlug: string }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug } = args;
        const response = await this.client.getRepositories(workspaceSlug);
        return this.createSuccessResponse(response.values);
      } catch (error) {
        return this.createErrorResponse(error, arguments.callee.name);
      }
    });

    handlers.set('get_repository', async (args: { workspaceSlug: string; repoSlug: string }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug } = args;
        const repository = await this.client.getRepository(workspaceSlug, repoSlug);
        return this.createSuccessResponse(repository);
      } catch (error) {
        return this.createErrorResponse(error, arguments.callee.name);
      }
    });

    handlers.set('create_repository', async (args: {
      workspaceSlug: string;
      name: string;
      isPrivate?: boolean;
      description?: string;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, name, isPrivate = true, description } = args;
        const payload = {
          name,
          is_private: isPrivate,
          description: description || '',
          fork_policy: 'no_public_forks',
        };
        const repository = await this.client.createRepository(workspaceSlug, name, payload);
        return this.createSuccessResponse(repository);
      } catch (error) {
        return this.createErrorResponse(error, arguments.callee.name);
      }
    });

    handlers.set('delete_repository', async (args: { workspaceSlug: string; repoSlug: string }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug } = args;
        await this.client.deleteRepository(workspaceSlug, repoSlug);
        return this.createTextResponse(`Repository ${repoSlug} deleted successfully`);
      } catch (error) {
        return this.createErrorResponse(error, arguments.callee.name);
      }
    });

    return handlers;
  }
}
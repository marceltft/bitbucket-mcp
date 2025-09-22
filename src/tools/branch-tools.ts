import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { BaseTool, ToolHandler, ToolResponse } from './base-tool.js';

export class BranchTools extends BaseTool {
  getTools(): Tool[] {
    return [
      {
        name: 'list_branches',
        description: 'List branches in a repository',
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
        name: 'get_branch',
        description: 'Get details of a specific branch',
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
            branchName: {
              type: 'string',
              description: 'Branch name',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'branchName'],
        },
      },
      {
        name: 'create_branch',
        description: 'Create a new branch',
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
            branchName: {
              type: 'string',
              description: 'New branch name',
            },
            sourceBranch: {
              type: 'string',
              description: 'Source branch to create from (default: main)',
              default: 'main',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'branchName'],
        },
      },
      {
        name: 'delete_branch',
        description: 'Delete a branch',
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
            branchName: {
              type: 'string',
              description: 'Branch name to delete',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'branchName'],
        },
      },
    ];
  }

  getHandlers(): Map<string, ToolHandler> {
    const handlers = new Map<string, ToolHandler>();

    handlers.set('list_branches', async (args: { workspaceSlug: string; repoSlug: string }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug } = args;
        const response = await this.client.getBranches(workspaceSlug, repoSlug);
        return this.createSuccessResponse(response.values);
      } catch (error) {
        return this.createErrorResponse(error, arguments.callee.name);
      }
    });

    handlers.set('get_branch', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      branchName: string;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, branchName } = args;
        const branch = await this.client.getBranch(workspaceSlug, repoSlug, branchName);
        return this.createSuccessResponse(branch);
      } catch (error) {
        return this.createErrorResponse(error, arguments.callee.name);
      }
    });

    handlers.set('create_branch', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      branchName: string;
      sourceBranch?: string;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, branchName, sourceBranch = 'main' } = args;

        // First get the source branch to get its target hash
        const source = await this.client.getBranch(workspaceSlug, repoSlug, sourceBranch);

        const payload = {
          name: branchName,
          target: {
            hash: source.target.hash,
          },
        };

        const branch = await this.client.createBranch(workspaceSlug, repoSlug, payload);
        return this.createSuccessResponse(branch);
      } catch (error) {
        return this.createErrorResponse(error, arguments.callee.name);
      }
    });

    handlers.set('delete_branch', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      branchName: string;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, branchName } = args;
        await this.client.deleteBranch(workspaceSlug, repoSlug, branchName);
        return this.createTextResponse(`Branch ${branchName} deleted successfully`);
      } catch (error) {
        return this.createErrorResponse(error, arguments.callee.name);
      }
    });

    return handlers;
  }
}
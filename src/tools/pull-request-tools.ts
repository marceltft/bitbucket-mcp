import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { BaseTool, ToolHandler, ToolResponse } from './base-tool.js';

export class PullRequestTools extends BaseTool {
  getTools(): Tool[] {
    return [
      {
        name: 'list_pull_requests',
        description: 'List pull requests for a repository',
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
            state: {
              type: 'string',
              enum: ['OPEN', 'MERGED', 'DECLINED', 'SUPERSEDED'],
              description: 'Filter by pull request state (optional)',
            },
          },
          required: ['workspaceSlug', 'repoSlug'],
        },
      },
      {
        name: 'get_pull_request',
        description: 'Get details of a specific pull request',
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
            pullRequestId: {
              type: 'number',
              description: 'Pull request ID',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'pullRequestId'],
        },
      },
      {
        name: 'create_pull_request',
        description: 'Create a new pull request',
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
            title: {
              type: 'string',
              description: 'Pull request title',
            },
            sourceBranch: {
              type: 'string',
              description: 'Source branch name',
            },
            destinationBranch: {
              type: 'string',
              description: 'Destination branch name (default: main)',
              default: 'main',
            },
            description: {
              type: 'string',
              description: 'Pull request description (optional)',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'title', 'sourceBranch'],
        },
      },
      {
        name: 'approve_pull_request',
        description: 'Approve a pull request',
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
            pullRequestId: {
              type: 'number',
              description: 'Pull request ID',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'pullRequestId'],
        },
      },
      {
        name: 'unapprove_pull_request',
        description: 'Remove approval from a pull request',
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
            pullRequestId: {
              type: 'number',
              description: 'Pull request ID',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'pullRequestId'],
        },
      },
      {
        name: 'merge_pull_request',
        description: 'Merge a pull request',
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
            pullRequestId: {
              type: 'number',
              description: 'Pull request ID',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'pullRequestId'],
        },
      },
      {
        name: 'decline_pull_request',
        description: 'Decline a pull request',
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
            pullRequestId: {
              type: 'number',
              description: 'Pull request ID',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'pullRequestId'],
        },
      },
      {
        name: 'add_comment',
        description: 'Add a comment to a pull request',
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
            pullRequestId: {
              type: 'number',
              description: 'Pull request ID',
            },
            content: {
              type: 'string',
              description: 'Comment content',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'pullRequestId', 'content'],
        },
      },
      {
        name: 'get_comments',
        description: 'Get comments for a pull request',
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
            pullRequestId: {
              type: 'number',
              description: 'Pull request ID',
            },
          },
          required: ['workspaceSlug', 'repoSlug', 'pullRequestId'],
        },
      },
    ];
  }

  getHandlers(): Map<string, ToolHandler> {
    const handlers = new Map<string, ToolHandler>();

    handlers.set('list_pull_requests', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      state?: string;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, state } = args;
        const params: Record<string, string> = {};
        if (state) {
          params.state = state;
        }
        const response = await this.client.getPullRequests(workspaceSlug, repoSlug, params);
        return this.createSuccessResponse(response.values);
      } catch (error) {
        return this.createErrorResponse(error, arguments.callee.name);
      }
    });

    handlers.set('get_pull_request', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      pullRequestId: number;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, pullRequestId } = args;
        const pullRequest = await this.client.getPullRequest(workspaceSlug, repoSlug, pullRequestId);
        return this.createSuccessResponse(pullRequest);
      } catch (error) {
        return this.createErrorResponse(error, arguments.callee.name);
      }
    });

    handlers.set('create_pull_request', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      title: string;
      sourceBranch: string;
      destinationBranch?: string;
      description?: string;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, title, sourceBranch, destinationBranch = 'main', description } = args;
        const payload = {
          title,
          description: description || '',
          source: {
            branch: {
              name: sourceBranch,
            },
          },
          destination: {
            branch: {
              name: destinationBranch,
            },
          },
        };
        const pullRequest = await this.client.createPullRequest(workspaceSlug, repoSlug, payload);
        return this.createSuccessResponse(pullRequest);
      } catch (error) {
        return this.createErrorResponse(error, arguments.callee.name);
      }
    });

    handlers.set('approve_pull_request', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      pullRequestId: number;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, pullRequestId } = args;
        await this.client.approvePullRequest(workspaceSlug, repoSlug, pullRequestId);
        return this.createTextResponse(`Pull request ${pullRequestId} approved successfully`);
      } catch (error) {
        return this.createErrorResponse(error, arguments.callee.name);
      }
    });

    handlers.set('unapprove_pull_request', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      pullRequestId: number;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, pullRequestId } = args;
        await this.client.unapprovePullRequest(workspaceSlug, repoSlug, pullRequestId);
        return this.createTextResponse(`Pull request ${pullRequestId} approval removed successfully`);
      } catch (error) {
        return this.createErrorResponse(error, arguments.callee.name);
      }
    });

    handlers.set('merge_pull_request', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      pullRequestId: number;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, pullRequestId } = args;
        const mergedPR = await this.client.mergePullRequest(workspaceSlug, repoSlug, pullRequestId);
        return this.createSuccessResponse(mergedPR);
      } catch (error) {
        return this.createErrorResponse(error, arguments.callee.name);
      }
    });

    handlers.set('decline_pull_request', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      pullRequestId: number;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, pullRequestId } = args;
        const declinedPR = await this.client.declinePullRequest(workspaceSlug, repoSlug, pullRequestId);
        return this.createSuccessResponse(declinedPR);
      } catch (error) {
        return this.createErrorResponse(error, arguments.callee.name);
      }
    });

    handlers.set('add_comment', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      pullRequestId: number;
      content: string;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, pullRequestId, content } = args;
        const payload = {
          content: {
            raw: content,
          },
        };
        const comment = await this.client.addComment(workspaceSlug, repoSlug, pullRequestId, payload);
        return this.createSuccessResponse(comment);
      } catch (error) {
        return this.createErrorResponse(error, arguments.callee.name);
      }
    });

    handlers.set('get_comments', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      pullRequestId: number;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, pullRequestId } = args;
        const response = await this.client.getComments(workspaceSlug, repoSlug, pullRequestId);
        return this.createSuccessResponse(response.values);
      } catch (error) {
        return this.createErrorResponse(error, arguments.callee.name);
      }
    });

    return handlers;
  }
}
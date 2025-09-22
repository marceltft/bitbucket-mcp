import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { BaseTool, ToolHandler, ToolResponse } from './base-tool.js';

/**
 * Branch management tools for Bitbucket repositories.
 *
 * Provides comprehensive branch operations including creation, deletion, listing,
 * and detailed branch information retrieval. This class handles all branch-related
 * functionality within a Bitbucket repository context.
 *
 * @example
 * ```typescript
 * const branchTools = new BranchTools(bitbucketClient, oauthService);
 * const tools = branchTools.getTools();
 * const handlers = branchTools.getHandlers();
 * ```
 *
 * @since 1.0.0
 */
export class BranchTools extends BaseTool {
  /**
   * Returns an array of MCP tool definitions for branch operations.
   *
   * Defines four core branch management tools:
   * - list_branches: Retrieves all branches in a repository
   * - get_branch: Gets detailed information about a specific branch
   * - create_branch: Creates a new branch from an existing branch
   * - delete_branch: Permanently removes a branch from the repository
   *
   * @returns {Tool[]} Array of tool definitions with input schemas and descriptions
   */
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

  /**
   * Returns a map of handler functions for branch operations.
   *
   * Each handler implements the business logic for a specific branch operation,
   * including error handling, validation, and response formatting. Handlers
   * interact with the Bitbucket API through the injected client.
   *
   * @returns {Map<string, ToolHandler>} Map of tool names to their handler functions
   */
  getHandlers(): Map<string, ToolHandler> {
    const handlers = new Map<string, ToolHandler>();

    /**
     * Handler for listing all branches in a repository.
     *
     * Retrieves a paginated list of all branches, including their commit information,
     * last modified dates, and author details. The response includes both active
     * and stale branches.
     *
     * @param args - The workspace slug and repository slug
     * @returns Promise resolving to an array of branch objects
     */
    handlers.set('list_branches', async (args: { workspaceSlug: string; repoSlug: string }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug } = args;
        // Fetch all branches from the repository
        const response = await this.client.getBranches(workspaceSlug, repoSlug);
        return this.createSuccessResponse(response.values);
      } catch (error) {
        return this.createErrorResponse(error, arguments.callee.name);
      }
    });

    /**
     * Handler for retrieving detailed information about a specific branch.
     *
     * Returns comprehensive branch metadata including the latest commit hash,
     * commit message, author information, and branch creation date. This is
     * useful for understanding branch state before operations like merging.
     *
     * @param args - The workspace slug, repository slug, and branch name
     * @returns Promise resolving to detailed branch information
     * @throws Will throw an error if the branch does not exist
     */
    handlers.set('get_branch', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      branchName: string;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, branchName } = args;
        // Retrieve detailed branch information including commit data
        const branch = await this.client.getBranch(workspaceSlug, repoSlug, branchName);
        return this.createSuccessResponse(branch);
      } catch (error) {
        return this.createErrorResponse(error, arguments.callee.name);
      }
    });

    /**
     * Handler for creating a new branch from an existing branch.
     *
     * Creates a new branch by copying the current state (commit hash) of the
     * source branch. The new branch will start with the exact same commit
     * history as the source branch. Defaults to 'main' as the source branch
     * if not specified.
     *
     * @param args - Branch creation parameters including target and source branch names
     * @returns Promise resolving to the newly created branch object
     * @throws Will throw an error if the source branch doesn't exist or branch name is invalid
     */
    handlers.set('create_branch', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      branchName: string;
      sourceBranch?: string;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, branchName, sourceBranch = 'main' } = args;

        // First get the source branch to obtain its current commit hash
        // This ensures the new branch starts from the exact same commit
        const source = await this.client.getBranch(workspaceSlug, repoSlug, sourceBranch);

        // Construct the branch creation payload with the source commit hash
        const payload = {
          name: branchName,
          target: {
            hash: source.target.hash, // Use the exact commit hash from source branch
          },
        };

        // Create the new branch with the specified commit as the starting point
        const branch = await this.client.createBranch(workspaceSlug, repoSlug, payload);
        return this.createSuccessResponse(branch);
      } catch (error) {
        return this.createErrorResponse(error, arguments.callee.name);
      }
    });

    /**
     * Handler for permanently deleting a branch from the repository.
     *
     * Removes the specified branch from the repository. This operation is
     * irreversible and will permanently delete the branch reference. Note that
     * the commits themselves may still exist if they're part of other branches
     * or have been merged.
     *
     * @param args - The workspace slug, repository slug, and branch name to delete
     * @returns Promise resolving to a success message
     * @throws Will throw an error if the branch doesn't exist or cannot be deleted
     * @warning This operation is irreversible and should be used with caution
     */
    handlers.set('delete_branch', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      branchName: string;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, branchName } = args;
        // Permanently delete the branch from the repository
        await this.client.deleteBranch(workspaceSlug, repoSlug, branchName);
        return this.createTextResponse(`Branch ${branchName} deleted successfully`);
      } catch (error) {
        return this.createErrorResponse(error, arguments.callee.name);
      }
    });

    return handlers;
  }
}
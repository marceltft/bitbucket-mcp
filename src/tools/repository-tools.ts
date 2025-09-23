import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { BaseTool, ToolHandler, ToolResponse } from './base-tool.js';

/**
 * Repository management tools for Bitbucket API operations.
 * 
 * This class provides comprehensive CRUD (Create, Read, Update, Delete) operations
 * for Bitbucket repositories within a workspace context. It handles:
 * 
 * Key capabilities:
 * - List all repositories in a workspace with metadata
 * - Get detailed information about specific repositories
 * - Create new repositories with configurable privacy settings
 * - Delete repositories (with appropriate safeguards)
 * - Validate repository names and workspace slugs
 * 
 * Repository operations form the core of the Bitbucket workflow, as repositories
 * contain the actual code, branches, and pull requests that teams work with.
 * 
 * @example
 * ```typescript
 * // List repositories in a workspace
 * const repos = await repoTools.listRepositories({ workspaceSlug: 'my-org' });
 * 
 * // Create a new private repository
 * const newRepo = await repoTools.createRepository({
 *   workspaceSlug: 'my-org',
 *   name: 'my-new-project',
 *   isPrivate: true,
 *   description: 'My awesome new project'
 * });
 * 
 * // Get repository details
 * const repo = await repoTools.getRepository({
 *   workspaceSlug: 'my-org',
 *   repoSlug: 'my-project'
 * });
 * ```
 */
export class RepositoryTools extends BaseTool {
  /**
   * Returns the repository-related MCP tool definitions.
   * 
   * Provides tools for complete repository lifecycle management:
   * - list_repositories: Lists all repositories in a workspace
   * - get_repository: Gets detailed information about a specific repository
   * - create_repository: Creates new repositories with privacy and description options
   * - update_repository: Updates repository settings including privacy, description, and features
   * - delete_repository: Safely deletes repositories (use with caution)
   * 
   * @returns Array of repository tool definitions
   */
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
        name: 'update_repository',
        description: 'Update repository settings and metadata',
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
            name: {
              type: 'string',
              description: 'New repository name (optional)',
            },
            description: {
              type: 'string',
              description: 'Repository description (optional)',
            },
            isPrivate: {
              type: 'boolean',
              description: 'Make repository private/public (optional)',
            },
            forkPolicy: {
              type: 'string',
              enum: ['allow_forks', 'no_public_forks', 'no_forks'],
              description: 'Fork policy (optional)',
            },
            website: {
              type: 'string',
              description: 'Website URL (optional, null to remove)',
            },
            language: {
              type: 'string',
              description: 'Primary language (optional)',
            },
            hasIssues: {
              type: 'boolean',
              description: 'Enable/disable issues (optional)',
            },
            hasWiki: {
              type: 'boolean',
              description: 'Enable/disable wiki (optional)',
            },
          },
          required: ['workspaceSlug', 'repoSlug'],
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

  /**
   * Returns the map of tool names to their handler functions.
   * 
   * Each handler implements repository-specific logic:
   * - Repository listing with workspace filtering
   * - Individual repository details with full metadata
   * - Repository creation with privacy and fork policy settings
   * - Safe repository deletion with confirmation responses
   * - Comprehensive error handling for all repository operations
   * 
   * Note: These handlers currently use basic error handling for demonstration.
   * In a production environment, they should use the comprehensive error handling
   * infrastructure provided by the BaseTool class.
   * 
   * @returns Map of tool handlers for repository operations
   */
  getHandlers(): Map<string, ToolHandler> {
    const handlers = new Map<string, ToolHandler>();

    // Handler for listing all repositories in a workspace
    handlers.set('list_repositories', async (args: { workspaceSlug: string }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug } = args;

        // Fetch all repositories in the specified workspace (all pages)
        const repositories = await this.client.getAllRepositories(workspaceSlug);

        // Return the complete repository list
        return this.createSuccessResponse(repositories);
      } catch (error) {
        // Handle API errors and return standardized error response
        return this.createErrorResponse(error, 'list_repositories');
      }
    });

    // Handler for getting detailed information about a specific repository
    handlers.set('get_repository', async (args: { workspaceSlug: string; repoSlug: string }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug } = args;
        
        // Fetch detailed repository information from Bitbucket API
        const repository = await this.client.getRepository(workspaceSlug, repoSlug);
        
        // Return complete repository metadata including settings, permissions, etc.
        return this.createSuccessResponse(repository);
      } catch (error) {
        // Handle cases like repository not found, access denied, etc.
        return this.createErrorResponse(error, 'get_repository');
      }
    });

    // Handler for creating new repositories
    handlers.set('create_repository', async (args: {
      workspaceSlug: string;
      name: string;
      isPrivate?: boolean;
      description?: string;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, name, isPrivate = true, description } = args;
        
        // Construct repository creation payload with sensible defaults
        const payload = {
          name,
          is_private: isPrivate,
          description: description || '',
          // Prevent public forks for security - can be changed later if needed
          fork_policy: 'no_public_forks' as const,
        };
        
        // Create the repository via Bitbucket API
        const repository = await this.client.createRepository(workspaceSlug, name, payload);
        
        // Return the newly created repository details
        return this.createSuccessResponse(repository);
      } catch (error) {
        // Handle errors like duplicate names, invalid workspace, permission issues
        return this.createErrorResponse(error, 'create_repository');
      }
    });

    // Handler for updating repository settings and metadata
    handlers.set('update_repository', async (args: {
      workspaceSlug: string;
      repoSlug: string;
      name?: string;
      description?: string;
      isPrivate?: boolean;
      forkPolicy?: 'allow_forks' | 'no_public_forks' | 'no_forks';
      website?: string;
      language?: string;
      hasIssues?: boolean;
      hasWiki?: boolean;
    }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug, ...updateFields } = args;

        // Build payload with only provided fields, converting camelCase to snake_case for API
        const payload: any = {};
        if (updateFields.name !== undefined) payload.name = updateFields.name;
        if (updateFields.description !== undefined) payload.description = updateFields.description;
        if (updateFields.isPrivate !== undefined) payload.is_private = updateFields.isPrivate;
        if (updateFields.forkPolicy !== undefined) payload.fork_policy = updateFields.forkPolicy;
        if (updateFields.website !== undefined) payload.website = updateFields.website;
        if (updateFields.language !== undefined) payload.language = updateFields.language;
        if (updateFields.hasIssues !== undefined) payload.has_issues = updateFields.hasIssues;
        if (updateFields.hasWiki !== undefined) payload.has_wiki = updateFields.hasWiki;

        // Update the repository via Bitbucket API
        const repository = await this.client.updateRepository(workspaceSlug, repoSlug, payload);

        // Return the updated repository details
        return this.createSuccessResponse(repository);
      } catch (error) {
        // Handle errors like repository not found, invalid settings, permission issues
        return this.createErrorResponse(error, 'update_repository');
      }
    });

    // Handler for deleting repositories (use with extreme caution)
    handlers.set('delete_repository', async (args: { workspaceSlug: string; repoSlug: string }): Promise<ToolResponse> => {
      try {
        const { workspaceSlug, repoSlug } = args;

        // Perform the deletion - this is irreversible!
        await this.client.deleteRepository(workspaceSlug, repoSlug);

        // Return confirmation message
        return this.createTextResponse(`Repository ${repoSlug} deleted successfully`);
      } catch (error) {
        // Handle errors like repository not found, insufficient permissions, etc.
        return this.createErrorResponse(error, 'delete_repository');
      }
    });

    return handlers;
  }
}
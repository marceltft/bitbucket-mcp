/**
 * @fileoverview Consolidated repository management tool for v2.1.
 *
 * Replaces v2.0 tools: list_repositories, get_repository, create_repository, update_repository, delete_repository
 * Consolidates 5 tools into 1 with action-based routing.
 */

import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { ConsolidatedBaseTool } from '../consolidated-base-tool.js';
import { ToolHandler, ToolResponse } from '../base-tool.js';
import { ToolCategory } from '../../auth-capabilities.js';
import {
  RepositoryAction,
  ManageRepositoriesArgsSchema,
} from '../../types/consolidated-tools.js';
import { validateWithSchemaOrThrow, validateRequired } from '../../utils/index.js';

/**
 * Consolidated repository management tool for v2.1.
 *
 * Provides unified repository management operations with action-based routing.
 *
 * **Replaces v2.0 tools:**
 * - list_repositories
 * - get_repository
 * - create_repository
 * - update_repository
 * - delete_repository
 *
 * **Actions:**
 * - `list`: List repositories in a workspace
 * - `get`: Get detailed repository information
 * - `create`: Create a new repository
 * - `update`: Update repository settings and metadata
 * - `delete`: Delete a repository
 *
 * @example
 * ```typescript
 * // List repositories in workspace
 * const response = await tool.execute({
 *   action: 'list',
 *   workspaceSlug: 'my-workspace'
 * });
 *
 * // Create a new repository
 * const response = await tool.execute({
 *   action: 'create',
 *   workspaceSlug: 'my-workspace',
 *   name: 'my-repo',
 *   description: 'Repository description',
 *   isPrivate: true
 * });
 *
 * // Update repository
 * const response = await tool.execute({
 *   action: 'update',
 *   workspaceSlug: 'my-workspace',
 *   repoSlug: 'my-repo',
 *   description: 'Updated description',
 *   hasIssues: true
 * });
 * ```
 */
export class ManageRepositoriesTool extends ConsolidatedBaseTool<RepositoryAction> {
  getTools(): Tool[] {
    return [
      {
        name: 'manage_repositories',
        description:
          'Manage repositories: list, get, create, update, or delete repositories',
        inputSchema: {
          type: 'object',
          properties: {
            action: {
              type: 'string',
              enum: ['list', 'get', 'create', 'update', 'delete'],
              description: 'Action to perform: list, get, create, update, or delete repositories',
            },
            workspaceSlug: {
              type: 'string',
              description: 'Workspace slug (required)',
            },
            repoSlug: {
              type: 'string',
              description: 'Repository slug (required for get/update/delete)',
            },
            name: {
              type: 'string',
              description: 'Repository name (required for create, optional for update)',
            },
            description: {
              type: 'string',
              description: 'Repository description (optional)',
            },
            isPrivate: {
              type: 'boolean',
              description: 'Make repository private (optional)',
            },
            language: {
              type: 'string',
              description: 'Primary language (optional, for update)',
            },
            website: {
              type: 'string',
              description: 'Website URL (optional, for update)',
            },
            hasIssues: {
              type: 'boolean',
              description: 'Enable/disable issues (optional, for update)',
            },
            hasWiki: {
              type: 'boolean',
              description: 'Enable/disable wiki (optional, for update)',
            },
            forkPolicy: {
              type: 'string',
              enum: ['allow_forks', 'no_public_forks', 'no_forks'],
              description: 'Fork policy (optional, for update)',
            },
          },
          required: ['action', 'workspaceSlug'],
        },
      },
    ];
  }

  getHandlers(): Map<string, ToolHandler> {
    const handlers = new Map<string, ToolHandler>();

    handlers.set('list', this.handleListRepositories.bind(this));
    handlers.set('get', this.handleGetRepository.bind(this));
    handlers.set('create', this.handleCreateRepository.bind(this));
    handlers.set('update', this.handleUpdateRepository.bind(this));
    handlers.set('delete', this.handleDeleteRepository.bind(this));

    return handlers;
  }

  getToolCategory(): ToolCategory {
    return ToolCategory.REPOSITORY;
  }

  protected getActionHandler(action: RepositoryAction): ToolHandler | null {
    const handlers = this.getHandlers();
    return handlers.get(action) || null;
  }

  protected validateActionParams(action: RepositoryAction, args: Record<string, any>): void {
    // All actions require workspace
    validateRequired(args, ['workspaceSlug'], `manage_repositories.${action}`);

    switch (action) {
      case 'list':
        // Only requires workspace
        break;
      case 'get':
      case 'delete':
        validateRequired(args, ['repoSlug'], `manage_repositories.${action}`);
        break;
      case 'create':
        validateRequired(args, ['name'], `manage_repositories.${action}`);
        break;
      case 'update':
        validateRequired(args, ['repoSlug'], `manage_repositories.${action}`);
        break;
    }
  }

  /**
   * Handler for listing repositories in a workspace.
   *
   * @param args - Tool arguments (workspace)
   * @returns List of repositories with metadata
   */
  private async handleListRepositories(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageRepositoriesArgsSchema,
          args,
          'manage_repositories.list'
        );

        const typedArgs = args as Record<string, string>;

        // Fetch repositories
        const result = await this.client.getRepositories(typedArgs.workspaceSlug);

        return {
          repositories: result.values,
          count: result.values.length,
          page: result.page || 1,
          pageLen: result.pagelen || result.values.length,
          nextUrl: result.next,
        };
      },
      {
        toolName: 'manage_repositories',
        operationName: 'list_repositories',
        args,
      }
    );
  }

  /**
   * Handler for getting detailed information about a repository.
   *
   * @param args - Tool arguments (must include repoSlug)
   * @returns Detailed repository information
   */
  private async handleGetRepository(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageRepositoriesArgsSchema,
          args,
          'manage_repositories.get'
        );

        const typedArgs = args as Record<string, string>;

        // Fetch repository details
        const repository = await this.client.getRepository(
          typedArgs.workspaceSlug,
          typedArgs.repoSlug
        );

        return repository;
      },
      {
        toolName: 'manage_repositories',
        operationName: 'get_repository',
        args,
      }
    );
  }

  /**
   * Handler for creating a new repository.
   *
   * @param args - Tool arguments (must include name)
   * @returns Created repository information
   */
  private async handleCreateRepository(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageRepositoriesArgsSchema,
          args,
          'manage_repositories.create'
        );

        const typedArgs = args as Record<string, unknown>;

        // Build repository creation payload
        const payload: Record<string, unknown> = {};

        if (typedArgs.description !== undefined && typedArgs.description !== null) {
          payload.description = typedArgs.description;
        }

        if (typedArgs.isPrivate !== undefined && typedArgs.isPrivate !== null) {
          payload.is_private = typedArgs.isPrivate;
        }

        // Create repository
        const repository = await this.client.createRepository(
          typedArgs.workspaceSlug as string,
          typedArgs.name as string,
          payload
        );

        return repository;
      },
      {
        toolName: 'manage_repositories',
        operationName: 'create_repository',
        args,
      }
    );
  }

  /**
   * Handler for updating repository settings.
   *
   * @param args - Tool arguments (must include repoSlug, optional update fields)
   * @returns Updated repository information
   */
  private async handleUpdateRepository(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageRepositoriesArgsSchema,
          args,
          'manage_repositories.update'
        );

        const typedArgs = args as Record<string, unknown>;

        // Build update payload from optional fields
        const payload: Record<string, unknown> = {};

        const fields = ['name', 'description', 'isPrivate', 'language', 'website', 'hasIssues', 'hasWiki', 'forkPolicy'];
        for (const field of fields) {
          if (typedArgs[field] !== undefined && typedArgs[field] !== null) {
            payload[field] = typedArgs[field];
          }
        }

        // Update repository
        const repository = await this.client.updateRepository(
          typedArgs.workspaceSlug as string,
          typedArgs.repoSlug as string,
          payload
        );

        return repository;
      },
      {
        toolName: 'manage_repositories',
        operationName: 'update_repository',
        args,
      }
    );
  }

  /**
   * Handler for deleting a repository.
   *
   * @param args - Tool arguments (must include repoSlug)
   * @returns Confirmation of deletion
   */
  private async handleDeleteRepository(args: Record<string, unknown>): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        // Validate arguments
        validateWithSchemaOrThrow(
          ManageRepositoriesArgsSchema,
          args,
          'manage_repositories.delete'
        );

        const typedArgs = args as Record<string, string>;

        // Delete repository
        await this.client.deleteRepository(typedArgs.workspaceSlug, typedArgs.repoSlug);

        return {
          status: 'deleted',
          workspaceSlug: typedArgs.workspaceSlug,
          repoSlug: typedArgs.repoSlug,
          message: `Repository ${typedArgs.repoSlug} deleted successfully`,
        };
      },
      {
        toolName: 'manage_repositories',
        operationName: 'delete_repository',
        args,
      }
    );
  }
}

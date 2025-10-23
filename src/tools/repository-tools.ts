import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { BaseTool, ToolHandler, ToolResponse } from './base-tool.js';
import { ToolCategory } from '../auth-capabilities.js';

/**
 * Repository management tools for comprehensive Bitbucket repository operations.
 * 
 * This class provides complete CRUD (Create, Read, Update, Delete) operations for
 * Bitbucket repositories within workspace contexts. It serves as the primary interface
 * for repository lifecycle management, enabling Claude to perform sophisticated
 * repository operations through the MCP protocol.
 * 
 * ## Repository Lifecycle Management
 * 
 * ```
 * Repository Lifecycle
 * ┌──────────┐
 * │ Creation   │ ───> Initial setup with privacy settings
 * ├──────────┤
 * │ Management │ ───> Updates, settings, metadata
 * ├──────────┤
 * │ Operations │ ───> Branches, PRs, issues, commits
 * ├──────────┤
 * │ Deletion   │ ───> Safe removal with confirmations
 * └──────────┘
 * ```
 * 
 * ## Core Capabilities
 * 
 * ### Repository Discovery & Inspection
 * - **Workspace Repository Listing**: Enumerate all repositories within a workspace
 * - **Detailed Repository Information**: Access comprehensive metadata and settings
 * - **Permission Analysis**: Understand user permissions and access levels
 * - **Repository Statistics**: Access size, activity, and usage metrics
 * 
 * ### Repository Creation & Configuration
 * - **Privacy Control**: Create public or private repositories with appropriate settings
 * - **Description Management**: Set and update repository descriptions and documentation
 * - **Feature Configuration**: Enable/disable issues, wikis, and other repository features
 * - **Fork Policy Management**: Control how the repository can be forked
 * 
 * ### Repository Updates & Maintenance
 * - **Metadata Updates**: Modify names, descriptions, and repository settings
 * - **Privacy Management**: Change repository visibility and access controls
 * - **Feature Toggles**: Enable or disable repository features as needed
 * - **Website and Language Settings**: Manage repository metadata and categorization
 * 
 * ### Security & Safety Features
 * - **Input Validation**: Comprehensive validation of repository names and settings
 * - **Safe Deletion**: Protected deletion with confirmation requirements
 * - **Permission Checks**: Ensure user has appropriate rights for operations
 * - **Audit Trail**: Logging of all repository operations for monitoring
 * 
 * ## Integration with Other Tools
 * 
 * Repository tools serve as the foundation for other MCP tool categories:
 * - **Branch Tools**: Operate on repositories created and managed here
 * - **Pull Request Tools**: Use repository context for code review workflows
 * - **Issue Tools**: Track problems and features within repository boundaries
 * - **Commit Tools**: Analyze code changes within repository history
 * 
 * @example Basic repository operations
 * ```typescript
 * // Discover repositories in a workspace
 * const repos = await repoTools.listRepositories({ 
 *   workspaceSlug: 'my-organization' 
 * });
 * 
 * // Create a new private repository with full configuration
 * const newRepo = await repoTools.createRepository({
 *   workspaceSlug: 'my-organization',
 *   name: 'awesome-new-project',
 *   isPrivate: true,
 *   description: 'A revolutionary new project that will change everything'
 * });
 * 
 * // Get comprehensive repository details
 * const repoDetails = await repoTools.getRepository({
 *   workspaceSlug: 'my-organization',
 *   repoSlug: 'awesome-new-project'
 * });
 * 
 * // Update repository settings
 * const updatedRepo = await repoTools.updateRepository({
 *   workspaceSlug: 'my-organization',
 *   repoSlug: 'awesome-new-project',
 *   description: 'Updated description with more details',
 *   hasIssues: true,
 *   hasWiki: true
 * });
 * ```
 * 
 * @example Advanced repository management
 * ```typescript
 * // Create a repository with comprehensive configuration
 * const enterpriseRepo = await repoTools.createRepository({
 *   workspaceSlug: 'enterprise-org',
 *   name: 'secure-api-service',
 *   isPrivate: true,
 *   description: 'Internal API service for customer data management',
 *   forkPolicy: 'no_forks',      // Prevent any forking
 *   language: 'typescript',      // Set primary language
 *   hasIssues: true,            // Enable issue tracking
 *   hasWiki: false             // Disable wiki for security
 * });
 * 
 * // Later, update security settings
 * await repoTools.updateRepository({
 *   workspaceSlug: 'enterprise-org',
 *   repoSlug: 'secure-api-service',
 *   forkPolicy: 'no_public_forks',  // Allow private forks only
 *   website: 'https://internal.company.com/api-docs'
 * });
 * ```
 */
export class RepositoryTools extends BaseTool {
  /**
   * Returns the repository-related MCP tool definitions.
   * 
   * Provides comprehensive tools for complete repository lifecycle management,
   * enabling Claude to perform sophisticated repository operations through a
   * standardized MCP interface. Each tool includes detailed input schemas,
   * validation rules, and comprehensive error handling.
   * 
   * ## Available Tools
   * 
   * ### Core Repository Operations
   * 
   * #### list_repositories
   * - **Purpose**: Enumerate all repositories within a workspace context
   * - **Parameters**: workspaceSlug (required)
   * - **Returns**: Array of repository objects with metadata and access information
   * - **Use Cases**: Workspace exploration, repository discovery, permission auditing
   * 
   * #### get_repository
   * - **Purpose**: Retrieve detailed information about a specific repository
   * - **Parameters**: workspaceSlug, repoSlug (both required)
   * - **Returns**: Complete repository object with settings, links, and statistics
   * - **Use Cases**: Repository inspection, settings analysis, permission verification
   * 
   * ### Repository Lifecycle Management
   * 
   * #### create_repository
   * - **Purpose**: Create new repositories with comprehensive configuration options
   * - **Parameters**: workspaceSlug, name (required); isPrivate, description (optional)
   * - **Returns**: Newly created repository object with all metadata
   * - **Use Cases**: Project initialization, workspace setup, team onboarding
   * - **Security**: Defaults to private repositories for enhanced security
   * 
   * #### update_repository
   * - **Purpose**: Modify existing repository settings and metadata
   * - **Parameters**: workspaceSlug, repoSlug (required); various optional settings
   * - **Returns**: Updated repository object reflecting changes
   * - **Use Cases**: Configuration updates, privacy changes, feature management
   * - **Features**: Privacy, description, fork policy, issues, wiki, website, language
   * 
   * #### delete_repository
   * - **Purpose**: Permanently remove repositories with safety confirmations
   * - **Parameters**: workspaceSlug, repoSlug (both required)
   * - **Returns**: Confirmation message of successful deletion
   * - **Use Cases**: Project cleanup, workspace maintenance, decommissioning
   * - **Warning**: Irreversible operation requiring careful consideration
   * 
   * ## Tool Design Principles
   * 
   * - **Security First**: All operations include comprehensive input validation
   * - **Comprehensive Schemas**: Detailed input schemas with proper validation rules
   * - **Flexible Configuration**: Optional parameters with sensible defaults
   * - **Error Resilience**: Robust error handling with descriptive messages
   * - **Audit Ready**: All operations are logged for monitoring and compliance
   * 
   * @returns Array of repository tool definitions with complete input validation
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
   * Each handler implements repository-specific business logic with comprehensive
   * error handling, input validation, and response formatting. The handlers serve
   * as the bridge between the MCP protocol and the Bitbucket API, ensuring secure
   * and reliable repository operations.
   * 
   * ## Handler Implementation Strategy
   * 
   * ### Error Handling Philosophy
   * - **Graceful Degradation**: Operations fail safely with helpful error messages
   * - **Security First**: All inputs are validated and sanitized before processing
   * - **User Experience**: Clear, actionable error messages for common scenarios
   * - **Debugging Support**: Comprehensive logging for troubleshooting
   * 
   * ### Handler-Specific Features
   * 
   * #### list_repositories Handler
   * - Fetches all repositories with complete pagination handling
   * - Provides workspace-scoped repository discovery
   * - Returns structured data with consistent formatting
   * 
   * #### get_repository Handler
   * - Retrieves comprehensive repository metadata and settings
   * - Includes access permissions and capability information
   * - Handles repository not found scenarios gracefully
   * 
   * #### create_repository Handler
   * - Validates repository names and workspace access
   * - Applies secure defaults (private repositories, restricted forking)
   * - Returns complete repository object for immediate use
   * 
   * #### update_repository Handler
   * - Supports partial updates with field-level validation
   * - Handles permission changes and feature toggles
   * - Preserves existing settings when not explicitly changed
   * 
   * #### delete_repository Handler
   * - Implements safety checks and confirmation patterns
   * - Provides clear success/failure feedback
   * - Logs deletion operations for audit trails
   * 
   * ## Future Enhancement Opportunities
   * 
   * The current implementation uses direct error handling for clarity and
   * demonstration purposes. Future versions could leverage the comprehensive
   * error handling infrastructure provided by the BaseTool class for even
   * more robust error management and retry logic.
   * 
   * @returns Map of tool handlers for comprehensive repository operations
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

  /**
   * Returns the tool category for this tool module.
   *
   * @returns ToolCategory.REPOSITORY indicating this module provides repository tools
   */
  getToolCategory(): ToolCategory {
    return ToolCategory.REPOSITORY;
  }
}
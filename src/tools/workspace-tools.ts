import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { BaseTool, ToolHandler, ToolResponse } from './base-tool.js';
import { WorkspaceInputSchema } from '../types/index.js';
import { ToolCategory } from '../auth-capabilities.js';

// =============================================================================
// INPUT VALIDATION SCHEMAS
// =============================================================================

/**
 * Zod schema for validating get_workspace tool inputs.
 * 
 * Extends the base WorkspaceInputSchema with additional validation rules specific
 * to workspace operations. Ensures workspace slugs follow Bitbucket's naming
 * conventions and prevents injection attacks through input sanitization.
 * 
 * Workspace slugs must be alphanumeric with hyphens and underscores only,
 * following Bitbucket's URL-safe naming requirements.
 * 
 * @example
 * ```typescript
 * const validatedInput = GetWorkspaceInputSchema.parse({
 *   workspace: 'my-organization-2024'
 * });
 * ```
 */
const GetWorkspaceInputSchema = WorkspaceInputSchema.pick({ workspace: true }).extend({
  workspace: z.string().min(1, 'Workspace slug is required').regex(/^[a-zA-Z0-9_-]+$/, 'Invalid workspace format'),
});

/**
 * Workspace management tools for Bitbucket organizational operations.
 * 
 * This class provides comprehensive tools for discovering, inspecting, and managing
 * Bitbucket workspaces. Workspaces represent the top-level organizational unit in
 * Bitbucket and serve as containers for repositories, teams, user permissions,
 * and organizational settings.
 * 
 * ## Workspace Hierarchy in Bitbucket
 * 
 * ```
 * Workspace (Organization)
 * ├── Repositories
 * ├── Teams & Members
 * ├── Projects
 * ├── Settings & Permissions
 * └── Billing & Plans
 * ```
 * 
 * ## Key Capabilities
 * 
 * - **Workspace Discovery**: List all workspaces accessible to the authenticated user
 * - **Detailed Inspection**: Get comprehensive workspace information and metadata
 * - **Validation & Security**: Handle workspace slug validation and input sanitization
 * - **Permission Context**: Understand user's role and permissions within workspaces
 * 
 * ## Integration with Other Tools
 * 
 * Workspace operations serve as the foundation for all other MCP tools:
 * - Repository tools require workspace context for operations
 * - Branch and pull request tools inherit workspace permissions
 * - Issue tracking operates within workspace boundaries
 * - User authentication scopes are applied at workspace level
 * 
 * ## Typical Workflow
 * 
 * 1. **Discovery**: List accessible workspaces to understand available organizations
 * 2. **Selection**: Choose appropriate workspace for repository operations
 * 3. **Context**: Use workspace information to guide subsequent tool operations
 * 4. **Validation**: Ensure user has required permissions for intended operations
 * 
 * @example Basic workspace discovery
 * ```typescript
 * // Discover all accessible workspaces
 * const workspaces = await workspaceTools.listWorkspaces();
 * 
 * // Get detailed information for a specific workspace
 * const workspace = await workspaceTools.getWorkspace({ 
 *   workspace: 'my-organization' 
 * });
 * 
 * // Use workspace information to understand capabilities
 * console.log(`Workspace: ${workspace.name}`);
 * console.log(`Repositories: ${workspace.links.repositories.href}`);
 * console.log(`Type: ${workspace.type}`); // 'team' or 'user'
 * ```
 * 
 * @example Integration with repository operations
 * ```typescript
 * // First, discover workspaces
 * const workspaces = await workspaceTools.listWorkspaces();
 * 
 * // Then use workspace context for repository operations
 * for (const workspace of workspaces.values) {
 *   const repos = await repositoryTools.listRepositories({
 *     workspaceSlug: workspace.slug
 *   });
 *   console.log(`${workspace.name}: ${repos.length} repositories`);
 * }
 * ```
 */
export class WorkspaceTools extends BaseTool {
  /**
   * Returns the workspace-related MCP tool definitions.
   * 
   * Provides comprehensive tools for workspace discovery and inspection that enable
   * Claude to understand the organizational structure and available resources within
   * Bitbucket. These tools form the foundation for all subsequent repository and
   * project management operations.
   * 
   * ## Available Tools
   * 
   * ### list_workspaces
   * - **Purpose**: Discovers all workspaces accessible to the authenticated user
   * - **Parameters**: None (uses authenticated user context)
   * - **Returns**: Array of workspace objects with basic metadata
   * - **Use Case**: Initial workspace discovery and selection
   * 
   * ### get_workspace
   * - **Purpose**: Retrieves detailed information about a specific workspace
   * - **Parameters**: workspace (string) - The workspace slug to inspect
   * - **Returns**: Complete workspace object with links, permissions, and metadata
   * - **Use Case**: Understanding workspace capabilities and structure
   * 
   * ## Tool Integration Pattern
   * 
   * These tools follow the standard MCP pattern:
   * 1. Input validation using Zod schemas
   * 2. Standardized error handling with descriptive messages
   * 3. Consistent response formatting for Claude integration
   * 4. Comprehensive logging for debugging and monitoring
   * 
   * @returns Array of workspace tool definitions with complete input schemas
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
   * Each handler implements workspace-specific business logic with comprehensive
   * error handling, input validation, and response formatting. The handlers
   * coordinate between the MCP protocol and the Bitbucket API client to provide
   * seamless workspace management capabilities.
   * 
   * ## Handler Implementation Details
   * 
   * ### list_workspaces Handler
   * - **Functionality**: Fetches all accessible workspaces with pagination handling
   * - **API Integration**: Uses getAllWorkspaces() method for complete data retrieval
   * - **Response Format**: Structured response with workspace array and metadata
   * - **Error Handling**: Manages authentication errors and API rate limiting
   * 
   * ### get_workspace Handler
   * - **Functionality**: Retrieves detailed workspace information with validation
   * - **Input Validation**: Uses GetWorkspaceInputSchema for slug validation
   * - **API Integration**: Direct workspace lookup with comprehensive error handling
   * - **Security**: Sanitizes workspace slug to prevent injection attacks
   * 
   * ## Error Handling Strategies
   * 
   * - **Authentication Errors**: Clear messages for token issues or expired sessions
   * - **Permission Errors**: Informative responses for workspace access restrictions
   * - **Not Found Errors**: Helpful guidance when workspaces don't exist
   * - **Rate Limiting**: Automatic retry logic with exponential backoff
   * 
   * @returns Map of tool handlers for comprehensive workspace operations
   */
  getHandlers(): Map<string, ToolHandler> {
    const handlers = new Map<string, ToolHandler>();

    // Handler for listing all accessible workspaces
    handlers.set('list_workspaces', async (args: any): Promise<ToolResponse> => {
      return this.createToolResponse(
        async () => {
          // Fetch all workspaces accessible to the authenticated user (all pages)
          const workspaces = await this.client.getAllWorkspaces();

          // Return structured response with complete workspace data
          return {
            workspaces: workspaces,
            count: workspaces.length,
            page: 1,
            size: workspaces.length,
          };
        },
        {
          toolName: 'list_workspaces',
          operationName: 'get_all_workspaces',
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

  /**
   * Returns the tool category for this tool module.
   *
   * @returns ToolCategory.WORKSPACE indicating this module provides workspace tools
   */
  getToolCategory(): ToolCategory {
    return ToolCategory.WORKSPACE;
  }
}
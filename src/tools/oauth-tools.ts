import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { BaseTool, ToolHandler, ToolResponse } from './base-tool.js';
import { BitbucketOAuthService } from '../oauth-service.js';
import { BitbucketClient } from '../clients/index.js';
import { sanitizeString } from '../types/index.js';

// =============================================================================
// INPUT VALIDATION SCHEMAS
// =============================================================================

/**
 * Zod schema for validating get_auth_url tool inputs.
 * 
 * Defines the structure and validation rules for OAuth authorization URL generation.
 * Provides sensible defaults for common OAuth scenarios while allowing customization
 * for specific integration requirements.
 * 
 * @example
 * ```typescript
 * const validatedInput = GetAuthUrlInputSchema.parse({
 *   scopes: ['repository', 'pullrequest:write'],
 *   redirect_uri: 'http://localhost:8080/callback'
 * });
 * ```
 */
const GetAuthUrlInputSchema = z.object({
  /**
   * OAuth scopes to request from Bitbucket.
   * Defaults to repository and pull request write permissions.
   */
  scopes: z.array(z.string()).optional().default(['repository', 'pullrequest:write']),
  /**
   * OAuth callback URL where Bitbucket will redirect after authorization.
   * If not provided, uses the configured server port dynamically.
   */
  redirect_uri: z.string().optional(),
});

/**
 * Zod schema for validating exchange_code_for_token tool inputs.
 * 
 * Ensures the authorization code is present and validates that the redirect URI
 * matches exactly with the one used during the authorization step. This validation
 * is critical for OAuth security and prevents authorization code interception attacks.
 * 
 * @example
 * ```typescript
 * const validatedInput = ExchangeCodeInputSchema.parse({
 *   code: 'temporary_authorization_code_from_bitbucket',
 *   redirect_uri: 'http://localhost:8080/callback'
 * });
 * ```
 */
const ExchangeCodeInputSchema = z.object({
  /**
   * Authorization code received from Bitbucket OAuth callback.
   * This is a temporary code that can be exchanged for an access token.
   */
  code: z.string().min(1, 'Authorization code is required'),
  /**
   * OAuth callback URL - must exactly match the one used for authorization.
   * If not provided, uses the configured server port dynamically.
   */
  redirect_uri: z.string().optional(),
});

/**
 * OAuth authentication tools for secure Bitbucket API access.
 * 
 * This class implements the complete OAuth 2.0 authorization code flow for Bitbucket,
 * providing secure authentication without requiring users to share their credentials.
 * It integrates seamlessly with the MCP protocol to enable Claude to authenticate
 * and access Bitbucket resources on behalf of users.
 * 
 * ## OAuth 2.0 Flow Implementation
 * 
 * The OAuth flow consists of two main steps:
 * 1. **Authorization URL Generation**: Creates a secure URL for user authorization
 * 2. **Token Exchange**: Exchanges the authorization code for access/refresh tokens
 * 
 * ## Security Features
 * 
 * - **Secure Token Storage**: Tokens are encrypted and stored securely
 * - **Automatic Token Refresh**: Handles token expiration transparently
 * - **Scope Validation**: Ensures only requested permissions are granted
 * - **CSRF Protection**: Uses state parameters to prevent cross-site attacks
 * 
 * ## Integration with MCP Protocol
 * 
 * These tools are designed to work seamlessly with Claude's tool execution system:
 * - Input validation using Zod schemas ensures type safety
 * - Standardized error handling provides clear feedback to users
 * - Response formatting follows MCP conventions for consistent behavior
 * 
 * ## Typical Usage Pattern
 * 
 * 1. User requests Bitbucket access through Claude
 * 2. Tool generates authorization URL with appropriate scopes
 * 3. User visits URL and grants permissions to the application
 * 4. Bitbucket redirects to callback URL with authorization code
 * 5. Tool exchanges code for access tokens and stores them securely
 * 6. Subsequent API calls use stored tokens automatically
 * 
 * @example Basic OAuth flow
 * ```typescript
 * // 1. Generate authorization URL with required scopes
 * const authResponse = await oauthTools.getAuthUrl({ 
 *   scopes: ['repository', 'pullrequest:write'],
 *   redirect_uri: 'http://localhost:8080/callback'
 * });
 * 
 * // 2. User visits authResponse.authorization_url and authorizes
 * // 3. Exchange the received authorization code for tokens
 * const tokenResponse = await oauthTools.exchangeCodeForToken({ 
 *   code: 'authorization_code_from_callback',
 *   redirect_uri: 'http://localhost:8080/callback'
 * });
 * 
 * // 4. Tokens are now stored and ready for API operations
 * ```
 * 
 * @example Advanced scope configuration
 * ```typescript
 * // Request specific scopes based on intended operations
 * const authUrl = await oauthTools.getAuthUrl({
 *   scopes: [
 *     'repository',           // Read/write repository access
 *     'pullrequest:write',    // Create and manage pull requests
 *     'issue:write',          // Manage issues
 *     'account'               // Read account information
 *   ]
 * });
 * ```
 */
export class OAuthTools extends BaseTool {
  /** 
   * OAuth service instance for handling Bitbucket OAuth 2.0 operations.
   * Manages token generation, storage, and refresh logic.
   */
  private oauthService: BitbucketOAuthService;

  /**
   * Constructs a new OAuthTools instance.
   * 
   * @param client - Bitbucket API client for authenticated requests
   * @param oauthService - OAuth service for handling authentication flow
   */
  constructor(client: BitbucketClient, oauthService: BitbucketOAuthService) {
    super(client);
    this.oauthService = oauthService;
  }

  /**
   * Returns the OAuth-related MCP tool definitions.
   * 
   * Provides tools for the complete OAuth 2.0 authentication flow:
   * - get_auth_url: Generates authorization URLs
   * - exchange_code_for_token: Exchanges codes for access tokens
   * 
   * @returns Array of OAuth tool definitions
   */
  getTools(): Tool[] {
    return [
      {
        name: 'get_auth_url',
        description: 'Get OAuth authorization URL for Bitbucket authentication',
        inputSchema: {
          type: 'object',
          properties: {
            scopes: {
              type: 'array',
              items: { type: 'string' },
              description: 'OAuth scopes (default: repository, pullrequest:write)',
              default: ['repository', 'pullrequest:write'],
            },
            redirect_uri: {
              type: 'string',
              description: 'OAuth callback URL (default: http://localhost:8080/callback)',
              default: 'http://localhost:8080/callback',
            },
          },
        },
      },
      {
        name: 'exchange_code_for_token',
        description: 'Exchange OAuth authorization code for access token',
        inputSchema: {
          type: 'object',
          properties: {
            code: {
              type: 'string',
              description: 'Authorization code from OAuth callback',
            },
            redirect_uri: {
              type: 'string',
              description: 'OAuth callback URL (must match the one used for authorization)',
              default: 'http://localhost:8080/callback',
            },
          },
          required: ['code'],
        },
      },
    ];
  }

  /**
   * Returns the map of tool names to their handler functions.
   * 
   * Each handler implements the OAuth-specific logic:
   * - Authorization URL generation with proper scope and redirect handling
   * - Authorization code exchange with token storage and validation
   * 
   * @returns Map of tool handlers for OAuth operations
   */
  getHandlers(): Map<string, ToolHandler> {
    const handlers = new Map<string, ToolHandler>();

    // Handler for generating OAuth authorization URLs
    handlers.set('get_auth_url', async (args: any): Promise<ToolResponse> => {
      return this.createToolResponse(
        async () => {
          // Validate and sanitize input parameters
          const validatedArgs = this.validateAndSanitizeInput(GetAuthUrlInputSchema, args, 'get_auth_url');
          
          // Generate the authorization URL with specified scopes and redirect URI
          const authUrl = this.oauthService.getAuthorizationUrl(validatedArgs.scopes, validatedArgs.redirect_uri);
          
          return {
            authorization_url: authUrl,
            instructions: 'Visit this URL to authorize the application, then use the code from the callback to exchange for a token.',
            scopes: validatedArgs.scopes,
            redirect_uri: validatedArgs.redirect_uri,
          };
        },
        {
          toolName: 'get_auth_url',
          operationName: 'generate_oauth_url',
          args,
          // Custom formatter to provide user-friendly instructions
          formatter: (data) => this.createTextResponse(
            `Visit this URL to authorize the application:\n${data.authorization_url}\n\nAfter authorization, use the code from the callback URL with the exchange_code_for_token tool.`
          ),
        }
      );
    });

    // Handler for exchanging authorization codes for access tokens
    handlers.set('exchange_code_for_token', async (args: any): Promise<ToolResponse> => {
      return this.createToolResponse(
        async () => {
          // Validate and sanitize the authorization code and redirect URI
          const validatedArgs = this.validateAndSanitizeInput(ExchangeCodeInputSchema, args, 'exchange_code_for_token');
          
          // Exchange the authorization code for access and refresh tokens
          const tokenInfo = await this.oauthService.exchangeCodeForToken(validatedArgs.code, validatedArgs.redirect_uri);
          
          // Return success information without exposing actual token values
          return {
            success: true,
            message: 'Access token obtained successfully',
            token_info: {
              has_access_token: !!tokenInfo.accessToken,
              has_refresh_token: !!tokenInfo.refreshToken,
              expires_at: tokenInfo.expiresAt,
              token_type: tokenInfo.tokenType,
            },
            instructions: 'Authentication successful. You can now use all Bitbucket tools.',
          };
        },
        {
          toolName: 'exchange_code_for_token',
          operationName: 'exchange_oauth_code',
          args,
          // Custom formatter to provide detailed status information
          formatter: (data) => this.createTextResponse(
            `${data.message}\n\nToken Information:\n- Access Token: ${data.token_info.has_access_token ? 'Obtained' : 'Not obtained'}\n- Refresh Token: ${data.token_info.has_refresh_token ? 'Obtained' : 'Not obtained'}\n- Token Type: ${data.token_info.token_type}\n- Expires At: ${data.token_info.expires_at ? new Date(data.token_info.expires_at).toISOString() : 'No expiration info'}\n\n${data.instructions}`
          ),
        }
      );
    });

    return handlers;
  }
}
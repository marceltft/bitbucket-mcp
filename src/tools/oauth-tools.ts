import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { BaseTool, ToolHandler, ToolResponse } from './base-tool.js';
import { BitbucketOAuthService } from '../oauth-service.js';
import { BitbucketClient } from '../bitbucket-client.js';
import { sanitizeString } from '../types.js';

// Input validation schemas using Zod for type-safe OAuth parameter validation
/**
 * Zod schema for validating get_auth_url tool inputs.
 * Defines the structure and defaults for OAuth authorization URL generation.
 */
const GetAuthUrlInputSchema = z.object({
  /** 
   * OAuth scopes to request from Bitbucket.
   * Defaults to repository and pull request write permissions.
   */
  scopes: z.array(z.string()).optional().default(['repository', 'pullrequest:write']),
  /** 
   * OAuth callback URL where Bitbucket will redirect after authorization.
   * Must match the URL configured in the Bitbucket OAuth consumer settings.
   */
  redirect_uri: z.string().optional().default('http://localhost:8080/callback'),
});

/**
 * Zod schema for validating exchange_code_for_token tool inputs.
 * Ensures the authorization code is present and the redirect URI matches.
 */
const ExchangeCodeInputSchema = z.object({
  /** 
   * Authorization code received from Bitbucket OAuth callback.
   * This is a temporary code that can be exchanged for an access token.
   */
  code: z.string().min(1, 'Authorization code is required'),
  /** 
   * OAuth callback URL - must exactly match the one used for authorization.
   * Bitbucket validates this to prevent authorization code interception.
   */
  redirect_uri: z.string().optional().default('http://localhost:8080/callback'),
});

/**
 * OAuth authentication tools for Bitbucket API access.
 * 
 * This class provides tools for the OAuth 2.0 authentication flow with Bitbucket.
 * It handles the complete flow from authorization URL generation to token exchange.
 * 
 * The OAuth flow consists of two main steps:
 * 1. Generate an authorization URL for the user to visit
 * 2. Exchange the resulting authorization code for access and refresh tokens
 * 
 * Once authenticated, the tokens are automatically stored and used for subsequent
 * API requests throughout the session.
 * 
 * @example
 * ```typescript
 * // 1. Get authorization URL
 * const authUrl = await oauthTools.getAuthUrl({ 
 *   scopes: ['repository', 'pullrequest:write'] 
 * });
 * 
 * // 2. User visits URL and authorizes, then we exchange the code
 * const tokens = await oauthTools.exchangeCodeForToken({ 
 *   code: 'authorization_code_from_callback' 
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
import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { BaseTool, ToolHandler, ToolResponse } from './base-tool.js';
import { BitbucketOAuthService } from '../oauth-service.js';
import { BitbucketClient } from '../bitbucket-client.js';
import { sanitizeString } from '../types.js';

// Input validation schemas
const GetAuthUrlInputSchema = z.object({
  scopes: z.array(z.string()).optional().default(['repository', 'pullrequest:write']),
  redirect_uri: z.string().optional().default('http://localhost:8080/callback'),
});

const ExchangeCodeInputSchema = z.object({
  code: z.string().min(1, 'Authorization code is required'),
  redirect_uri: z.string().optional().default('http://localhost:8080/callback'),
});

export class OAuthTools extends BaseTool {
  private oauthService: BitbucketOAuthService;

  constructor(client: BitbucketClient, oauthService: BitbucketOAuthService) {
    super(client);
    this.oauthService = oauthService;
  }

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

  getHandlers(): Map<string, ToolHandler> {
    const handlers = new Map<string, ToolHandler>();

    handlers.set('get_auth_url', async (args: any): Promise<ToolResponse> => {
      return this.createToolResponse(
        async () => {
          const validatedArgs = this.validateAndSanitizeInput(GetAuthUrlInputSchema, args, 'get_auth_url');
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
          formatter: (data) => this.createTextResponse(
            `Visit this URL to authorize the application:\n${data.authorization_url}\n\nAfter authorization, use the code from the callback URL with the exchange_code_for_token tool.`
          ),
        }
      );
    });

    handlers.set('exchange_code_for_token', async (args: any): Promise<ToolResponse> => {
      return this.createToolResponse(
        async () => {
          const validatedArgs = this.validateAndSanitizeInput(ExchangeCodeInputSchema, args, 'exchange_code_for_token');
          const tokenInfo = await this.oauthService.exchangeCodeForToken(validatedArgs.code, validatedArgs.redirect_uri);
          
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
          formatter: (data) => this.createTextResponse(
            `${data.message}\n\nToken Information:\n- Access Token: ${data.token_info.has_access_token ? 'Obtained' : 'Not obtained'}\n- Refresh Token: ${data.token_info.has_refresh_token ? 'Obtained' : 'Not obtained'}\n- Token Type: ${data.token_info.token_type}\n- Expires At: ${data.token_info.expires_at ? new Date(data.token_info.expires_at).toISOString() : 'No expiration info'}\n\n${data.instructions}`
          ),
        }
      );
    });

    return handlers;
  }
}
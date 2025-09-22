#!/usr/bin/env node

// Load environment variables from .env file
import dotenv from 'dotenv';
dotenv.config();

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from '@modelcontextprotocol/sdk/types.js';
import { BitbucketClient } from './bitbucket-client.js';
import { BitbucketOAuthService } from './oauth-service.js';
import { TokenStorage } from './token-storage.js';
import { createLogger } from './logger.js';
import { createErrorHandler } from './error-handler.js';
import { createRateLimiter } from './rate-limiter.js';
import { ConfigManager, getConfig } from './config.js';
import {
  OAuthTools,
  WorkspaceTools,
  RepositoryTools,
  BranchTools,
  PullRequestTools,
  BaseTool,
  ToolHandler,
} from './tools/index.js';

class BitbucketMCPServer {
  private server: Server;
  private bitbucketClient?: BitbucketClient;
  private oauthService?: BitbucketOAuthService;
  private tokenStorage?: TokenStorage;
  private toolModules: BaseTool[] = [];
  private toolHandlers: Map<string, ToolHandler> = new Map();
  private configManager: ConfigManager;
  private isInitialized = false;
  private logger!: ReturnType<typeof createLogger>;

  constructor() {
    this.server = new Server(
      {
        name: 'bitbucket-mcp',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    // Initialize configuration and services
    this.configManager = ConfigManager.getInstance();
    this.initializeServices();
  }

  private async initializeServices(): Promise<void> {
    try {
      // Validate configuration
      const validation = this.configManager.validateConfig();
      if (!validation.isValid) {
        console.error('Configuration validation failed:');
        validation.errors.forEach(error => console.error(`  - ${error}`));
        process.exit(1);
      }

      const serverConfig = this.configManager.getServerConfig();
      const oauthConfig = this.configManager.getOAuthConfig();

      // Initialize logger
      this.logger = createLogger({
        level: serverConfig.logLevel,
        service: 'bitbucket-mcp',
        version: '1.0.0',
      });

      this.logger.info('Initializing Bitbucket MCP Server', {
        operation: 'server_init',
        config: this.configManager.getConfigSummary(),
      });

      // Initialize error handler
      createErrorHandler({
        maxRetries: 3,
        baseDelay: 1000,
        maxDelay: 30000,
        backoffFactor: 2,
      });

      // Initialize rate limiter
      createRateLimiter(serverConfig.rateLimit);

      // Initialize token storage if configured
      if (serverConfig.tokenStorage) {
        this.tokenStorage = new TokenStorage(serverConfig.tokenStorage);
        this.logger.info('Token storage initialized', {
          operation: 'token_storage_init',
          filePath: serverConfig.tokenStorage.filePath,
        });
      }

      // Initialize OAuth service
      this.oauthService = new BitbucketOAuthService(oauthConfig, this.tokenStorage);

      // Initialize Bitbucket client
      this.bitbucketClient = new BitbucketClient(this.oauthService);

      // Initialize tool modules
      await this.initializeToolModules();

      // Setup tool handlers
      this.setupToolHandlers();

      this.isInitialized = true;
      this.logger.info('Bitbucket MCP Server initialized successfully', {
        operation: 'server_init_complete',
        toolCount: this.toolHandlers.size,
        isAuthenticated: await this.oauthService.isAuthenticated(),
      });

    } catch (error) {
      console.error('Failed to initialize Bitbucket MCP Server:', error);
      if (this.logger) {
        this.logger.error('Server initialization failed', error, {
          operation: 'server_init_error',
        });
      }
      
      // Provide helpful error messages
      if (error instanceof Error) {
        if (error.message.includes('BITBUCKET_CLIENT_ID')) {
          console.error('\\nPlease set the following environment variables:');
          console.error('  BITBUCKET_CLIENT_ID - Your Bitbucket OAuth client ID');
          console.error('  BITBUCKET_CLIENT_SECRET - Your Bitbucket OAuth client secret');
          console.error('\\nOptional environment variables:');
          console.error('  BITBUCKET_ACCESS_TOKEN - Pre-obtained access token');
          console.error('  BITBUCKET_REFRESH_TOKEN - Pre-obtained refresh token');
          console.error('  TOKEN_ENCRYPTION_KEY - 32+ character key for token encryption');
        }
      }
      
      process.exit(1);
    }
  }

  private async initializeToolModules(): Promise<void> {
    if (!this.bitbucketClient || !this.oauthService) {
      throw new Error('BitbucketClient or OAuth service not initialized');
    }

    this.logger.debug('Initializing tool modules', {
      operation: 'tool_modules_init',
    });

    // Initialize all tool modules
    this.toolModules = [
      new OAuthTools(this.bitbucketClient, this.oauthService),
      new WorkspaceTools(this.bitbucketClient),
      new RepositoryTools(this.bitbucketClient),
      new BranchTools(this.bitbucketClient),
      new PullRequestTools(this.bitbucketClient),
    ];

    // Collect all handlers from tool modules
    this.toolHandlers.clear();
    for (const toolModule of this.toolModules) {
      const handlers = toolModule.getHandlers();
      for (const [name, handler] of handlers) {
        if (this.toolHandlers.has(name)) {
          this.logger.warn(`Duplicate tool handler: ${name}`, {
            operation: 'tool_modules_init',
            tool: name,
          });
        }
        this.toolHandlers.set(name, handler);
      }
    }

    this.logger.info('Tool modules initialized', {
      operation: 'tool_modules_init_complete',
      moduleCount: this.toolModules.length,
      toolCount: this.toolHandlers.size,
    });
  }

  private setupToolHandlers(): void {
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      try {
        if (!this.isInitialized) {
          throw new Error('Server not fully initialized');
        }

        const allTools: Tool[] = [];

        // Collect tools from all modules
        for (const toolModule of this.toolModules) {
          allTools.push(...toolModule.getTools());
        }

        this.logger.debug('Listed tools', {
          operation: 'list_tools',
          toolCount: allTools.length,
        });

        return {
          tools: allTools,
        };
      } catch (error) {
        this.logger.error('Error listing tools', error, {
          operation: 'list_tools_error',
        });
        
        return {
          tools: [],
        };
      }
    });

    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;
      const startTime = Date.now();

      try {
        if (!this.isInitialized) {
          throw new Error('Server not fully initialized');
        }

        this.logger.debug(`Tool call: ${name}`, {
          operation: 'tool_call',
          tool: name,
          args: this.sanitizeArgsForLogging(args),
        });

        // Handle OAuth tools separately since they don't require authenticated client
        if (name === 'get_auth_url' || name === 'exchange_code_for_token') {
          if (!this.oauthService) {
            throw new Error('OAuth service not initialized');
          }
          
          const handler = this.toolHandlers.get(name);
          if (!handler) {
            throw new Error(`OAuth tool handler not found: ${name}`);
          }
          
          const result = await handler(args);
          
          const duration = Date.now() - startTime;
          this.logger.info(`OAuth tool completed: ${name}`, {
            operation: 'oauth_tool_complete',
            tool: name,
            duration,
          });
          
          return result;
        }

        // For all other tools, check if client is authenticated
        if (!this.oauthService || !(await this.oauthService.isAuthenticated())) {
          this.logger.warn(`Tool call rejected - not authenticated: ${name}`, {
            operation: 'tool_call_auth_required',
            tool: name,
          });
          
          return {
            content: [
              {
                type: 'text',
                text: 'Bitbucket client not authenticated. Please use get_auth_url and exchange_code_for_token first, or set BITBUCKET_ACCESS_TOKEN environment variable.',
              },
            ],
            isError: true,
          };
        }

        // Find and execute the appropriate handler
        const handler = this.toolHandlers.get(name);
        if (!handler) {
          throw new Error(`Unknown tool: ${name}`);
        }

        const result = await handler(args);
        
        const duration = Date.now() - startTime;
        this.logger.info(`Tool completed: ${name}`, {
          operation: 'tool_complete',
          tool: name,
          duration,
        });

        return result;

      } catch (error) {
        const duration = Date.now() - startTime;
        this.logger.error(`Tool failed: ${name}`, error, {
          operation: 'tool_error',
          tool: name,
          duration,
          args: this.sanitizeArgsForLogging(args),
        });

        return {
          content: [
            {
              type: 'text',
              text: `Error in ${name}: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    });
  }

  private sanitizeArgsForLogging(args: any): any {
    if (!args || typeof args !== 'object') {
      return args;
    }

    const sanitized = { ...args };
    const sensitiveKeys = ['token', 'password', 'secret', 'key', 'authorization', 'code'];
    
    for (const key of Object.keys(sanitized)) {
      if (sensitiveKeys.some(sensitive => key.toLowerCase().includes(sensitive))) {
        sanitized[key] = '[REDACTED]';
      }
    }
    
    return sanitized;
  }

  async run(): Promise<void> {
    try {
      // Wait for initialization to complete
      while (!this.isInitialized) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }

      const transport = new StdioServerTransport();
      await this.server.connect(transport);
      
      this.logger.info('Bitbucket MCP Server started successfully', {
        operation: 'server_start',
        transport: 'stdio',
      });

      // Set up graceful shutdown
      const gracefulShutdown = async (signal: string) => {
        this.logger.info(`Received ${signal}, shutting down gracefully`, {
          operation: 'server_shutdown',
          signal,
        });

        try {
          // Perform cleanup
          const rateLimiter = await import('./rate-limiter.js').then(m => m.getRateLimiter());
          await rateLimiter.stop();
          
          this.logger.info('Server shutdown complete', {
            operation: 'server_shutdown_complete',
          });
          
          process.exit(0);
        } catch (error) {
          this.logger.error('Error during shutdown', error, {
            operation: 'server_shutdown_error',
          });
          process.exit(1);
        }
      };

      process.on('SIGINT', () => gracefulShutdown('SIGINT'));
      process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

    } catch (error) {
      if (this.logger) {
        this.logger.error('Server failed to start', error, {
          operation: 'server_start_error',
        });
      } else {
        console.error('Server failed to start:', error);
      }
      process.exit(1);
    }
  }
}

// Handle uncaught errors
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

// Create and start the server
const server = new BitbucketMCPServer();
server.run().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
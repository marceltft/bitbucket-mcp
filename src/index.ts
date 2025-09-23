#!/usr/bin/env node

/**
 * @fileoverview Main entry point for the Bitbucket MCP (Model Context Protocol) Server.
 *
 * This file orchestrates the initialization and management of a full-featured MCP server
 * that enables Claude to interact with Bitbucket repositories through a standardized interface.
 * The server provides comprehensive OAuth 2.0 authentication, rate limiting, error handling,
 * and modular tool architecture for Bitbucket operations.
 *
 * Key features:
 * - OAuth 2.0 authentication with automatic token refresh
 * - Secure token storage with encryption
 * - Rate limiting to respect Bitbucket API limits
 * - Comprehensive error handling and retry logic
 * - Modular tool architecture for maintainability
 * - Full workspace, repository, branch, and pull request management
 *
 * @author Bitbucket MCP Team
 * @version 1.0.0
 */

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
import { createLogger, getTransportManager, gracefulShutdown as loggerShutdown } from './logger.js';
import { createErrorHandler } from './error-handler.js';
import { createRateLimiter } from './rate-limiter.js';
import { ConfigManager, getConfig } from './config.js';
import { WebServer } from './web-server.js';
import { OAuthWebService } from './web-oauth.js';
import { WebLogViewerService, createWebLogViewerService } from './web-log-viewer.js';
import type {
  WebServerConfig,
  OAuthServiceConfig,
  LogViewerServiceConfig,
} from './web-interfaces.js';
import {
  OAuthTools,
  WorkspaceTools,
  RepositoryTools,
  BranchTools,
  PullRequestTools,
  CommitTools,
  IssueTools,
  BaseTool,
  ToolHandler,
} from './tools/index.js';

/**
 * Main MCP server class that orchestrates all Bitbucket operations.
 *
 * This class serves as the central coordinator for the Bitbucket MCP server, managing:
 * - Server lifecycle (initialization, startup, shutdown)
 * - Service orchestration (OAuth, HTTP client, token storage)
 * - Tool module registration and delegation
 * - Request routing and authentication enforcement
 * - Error handling and logging
 *
 * The server implements a modular architecture where different categories of operations
 * (OAuth, workspaces, repositories, branches, pull requests) are handled by specialized
 * tool modules that extend the BaseTool class.
 *
 * @example
 * ```typescript
 * const server = new BitbucketMCPServer();
 * await server.run();
 * ```
 */
class BitbucketMCPServer {
  /** The core MCP server instance that handles protocol communication */
  private server: Server;

  /** HTTP client for making authenticated requests to Bitbucket API */
  private bitbucketClient?: BitbucketClient;

  /** OAuth 2.0 service for authentication and token management */
  private oauthService?: BitbucketOAuthService;

  /** Secure storage for OAuth tokens with encryption */
  private tokenStorage?: TokenStorage;

  /** Array of tool modules that provide Bitbucket operations */
  private toolModules: BaseTool[] = [];

  /** Map of tool names to their handler functions for quick lookup */
  private toolHandlers: Map<string, ToolHandler> = new Map();

  /** Configuration manager for server and OAuth settings */
  private configManager: ConfigManager;

  /** Flag indicating whether the server has completed initialization */
  private isInitialized = false;

  /** Logger instance for structured logging throughout the server */
  private logger!: ReturnType<typeof createLogger>;

  /** Modular web server for OAuth callbacks and log viewer */
  private webServer?: WebServer;

  /** OAuth web service for authentication callbacks */
  private oauthWebService?: OAuthWebService;

  /** Log viewer web service for real-time log monitoring */
  private logViewerService?: WebLogViewerService;

  /**
   * Constructs a new Bitbucket MCP Server instance.
   *
   * Initializes the core MCP server with basic capabilities and starts the
   * asynchronous initialization of all required services. The server is not
   * ready to handle requests until initialization completes.
   *
   * @throws {Error} If configuration validation fails or required environment variables are missing
   */
  constructor() {
    // Initialize configuration first to get version
    this.configManager = ConfigManager.getInstance();
    const serverConfig = this.configManager.getServerConfig();

    this.server = new Server(
      {
        name: 'bitbucket-mcp',
        version: serverConfig.version, // Use dynamic version from package.json
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    // Initialize services
    this.initializeServices();
  }

  /**
   * Initializes all server services and validates configuration.
   *
   * This method performs the complete server initialization sequence:
   * 1. Validates configuration against schema requirements
   * 2. Initializes logging with appropriate level
   * 3. Sets up error handling and rate limiting
   * 4. Configures token storage (if enabled)
   * 5. Initializes OAuth service and Bitbucket client
   * 6. Registers all tool modules and their handlers
   *
   * @private
   * @throws {Error} If any service fails to initialize or configuration is invalid
   */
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

      // Initialize logger with transport configuration
      this.logger = createLogger({
        level: serverConfig.logLevel,
        service: 'bitbucket-mcp',
        version: serverConfig.version, // Use dynamic version from package.json
        logging: serverConfig.logging,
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

      // Initialize unified web server (for OAuth callbacks and log viewer)
      await this.initializeWebServer();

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

  /**
   * Initialize the modular web server and its services.
   *
   * Creates and configures the web server with pluggable service modules
   * for OAuth callbacks and log viewing. Each service is initialized
   * independently and registered with the main web server.
   *
   * @private
   */
  private async initializeWebServer(): Promise<void> {
    try {
      const serverConfig = this.configManager.getServerConfig();
      const transportManager = getTransportManager();

      // Create web server configuration
      const webServerConfig: WebServerConfig = {
        port: serverConfig.port,
        enabled: true,
        basePath: '',
        enableCors: false,
        security: {
          enabled: true,
          customHeaders: {
            'Server': 'Bitbucket-MCP-Server/1.0.0',
          },
        },
      };

      // Create the main web server
      this.webServer = new WebServer(webServerConfig);

      // Create and register OAuth service
      const oauthConfig: OAuthServiceConfig = {
        enabled: true,
        paths: {
          callback: '/callback',
          success: '/oauth/success',
          error: '/oauth/error',
        },
      };

      this.oauthWebService = new OAuthWebService(oauthConfig);

      // Set up OAuth callback handler
      if (this.oauthService) {
        this.oauthWebService.setCallbackHandler(async (code: string, state: string, error?: string) => {
          if (error) {
            this.logger.warn('OAuth callback received error', {
              error,
              operation: 'oauth_callback_error',
            });
            return;
          }

          try {
            const tokenInfo = await this.oauthService!.exchangeCodeForToken(code);
            this.logger.info('OAuth token exchange successful', {
              operation: 'oauth_token_exchange_success',
              hasRefreshToken: !!tokenInfo.refreshToken,
            });
          } catch (error) {
            this.logger.error('Failed to exchange OAuth code for token', error, {
              operation: 'oauth_token_exchange_error',
            });
          }
        });

        // Set up OAuth callback URL provider
        this.oauthService.setCallbackUrlProvider(() => this.webServer!.getOAuthCallbackUrl());
      }

      this.webServer.registerService(this.oauthWebService);

      // Create and register log viewer service if enabled
      if (serverConfig.logging.enableLogViewer && transportManager) {
        const logViewerConfig: LogViewerServiceConfig = {
          enabled: true,
          transportManager,
          maxLogs: 1000,
          enableWebSocket: true,
          paths: {
            viewer: '/',
            api: '/api',
            websocket: '/ws',
          },
          security: {
            sanitizeLogs: true,
            sensitivePatterns: [
              /client_secret/i,
              /access_token/i,
              /refresh_token/i,
            ],
          },
        };

        this.logViewerService = new WebLogViewerService(logViewerConfig, transportManager);
        this.webServer.registerService(this.logViewerService);
      }

      // Initialize and start the web server
      await this.webServer.initialize();
      await this.webServer.start();

      this.logger.info('Modular web server initialized successfully', {
        operation: 'web_server_init',
        port: serverConfig.port,
        baseUrl: this.webServer.getBaseUrl(),
        logViewerUrl: this.webServer.getLogViewerUrl(),
        oauthCallbackUrl: this.webServer.getOAuthCallbackUrl(),
        serviceCount: this.webServer.getInfo().serviceCount,
      });
    } catch (error) {
      this.logger.error('Failed to initialize web server', error, {
        operation: 'web_server_init_error',
      });
      // Don't fail server startup if web server fails
    }
  }

  /**
   * Initializes and registers all tool modules.
   *
   * Creates instances of each tool module category (OAuth, Workspace, Repository,
   * Branch, and PullRequest tools) and collects their handler functions into a
   * central registry for request routing. Validates that no duplicate tool names
   * exist across modules.
   *
   * @private
   * @throws {Error} If BitbucketClient or OAuth service are not initialized
   */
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
      new CommitTools(this.bitbucketClient),
      new IssueTools(this.bitbucketClient),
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

  /**
   * Sets up MCP protocol handlers for tool operations.
   *
   * Registers handlers for the two core MCP operations:
   * - ListTools: Returns all available tools from registered modules
   * - CallTool: Executes a specific tool with authentication and error handling
   *
   * The CallTool handler implements special logic for OAuth tools that don't
   * require authentication and enforces authentication for all other tools.
   *
   * @private
   */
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

  /**
   * Sanitizes tool arguments for safe logging.
   *
   * Removes sensitive information from tool arguments before logging to prevent
   * credential exposure in log files. Scans for common sensitive field names
   * and replaces their values with '[REDACTED]' placeholder.
   *
   * @private
   * @param args - Tool arguments to sanitize
   * @returns Sanitized arguments object safe for logging
   */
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

  /**
   * Starts the MCP server and begins listening for requests.
   *
   * This method:
   * 1. Waits for initialization to complete
   * 2. Creates a stdio transport for MCP communication
   * 3. Connects the server to the transport
   * 4. Sets up graceful shutdown handlers for SIGINT and SIGTERM
   * 5. Performs cleanup on shutdown (stops rate limiter, etc.)
   *
   * The server runs indefinitely until a shutdown signal is received.
   *
   * @throws {Error} If server fails to start or connect to transport
   */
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
          // Stop modular web server
          if (this.webServer) {
            await this.webServer.stop();
            this.logger.info('Modular web server stopped');
          }

          // Perform cleanup
          const rateLimiter = await import('./rate-limiter.js').then(m => m.getRateLimiter());
          await rateLimiter.stop();
          
          // Close logger and transports
          await loggerShutdown();
          
          console.log('Server shutdown complete');
          process.exit(0);
        } catch (error) {
          console.error('Error during shutdown:', error);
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

/**
 * Global error handlers for unhandled exceptions and promise rejections.
 *
 * These handlers ensure the process exits cleanly when encountering
 * unexpected errors that could leave the server in an unstable state.
 */
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

/**
 * Application entry point.
 *
 * Creates and starts the Bitbucket MCP server instance. The server will
 * initialize all services, register tool handlers, and begin listening
 * for MCP requests via stdio transport.
 */
const server = new BitbucketMCPServer();
server.run().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
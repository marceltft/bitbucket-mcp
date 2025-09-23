/**
 * @fileoverview Modular web server coordinator for the Bitbucket MCP server.
 *
 * This module provides a modular Express server that orchestrates multiple
 * web service modules (OAuth, log viewer, etc.) into a unified web interface.
 * It handles server lifecycle, middleware coordination, and service registration
 * while maintaining clean separation of concerns.
 *
 * Features:
 * - Modular service architecture with pluggable modules
 * - Express server lifecycle management
 * - WebSocket coordination for real-time features
 * - Health check aggregation across services
 * - Configurable routing and middleware
 * - Graceful shutdown with service cleanup
 *
 */

import express from 'express';
import { createServer } from 'http';
// @ts-ignore
import cors from 'cors';
import type {
  WebServerConfig,
  WebServiceModule,
  HealthProvider,
  HealthInfo,
  WebLogger,
} from './web-interfaces.js';
import { getLogger } from './logger.js';

/**
 * Modular web server coordinator for multiple web services.
 *
 * This server orchestrates multiple web service modules into a unified
 * Express application. It manages the server lifecycle, coordinates
 * middleware, and provides a clean interface for service registration.
 */
export class WebServer implements HealthProvider {
  public readonly name = 'web-server';

  private app: express.Application;
  private server?: any;
  private config: WebServerConfig;
  private logger: WebLogger;
  private services: Map<string, WebServiceModule> = new Map();
  private isInitialized = false;
  private isRunning = false;

  constructor(config: WebServerConfig) {
    this.config = config;
    this.logger = getLogger();
    this.app = express();
  }

  /**
   * Initialize the web server and all registered services.
   *
   * This method performs the complete initialization sequence:
   * 1. Sets up Express middleware (security headers, CORS, request parsing)
   * 2. Initializes all registered service modules
   * 3. Registers routes for all enabled services
   * 4. Sets up core health and status endpoints
   *
   * @throws {Error} If any service fails to initialize or route registration fails
   * @example
   * ```typescript
   * const server = new WebServer(config);
   * server.registerService(oauthService);
   * server.registerService(logViewerService);
   * await server.initialize();
   * ```
   */
  async initialize(): Promise<void> {
    this.logger.info('Initializing modular web server', {
      operation: 'web_server_init',
      enabled: this.config.enabled,
      serviceCount: this.services.size,
    });

    if (!this.config.enabled) {
      this.logger.info('Web server disabled, skipping initialization');
      return;
    }

    try {
      // Setup middleware
      this.setupMiddleware();

      // Initialize all registered services
      for (const [name, service] of this.services) {
        try {
          if (service.initialize) {
            await service.initialize();
          }
          this.logger.debug(`Service ${name} initialized successfully`);
        } catch (error) {
          this.logger.error(`Failed to initialize service ${name}`, error, {
            operation: 'web_server_service_init_error',
            service: name,
          });
          throw error;
        }
      }

      // Register routes for all services
      this.registerAllRoutes();

      // Setup core routes (health, etc.)
      this.setupCoreRoutes();

      this.isInitialized = true;
      this.logger.info('Web server initialized successfully', {
        operation: 'web_server_init_complete',
        serviceCount: this.services.size,
      });

    } catch (error) {
      this.logger.error('Web server initialization failed', error, {
        operation: 'web_server_init_error',
      });
      throw error;
    }
  }

  /**
   * Register a web service module.
   *
   * Service modules are pluggable components that provide specific functionality
   * (OAuth callbacks, log viewing, etc.). Each module implements the WebServiceModule
   * interface and can register its own routes and middleware.
   *
   * @param service - The service module to register
   * @example
   * ```typescript
   * const oauthService = new OAuthWebService(oauthConfig);
   * webServer.registerService(oauthService);
   * ```
   */
  registerService(service: WebServiceModule): void {
    if (this.services.has(service.name)) {
      this.logger.warn(`Service ${service.name} already registered, overwriting`, {
        operation: 'web_server_service_register_duplicate',
        service: service.name,
      });
    }

    this.services.set(service.name, service);
    this.logger.debug(`Service ${service.name} registered`, {
      operation: 'web_server_service_register',
      service: service.name,
      enabled: service.enabled,
    });
  }

  /**
   * Unregister a web service module.
   *
   * Removes a previously registered service module. Note that this only removes
   * the service from the registry - already registered routes will remain active
   * until the server is restarted.
   *
   * @param serviceName - Name of the service to unregister
   * @returns True if the service was found and removed, false otherwise
   */
  unregisterService(serviceName: string): boolean {
    const removed = this.services.delete(serviceName);
    if (removed) {
      this.logger.debug(`Service ${serviceName} unregistered`, {
        operation: 'web_server_service_unregister',
        service: serviceName,
      });
    }
    return removed;
  }

  /**
   * Get a registered service by name.
   *
   * Retrieves a service module instance by its name. Useful for accessing
   * service-specific methods or configuration after registration.
   *
   * @param serviceName - Name of the service to retrieve
   * @returns The service instance if found, undefined otherwise
   * @template T - The expected service type for type safety
   */
  getService<T extends WebServiceModule>(serviceName: string): T | undefined {
    return this.services.get(serviceName) as T;
  }

  /**
   * Start the web server.
   *
   * Creates the HTTP server, sets up WebSocket coordination for services that
   * need it, and begins listening on the configured port. The server must be
   * initialized before calling this method.
   *
   * @throws {Error} If the server is not initialized or fails to start
   * @example
   * ```typescript
   * await server.initialize();
   * await server.start();
   * console.log(`Server running at ${server.getBaseUrl()}`);
   * ```
   */
  async start(): Promise<void> {
    if (!this.config.enabled) {
      this.logger.info('Web server disabled, skipping startup');
      return;
    }

    if (!this.isInitialized) {
      throw new Error('Web server not initialized. Call initialize() first.');
    }

    try {
      // Create HTTP server
      this.server = createServer(this.app);

      // Setup WebSocket coordination
      this.setupWebSocketCoordination();

      // Start listening
      await new Promise<void>((resolve, reject) => {
        this.server!.listen(this.config.port, (error: any) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });
      });

      this.isRunning = true;
      this.logger.info('Web server started', {
        port: this.config.port,
        url: `http://localhost:${this.config.port}`,
        serviceCount: this.services.size,
        operation: 'web_server_start',
      });

    } catch (error) {
      this.logger.error('Failed to start web server', error, {
        port: this.config.port,
        operation: 'web_server_start_error',
      });
      throw error;
    }
  }

  /**
   * Stop the web server gracefully.
   *
   * Performs a graceful shutdown by:
   * 1. Cleaning up all registered service modules
   * 2. Closing the HTTP server
   * 3. Waiting for all connections to close
   *
   * This method ensures that ongoing requests are completed and resources
   * are properly released.
   *
   * @throws {Error} If cleanup or server shutdown fails
   */
  async stop(): Promise<void> {
    if (!this.server) {
      return;
    }

    try {
      this.logger.info('Stopping web server', {
        operation: 'web_server_stop',
      });

      // Cleanup all services
      for (const [name, service] of this.services) {
        try {
          if (service.cleanup) {
            await service.cleanup();
          }
          this.logger.debug(`Service ${name} cleaned up successfully`);
        } catch (error) {
          this.logger.error(`Failed to cleanup service ${name}`, error);
        }
      }

      // Close HTTP server
      await new Promise<void>((resolve, reject) => {
        this.server!.close((error: any) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });
      });

      this.isRunning = false;
      this.logger.info('Web server stopped gracefully', {
        operation: 'web_server_stop_complete',
      });

    } catch (error) {
      this.logger.error('Error stopping web server', error, {
        operation: 'web_server_stop_error',
      });
      throw error;
    }
  }

  /**
   * Get the base URL for the web server.
   *
   * Returns the complete base URL including protocol and port.
   * Currently only supports HTTP but could be extended for HTTPS.
   *
   * @returns The base URL (e.g., "http://localhost:8080")
   */
  getBaseUrl(): string {
    const protocol = 'http'; // Could be configured for HTTPS in the future
    return `${protocol}://localhost:${this.config.port}`;
  }

  /**
   * Get a URL for a specific path.
   *
   * Constructs a complete URL by combining the base URL, configured base path,
   * and the provided path. Useful for generating URLs for redirects or links.
   *
   * @param path - The path to append (defaults to empty string)
   * @returns Complete URL including base URL, base path, and the specified path
   * @example
   * ```typescript
   * server.getUrl('/oauth/callback'); // "http://localhost:8080/api/oauth/callback"
   * ```
   */
  getUrl(path: string = ''): string {
    const basePath = this.config.basePath || '';
    return `${this.getBaseUrl()}${basePath}${path}`;
  }

  /**
   * Get OAuth callback URL (delegated to OAuth service).
   *
   * Retrieves the complete OAuth callback URL by delegating to the registered
   * OAuth service. This URL is used in OAuth authorization flows to tell the
   * provider where to redirect after user authorization.
   *
   * @returns The complete OAuth callback URL
   * @example
   * ```typescript
   * const callbackUrl = server.getOAuthCallbackUrl();
   * // "http://localhost:8080/callback"
   * ```
   */
  getOAuthCallbackUrl(): string {
    const oauthService = this.getService('oauth');
    if (oauthService && 'getCallbackUrl' in oauthService) {
      return (oauthService as any).getCallbackUrl(this.getBaseUrl(), this.config.basePath || '');
    }
    return this.getUrl('/callback'); // fallback
  }

  /**
   * Get log viewer URL.
   */
  getLogViewerUrl(): string {
    return this.getUrl('/');
  }

  /**
   * Setup Express middleware.
   *
   * Configures the Express application with essential middleware:
   * - Security headers (X-Content-Type-Options, X-Frame-Options, etc.)
   * - CORS support (if enabled)
   * - Request parsing (JSON and URL-encoded)
   * - Request logging for debugging
   *
   * Security headers help protect against common web vulnerabilities:
   * - X-Content-Type-Options: Prevents MIME type sniffing
   * - X-Frame-Options: Prevents clickjacking attacks
   * - X-XSS-Protection: Enables browser XSS filtering
   * - Referrer-Policy: Controls referrer information sent with requests
   */
  private setupMiddleware(): void {
    // Security headers
    this.app.use((req, res, next) => {
      const securityConfig = this.config.security;
      if (securityConfig?.enabled) {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('X-Frame-Options', 'DENY');
        res.setHeader('X-XSS-Protection', '1; mode=block');
        res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

        // Apply custom headers
        if (securityConfig.customHeaders) {
          Object.entries(securityConfig.customHeaders).forEach(([name, value]) => {
            res.setHeader(name, value);
          });
        }
      }
      next();
    });

    // CORS support
    if (this.config.enableCors) {
      this.app.use(cors());
    }

    // Request parsing middleware
    this.app.use(express.json({ limit: '1mb' }));
    this.app.use(express.urlencoded({ extended: true }));

    // Request logging
    this.app.use((req, res, next) => {
      this.logger.debug('HTTP request', {
        method: req.method,
        path: req.path,
        userAgent: req.get('User-Agent'),
        ip: req.ip,
        operation: 'http_request',
      });
      next();
    });
  }

  /**
   * Register routes for all services.
   *
   * Iterates through all enabled service modules and calls their registerRoutes
   * method. Each service is responsible for registering its own routes and
   * middleware with the Express application.
   *
   * @throws {Error} If any service fails to register its routes
   */
  private registerAllRoutes(): void {
    const basePath = this.config.basePath || '';

    for (const [name, service] of this.services) {
      if (service.enabled) {
        try {
          service.registerRoutes(this.app, basePath);
          this.logger.debug(`Routes registered for service ${name}`, {
            operation: 'web_server_routes_register',
            service: name,
          });
        } catch (error) {
          this.logger.error(`Failed to register routes for service ${name}`, error, {
            operation: 'web_server_routes_register_error',
            service: name,
          });
          throw error;
        }
      }
    }
  }

  /**
   * Setup core web server routes.
   *
   * Registers essential server endpoints:
   * - GET {basePath}/health - Health check endpoint returning service health status
   * - GET {basePath}/status - Detailed status endpoint with service information
   * - Catch-all handler for undefined routes with helpful error message
   *
   * The health endpoint is used for monitoring and load balancer health checks.
   * The status endpoint provides detailed information about all registered services.
   */
  private setupCoreRoutes(): void {
    const basePath = this.config.basePath || '';

    // Health check endpoint
    this.app.get(`${basePath}/health`, async (req, res) => {
      const health = await this.getHealth();
      res.json(health);
    });

    // Service status endpoint
    this.app.get(`${basePath}/status`, (req, res) => {
      const services: Record<string, any> = {};
      for (const [name, service] of this.services) {
        if ('getHealth' in service) {
          services[name] = (service as HealthProvider).getHealth();
        } else if ('getInfo' in service) {
          services[name] = service.getInfo!();
        } else {
          services[name] = { name, enabled: service.enabled };
        }
      }

      res.json({
        server: this.name,
        status: this.isRunning ? 'running' : 'stopped',
        timestamp: new Date().toISOString(),
        services,
      });
    });

    // Catch-all for undefined routes
    this.app.use((req, res) => {
      const availableEndpoints = {
        health: `${basePath}/health`,
        status: `${basePath}/status`,
      };

      // Add service-specific endpoints
      for (const [name, service] of this.services) {
        if (service.enabled && 'getInfo' in service) {
          const info = service.getInfo!();
          if (info.paths) {
            Object.entries(info.paths).forEach(([pathName, path]) => {
              (availableEndpoints as any)[`${name}:${pathName}`] = `${basePath}${path}`;
            });
          }
        }
      }

      res.status(404).json({
        error: 'Not Found',
        message: 'The requested endpoint was not found',
        availableEndpoints,
      });
    });
  }

  /**
   * Setup WebSocket coordination for services that need it.
   *
   * Identifies service modules that implement WebSocket functionality
   * (those with a setupWebSocket method) and initializes their WebSocket
   * support using the HTTP server instance.
   *
   * This allows services like the log viewer to provide real-time updates
   * to connected web clients.
   */
  private setupWebSocketCoordination(): void {
    if (!this.server) {
      return;
    }

    // Find services that need WebSocket support
    for (const [name, service] of this.services) {
      if (service.enabled && 'setupWebSocket' in service) {
        try {
          (service as any).setupWebSocket(this.server);
          this.logger.debug(`WebSocket setup for service ${name}`, {
            operation: 'web_server_websocket_setup',
            service: name,
          });
        } catch (error) {
          this.logger.error(`Failed to setup WebSocket for service ${name}`, error, {
            operation: 'web_server_websocket_setup_error',
            service: name,
          });
        }
      }
    }
  }

  /**
   * Get server information.
   *
   * Returns comprehensive information about the web server and all
   * registered services. Used by the status endpoint and for debugging.
   *
   * @returns Object containing server state and service information
   */
  getInfo(): Record<string, any> {
    const serviceInfo: Record<string, any> = {};
    for (const [name, service] of this.services) {
      serviceInfo[name] = {
        enabled: service.enabled,
        ...(service.getInfo ? service.getInfo() : {}),
      };
    }

    return {
      name: this.name,
      enabled: this.config.enabled,
      initialized: this.isInitialized,
      running: this.isRunning,
      port: this.config.port,
      baseUrl: this.isRunning ? this.getBaseUrl() : null,
      serviceCount: this.services.size,
      services: serviceInfo,
    };
  }

  /**
   * Get health status of the web server.
   *
   * Performs a comprehensive health check by:
   * 1. Checking if the server is enabled, initialized, and running
   * 2. Querying health status from all registered services
   * 3. Aggregating results to determine overall server health
   *
   * Health status can be:
   * - 'healthy': Server and all services are functioning normally
   * - 'degraded': Server is running but some services have issues
   * - 'unhealthy': Server is not functioning properly
   *
   * @returns Promise resolving to health information
   */
  async getHealth(): Promise<HealthInfo> {
    let status: 'healthy' | 'unhealthy' | 'degraded';
    let message: string;
    const details: Record<string, any> = {
      enabled: this.config.enabled,
      initialized: this.isInitialized,
      running: this.isRunning,
      serviceCount: this.services.size,
    };

    if (!this.config.enabled) {
      status = 'unhealthy';
      message = 'Server disabled';
    } else if (!this.isInitialized) {
      status = 'unhealthy';
      message = 'Server not initialized';
    } else if (!this.isRunning) {
      status = 'unhealthy';
      message = 'Server not running';
    } else {
      // Check service health
      const unhealthyServices = [];
      const degradedServices = [];

      for (const [name, service] of this.services) {
        if (!service.enabled) continue;

        if ('getHealth' in service) {
          const serviceHealth = (service as HealthProvider).getHealth();
          // Handle both sync and async health checks
          const health = serviceHealth instanceof Promise ? await serviceHealth : serviceHealth;
          if (health.status === 'unhealthy') {
            unhealthyServices.push(name);
          } else if (health.status === 'degraded') {
            degradedServices.push(name);
          }
        }
      }

      if (unhealthyServices.length > 0) {
        status = 'degraded';
        message = `Some services unhealthy: ${unhealthyServices.join(', ')}`;
        details.unhealthyServices = unhealthyServices;
      } else if (degradedServices.length > 0) {
        status = 'degraded';
        message = `Some services degraded: ${degradedServices.join(', ')}`;
        details.degradedServices = degradedServices;
      } else {
        status = 'healthy';
        message = 'All services running normally';
      }
    }

    return {
      service: this.name,
      status,
      message,
      details,
      timestamp: new Date().toISOString(),
    };
  }
}

/**
 * Factory function to create a web server instance.
 *
 * Convenience function for creating a new WebServer instance with the
 * provided configuration. Useful for dependency injection and testing.
 *
 * @param config - Web server configuration
 * @returns New WebServer instance
 * @example
 * ```typescript
 * const config = {
 *   port: 8080,
 *   enabled: true,
 *   enableCors: true,
 *   security: { enabled: true }
 * };
 * const server = createWebServer(config);
 * ```
 */
export function createWebServer(config: WebServerConfig): WebServer {
  return new WebServer(config);
}
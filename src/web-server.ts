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
 * @author Bitbucket MCP Team
 * @version 1.0.0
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
   */
  getService<T extends WebServiceModule>(serviceName: string): T | undefined {
    return this.services.get(serviceName) as T;
  }

  /**
   * Start the web server.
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
   */
  getBaseUrl(): string {
    const protocol = 'http'; // Could be configured for HTTPS in the future
    return `${protocol}://localhost:${this.config.port}`;
  }

  /**
   * Get a URL for a specific path.
   */
  getUrl(path: string = ''): string {
    const basePath = this.config.basePath || '';
    return `${this.getBaseUrl()}${basePath}${path}`;
  }

  /**
   * Get OAuth callback URL (delegated to OAuth service).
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
 */
export function createWebServer(config: WebServerConfig): WebServer {
  return new WebServer(config);
}
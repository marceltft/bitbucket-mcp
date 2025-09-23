/**
 * @fileoverview Interfaces for modular web server architecture.
 *
 * This module defines the contracts between the main web server and its
 * pluggable service modules (OAuth, log viewer, etc.). These interfaces
 * ensure clean separation of concerns and enable easy testing and extension.
 *
 */

import type { Request, Response, NextFunction, Application } from 'express';
import type { LogTransportManager } from './log-transport.js';

/**
 * Configuration for the main web server.
 *
 * Defines all configurable aspects of the modular web server including
 * networking, security, and routing configuration. This configuration
 * affects the overall server behavior and applies to all registered services.
 */
export interface WebServerConfig {
  /** Port for the web server */
  port: number;
  /** Whether the server is enabled */
  enabled: boolean;
  /** Base path for all routes */
  basePath?: string;
  /** Enable CORS support */
  enableCors?: boolean;
  /** Security headers configuration */
  security?: {
    /** Enable security headers */
    enabled: boolean;
    /** Additional custom headers */
    customHeaders?: Record<string, string>;
  };
}

/**
 * Interface for pluggable web service modules.
 *
 * This interface defines the contract that all web service modules must
 * implement to integrate with the modular web server architecture.
 * Service modules are self-contained components that provide specific
 * functionality (OAuth handling, log viewing, API endpoints, etc.).
 *
 * The modular design allows for:
 * - Easy testing of individual services
 * - Optional service activation based on configuration
 * - Clean separation of concerns
 * - Simplified maintenance and debugging
 *
 * @example
 * ```typescript
 * class MyService implements WebServiceModule {
 *   readonly name = 'my-service';
 *   readonly enabled = true;
 *
 *   registerRoutes(app: Application, basePath: string) {
 *     app.get(`${basePath}/my-endpoint`, (req, res) => {
 *       res.json({ message: 'Hello from my service!' });
 *     });
 *   }
 * }
 * ```
 */
export interface WebServiceModule {
  /** Unique identifier for this service module */
  readonly name: string;

  /** Whether this module is enabled and should be registered */
  readonly enabled: boolean;

  /**
   * Register routes and middleware with the Express application.
   *
   * This method is called during server initialization to allow the service
   * to register its routes, middleware, and request handlers. Services should
   * use the provided basePath to ensure proper routing hierarchy.
   *
   * Best practices:
   * - Prefix all routes with the provided basePath
   * - Register specific routes before general catch-all routes
   * - Include proper error handling for all routes
   * - Use middleware sparingly and document side effects
   *
   * @param app - Express application instance to register routes with
   * @param basePath - Base path for routes (e.g., '', '/api', '/auth')
   * @example
   * ```typescript
   * registerRoutes(app: Application, basePath: string) {
   *   app.get(`${basePath}/status`, (req, res) => {
   *     res.json(this.getStatus());
   *   });
   *   app.post(`${basePath}/action`, this.handleAction.bind(this));
   * }
   * ```
   */
  registerRoutes(app: Application, basePath: string): void;

  /**
   * Initialize the service module (called before route registration).
   *
   * This optional method is called before registerRoutes() to allow the
   * service to perform any necessary setup, validation, or resource
   * allocation. Use this for:
   * - Configuration validation
   * - Database connections
   * - External service authentication
   * - Resource allocation
   *
   * @returns Promise that resolves when initialization is complete
   * @throws {Error} If initialization fails and the service cannot operate
   */
  initialize?(): Promise<void>;

  /**
   * Cleanup resources when the server shuts down.
   *
   * This optional method is called during graceful server shutdown to
   * allow services to clean up resources, close connections, and perform
   * any necessary finalization. Common cleanup tasks:
   * - Closing database connections
   * - Stopping background tasks
   * - Flushing buffers
   * - Releasing file handles
   *
   * @returns Promise that resolves when cleanup is complete
   */
  cleanup?(): Promise<void>;

  /**
   * Get service-specific configuration or status information.
   *
   * This optional method provides introspection into the service's
   * current state, configuration, and capabilities. The returned
   * information is used by:
   * - Status endpoints for monitoring
   * - Health checks for operational verification
   * - Documentation generation
   * - Debugging and troubleshooting
   *
   * @returns Service configuration, status, and capability information
   * @example
   * ```typescript
   * getInfo() {
   *   return {
   *     name: this.name,
   *     enabled: this.enabled,
   *     endpoints: ['/api/status', '/api/data'],
   *     lastActivity: this.lastRequestTime,
   *     config: { maxItems: this.maxItems }
   *   };
   * }
   * ```
   */
  getInfo?(): Record<string, any>;
}

/**
 * OAuth callback handler function type.
 *
 * Function signature for handling OAuth authorization callbacks.
 * This function is called when the OAuth provider redirects the user
 * back to the application after authorization (successful or failed).
 *
 * The handler should:
 * 1. Exchange the authorization code for access tokens
 * 2. Store tokens securely
 * 3. Handle any errors appropriately
 * 4. Update application state as needed
 *
 * @param code - Authorization code from OAuth provider
 * @param state - Optional state parameter for CSRF protection
 * @param error - Error code if authorization failed
 */
export type OAuthCallbackHandler = (code: string, state: string, error?: string) => Promise<void>;

/**
 * Configuration for OAuth service module.
 *
 * Defines how the OAuth service handles authorization callbacks and
 * renders success/error pages. The OAuth service provides endpoints
 * for handling the OAuth 2.0 authorization code flow.
 */
export interface OAuthServiceConfig {
  /** Whether OAuth callbacks are enabled */
  enabled: boolean;
  /** OAuth callback handler function */
  callbackHandler?: OAuthCallbackHandler;
  /** Custom OAuth redirect paths */
  paths?: {
    /** OAuth callback endpoint path */
    callback?: string;
    /** OAuth success page path */
    success?: string;
    /** OAuth error page path */
    error?: string;
  };
}

/**
 * Configuration for log viewer service module.
 *
 * Defines the behavior and capabilities of the web-based log viewer.
 * The log viewer provides real-time log monitoring through a web
 * interface with filtering, search, and streaming capabilities.
 */
export interface LogViewerServiceConfig {
  /** Whether log viewer is enabled */
  enabled: boolean;
  /** Log transport manager for accessing logs */
  transportManager?: LogTransportManager;
  /** Maximum number of logs to display */
  maxLogs?: number;
  /** Enable WebSocket for real-time streaming */
  enableWebSocket?: boolean;
  /** Custom paths for log viewer */
  paths?: {
    /** Main log viewer interface path */
    viewer?: string;
    /** Log API endpoint path */
    api?: string;
    /** WebSocket endpoint path */
    websocket?: string;
  };
  /** Security settings for log viewer */
  security?: {
    /** Enable log sanitization */
    sanitizeLogs?: boolean;
    /** Additional sensitive field patterns to redact */
    sensitivePatterns?: RegExp[];
  };
}

/**
 * Health check information returned by service modules.
 *
 * Standardized format for reporting service health status. Used by
 * monitoring systems, load balancers, and operational dashboards
 * to determine service availability and performance.
 *
 * Health status meanings:
 * - 'healthy': Service is operating normally
 * - 'degraded': Service is operational but with reduced functionality
 * - 'unhealthy': Service is not operational or has critical issues
 */
export interface HealthInfo {
  /** Service name */
  service: string;
  /** Health status */
  status: 'healthy' | 'unhealthy' | 'degraded';
  /** Optional status message */
  message?: string;
  /** Additional status details */
  details?: Record<string, any>;
  /** Timestamp of health check */
  timestamp: string;
}

/**
 * Interface for services that provide health information.
 *
 * Services implementing this interface can participate in health
 * monitoring and status aggregation. The web server queries all
 * health providers to determine overall system health.
 */
export interface HealthProvider {
  /**
   * Get current health status of the service.
   *
   * Evaluates the service's current operational state and returns
   * standardized health information. This method should be lightweight
   * and perform quickly as it may be called frequently by monitoring systems.
   *
   * Consider checking:
   * - Core functionality availability
   * - External dependency connectivity
   * - Resource utilization levels
   * - Error rates and recent failures
   *
   * @returns Health information object or Promise resolving to health info
   */
  getHealth(): HealthInfo | Promise<HealthInfo>;
}

/**
 * Error handler type for web services.
 *
 * Express.js error handling middleware function signature.
 * Error handlers have access to the error object and can
 * send appropriate responses to clients.
 */
export type WebErrorHandler = (error: Error, req: Request, res: Response, next: NextFunction) => void;

/**
 * Middleware function type.
 *
 * Express.js middleware function signature. Middleware functions
 * can modify requests/responses, perform authentication, logging,
 * validation, or other cross-cutting concerns.
 */
export type WebMiddleware = (req: Request, res: Response, next: NextFunction) => void;

/**
 * Route handler registration helper.
 *
 * Structured way to define route registrations with associated
 * middleware. Useful for bulk route registration and documentation
 * generation.
 */
export interface RouteRegistration {
  /** HTTP method */
  method: 'get' | 'post' | 'put' | 'delete' | 'patch' | 'head' | 'options';
  /** Route path */
  path: string;
  /** Route handler function */
  handler: (req: Request, res: Response, next?: NextFunction) => void | Promise<void>;
  /** Optional middleware for this specific route */
  middleware?: WebMiddleware[];
}

/**
 * Service module factory function type.
 *
 * Function signature for creating service module instances.
 * Factory functions enable dependency injection and make
 * testing easier by allowing mock service creation.
 */
export type ServiceModuleFactory<T extends WebServiceModule> = (config: any) => T;

/**
 * Web server events for lifecycle management.
 *
 * Event definitions for the web server's EventEmitter functionality.
 * These events can be used for monitoring, logging, and reacting
 * to server lifecycle changes.
 */
export interface WebServerEvents {
  /** Emitted when server starts listening */
  'server:started': { port: number; url: string };
  /** Emitted when server stops */
  'server:stopped': {};
  /** Emitted when a service module is registered */
  'service:registered': { serviceName: string };
  /** Emitted when a service module fails to initialize */
  'service:error': { serviceName: string; error: Error };
}

/**
 * Logger interface for web services.
 *
 * Standardized logging interface that web services can use for
 * consistent log output. All log methods accept optional metadata
 * for structured logging and easier analysis.
 *
 * @example
 * ```typescript
 * logger.info('OAuth callback received', {
 *   operation: 'oauth_callback',
 *   userId: user.id,
 *   provider: 'bitbucket'
 * });
 * ```
 */
export interface WebLogger {
  /** Log debug information for development and troubleshooting */
  debug(message: string, meta?: Record<string, any>): void;
  /** Log informational messages about normal operations */
  info(message: string, meta?: Record<string, any>): void;
  /** Log warning messages about potential issues */
  warn(message: string, meta?: Record<string, any>): void;
  /** Log error messages with optional error object and metadata */
  error(message: string, error?: Error | unknown, meta?: Record<string, any>): void;
}
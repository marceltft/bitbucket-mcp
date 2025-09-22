/**
 * @fileoverview Interfaces for modular web server architecture.
 *
 * This module defines the contracts between the main web server and its
 * pluggable service modules (OAuth, log viewer, etc.). These interfaces
 * ensure clean separation of concerns and enable easy testing and extension.
 *
 * @author Bitbucket MCP Team
 * @version 1.0.0
 */

import type { Request, Response, NextFunction, Application } from 'express';
import type { LogTransportManager } from './log-transport.js';

/**
 * Configuration for the main web server.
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
 * Each service module (OAuth, log viewer, etc.) implements this interface
 * to register routes and middleware with the main web server.
 */
export interface WebServiceModule {
  /** Unique identifier for this service module */
  readonly name: string;

  /** Whether this module is enabled and should be registered */
  readonly enabled: boolean;

  /**
   * Register routes and middleware with the Express application.
   *
   * @param app - Express application instance
   * @param basePath - Base path for routes (e.g., '', '/api', '/auth')
   */
  registerRoutes(app: Application, basePath: string): void;

  /**
   * Initialize the service module (called before route registration).
   *
   * @returns Promise that resolves when initialization is complete
   */
  initialize?(): Promise<void>;

  /**
   * Cleanup resources when the server shuts down.
   *
   * @returns Promise that resolves when cleanup is complete
   */
  cleanup?(): Promise<void>;

  /**
   * Get service-specific configuration or status information.
   *
   * @returns Service configuration or status object
   */
  getInfo?(): Record<string, any>;
}

/**
 * OAuth callback handler function type.
 */
export type OAuthCallbackHandler = (code: string, state: string, error?: string) => Promise<void>;

/**
 * Configuration for OAuth service module.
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
 */
export interface HealthProvider {
  /**
   * Get current health status of the service.
   *
   * @returns Health information object
   */
  getHealth(): HealthInfo | Promise<HealthInfo>;
}

/**
 * Error handler type for web services.
 */
export type WebErrorHandler = (error: Error, req: Request, res: Response, next: NextFunction) => void;

/**
 * Middleware function type.
 */
export type WebMiddleware = (req: Request, res: Response, next: NextFunction) => void;

/**
 * Route handler registration helper.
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
 */
export type ServiceModuleFactory<T extends WebServiceModule> = (config: any) => T;

/**
 * Web server events for lifecycle management.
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
 */
export interface WebLogger {
  debug(message: string, meta?: Record<string, any>): void;
  info(message: string, meta?: Record<string, any>): void;
  warn(message: string, meta?: Record<string, any>): void;
  error(message: string, error?: Error | unknown, meta?: Record<string, any>): void;
}
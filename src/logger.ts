import pino from 'pino';
import type { LoggingConfig } from './types.js';
import { 
  LogTransportManager, 
  createLogEntry, 
  formatErrorForLogging,
  type LogEntry 
} from './log-transport.js';

/** Available log levels in order of severity */
export type LogLevel = 'error' | 'warn' | 'info' | 'debug';

/**
 * Configuration interface for Logger initialization.
 */
interface LoggerConfig {
  /** Log level threshold - messages below this level are ignored */
  level: LogLevel;
  /** Service name for log identification */
  service: string;
  /** Optional service version for versioned logs */
  version?: string;
  /** Optional logging transport configuration */
  logging?: LoggingConfig;
}

export { LogEntry, LogTransportManager };

/**
 * Comprehensive logging system with multi-transport support.
 *
 * Provides structured logging with multiple output destinations including console,
 * file, WebSocket, and in-memory storage. Integrates with Pino for high-performance
 * logging while adding custom transport management.
 *
 * Features:
 * - Multiple output transports (console, file, WebSocket, memory)
 * - Structured logging with metadata support
 * - Automatic sensitive data redaction
 * - Tool and operation-specific logging methods
 * - Real-time web viewer integration
 * - Performance-optimized non-blocking writes
 *
 * @example
 * ```typescript
 * const logger = createLogger({
 *   level: 'info',
 *   service: 'bitbucket-mcp',
 *   logging: {
 *     enableConsoleLogging: true,
 *     enableFileLogging: true,
 *     enableLogViewer: true
 *   }
 * });
 *
 * logger.info('Server started', { port: 3000 });
 * logger.toolStart('list_repositories', { workspace: 'myorg' });
 * ```
 */
class Logger {
  private logger: pino.Logger;
  private transportManager?: LogTransportManager;
  private config: LoggerConfig;

  constructor(config: LoggerConfig) {
    this.config = config;
    
    // Create the traditional Pino logger for backward compatibility
    this.logger = pino({
      level: config.level,
      base: {
        service: config.service,
        version: config.version || '1.0.0',
      },
      formatters: {
        level: (label) => ({ level: label }),
      },
      timestamp: pino.stdTimeFunctions.isoTime,
      redact: {
        paths: [
          'accessToken',
          'refreshToken',
          'clientSecret',
          'password',
          'authorization',
          'cookie',
          'encryptionKey',
        ],
        censor: '[REDACTED]',
      },
    });

    // Initialize transport manager if logging config is provided
    if (config.logging) {
      this.transportManager = new LogTransportManager(config.logging, config.level);
    }
  }

  error(message: string, error?: Error | unknown, meta?: Record<string, any>): void {
    const errorInfo = this.formatError(error);
    const combinedMeta = { ...meta, ...errorInfo };
    
    // Log via Pino (for backward compatibility)
    this.logger.error(combinedMeta, message);
    
    // Log via transport manager
    this.writeToTransports('error', message, combinedMeta);
  }

  warn(message: string, meta?: Record<string, any>): void {
    this.logger.warn(meta, message);
    this.writeToTransports('warn', message, meta);
  }

  info(message: string, meta?: Record<string, any>): void {
    this.logger.info(meta, message);
    this.writeToTransports('info', message, meta);
  }

  debug(message: string, meta?: Record<string, any>): void {
    this.logger.debug(meta, message);
    this.writeToTransports('debug', message, meta);
  }

  // Tool operation logging
  toolStart(toolName: string, params: Record<string, any>): void {
    const meta = {
      tool: toolName,
      operation: 'start',
      params: this.sanitizeParams(params),
    };
    this.info(`Tool started: ${toolName}`, meta);
  }

  toolSuccess(toolName: string, duration: number, meta?: Record<string, any>): void {
    const combinedMeta = {
      tool: toolName,
      operation: 'success',
      duration,
      ...meta,
    };
    this.info(`Tool completed: ${toolName}`, combinedMeta);
  }

  toolError(toolName: string, error: Error | unknown, duration: number): void {
    const errorInfo = this.formatError(error);
    const meta = {
      tool: toolName,
      operation: 'error',
      duration,
      ...errorInfo,
    };
    this.error(`Tool failed: ${toolName}`, error, meta);
  }

  // API operation logging
  apiRequest(method: string, url: string, meta?: Record<string, any>): void {
    const combinedMeta = {
      http: {
        method,
        url: this.sanitizeUrl(url),
      },
      operation: 'api_request',
      ...meta,
    };
    this.debug('API request', combinedMeta);
  }

  apiResponse(method: string, url: string, statusCode: number, duration: number): void {
    const meta = {
      http: {
        method,
        url: this.sanitizeUrl(url),
        statusCode,
      },
      operation: 'api_response',
      duration,
    };
    this.debug('API response', meta);
  }

  apiError(method: string, url: string, error: Error | unknown, duration: number): void {
    const errorInfo = this.formatError(error);
    const meta = {
      http: {
        method,
        url: this.sanitizeUrl(url),
      },
      operation: 'api_error',
      duration,
      ...errorInfo,
    };
    this.error('API error', error, meta);
  }

  // OAuth operation logging
  oauthStart(operation: string): void {
    const meta = {
      oauth: {
        operation,
        stage: 'start',
      },
    };
    this.info(`OAuth operation started: ${operation}`, meta);
  }

  oauthSuccess(operation: string, meta?: Record<string, any>): void {
    const combinedMeta = {
      oauth: {
        operation,
        stage: 'success',
      },
      ...meta,
    };
    this.info(`OAuth operation completed: ${operation}`, combinedMeta);
  }

  oauthError(operation: string, error: Error | unknown): void {
    const errorInfo = this.formatError(error);
    const meta = {
      oauth: {
        operation,
        stage: 'error',
      },
      ...errorInfo,
    };
    this.error(`OAuth operation failed: ${operation}`, error, meta);
  }

  // Rate limiting logging
  rateLimitHit(toolName: string, retryAfter?: number): void {
    const meta = {
      tool: toolName,
      operation: 'rate_limit',
      retryAfter,
    };
    this.warn('Rate limit hit', meta);
  }

  rateLimitRecovered(toolName: string): void {
    const meta = {
      tool: toolName,
      operation: 'rate_limit_recovered',
    };
    this.info('Rate limit recovered', meta);
  }

  private formatError(error: Error | unknown): Record<string, any> {
    if (error instanceof Error) {
      return {
        error: {
          name: error.name,
          message: error.message,
          stack: error.stack,
        },
      };
    }
    return {
      error: {
        message: String(error),
      },
    };
  }

  private sanitizeParams(params: Record<string, any>): Record<string, any> {
    const sanitized = { ...params };
    const sensitiveKeys = ['token', 'password', 'secret', 'key', 'authorization'];
    
    for (const key of Object.keys(sanitized)) {
      if (sensitiveKeys.some(sensitive => key.toLowerCase().includes(sensitive))) {
        sanitized[key] = '[REDACTED]';
      }
    }
    
    return sanitized;
  }

  private sanitizeUrl(url: string): string {
    try {
      const urlObj = new URL(url);
      // Remove any sensitive query parameters
      const sensitiveParams = ['token', 'access_token', 'refresh_token', 'client_secret'];
      for (const param of sensitiveParams) {
        urlObj.searchParams.delete(param);
      }
      return urlObj.toString();
    } catch {
      return url;
    }
  }

  /**
   * Write log entry to transport manager if available.
   */
  private writeToTransports(level: string, message: string, meta?: Record<string, any>): void {
    if (this.transportManager) {
      const entry = createLogEntry(level, message, {
        service: this.config.service,
        ...meta,
      });
      this.transportManager.writeLog(entry);
    }
  }

  /**
   * Get the transport manager for external access.
   */
  getTransportManager(): LogTransportManager | undefined {
    return this.transportManager;
  }

  /**
   * Update logging configuration.
   */
  updateLoggingConfig(loggingConfig: LoggingConfig): void {
    if (this.transportManager) {
      this.transportManager.updateConfig(loggingConfig);
    } else if (loggingConfig) {
      // Create transport manager if it doesn't exist
      this.transportManager = new LogTransportManager(loggingConfig, this.config.level);
    }
  }

  /**
   * Get logging system status.
   */
  getLoggingStatus(): Record<string, any> {
    return {
      level: this.config.level,
      service: this.config.service,
      transports: this.transportManager?.getStatus() || {},
    };
  }

  // Create child logger with additional context
  child(bindings: Record<string, any>): Logger {
    const childLogger = new Logger({
      level: this.logger.level as LogLevel,
      service: this.logger.bindings().service,
      version: this.logger.bindings().version,
      logging: this.config.logging,
    });
    childLogger.logger = this.logger.child(bindings);
    return childLogger;
  }

  /**
   * Close logger and cleanup resources.
   */
  async close(): Promise<void> {
    if (this.transportManager) {
      await this.transportManager.close();
    }
  }
}

// Singleton logger instance
let globalLogger: Logger;

export function createLogger(config: LoggerConfig): Logger {
  globalLogger = new Logger(config);
  return globalLogger;
}

export function getLogger(): Logger {
  if (!globalLogger) {
    throw new Error('Logger not initialized. Call createLogger() first.');
  }
  return globalLogger;
}

/**
 * Get the transport manager from the global logger.
 */
export function getTransportManager(): LogTransportManager | undefined {
  return globalLogger?.getTransportManager();
}

/**
 * Close the global logger and cleanup resources.
 */
export async function closeLogger(): Promise<void> {
  if (globalLogger) {
    await globalLogger.close();
  }
}

export { Logger };

/**
 * Graceful shutdown handler for logging system.
 */
export async function gracefulShutdown(): Promise<void> {
  try {
    await closeLogger();
  } catch (error) {
    console.error('Error during logger shutdown:', error);
  }
}
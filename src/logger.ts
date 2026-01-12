import pino from 'pino';
import type { LoggingConfig } from './types.js';
import fs from 'fs';
import path from 'path';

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

/**
 * Simplified logging system with console and file output support.
 *
 * Provides structured logging with Pino for high-performance output.
 * Supports multiple output destinations (console and file) without complex
 * transport management.
 *
 * Features:
 * - Console logging with pretty formatting
 * - File logging in JSON format
 * - Structured logging with metadata support
 * - Automatic sensitive data redaction
 * - Tool and operation-specific logging methods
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
 *     logFilePath: './logs/app.log'
 *   }
 * });
 *
 * logger.info('Server started', { port: 3000 });
 * logger.toolStart('list_repositories', { workspace: 'myorg' });
 * ```
 */
class Logger {
  private logger: pino.Logger;
  private config: LoggerConfig;
  private fileStream?: fs.WriteStream;

  constructor(config: LoggerConfig) {
    this.config = config;

    // Build transports array for Pino
    const targets: pino.TransportTargetOptions[] = [];

    // Console transport - for MCP servers, use JSON output to avoid interfering with MCP communication
    if (config.logging?.enableConsoleLogging !== false) {
      // Check if we're running as an MCP server (detected by MCP_SERVER_MODE env var or stdio transport)
      const isMCPServer = process.env.MCP_SERVER_MODE === 'true' || process.argv.includes('--mcp-server');
      
      if (isMCPServer) {
        // For MCP servers, use raw JSON output to stderr to avoid interfering with MCP communication
        targets.push({
          target: 'pino/file',
          level: config.level,
          options: {
            destination: 2, // stderr
          },
        });
      } else {
        // For regular usage, use pretty output
        targets.push({
          target: 'pino-pretty',
          level: config.level,
          options: {
            colorize: true,
            translateTime: 'HH:MM:ss',
            ignore: 'pid,hostname',
          },
        });
      }
    }

    // File transport
    if (config.logging?.enableFileLogging && config.logging.logFilePath) {
      // Ensure log directory exists
      const logDir = path.dirname(config.logging.logFilePath);
      if (!fs.existsSync(logDir)) {
        fs.mkdirSync(logDir, { recursive: true });
      }

      targets.push({
        target: 'pino/file',
        level: config.level,
        options: {
          destination: config.logging.logFilePath,
          mkdir: true,
        },
      });
    }

    // Create the Pino logger with transport
    this.logger = pino({
      level: config.level,
      base: {
        service: config.service,
        version: config.version || '1.0.0',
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
          'apiToken',
          'repositoryToken',
        ],
        censor: '[REDACTED]',
      },
      transport: targets.length > 0 ? {
        targets,
      } : undefined,
    });
  }

  error(message: string, error?: Error | unknown, meta?: Record<string, any>): void {
    const errorInfo = this.formatError(error);
    const combinedMeta = { ...meta, ...errorInfo };
    this.logger.error(combinedMeta, message);
  }

  warn(message: string, meta?: Record<string, any>): void {
    this.logger.warn(meta, message);
  }

  info(message: string, meta?: Record<string, any>): void {
    this.logger.info(meta, message);
  }

  debug(message: string, meta?: Record<string, any>): void {
    this.logger.debug(meta, message);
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
    if (this.fileStream) {
      this.fileStream.end();
    }
    await this.logger.flush();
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

import pino from 'pino';

export type LogLevel = 'error' | 'warn' | 'info' | 'debug';

interface LoggerConfig {
  level: LogLevel;
  service: string;
  version?: string;
}

class Logger {
  private logger: pino.Logger;

  constructor(config: LoggerConfig) {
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
  }

  error(message: string, error?: Error | unknown, meta?: Record<string, any>): void {
    const errorInfo = this.formatError(error);
    this.logger.error({ ...meta, ...errorInfo }, message);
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
    this.info(`Tool started: ${toolName}`, {
      tool: toolName,
      operation: 'start',
      params: this.sanitizeParams(params),
    });
  }

  toolSuccess(toolName: string, duration: number, meta?: Record<string, any>): void {
    this.info(`Tool completed: ${toolName}`, {
      tool: toolName,
      operation: 'success',
      duration,
      ...meta,
    });
  }

  toolError(toolName: string, error: Error | unknown, duration: number): void {
    const errorInfo = this.formatError(error);
    this.error(`Tool failed: ${toolName}`, error, {
      tool: toolName,
      operation: 'error',
      duration,
      ...errorInfo,
    });
  }

  // API operation logging
  apiRequest(method: string, url: string, meta?: Record<string, any>): void {
    this.debug('API request', {
      http: {
        method,
        url: this.sanitizeUrl(url),
      },
      operation: 'api_request',
      ...meta,
    });
  }

  apiResponse(method: string, url: string, statusCode: number, duration: number): void {
    this.debug('API response', {
      http: {
        method,
        url: this.sanitizeUrl(url),
        statusCode,
      },
      operation: 'api_response',
      duration,
    });
  }

  apiError(method: string, url: string, error: Error | unknown, duration: number): void {
    const errorInfo = this.formatError(error);
    this.error('API error', error, {
      http: {
        method,
        url: this.sanitizeUrl(url),
      },
      operation: 'api_error',
      duration,
      ...errorInfo,
    });
  }

  // OAuth operation logging
  oauthStart(operation: string): void {
    this.info(`OAuth operation started: ${operation}`, {
      oauth: {
        operation,
        stage: 'start',
      },
    });
  }

  oauthSuccess(operation: string, meta?: Record<string, any>): void {
    this.info(`OAuth operation completed: ${operation}`, {
      oauth: {
        operation,
        stage: 'success',
      },
      ...meta,
    });
  }

  oauthError(operation: string, error: Error | unknown): void {
    const errorInfo = this.formatError(error);
    this.error(`OAuth operation failed: ${operation}`, error, {
      oauth: {
        operation,
        stage: 'error',
      },
      ...errorInfo,
    });
  }

  // Rate limiting logging
  rateLimitHit(toolName: string, retryAfter?: number): void {
    this.warn('Rate limit hit', {
      tool: toolName,
      operation: 'rate_limit',
      retryAfter,
    });
  }

  rateLimitRecovered(toolName: string): void {
    this.info('Rate limit recovered', {
      tool: toolName,
      operation: 'rate_limit_recovered',
    });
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
    });
    childLogger.logger = this.logger.child(bindings);
    return childLogger;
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

export { Logger };
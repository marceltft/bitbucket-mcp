import { getLogger } from './logger.js';
import { ValidationError, AuthenticationError, RateLimitError, BitbucketApiError } from './types.js';

export interface RetryConfig {
  maxRetries: number;
  baseDelay: number;
  maxDelay: number;
  backoffFactor: number;
  retryableErrors: string[];
}

export interface RetryContext {
  attempt: number;
  lastError: Error;
  totalDuration: number;
}

const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: 3,
  baseDelay: 1000, // 1 second
  maxDelay: 30000, // 30 seconds
  backoffFactor: 2,
  retryableErrors: [
    'ECONNRESET',
    'ENOTFOUND',
    'ECONNREFUSED',
    'ETIMEDOUT',
    'NETWORK_ERROR',
    'RATE_LIMIT',
    'INTERNAL_SERVER_ERROR',
  ],
};

export class ErrorHandler {
  private logger = getLogger();
  private retryConfig: RetryConfig;

  constructor(retryConfig: Partial<RetryConfig> = {}) {
    this.retryConfig = { ...DEFAULT_RETRY_CONFIG, ...retryConfig };
  }

  /**
   * Execute a function with retry logic and exponential backoff
   */
  async withRetry<T>(
    operation: () => Promise<T>,
    context: { operationName: string; toolName?: string },
    customRetryConfig?: Partial<RetryConfig>
  ): Promise<T> {
    const config = { ...this.retryConfig, ...customRetryConfig };
    const startTime = Date.now();
    let lastError: Error;

    for (let attempt = 1; attempt <= config.maxRetries + 1; attempt++) {
      try {
        if (attempt > 1) {
          this.logger.debug(`Retry attempt ${attempt - 1}/${config.maxRetries} for ${context.operationName}`, {
            operation: context.operationName,
            tool: context.toolName,
            attempt: attempt - 1,
            maxRetries: config.maxRetries,
          });
        }

        return await operation();
      } catch (error) {
        lastError = this.normalizeError(error);
        const duration = Date.now() - startTime;

        // Don't retry on the last attempt
        if (attempt > config.maxRetries) {
          this.logger.error(`Operation failed after ${config.maxRetries} retries: ${context.operationName}`, lastError, {
            operation: context.operationName,
            tool: context.toolName,
            totalAttempts: attempt - 1,
            totalDuration: duration,
          });
          throw lastError;
        }

        // Check if error is retryable
        if (!this.isRetryableError(lastError, config)) {
          this.logger.warn(`Non-retryable error for ${context.operationName}`, {
            operation: context.operationName,
            tool: context.toolName,
            error: lastError.name,
            message: lastError.message,
          });
          throw lastError;
        }

        // Calculate delay with exponential backoff
        const delay = this.calculateDelay(attempt - 1, config);
        
        this.logger.warn(`Retryable error for ${context.operationName}, retrying in ${delay}ms`, {
          operation: context.operationName,
          tool: context.toolName,
          attempt: attempt - 1,
          maxRetries: config.maxRetries,
          delay,
          error: lastError.name,
          message: lastError.message,
        });

        // Wait before retrying
        await this.sleep(delay);
      }
    }

    throw lastError!;
  }

  /**
   * Handle and classify errors from API responses
   */
  handleApiError(error: any, context: { method: string; url: string; toolName?: string }): never {
    const normalizedError = this.normalizeError(error);

    // Log the error
    this.logger.apiError(context.method, context.url, normalizedError, 0);

    // Throw appropriate error type
    if (error.response) {
      const { status, data } = error.response;
      
      if (status === 401) {
        throw new AuthenticationError('Authentication failed. Please check your credentials or refresh your token.');
      }
      
      if (status === 403) {
        throw new AuthenticationError('Access forbidden. You may not have permission to access this resource.');
      }
      
      if (status === 404) {
        throw new BitbucketApiError('Resource not found', status, data);
      }
      
      if (status === 429) {
        const retryAfter = this.extractRetryAfter(error.response.headers);
        throw new RateLimitError('Rate limit exceeded', retryAfter);
      }
      
      if (status >= 500) {
        throw new BitbucketApiError(`Server error: ${data?.error?.message || 'Internal server error'}`, status, data);
      }
      
      if (status >= 400) {
        throw new BitbucketApiError(`Client error: ${data?.error?.message || 'Bad request'}`, status, data);
      }
    }

    // Network or other errors
    if (error.code) {
      switch (error.code) {
        case 'ECONNRESET':
        case 'ECONNREFUSED':
        case 'ETIMEDOUT':
        case 'ENOTFOUND':
          throw new BitbucketApiError(`Network error: ${error.message}`, undefined, { code: error.code });
        default:
          throw new BitbucketApiError(`Request failed: ${error.message}`, undefined, { code: error.code });
      }
    }

    throw normalizedError;
  }

  /**
   * Handle validation errors with detailed feedback
   */
  handleValidationError(error: ValidationError, toolName: string): never {
    this.logger.error(`Validation error in ${toolName}`, error, {
      tool: toolName,
      validation: error.details,
    });

    throw new ValidationError(`${toolName}: ${error.message}`, error.details);
  }

  /**
   * Create error response for MCP tools
   */
  createErrorResponse(error: Error, toolName: string): { isError: true; content: [{ type: 'text'; text: string }] } {
    const errorMessage = this.formatErrorMessage(error, toolName);
    
    this.logger.toolError(toolName, error, 0);

    return {
      isError: true,
      content: [
        {
          type: 'text',
          text: errorMessage,
        },
      ],
    };
  }

  private normalizeError(error: any): Error {
    if (error instanceof Error) {
      return error;
    }
    
    if (typeof error === 'string') {
      return new Error(error);
    }
    
    if (error && typeof error === 'object') {
      const message = error.message || error.error || JSON.stringify(error);
      return new Error(message);
    }
    
    return new Error('Unknown error occurred');
  }

  private isRetryableError(error: Error, config: RetryConfig): boolean {
    // Check if error type is retryable
    if (error instanceof RateLimitError) {
      return true;
    }

    if (error instanceof AuthenticationError) {
      return false; // Don't retry auth errors
    }

    if (error instanceof ValidationError) {
      return false; // Don't retry validation errors
    }

    if (error instanceof BitbucketApiError) {
      // Retry on 5xx server errors
      return error.statusCode ? error.statusCode >= 500 : false;
    }

    // Check error message/code against retryable patterns
    const errorString = error.message.toLowerCase();
    return config.retryableErrors.some(retryableError => 
      errorString.includes(retryableError.toLowerCase()) ||
      (error as any).code === retryableError
    );
  }

  private calculateDelay(attempt: number, config: RetryConfig): number {
    const delay = config.baseDelay * Math.pow(config.backoffFactor, attempt);
    return Math.min(delay, config.maxDelay);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private extractRetryAfter(headers: Record<string, string>): number | undefined {
    const retryAfter = headers['retry-after'] || headers['x-ratelimit-reset'];
    if (retryAfter) {
      const seconds = parseInt(retryAfter, 10);
      return isNaN(seconds) ? undefined : seconds * 1000; // Convert to milliseconds
    }
    return undefined;
  }

  private formatErrorMessage(error: Error, toolName: string): string {
    if (error instanceof ValidationError) {
      return `Validation error in ${toolName}: ${error.message}`;
    }

    if (error instanceof AuthenticationError) {
      return `Authentication error in ${toolName}: ${error.message}`;
    }

    if (error instanceof RateLimitError) {
      const retryMessage = error.retryAfter 
        ? ` Please try again in ${Math.ceil(error.retryAfter / 1000)} seconds.`
        : ' Please try again later.';
      return `Rate limit error in ${toolName}: ${error.message}${retryMessage}`;
    }

    if (error instanceof BitbucketApiError) {
      let message = `Bitbucket API error in ${toolName}: ${error.message}`;
      if (error.statusCode) {
        message += ` (HTTP ${error.statusCode})`;
      }
      return message;
    }

    return `Error in ${toolName}: ${error.message}`;
  }
}

// Singleton instance
let globalErrorHandler: ErrorHandler;

export function createErrorHandler(config?: Partial<RetryConfig>): ErrorHandler {
  globalErrorHandler = new ErrorHandler(config);
  return globalErrorHandler;
}

export function getErrorHandler(): ErrorHandler {
  if (!globalErrorHandler) {
    globalErrorHandler = new ErrorHandler();
  }
  return globalErrorHandler;
}
import { Tool, CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { BitbucketClient } from '../bitbucket-client.js';
import { getLogger } from '../logger.js';
import { getErrorHandler } from '../error-handler.js';
import { getRateLimiter } from '../rate-limiter.js';
import { validateInput, sanitizeString, ValidationError } from '../types.js';

export type ToolResponse = CallToolResult;

export interface ToolHandler {
  (args: any): Promise<ToolResponse>;
}

export abstract class BaseTool {
  protected client: BitbucketClient;
  protected logger = getLogger();
  protected errorHandler = getErrorHandler();
  protected rateLimiter = getRateLimiter();

  constructor(client: BitbucketClient) {
    this.client = client;
  }

  abstract getTools(): Tool[];
  abstract getHandlers(): Map<string, ToolHandler>;

  protected createSuccessResponse(data: any): ToolResponse {
    return this.createFormattedResponse(data);
  }

  protected createTextResponse(message: string): ToolResponse {
    return {
      content: [
        {
          type: 'text',
          text: message,
        },
      ],
    };
  }

  protected createErrorResponse(error: any, toolName: string): ToolResponse {
    return this.errorHandler.createErrorResponse(error instanceof Error ? error : new Error(String(error)), toolName);
  }

  /**
   * Validate and sanitize tool input using Zod schema
   */
  protected validateAndSanitizeInput<T>(schema: z.ZodSchema<T>, input: unknown, toolName: string): T {
    try {
      // First, sanitize string inputs if the input is an object
      const sanitizedInput = this.sanitizeInputStrings(input);
      
      // Then validate with schema
      return validateInput(schema, sanitizedInput);
    } catch (error) {
      if (error instanceof ValidationError) {
        this.errorHandler.handleValidationError(error, toolName);
      }
      throw error;
    }
  }

  /**
   * Execute a tool operation with comprehensive error handling, rate limiting, and logging
   */
  protected async executeWithSafeguards<T>(
    operation: () => Promise<T>,
    context: {
      toolName: string;
      operationName: string;
      args?: Record<string, any>;
      priority?: number;
    }
  ): Promise<T> {
    const startTime = Date.now();
    
    try {
      // Log tool start
      this.logger.toolStart(context.toolName, context.args || {});
      
      // Execute with rate limiting
      const result = await this.rateLimiter.execute(operation, {
        operationName: context.operationName,
        toolName: context.toolName,
        priority: context.priority,
      });
      
      // Log successful completion
      const duration = Date.now() - startTime;
      this.logger.toolSuccess(context.toolName, duration);
      
      return result;
    } catch (error) {
      // Log tool error
      const duration = Date.now() - startTime;
      this.logger.toolError(context.toolName, error, duration);
      
      throw error;
    }
  }

  /**
   * Execute a tool operation with retry logic
   */
  protected async executeWithRetry<T>(
    operation: () => Promise<T>,
    context: {
      toolName: string;
      operationName: string;
      args?: Record<string, any>;
      maxRetries?: number;
    }
  ): Promise<T> {
    return this.errorHandler.withRetry(
      operation,
      {
        operationName: context.operationName,
        toolName: context.toolName,
      },
      {
        maxRetries: context.maxRetries,
      }
    );
  }

  /**
   * Create a tool response with proper error handling
   */
  protected async createToolResponse<T>(
    operation: () => Promise<T>,
    context: {
      toolName: string;
      operationName: string;
      args?: Record<string, any>;
      formatter?: (data: T) => ToolResponse;
    }
  ): Promise<ToolResponse> {
    try {
      const result = await this.executeWithSafeguards(operation, {
        toolName: context.toolName,
        operationName: context.operationName,
        args: context.args,
      });
      
      if (context.formatter) {
        return context.formatter(result);
      }
      
      return this.createSuccessResponse(result);
    } catch (error) {
      return this.createErrorResponse(error, context.toolName);
    }
  }

  /**
   * Recursively sanitize string values in an object
   */
  private sanitizeInputStrings(input: unknown): unknown {
    if (typeof input === 'string') {
      return sanitizeString(input);
    }
    
    if (Array.isArray(input)) {
      return input.map(item => this.sanitizeInputStrings(item));
    }
    
    if (input && typeof input === 'object') {
      const sanitized: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(input)) {
        // Sanitize the key as well
        const sanitizedKey = typeof key === 'string' ? sanitizeString(key) : key;
        sanitized[sanitizedKey] = this.sanitizeInputStrings(value);
      }
      return sanitized;
    }
    
    return input;
  }

  /**
   * Extract workspace and repo_slug from arguments safely
   */
  protected extractWorkspaceAndRepo(args: Record<string, any>): { workspace: string; repo_slug: string } {
    const workspace = args.workspace;
    const repo_slug = args.repo_slug;
    
    if (!workspace || typeof workspace !== 'string') {
      throw new ValidationError('Workspace is required and must be a string');
    }
    
    if (!repo_slug || typeof repo_slug !== 'string') {
      throw new ValidationError('Repository slug is required and must be a string');
    }
    
    return {
      workspace: sanitizeString(workspace),
      repo_slug: sanitizeString(repo_slug),
    };
  }

  /**
   * Extract pull request ID from arguments safely
   */
  protected extractPullRequestId(args: Record<string, any>): number {
    const pull_request_id = args.pull_request_id;
    
    if (typeof pull_request_id !== 'number' || !Number.isInteger(pull_request_id) || pull_request_id <= 0) {
      throw new ValidationError('Pull request ID must be a positive integer');
    }
    
    return pull_request_id;
  }

  /**
   * Format data for display with size limits
   */
  protected formatData(data: any, maxSize: number = 10000): string {
    try {
      const formatted = JSON.stringify(data, null, 2);
      
      if (formatted.length > maxSize) {
        return formatted.substring(0, maxSize) + '\n\n... (truncated due to size)';
      }
      
      return formatted;
    } catch (error) {
      return `[Error formatting data: ${error instanceof Error ? error.message : 'Unknown error'}]`;
    }
  }

  /**
   * Create a formatted success response with size limits
   */
  protected createFormattedResponse(data: any, maxSize?: number): ToolResponse {
    return {
      content: [
        {
          type: 'text',
          text: this.formatData(data, maxSize),
        },
      ],
    };
  }
}
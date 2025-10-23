import { Tool, CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { BitbucketClient } from '../clients/index.js';
import { getLogger } from '../logger.js';
import { getErrorHandler } from '../error-handler.js';
import { getRateLimiter } from '../rate-limiter.js';
import { validateInput, sanitizeString, ValidationError } from '../types/index.js';
import { ToolCategory, Capability } from '../auth-capabilities.js';

/**
 * Type alias for the MCP tool response format.
 * 
 * Represents the standardized response structure for all MCP tool calls.
 * This ensures consistent response formatting across all tools in the server.
 * 
 * @example
 * ```typescript
 * const response: ToolResponse = {
 *   content: [{
 *     type: 'text',
 *     text: 'Operation completed successfully'
 *   }]
 * };
 * ```
 */
export type ToolResponse = CallToolResult;

/**
 * Interface defining the signature for tool handler functions.
 * 
 * Each tool handler accepts arbitrary arguments and returns a Promise resolving to a ToolResponse.
 * This interface ensures all tool handlers follow the same pattern for consistent integration
 * with the MCP protocol and Claude's tool execution system.
 * 
 * Tool handlers should:
 * - Validate input arguments using Zod schemas
 * - Execute the requested operation with proper error handling
 * - Return standardized responses using the inherited response methods
 * 
 * @param args - The arguments passed to the tool handler (type depends on specific tool)
 * @returns Promise resolving to a standardized MCP tool response
 * 
 * @example
 * ```typescript
 * const handler: ToolHandler = async (args: { workspace: string; repo: string }) => {
 *   // Validate args, execute operation, return response
 *   return this.createSuccessResponse(result);
 * };
 * ```
 */
export interface ToolHandler {
  (args: any): Promise<ToolResponse>;
}



/**
 * Abstract base class for all Bitbucket MCP tools.
 * 
 * Provides common functionality including:
 * - Input validation and sanitization using Zod schemas
 * - Comprehensive error handling with retry logic
 * - Rate limiting for API operations
 * - Structured logging for tool operations
 * - Standardized response formatting
 * - Security safeguards for user input
 * 
 * This class implements the Template Method pattern where concrete tool classes
 * define their specific tools and handlers while inheriting common infrastructure.
 * 
 * @abstract
 * @example
 * ```typescript
 * class MyTool extends BaseTool {
 *   getTools(): Tool[] {
 *     return [{ name: 'my_tool', description: 'Does something', inputSchema: {...} }];
 *   }
 *   
 *   getHandlers(): Map<string, ToolHandler> {
 *     const handlers = new Map();
 *     handlers.set('my_tool', this.handleMyTool.bind(this));
 *     return handlers;
 *   }
 * }
 * ```
 */
export abstract class BaseTool {
  /** 
   * Bitbucket API client for making HTTP requests.
   * Provides authenticated access to Bitbucket's REST API.
   */
  protected client: BitbucketClient;
  
  /** 
   * Logger instance for structured logging of tool operations.
   * Tracks tool start/success/error events with timing information.
   */
  protected logger = getLogger();
  
  /** 
   * Error handler for consistent error processing and retry logic.
   * Handles both API errors and validation errors with appropriate responses.
   */
  protected errorHandler = getErrorHandler();
  
  /** 
   * Rate limiter to prevent API abuse and handle Bitbucket's rate limits.
   * Queues operations and enforces delays between requests when needed.
   */
  protected rateLimiter = getRateLimiter();

  /**
   * Constructs a new BaseTool instance.
   * 
   * @param client - Authenticated Bitbucket client for API operations
   */
  constructor(client: BitbucketClient) {
    this.client = client;
  }

  /**
   * Returns the MCP tool definitions that this tool class provides.
   * Each tool definition includes the tool name, description, and input schema.
   * 
   * @abstract
   * @returns Array of MCP Tool definitions
   */
  abstract getTools(): Tool[];
  
  /**
   * Returns a map of tool names to their handler functions.
   * Each handler function implements the logic for a specific tool.
   *
   * @abstract
   * @returns Map from tool name to handler function
   */
  abstract getHandlers(): Map<string, ToolHandler>;

  /**
   * Returns the tool category this tool module belongs to.
   *
   * Used for capability-based filtering to determine if these tools should
   * be available based on the current authentication method.
   *
   * @abstract
   * @returns ToolCategory indicating which category of tools this module provides
   * @example
   * ```typescript
   * getToolCategory(): ToolCategory {
   *   return ToolCategory.WORKSPACE;  // This is a workspace tools module
   * }
   * ```
   */
  abstract getToolCategory(): ToolCategory;

  /**
   * Creates a successful tool response with formatted data.
   * 
   * @param data - The data to include in the response
   * @returns Formatted success response
   */
  protected createSuccessResponse(data: any): ToolResponse {
    return this.createFormattedResponse(data);
  }

  /**
   * Creates a simple text response for tool operations.
   * Useful for confirmations, instructions, or simple status messages.
   * 
   * @param message - The text message to return
   * @returns Text-based tool response
   */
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

  /**
   * Creates a standardized error response for tool operations.
   * Ensures all errors are properly formatted and logged.
   * 
   * @param error - The error that occurred (Error object or any value)
   * @param toolName - Name of the tool that encountered the error
   * @returns Formatted error response
   */
  protected createErrorResponse(error: any, toolName: string): ToolResponse {
    return this.errorHandler.createErrorResponse(error instanceof Error ? error : new Error(String(error)), toolName);
  }

  /**
   * Validates and sanitizes tool input using Zod schema validation.
   * 
   * This method provides a two-step process:
   * 1. Sanitizes string inputs to prevent injection attacks
   * 2. Validates the sanitized input against the provided Zod schema
   * 
   * @template T - The expected type after validation
   * @param schema - Zod schema defining the expected input structure
   * @param input - Raw input data to validate
   * @param toolName - Name of the tool for error context
   * @returns Validated and typed input data
   * @throws {ValidationError} When input doesn't match schema or contains invalid data
   */
  protected validateAndSanitizeInput<T>(schema: z.ZodSchema<T>, input: unknown, toolName: string): T {
    try {
      // First, sanitize string inputs if the input is an object
      // This prevents potential injection attacks and normalizes input
      const sanitizedInput = this.sanitizeInputStrings(input);
      
      // Then validate with schema to ensure type safety and business rules
      return validateInput(schema, sanitizedInput);
    } catch (error) {
      // Handle validation errors specifically to provide better error messages
      if (error instanceof ValidationError) {
        this.errorHandler.handleValidationError(error, toolName);
      }
      throw error;
    }
  }

  /**
   * Executes a tool operation with comprehensive safeguards.
   * 
   * Provides the following protections:
   * - Rate limiting to respect API quotas
   * - Structured logging for monitoring and debugging
   * - Timing information for performance analysis
   * - Consistent error handling
   * 
   * @template T - The return type of the operation
   * @param operation - The async operation to execute
   * @param context - Context information for logging and rate limiting
   * @param context.toolName - Name of the tool being executed
   * @param context.operationName - Specific operation being performed
   * @param context.args - Arguments passed to the tool (for logging)
   * @param context.priority - Priority level for rate limiting
   * @returns Promise resolving to the operation result
   * @throws Re-throws any errors from the operation after logging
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
      // Log tool start for monitoring and debugging
      this.logger.toolStart(context.toolName, context.args || {});
      
      // Execute with rate limiting to prevent API abuse
      const result = await this.rateLimiter.execute(operation, {
        operationName: context.operationName,
        toolName: context.toolName,
        priority: context.priority,
      });
      
      // Log successful completion with timing information
      const duration = Date.now() - startTime;
      this.logger.toolSuccess(context.toolName, duration);
      
      return result;
    } catch (error) {
      // Log tool error with timing for troubleshooting
      const duration = Date.now() - startTime;
      this.logger.toolError(context.toolName, error, duration);
      
      // Re-throw to allow higher-level error handling
      throw error;
    }
  }

  /**
   * Executes a tool operation with automatic retry logic for transient failures.
   * 
   * Useful for handling temporary network issues, rate limiting responses,
   * or other recoverable errors from the Bitbucket API.
   * 
   * @template T - The return type of the operation
   * @param operation - The async operation to execute with retries
   * @param context - Context information for the retry operation
   * @param context.toolName - Name of the tool being executed
   * @param context.operationName - Specific operation being performed
   * @param context.args - Arguments passed to the tool (for logging)
   * @param context.maxRetries - Maximum number of retry attempts
   * @returns Promise resolving to the operation result
   * @throws The final error if all retry attempts fail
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
   * Creates a complete tool response with integrated error handling.
   * 
   * This method combines operation execution, error handling, and response formatting
   * into a single convenient method. It automatically:
   * - Executes the operation with safeguards
   * - Formats successful results
   * - Converts errors to proper error responses
   * 
   * @template T - The return type of the operation
   * @param operation - The async operation to execute
   * @param context - Context for the operation
   * @param context.toolName - Name of the tool being executed
   * @param context.operationName - Specific operation being performed
   * @param context.args - Arguments passed to the tool
   * @param context.formatter - Optional custom formatter for the result
   * @returns Promise resolving to a properly formatted tool response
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
      // Execute the operation with all safeguards (logging, rate limiting, etc.)
      const result = await this.executeWithSafeguards(operation, {
        toolName: context.toolName,
        operationName: context.operationName,
        args: context.args,
      });
      
      // Use custom formatter if provided, otherwise use default formatting
      if (context.formatter) {
        return context.formatter(result);
      }
      
      return this.createSuccessResponse(result);
    } catch (error) {
      // Convert any error to a standardized error response
      return this.createErrorResponse(error, context.toolName);
    }
  }

  /**
   * Recursively sanitizes string values in an object to prevent injection attacks.
   * 
   * This method traverses the input data structure and applies sanitization
   * to all string values, including:
   * - Object property values
   * - Array elements
   * - Nested structures
   * - Object keys themselves
   * 
   * @private
   * @param input - The input data to sanitize
   * @returns Sanitized version of the input with the same structure
   */
  private sanitizeInputStrings(input: unknown): unknown {
    // Base case: sanitize string values directly
    if (typeof input === 'string') {
      return sanitizeString(input);
    }
    
    // Recursively sanitize array elements
    if (Array.isArray(input)) {
      return input.map(item => this.sanitizeInputStrings(item));
    }
    
    // Recursively sanitize object properties and keys
    if (input && typeof input === 'object') {
      const sanitized: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(input)) {
        // Sanitize the key as well to prevent key-based attacks
        const sanitizedKey = typeof key === 'string' ? sanitizeString(key) : key;
        sanitized[sanitizedKey] = this.sanitizeInputStrings(value);
      }
      return sanitized;
    }
    
    // Return primitive values unchanged (numbers, booleans, null, etc.)
    return input;
  }

  /**
   * Safely extracts and validates workspace and repository slug from tool arguments.
   * 
   * This helper method provides consistent validation for the most common
   * parameters across repository-related tools. It ensures both values are
   * present, are strings, and sanitizes them for security.
   * 
   * @param args - The tool arguments object
   * @returns Object containing validated workspace and repo_slug
   * @throws {ValidationError} When required parameters are missing or invalid
   */
  protected extractWorkspaceAndRepo(args: Record<string, any>): { workspace: string; repo_slug: string } {
    const workspace = args.workspace;
    const repo_slug = args.repo_slug;
    
    // Validate workspace parameter
    if (!workspace || typeof workspace !== 'string') {
      throw new ValidationError('Workspace is required and must be a string');
    }
    
    // Validate repository slug parameter
    if (!repo_slug || typeof repo_slug !== 'string') {
      throw new ValidationError('Repository slug is required and must be a string');
    }
    
    // Return sanitized values to prevent injection attacks
    return {
      workspace: sanitizeString(workspace),
      repo_slug: sanitizeString(repo_slug),
    };
  }

  /**
   * Safely extracts and validates pull request ID from tool arguments.
   * 
   * Ensures the pull request ID is a positive integer, which is required
   * for all pull request operations in the Bitbucket API.
   * 
   * @param args - The tool arguments object
   * @returns Validated pull request ID as a positive integer
   * @throws {ValidationError} When pull request ID is missing, not a number, or not positive
   */
  protected extractPullRequestId(args: Record<string, any>): number {
    const pull_request_id = args.pull_request_id;
    
    // Validate that PR ID is a positive integer
    // Bitbucket PR IDs are sequential positive integers starting from 1
    if (typeof pull_request_id !== 'number' || !Number.isInteger(pull_request_id) || pull_request_id <= 0) {
      throw new ValidationError('Pull request ID must be a positive integer');
    }
    
    return pull_request_id;
  }

  /**
   * Formats data for display with configurable size limits.
   * 
   * Converts data to JSON string format with pretty printing. If the formatted
   * data exceeds the size limit, it truncates the output and adds a warning.
   * This prevents extremely large responses from overwhelming the user interface.
   * 
   * @param data - The data to format (any JSON-serializable value)
   * @param maxSize - Maximum size in characters (default: 10000)
   * @returns Formatted string representation of the data
   */
  protected formatData(data: any, maxSize: number = 10000): string {
    try {
      // Pretty-print JSON with 2-space indentation for readability
      const formatted = JSON.stringify(data, null, 2);
      
      // Truncate if output exceeds size limit to prevent UI overload
      if (formatted.length > maxSize) {
        return formatted.substring(0, maxSize) + '\n\n... (truncated due to size)';
      }
      
      return formatted;
    } catch (error) {
      // Handle cases where data cannot be serialized (circular references, etc.)
      return `[Error formatting data: ${error instanceof Error ? error.message : 'Unknown error'}]`;
    }
  }

  /**
   * Creates a formatted success response with optional size limits.
   * 
   * This is the standard method for returning structured data from tools.
   * The data is formatted as pretty-printed JSON within a text response.
   * 
   * @param data - The data to include in the response
   * @param maxSize - Optional size limit for the formatted output
   * @returns Formatted tool response containing the data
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
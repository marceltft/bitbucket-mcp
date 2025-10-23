/**
 * @fileoverview Configuration management system for the Bitbucket MCP Server.
 *
 * This module provides a comprehensive configuration management solution that:
 * - Validates environment variables using Zod schemas
 * - Manages authentication, logging, and rate limiting configurations
 * - Provides type-safe access to configuration values
 * - Supports both API Token and Repository Token authentication methods
 * - Implements singleton pattern for global configuration access
 *
 * The configuration system automatically loads and validates environment variables
 * on startup, providing clear error messages for missing or invalid values.
 */

import { z } from 'zod';
import { ServerConfigSchema, type ServerConfig, AuthConfigSchema, type AuthConfig, AuthMethod } from './types.js';
import { getVersion } from './version.js';

/**
 * Zod schema for validating environment variables.
 *
 * Defines validation rules and transformations for all environment variables
 * used by the Bitbucket MCP server. Includes type coercion for numeric values,
 * boolean parsing, and validation constraints for security and functionality.
 *
 * Categories of configuration:
 * - Authentication: API Token or Repository Access Token credentials
 * - Logging: Console and file logging configuration
 * - Rate Limiting: API throttling to respect Bitbucket limits
 * - Pull Requests: Default behavior for PR operations
 */
const EnvironmentSchema = z.object({
  // Authentication Configuration - Method 1: API Tokens (username + token)
  BITBUCKET_USERNAME: z.string().min(1, 'Username required when using API tokens').optional(),
  BITBUCKET_API_TOKEN: z.string()
    .min(1, 'API token required when using username')
    .regex(/^ATBBT[A-Za-z0-9_-]+$/, 'Invalid API token format (should start with ATBBT)')
    .optional(),

  // Authentication Configuration - Method 2: Repository Access Tokens
  BITBUCKET_REPOSITORY_ACCESS_TOKEN: z.string().min(1, 'Repository access token').optional(),

  // Optional default workspace
  BITBUCKET_WORKSPACE: z.string().optional(),

  // Logging Configuration
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).optional(),
  /** Enable console logging output with pretty formatting (default: true) */
  ENABLE_CONSOLE_LOGGING: z.string().transform(val => val === 'true').pipe(z.boolean()).optional(),
  /** Enable file logging output in JSON format (default: false) */
  ENABLE_FILE_LOGGING: z.string().transform(val => val === 'true').pipe(z.boolean()).optional(),
  /** Path for log file when file logging is enabled (default: ./logs/bitbucket-mcp.log) */
  LOG_FILE_PATH: z.string().optional(),
  /** Enable structured logging with additional metadata (default: true) */
  ENABLE_STRUCTURED_LOGGING: z.string().transform(val => val === 'true').pipe(z.boolean()).optional(),

  // Rate Limiting Configuration - Controls API request throttling to respect Bitbucket limits
  /** Maximum number of concurrent requests to Bitbucket API (default: 10) */
  RATE_LIMIT_MAX_CONCURRENT: z.string().regex(/^\d+$/, 'RATE_LIMIT_MAX_CONCURRENT must be a number').transform(Number).pipe(z.number().int().min(1)).optional(),
  /** Minimum time between requests in milliseconds (default: 100) */
  RATE_LIMIT_MIN_TIME: z.string().regex(/^\d+$/, 'RATE_LIMIT_MIN_TIME must be a number').transform(Number).pipe(z.number().int().min(0)).optional(),
  /** Request reservoir size for burst capacity (default: 100) */
  RATE_LIMIT_RESERVOIR: z.string().regex(/^\d+$/, 'RATE_LIMIT_RESERVOIR must be a number').transform(Number).pipe(z.number().int().min(1)).optional(),
  /** Amount to refill reservoir periodically (default: 100) */
  RATE_LIMIT_RESERVOIR_REFRESH_AMOUNT: z.string().regex(/^\d+$/, 'RATE_LIMIT_RESERVOIR_REFRESH_AMOUNT must be a number').transform(Number).pipe(z.number().int().min(1)).optional(),
  /** Reservoir refresh interval in milliseconds (default: 60000) */
  RATE_LIMIT_RESERVOIR_REFRESH_INTERVAL: z.string().regex(/^\d+$/, 'RATE_LIMIT_RESERVOIR_REFRESH_INTERVAL must be a number').transform(Number).pipe(z.number().int().min(1000)).optional(),

  // Pull Request Configuration
  /** Auto-close branch when PR is merged (default: true) */
  AUTO_CLOSE_BRANCH_ON_PR_MERGE: z.string().transform(val => val === 'false' ? false : true).pipe(z.boolean()).optional(),

  // Node Environment
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
});

/** Type definition for validated environment variables */
type Environment = z.infer<typeof EnvironmentSchema>;

/**
 * Singleton configuration manager for the Bitbucket MCP server.
 *
 * Handles environment variable validation, configuration parsing, and provides
 * type-safe access to server configuration including OAuth credentials, logging
 * settings, rate limiting parameters, and token storage options.
 *
 * The manager validates all environment variables on initialization and provides
 * convenient methods for accessing different configuration sections. It also
 * supports runtime updates for OAuth tokens and configuration validation.
 *
 * @example
 * ```typescript
 * const config = ConfigManager.getInstance();
 * const serverConfig = config.getServerConfig();
 * const oauthConfig = config.getOAuthConfig();
 * ```
 */
export class ConfigManager {
  /** Singleton instance of the configuration manager */
  private static instance: ConfigManager;

  /** Parsed and validated server configuration */
  private config!: ServerConfig;

  /** Parsed and validated authentication configuration (supports dual auth methods) */
  private authConfig!: AuthConfig;

  /** Raw validated environment variables */
  private environment!: Environment;

  /**
   * Private constructor to enforce singleton pattern.
   *
   * Initializes the configuration manager by loading environment variables
   * and building typed configuration objects. This ensures all configuration
   * is validated before any part of the system can access it.
   */
  private constructor() {
    this.loadEnvironment();
    this.buildConfigs();
  }

  /**
   * Gets the singleton instance of the configuration manager.
   *
   * Creates a new instance on first call and returns the same instance
   * on subsequent calls, ensuring consistent configuration access across
   * the entire application.
   *
   * @returns The singleton ConfigManager instance
   */
  public static getInstance(): ConfigManager {
    if (!ConfigManager.instance) {
      ConfigManager.instance = new ConfigManager();
    }
    return ConfigManager.instance;
  }

  /**
   * Loads and validates environment variables.
   *
   * Reads all required and optional environment variables from process.env
   * and validates them against the EnvironmentSchema. Performs type coercion
   * and validation, throwing detailed errors for any invalid values.
   *
   * @private
   * @throws {Error} If any environment variable fails validation
   */
  private loadEnvironment(): void {
    try {
      // Load environment variables
      const env = {
        // Authentication Configuration - Method 1: API Tokens (username + token)
        BITBUCKET_USERNAME: process.env.BITBUCKET_USERNAME,
        BITBUCKET_API_TOKEN: process.env.BITBUCKET_API_TOKEN,

        // Authentication Configuration - Method 2: Repository Access Tokens
        BITBUCKET_REPOSITORY_ACCESS_TOKEN: process.env.BITBUCKET_REPOSITORY_ACCESS_TOKEN,

        // Optional default workspace
        BITBUCKET_WORKSPACE: process.env.BITBUCKET_WORKSPACE,

        // Logging Configuration
        LOG_LEVEL: process.env.LOG_LEVEL,
        ENABLE_CONSOLE_LOGGING: process.env.ENABLE_CONSOLE_LOGGING,
        ENABLE_FILE_LOGGING: process.env.ENABLE_FILE_LOGGING,
        LOG_FILE_PATH: process.env.LOG_FILE_PATH,
        ENABLE_STRUCTURED_LOGGING: process.env.ENABLE_STRUCTURED_LOGGING,

        // Rate Limiting Configuration
        RATE_LIMIT_MAX_CONCURRENT: process.env.RATE_LIMIT_MAX_CONCURRENT,
        RATE_LIMIT_MIN_TIME: process.env.RATE_LIMIT_MIN_TIME,
        RATE_LIMIT_RESERVOIR: process.env.RATE_LIMIT_RESERVOIR,
        RATE_LIMIT_RESERVOIR_REFRESH_AMOUNT: process.env.RATE_LIMIT_RESERVOIR_REFRESH_AMOUNT,
        RATE_LIMIT_RESERVOIR_REFRESH_INTERVAL: process.env.RATE_LIMIT_RESERVOIR_REFRESH_INTERVAL,

        // Pull Request Configuration
        AUTO_CLOSE_BRANCH_ON_PR_MERGE: process.env.AUTO_CLOSE_BRANCH_ON_PR_MERGE,

        // Node Environment
        NODE_ENV: process.env.NODE_ENV,
      };

      // Validate environment
      this.environment = EnvironmentSchema.parse(env);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errorMessage = error.errors.map(err => `${err.path.join('.')}: ${err.message}`).join('\n');
        throw new Error(`Environment validation failed:\n${errorMessage}`);
      }
      throw error;
    }
  }

  /**
   * Builds typed configuration objects from validated environment variables.
   *
   * Takes the validated environment variables and constructs the ServerConfig
   * and EnhancedBitbucketOAuthConfig objects with proper defaults and type
   * safety. This separation allows for complex configuration logic while
   * maintaining type safety throughout the application.
   *
   * @private
   */
  private buildConfigs(): void {
    // Build server configuration
    const serverConfigInput = {
      version: getVersion(), // Load version dynamically from package.json
      // Note: MCP_SERVER_PORT env var removed in v2.0 (web server eliminated)
      // Providing default port for backward compatibility (port removed in Task 2.4)
      port: 8080, // Default port - web server no longer used
      logLevel: this.environment.LOG_LEVEL,
      logging: {
        // Note: enableLogViewer removed (web server no longer used in v2.0)
        enableConsoleLogging: this.environment.ENABLE_CONSOLE_LOGGING ?? true,
        enableFileLogging: this.environment.ENABLE_FILE_LOGGING ?? false,
        logFilePath: this.environment.LOG_FILE_PATH || './logs/bitbucket-mcp.log',
        // Note: logViewerMaxEntries removed
        enableStructuredLogging: this.environment.ENABLE_STRUCTURED_LOGGING ?? true,
      },
      rateLimit: {
        maxConcurrent: this.environment.RATE_LIMIT_MAX_CONCURRENT ?? 10,
        minTime: this.environment.RATE_LIMIT_MIN_TIME ?? 100,
        reservoir: this.environment.RATE_LIMIT_RESERVOIR ?? 100,
        reservoirRefreshAmount: this.environment.RATE_LIMIT_RESERVOIR_REFRESH_AMOUNT ?? 100,
        reservoirRefreshInterval: this.environment.RATE_LIMIT_RESERVOIR_REFRESH_INTERVAL ?? 60000,
      },
      // Note: tokenStorage removed (tokens stored in env vars in v2.0)
      pullRequest: {
        autoCloseBranchOnMerge: this.environment.AUTO_CLOSE_BRANCH_ON_PR_MERGE ?? true,
      },
    };

    this.config = ServerConfigSchema.parse(serverConfigInput);

    // Build authentication configuration from environment variables
    // Automatically detects which method is being used based on what's configured
    let authConfigInput: any;

    if (this.environment.BITBUCKET_USERNAME && this.environment.BITBUCKET_API_TOKEN) {
      // Method 1: API Token authentication (username + token)
      authConfigInput = {
        method: AuthMethod.API_TOKEN,
        username: this.environment.BITBUCKET_USERNAME,
        apiToken: this.environment.BITBUCKET_API_TOKEN,
        workspace: this.environment.BITBUCKET_WORKSPACE,
      };
    } else if (this.environment.BITBUCKET_REPOSITORY_ACCESS_TOKEN) {
      // Method 2: Repository Token authentication (token only)
      authConfigInput = {
        method: AuthMethod.REPOSITORY_TOKEN,
        repositoryToken: this.environment.BITBUCKET_REPOSITORY_ACCESS_TOKEN,
        workspace: this.environment.BITBUCKET_WORKSPACE,
      };
    } else {
      // No authentication configured - will be caught by validateConfig()
      authConfigInput = {
        method: AuthMethod.API_TOKEN,
        username: '',
        apiToken: '',
      };
    }

    this.authConfig = AuthConfigSchema.parse(authConfigInput);
  }

  /**
   * Gets the validated server configuration.
   *
   * @returns Complete server configuration including logging, rate limiting, and token storage settings
   */
  public getServerConfig(): ServerConfig {
    return this.config;
  }

  /**
   * Gets the validated authentication configuration.
   *
   * Returns the authentication configuration with the detected method and credentials.
   * Supports both API Token and Repository Token authentication methods.
   *
   * @returns Authentication configuration with method and credentials
   */
  public getAuthConfig(): AuthConfig {
    return this.authConfig;
  }

  /**
   * Gets the validated OAuth configuration (deprecated).
   *
   * @deprecated Use getAuthConfig() instead. This method is kept for backward compatibility
   * and will be removed in a future version.
   * @returns Auth configuration (mapped to old OAuth interface for compatibility)
   */
  public getOAuthConfig(): AuthConfig {
    return this.authConfig;
  }

  /**
   * Gets the raw validated environment variables.
   *
   * @returns Environment variables object with all parsed and validated values
   */
  public getEnvironment(): Environment {
    return this.environment;
  }

  /**
   * Checks if the application is running in production mode.
   *
   * @returns True if NODE_ENV is 'production'
   */
  public isProduction(): boolean {
    return this.environment.NODE_ENV === 'production';
  }

  /**
   * Checks if the application is running in development mode.
   *
   * @returns True if NODE_ENV is 'development'
   */
  public isDevelopment(): boolean {
    return this.environment.NODE_ENV === 'development';
  }

  /**
   * Checks if the application is running in test mode.
   *
   * @returns True if NODE_ENV is 'test'
   */
  public isTest(): boolean {
    return this.environment.NODE_ENV === 'test';
  }

  /**
   * Updates authentication configuration at runtime (not used in v2.0).
   *
   * @deprecated This method is no longer used in v2.0 as tokens don't expire and
   * don't need dynamic refresh. Kept for backward compatibility only.
   *
   * In v2.0, authentication is static and configured via environment variables.
   * To change authentication, restart the application with new environment variables.
   */
  public updateOAuthTokens(): void {
    // This method is deprecated and no longer used in v2.0
    // v2.0 uses static token-based authentication without refresh
    console.warn('updateOAuthTokens() is deprecated and no longer used in v2.0');
  }

  /**
   * Validates the complete configuration on startup.
   *
   * Performs comprehensive validation of all configuration sections to ensure
   * the server can start safely. Checks required authentication credentials,
   * rate limiting parameters, and other critical settings.
   *
   * @returns Validation result with success flag and detailed error messages
   */
  public validateConfig(): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Validate authentication configuration - must have one of two methods
    const hasApiTokenAuth = this.environment.BITBUCKET_USERNAME && this.environment.BITBUCKET_API_TOKEN;
    const hasRepositoryTokenAuth = this.environment.BITBUCKET_REPOSITORY_ACCESS_TOKEN;

    if (!hasApiTokenAuth && !hasRepositoryTokenAuth) {
      errors.push('Authentication required: Either (BITBUCKET_USERNAME + BITBUCKET_API_TOKEN) or BITBUCKET_REPOSITORY_ACCESS_TOKEN must be configured');
    }

    // Validate if using API Token method
    if (this.environment.BITBUCKET_USERNAME && !this.environment.BITBUCKET_API_TOKEN) {
      errors.push('BITBUCKET_API_TOKEN is required when BITBUCKET_USERNAME is provided');
    }
    if (this.environment.BITBUCKET_API_TOKEN && !this.environment.BITBUCKET_USERNAME) {
      errors.push('BITBUCKET_USERNAME is required when BITBUCKET_API_TOKEN is provided');
    }

    // Validate API token format if provided
    if (this.environment.BITBUCKET_API_TOKEN && !this.environment.BITBUCKET_API_TOKEN.startsWith('ATBBT')) {
      errors.push('BITBUCKET_API_TOKEN must start with ATBBT (invalid token format)');
    }

    // Validate rate limiting configuration
    if (this.config.rateLimit.maxConcurrent < 1) {
      errors.push('Rate limit maxConcurrent must be at least 1');
    }
    if (this.config.rateLimit.minTime < 0) {
      errors.push('Rate limit minTime must be non-negative');
    }

    // Note: Port validation no longer required (port no longer used in v2.0)
    // Port field will be removed in Task 2.4

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  /**
   * Gets a configuration summary for logging with sensitive data redacted.
   *
   * Creates a sanitized view of the configuration suitable for logging and
   * debugging. Sensitive values like tokens and secrets are replaced with
   * status indicators to prevent credential exposure in logs.
   *
   * @returns Configuration summary object safe for logging
   */
  public getConfigSummary(): Record<string, any> {
    // Determine which authentication method is configured
    const hasApiTokenAuth = this.environment.BITBUCKET_USERNAME && this.environment.BITBUCKET_API_TOKEN;
    const hasRepositoryTokenAuth = this.environment.BITBUCKET_REPOSITORY_ACCESS_TOKEN;

    return {
      server: {
        logLevel: this.config.logLevel,
        environment: this.environment.NODE_ENV,
      },
      authentication: {
        method: hasApiTokenAuth ? 'API Token' : hasRepositoryTokenAuth ? 'Repository Token' : 'NOT CONFIGURED',
        username: this.environment.BITBUCKET_USERNAME ? '[SET]' : '[NOT SET]',
        apiToken: this.environment.BITBUCKET_API_TOKEN ? '[SET]' : '[NOT SET]',
        repositoryToken: this.environment.BITBUCKET_REPOSITORY_ACCESS_TOKEN ? '[SET]' : '[NOT SET]',
        workspace: this.environment.BITBUCKET_WORKSPACE || '[DEFAULT]',
      },
      logging: {
        level: this.config.logLevel,
        consoleLogging: this.config.logging.enableConsoleLogging,
        fileLogging: this.config.logging.enableFileLogging,
        logFilePath: this.config.logging.logFilePath,
        structuredLogging: this.config.logging.enableStructuredLogging,
      },
      rateLimit: {
        maxConcurrent: this.config.rateLimit.maxConcurrent,
        minTime: this.config.rateLimit.minTime,
        reservoir: this.config.rateLimit.reservoir,
      },
      pullRequest: {
        autoCloseBranchOnMerge: this.config.pullRequest.autoCloseBranchOnMerge,
      },
    };
  }
}

/**
 * Convenience function to get the configuration manager instance.
 *
 * @returns The singleton ConfigManager instance
 */
export function getConfig(): ConfigManager {
  return ConfigManager.getInstance();
}

/**
 * Convenience function to get the server configuration.
 *
 * @returns Complete server configuration object
 */
export function getServerConfig(): ServerConfig {
  return ConfigManager.getInstance().getServerConfig();
}

/**
 * Convenience function to get the authentication configuration.
 *
 * @returns Authentication configuration with method and credentials
 */
export function getAuthConfig(): AuthConfig {
  return ConfigManager.getInstance().getAuthConfig();
}

/**
 * Convenience function to get the OAuth configuration (deprecated).
 *
 * @deprecated Use getAuthConfig() instead. Kept for backward compatibility.
 * @returns Authentication configuration (supports both API Token and Repository Token methods)
 */
export function getOAuthConfig(): AuthConfig {
  return ConfigManager.getInstance().getOAuthConfig();
}
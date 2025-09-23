import { z } from 'zod';
import { ServerConfigSchema, type ServerConfig, EnhancedBitbucketOAuthConfigSchema, type EnhancedBitbucketOAuthConfig } from './types.js';
import { getVersion } from './version.js';

// Environment variable schema
const EnvironmentSchema = z.object({
  // OAuth Configuration
  BITBUCKET_CLIENT_ID: z.string().min(1, 'BITBUCKET_CLIENT_ID is required'),
  BITBUCKET_CLIENT_SECRET: z.string().min(1, 'BITBUCKET_CLIENT_SECRET is required'),
  BITBUCKET_ACCESS_TOKEN: z.string().optional(),
  BITBUCKET_REFRESH_TOKEN: z.string().optional(),
  
  // Server Configuration
  MCP_SERVER_PORT: z.string().regex(/^\d+$/, 'MCP_SERVER_PORT must be a number').transform(Number).pipe(z.number().int().min(1).max(65535)).optional(),
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).optional(),
  
  // Logging Configuration - Multi-transport logging system with web viewer
  /** Enable real-time web log viewer interface (default: true) */
  ENABLE_LOG_VIEWER: z.string().transform(val => val === 'true').pipe(z.boolean()).optional(),
  /** Enable console logging output with pretty formatting (default: true) */
  ENABLE_CONSOLE_LOGGING: z.string().transform(val => val === 'true').pipe(z.boolean()).optional(),
  /** Enable file logging output in JSON format (default: false) */
  ENABLE_FILE_LOGGING: z.string().transform(val => val === 'true').pipe(z.boolean()).optional(),
  /** Path for log file when file logging is enabled (default: ./logs/bitbucket-mcp.log) */
  LOG_FILE_PATH: z.string().optional(),
  /** Maximum number of log entries to keep in memory for web viewer (default: 1000) */
  LOG_VIEWER_MAX_ENTRIES: z.string().regex(/^\d+$/, 'LOG_VIEWER_MAX_ENTRIES must be a number').transform(Number).pipe(z.number().int().min(10)).optional(),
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
  
  // Token Storage Configuration
  TOKEN_ENCRYPTION_KEY: z.string().min(32, 'TOKEN_ENCRYPTION_KEY must be at least 32 characters').optional(),
  TOKEN_STORAGE_FILE_PATH: z.string().optional(),

  // Pull Request Configuration
  /** Auto-close branch when PR is merged (default: true) */
  AUTO_CLOSE_BRANCH_ON_PR_MERGE: z.string().transform(val => val === 'false' ? false : true).pipe(z.boolean()).optional(),

  // Node Environment
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
});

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
  private static instance: ConfigManager;
  private config!: ServerConfig;
  private oauthConfig!: EnhancedBitbucketOAuthConfig;
  private environment!: Environment;

  private constructor() {
    this.loadEnvironment();
    this.buildConfigs();
  }

  public static getInstance(): ConfigManager {
    if (!ConfigManager.instance) {
      ConfigManager.instance = new ConfigManager();
    }
    return ConfigManager.instance;
  }

  private loadEnvironment(): void {
    try {
      // Load environment variables
      const env = {
        BITBUCKET_CLIENT_ID: process.env.BITBUCKET_CLIENT_ID,
        BITBUCKET_CLIENT_SECRET: process.env.BITBUCKET_CLIENT_SECRET,
        BITBUCKET_ACCESS_TOKEN: process.env.BITBUCKET_ACCESS_TOKEN,
        BITBUCKET_REFRESH_TOKEN: process.env.BITBUCKET_REFRESH_TOKEN,
        MCP_SERVER_PORT: process.env.MCP_SERVER_PORT,
        LOG_LEVEL: process.env.LOG_LEVEL,
        ENABLE_LOG_VIEWER: process.env.ENABLE_LOG_VIEWER,
        ENABLE_CONSOLE_LOGGING: process.env.ENABLE_CONSOLE_LOGGING,
        ENABLE_FILE_LOGGING: process.env.ENABLE_FILE_LOGGING,
        LOG_FILE_PATH: process.env.LOG_FILE_PATH,
        LOG_VIEWER_MAX_ENTRIES: process.env.LOG_VIEWER_MAX_ENTRIES,
        ENABLE_STRUCTURED_LOGGING: process.env.ENABLE_STRUCTURED_LOGGING,
        RATE_LIMIT_MAX_CONCURRENT: process.env.RATE_LIMIT_MAX_CONCURRENT,
        RATE_LIMIT_MIN_TIME: process.env.RATE_LIMIT_MIN_TIME,
        RATE_LIMIT_RESERVOIR: process.env.RATE_LIMIT_RESERVOIR,
        RATE_LIMIT_RESERVOIR_REFRESH_AMOUNT: process.env.RATE_LIMIT_RESERVOIR_REFRESH_AMOUNT,
        RATE_LIMIT_RESERVOIR_REFRESH_INTERVAL: process.env.RATE_LIMIT_RESERVOIR_REFRESH_INTERVAL,
        TOKEN_ENCRYPTION_KEY: process.env.TOKEN_ENCRYPTION_KEY,
        TOKEN_STORAGE_FILE_PATH: process.env.TOKEN_STORAGE_FILE_PATH,
        AUTO_CLOSE_BRANCH_ON_PR_MERGE: process.env.AUTO_CLOSE_BRANCH_ON_PR_MERGE,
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

  private buildConfigs(): void {
    // Build server configuration
    const serverConfigInput = {
      version: getVersion(), // Load version dynamically from package.json
      port: this.environment.MCP_SERVER_PORT,
      logLevel: this.environment.LOG_LEVEL,
      logging: {
        enableLogViewer: this.environment.ENABLE_LOG_VIEWER,
        enableConsoleLogging: this.environment.ENABLE_CONSOLE_LOGGING,
        enableFileLogging: this.environment.ENABLE_FILE_LOGGING,
        logFilePath: this.environment.LOG_FILE_PATH,
        logViewerMaxEntries: this.environment.LOG_VIEWER_MAX_ENTRIES,
        enableStructuredLogging: this.environment.ENABLE_STRUCTURED_LOGGING,
      },
      rateLimit: {
        maxConcurrent: this.environment.RATE_LIMIT_MAX_CONCURRENT,
        minTime: this.environment.RATE_LIMIT_MIN_TIME,
        reservoir: this.environment.RATE_LIMIT_RESERVOIR,
        reservoirRefreshAmount: this.environment.RATE_LIMIT_RESERVOIR_REFRESH_AMOUNT,
        reservoirRefreshInterval: this.environment.RATE_LIMIT_RESERVOIR_REFRESH_INTERVAL,
      },
      tokenStorage: this.environment.TOKEN_ENCRYPTION_KEY ? {
        encryptionKey: this.environment.TOKEN_ENCRYPTION_KEY,
        filePath: this.environment.TOKEN_STORAGE_FILE_PATH || './tokens.enc',
      } : undefined,
      pullRequest: {
        autoCloseBranchOnMerge: this.environment.AUTO_CLOSE_BRANCH_ON_PR_MERGE ?? true,
      },
    };

    this.config = ServerConfigSchema.parse(serverConfigInput);

    // Build OAuth configuration
    const oauthConfigInput = {
      clientId: this.environment.BITBUCKET_CLIENT_ID,
      clientSecret: this.environment.BITBUCKET_CLIENT_SECRET,
      accessToken: this.environment.BITBUCKET_ACCESS_TOKEN,
      refreshToken: this.environment.BITBUCKET_REFRESH_TOKEN,
    };

    this.oauthConfig = EnhancedBitbucketOAuthConfigSchema.parse(oauthConfigInput);
  }

  public getServerConfig(): ServerConfig {
    return this.config;
  }

  public getOAuthConfig(): EnhancedBitbucketOAuthConfig {
    return this.oauthConfig;
  }

  public getEnvironment(): Environment {
    return this.environment;
  }

  public isProduction(): boolean {
    return this.environment.NODE_ENV === 'production';
  }

  public isDevelopment(): boolean {
    return this.environment.NODE_ENV === 'development';
  }

  public isTest(): boolean {
    return this.environment.NODE_ENV === 'test';
  }

  // Update OAuth tokens at runtime
  public updateOAuthTokens(accessToken: string, refreshToken?: string, expiresAt?: number): void {
    this.oauthConfig = {
      ...this.oauthConfig,
      accessToken,
      refreshToken,
      expiresAt,
    };
  }

  // Validate configuration on startup
  public validateConfig(): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Check required OAuth configuration
    if (!this.oauthConfig.clientId) {
      errors.push('BITBUCKET_CLIENT_ID is required');
    }
    if (!this.oauthConfig.clientSecret) {
      errors.push('BITBUCKET_CLIENT_SECRET is required');
    }

    // Validate token storage configuration if provided
    if (this.config.tokenStorage) {
      if (!this.config.tokenStorage.encryptionKey) {
        errors.push('TOKEN_ENCRYPTION_KEY is required when token storage is enabled');
      } else if (this.config.tokenStorage.encryptionKey.length < 32) {
        errors.push('TOKEN_ENCRYPTION_KEY must be at least 32 characters');
      }
    }

    // Validate rate limiting configuration
    if (this.config.rateLimit.maxConcurrent < 1) {
      errors.push('Rate limit maxConcurrent must be at least 1');
    }
    if (this.config.rateLimit.minTime < 0) {
      errors.push('Rate limit minTime must be non-negative');
    }

    // Validate port configuration
    if (this.config.port < 1 || this.config.port > 65535) {
      errors.push('Port must be between 1 and 65535');
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  // Get configuration summary for logging (with sensitive data redacted)
  public getConfigSummary(): Record<string, any> {
    return {
      server: {
        port: this.config.port,
        logLevel: this.config.logLevel,
        environment: this.environment.NODE_ENV,
      },
      oauth: {
        clientId: this.oauthConfig.clientId ? '[SET]' : '[NOT SET]',
        clientSecret: this.oauthConfig.clientSecret ? '[SET]' : '[NOT SET]',
        accessToken: this.oauthConfig.accessToken ? '[SET]' : '[NOT SET]',
        refreshToken: this.oauthConfig.refreshToken ? '[SET]' : '[NOT SET]',
      },
      rateLimit: this.config.rateLimit,
      tokenStorage: this.config.tokenStorage ? {
        enabled: true,
        filePath: this.config.tokenStorage.filePath,
        encryptionKey: '[SET]',
      } : {
        enabled: false,
      },
    };
  }
}

// Convenience functions
export function getConfig(): ConfigManager {
  return ConfigManager.getInstance();
}

export function getServerConfig(): ServerConfig {
  return ConfigManager.getInstance().getServerConfig();
}

export function getOAuthConfig(): EnhancedBitbucketOAuthConfig {
  return ConfigManager.getInstance().getOAuthConfig();
}
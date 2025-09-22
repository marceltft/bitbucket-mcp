import { z } from 'zod';
import { ServerConfigSchema, type ServerConfig, EnhancedBitbucketOAuthConfigSchema, type EnhancedBitbucketOAuthConfig } from './types.js';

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
  
  // Rate Limiting Configuration
  RATE_LIMIT_MAX_CONCURRENT: z.string().regex(/^\d+$/, 'RATE_LIMIT_MAX_CONCURRENT must be a number').transform(Number).pipe(z.number().int().min(1)).optional(),
  RATE_LIMIT_MIN_TIME: z.string().regex(/^\d+$/, 'RATE_LIMIT_MIN_TIME must be a number').transform(Number).pipe(z.number().int().min(0)).optional(),
  RATE_LIMIT_RESERVOIR: z.string().regex(/^\d+$/, 'RATE_LIMIT_RESERVOIR must be a number').transform(Number).pipe(z.number().int().min(1)).optional(),
  RATE_LIMIT_RESERVOIR_REFRESH_AMOUNT: z.string().regex(/^\d+$/, 'RATE_LIMIT_RESERVOIR_REFRESH_AMOUNT must be a number').transform(Number).pipe(z.number().int().min(1)).optional(),
  RATE_LIMIT_RESERVOIR_REFRESH_INTERVAL: z.string().regex(/^\d+$/, 'RATE_LIMIT_RESERVOIR_REFRESH_INTERVAL must be a number').transform(Number).pipe(z.number().int().min(1000)).optional(),
  
  // Token Storage Configuration
  TOKEN_ENCRYPTION_KEY: z.string().min(32, 'TOKEN_ENCRYPTION_KEY must be at least 32 characters').optional(),
  TOKEN_STORAGE_FILE_PATH: z.string().optional(),
  
  // Node Environment
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
});

type Environment = z.infer<typeof EnvironmentSchema>;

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
        RATE_LIMIT_MAX_CONCURRENT: process.env.RATE_LIMIT_MAX_CONCURRENT,
        RATE_LIMIT_MIN_TIME: process.env.RATE_LIMIT_MIN_TIME,
        RATE_LIMIT_RESERVOIR: process.env.RATE_LIMIT_RESERVOIR,
        RATE_LIMIT_RESERVOIR_REFRESH_AMOUNT: process.env.RATE_LIMIT_RESERVOIR_REFRESH_AMOUNT,
        RATE_LIMIT_RESERVOIR_REFRESH_INTERVAL: process.env.RATE_LIMIT_RESERVOIR_REFRESH_INTERVAL,
        TOKEN_ENCRYPTION_KEY: process.env.TOKEN_ENCRYPTION_KEY,
        TOKEN_STORAGE_FILE_PATH: process.env.TOKEN_STORAGE_FILE_PATH,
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
      port: this.environment.MCP_SERVER_PORT,
      logLevel: this.environment.LOG_LEVEL,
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
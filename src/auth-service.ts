/**
 * @fileoverview Authentication service for token-based Bitbucket API authentication.
 *
 * This module provides a simple, stateless authentication service that supports
 * two methods of authentication:
 * 1. API Token Authentication (HTTP Basic Auth with username + token)
 * 2. Repository Token Authentication (Bearer token)
 *
 * Unlike the v1.0 OAuth service, this implementation:
 * - Does not require token refresh (tokens don't expire)
 * - Uses simple HTTP Basic Auth or Bearer token authentication
 * - No persistent web server or callback handling needed
 * - Stateless and efficient
 */

import { AuthConfig, AuthMethod } from './types.js';
import { AuthCapabilities } from './auth-capabilities.js';

/**
 * Authentication header interface for API requests.
 * Contains the header name and value needed for authentication.
 */
export interface AuthHeader {
  /** Header name (e.g., 'Authorization') */
  name: 'Authorization';
  /** Header value (e.g., 'Basic ...' or 'Bearer ...') */
  value: string;
}

/**
 * Simple, stateless authentication service for token-based Bitbucket API access.
 *
 * Supports dual authentication methods without needing token refresh or persistent storage.
 * All methods are pure functions that generate auth headers from the configured credentials.
 *
 * @example
 * ```typescript
 * const authConfig = ConfigManager.getInstance().getAuthConfig();
 * const authService = new AuthService(authConfig);
 * const authHeader = authService.getAuthHeader();
 * // Use authHeader in API requests: headers[authHeader.name] = authHeader.value
 * ```
 */
export class AuthService {
  private config: AuthConfig;
  private capabilities: AuthCapabilities;

  /**
   * Creates a new AuthService instance.
   *
   * @param config - Authentication configuration (from ConfigManager)
   * @throws {Error} If configuration is invalid
   */
  constructor(config: AuthConfig) {
    if (!config) {
      throw new Error('Authentication configuration is required');
    }
    this.config = config;
    this.capabilities = new AuthCapabilities(config);
  }

  /**
   * Gets the authentication header for API requests.
   *
   * Returns the appropriate header based on the configured authentication method:
   * - API Token: Returns HTTP Basic Auth header (username:token in base64)
   * - Repository Token: Returns Bearer token header
   *
   * @returns Authorization header object with name and value
   * @throws {Error} If authentication method is not properly configured
   */
  public getAuthHeader(): AuthHeader {
    switch (this.config.method) {
      case AuthMethod.API_TOKEN:
        return this.getBasicAuthHeader();

      case AuthMethod.REPOSITORY_TOKEN:
        return this.getBearerAuthHeader();

      default:
        throw new Error(`Unknown authentication method: ${(this.config as any).method}`);
    }
  }

  /**
   * Gets HTTP Basic Auth header for API Token authentication.
   *
   * API Token authentication uses HTTP Basic Auth with username and API token.
   * The format is: Authorization: Basic base64(username:apiToken)
   *
   * @private
   * @returns Authorization header with Basic auth value
   * @throws {Error} If API token credentials are missing
   */
  private getBasicAuthHeader(): AuthHeader {
    if (this.config.method !== AuthMethod.API_TOKEN) {
      throw new Error('Invalid authentication method for Basic Auth');
    }

    const username = this.config.username;
    const apiToken = this.config.apiToken;

    if (!username || !apiToken) {
      throw new Error('Username and API token are required for API Token authentication');
    }

    // Create Basic Auth header: base64(username:apiToken)
    const credentials = `${username}:${apiToken}`;
    const encodedCredentials = Buffer.from(credentials).toString('base64');

    return {
      name: 'Authorization',
      value: `Basic ${encodedCredentials}`,
    };
  }

  /**
   * Gets Bearer token header for Repository Token authentication.
   *
   * Repository Token authentication uses Bearer token authentication.
   * The format is: Authorization: Bearer <repositoryToken>
   *
   * @private
   * @returns Authorization header with Bearer token value
   * @throws {Error} If repository token is missing
   */
  private getBearerAuthHeader(): AuthHeader {
    if (this.config.method !== AuthMethod.REPOSITORY_TOKEN) {
      throw new Error('Invalid authentication method for Bearer Auth');
    }

    const repositoryToken = this.config.repositoryToken;

    if (!repositoryToken) {
      throw new Error('Repository token is required for Repository Token authentication');
    }

    return {
      name: 'Authorization',
      value: `Bearer ${repositoryToken}`,
    };
  }

  /**
   * Gets the current authentication method being used.
   *
   * @returns The configured authentication method (API_TOKEN or REPOSITORY_TOKEN)
   */
  public getAuthMethod(): AuthMethod {
    return this.config.method;
  }

  /**
   * Gets the configured workspace (if any).
   *
   * The workspace is an optional configuration that can be used as a default
   * workspace for API requests when not otherwise specified.
   *
   * @returns The configured workspace name, or undefined if not set
   */
  public getWorkspace(): string | undefined {
    return this.config.workspace;
  }

  /**
   * Gets a human-readable description of the current authentication configuration.
   *
   * Useful for logging and debugging without exposing sensitive credentials.
   * Credentials are masked in the output.
   *
   * @returns Description of authentication configuration (credentials redacted)
   */
  public getAuthDescription(): string {
    switch (this.config.method) {
      case AuthMethod.API_TOKEN:
        return `API Token (username: ${this.config.username}, token: [REDACTED])`;

      case AuthMethod.REPOSITORY_TOKEN:
        return 'Repository Token ([REDACTED])';

      default:
        return 'Unknown authentication method';
    }
  }

  /**
   * Validates that the authentication configuration is properly set up.
   *
   * This is a basic validation to ensure required fields are present.
   * More thorough validation (actual token validity) should be done by TokenValidator.
   *
   * @returns Object with isValid flag and error messages (if any)
   */
  public validate(): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!this.config) {
      errors.push('Authentication configuration is missing');
      return { isValid: false, errors };
    }

    switch (this.config.method) {
      case AuthMethod.API_TOKEN:
        if (!this.config.username) {
          errors.push('Username is required for API Token authentication');
        }
        if (!this.config.apiToken) {
          errors.push('API token is required for API Token authentication');
        }
        if (this.config.apiToken && !this.isValidApiTokenFormat(this.config.apiToken)) {
          errors.push('API token format is invalid. Must be a Bitbucket App Password (starts with ATBBT), Atlassian API token (starts with ATATT), or at least 20 characters long');
        }
        break;

      case AuthMethod.REPOSITORY_TOKEN:
        if (!this.config.repositoryToken) {
          errors.push('Repository token is required for Repository Token authentication');
        }
        break;

      default:
        errors.push(`Unknown authentication method: ${(this.config as any).method}`);
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  /**
   * Validates API token format to accept both Bitbucket App Passwords and Atlassian API tokens.
   *
   * Accepts tokens that match any of:
   * - Bitbucket App Password: starts with 'ATBBT'
   * - Atlassian API Token: starts with 'ATATT' or other common Atlassian prefixes
   * - Generic API Token: at least 20 characters long (fallback for other valid formats)
   *
   * @private
   * @param token - The API token to validate
   * @returns True if the token format is valid, false otherwise
   */
  private isValidApiTokenFormat(token: string): boolean {
    if (!token || token.length < 20) {
      return false;
    }

    // Bitbucket App Password format
    if (token.startsWith('ATBBT')) {
      return true;
    }

    // Atlassian API Token format (common prefixes)
    if (token.startsWith('ATATT') || token.startsWith('ATAT')) {
      return true;
    }

    // Fallback: accept any token that's at least 20 characters
    // This covers other valid Atlassian token formats and future formats
    return token.length >= 20;
  }

  /**
   * Gets the authentication capabilities for this service.
   *
   * Capabilities determine which tools and features are available based on
   * the authentication method and its associated permissions.
   *
   * @returns AuthCapabilities instance with available capabilities and tool access
   */
  public getCapabilities(): AuthCapabilities {
    return this.capabilities;
  }
}

/**
 * Convenience function to create an AuthService from configuration.
 *
 * @param config - Authentication configuration
 * @returns Initialized AuthService instance
 */
export function createAuthService(config: AuthConfig): AuthService {
  return new AuthService(config);
}

/**
 * @fileoverview OAuth 2.0 authentication service for Bitbucket Cloud API.
 *
 * This module manages the complete OAuth 2.0 authentication flow for Bitbucket,
 * including initial authorization, token exchange, automatic token refresh, and
 * secure token storage. It provides a clean interface for obtaining and maintaining
 * valid access tokens for API operations.
 *
 * Key features:
 * - Complete OAuth 2.0 Authorization Code flow implementation
 * - Automatic access token refresh using refresh tokens
 * - Secure token storage with encryption support
 * - Token expiration handling with buffer time
 * - Concurrent token refresh protection
 * - Comprehensive error handling and recovery
 *
 * OAuth Flow:
 * 1. Generate authorization URL for user consent
 * 2. Exchange authorization code for tokens
 * 3. Store tokens securely (optional encryption)
 * 4. Automatically refresh tokens when needed
 * 5. Provide valid access tokens to API client
 *
 * @author Bitbucket MCP Team
 * @version 1.0.0
 */

import { AuthorizationCode, AccessToken } from 'simple-oauth2';
import { EnhancedBitbucketOAuthConfig, TokenData, AuthenticationError } from './types.js';
import { TokenStorage } from './token-storage.js';
import { getLogger } from './logger.js';
import { getErrorHandler } from './error-handler.js';

/**
 * OAuth token information interface for internal token management.
 *
 * Provides a standardized format for token data that can be easily
 * serialized for storage and used across different token operations.
 */
export interface OAuthTokenInfo {
  /** OAuth 2.0 access token for API authentication */
  accessToken: string;
  /** Optional refresh token for automatic token renewal */
  refreshToken?: string;
  /** Token expiration timestamp in milliseconds since epoch */
  expiresAt?: number;
  /** Token type, typically 'Bearer' for OAuth 2.0 */
  tokenType: string;
}

/**
 * OAuth 2.0 authentication service for Bitbucket Cloud.
 *
 * This service manages the complete OAuth 2.0 authentication lifecycle for
 * Bitbucket API access. It handles authorization URL generation, token exchange,
 * automatic token refresh, and secure token storage.
 *
 * The service implements several important features:
 * - Automatic token refresh with 5-minute expiration buffer
 * - Prevention of concurrent refresh operations
 * - Fallback to configuration tokens when storage is unavailable
 * - Comprehensive error handling with authentication error types
 * - Integration with encrypted token storage
 *
 * @example
 * ```typescript
 * const oauthService = new BitbucketOAuthService(config, tokenStorage);
 * const authUrl = oauthService.getAuthorizationUrl(['repository']);
 * // User visits authUrl and authorizes application
 * const tokens = await oauthService.exchangeCodeForToken(code);
 * const accessToken = await oauthService.getValidAccessToken();
 * ```
 */
export interface CallbackUrlProvider {
  (): string;
}

export class BitbucketOAuthService {
  /** OAuth 2.0 client for authorization code flow operations */
  private client: AuthorizationCode;

  /** OAuth configuration including client credentials and optional tokens */
  private config: EnhancedBitbucketOAuthConfig;

  /** Optional secure token storage for persistent authentication */
  private tokenStorage?: TokenStorage;

  /** Logger instance for OAuth operation tracking */
  private logger = getLogger();

  /** Error handler for retry logic and error recovery */
  private errorHandler = getErrorHandler();

  /** Currently active access token object from OAuth library */
  private currentToken?: AccessToken;

  /** Promise tracking ongoing token refresh to prevent concurrent refreshes */
  private tokenRefreshPromise?: Promise<OAuthTokenInfo>;

  /** Callback URL provider function */
  private callbackUrlProvider?: CallbackUrlProvider;

  /**
   * Creates a new Bitbucket OAuth service instance.
   *
   * Initializes the OAuth 2.0 client with Bitbucket's endpoints and the provided
   * configuration. Optionally integrates with token storage for persistent
   * authentication across server restarts.
   *
   * @param config - OAuth configuration including client ID, secret, and optional tokens
   * @param tokenStorage - Optional secure storage for tokens
   */
  constructor(config: EnhancedBitbucketOAuthConfig, tokenStorage?: TokenStorage) {
    this.config = config;
    this.tokenStorage = tokenStorage;

    this.client = new AuthorizationCode({
      client: {
        id: config.clientId,
        secret: config.clientSecret,
      },
      auth: {
        tokenHost: 'https://bitbucket.org',
        tokenPath: '/site/oauth2/access_token',
        authorizePath: '/site/oauth2/authorize',
      },
    });

    // Initialize with stored or configured tokens
    this.initializeTokens();
  }

  /**
   * Set the callback URL provider.
   */
  setCallbackUrlProvider(provider: CallbackUrlProvider): void {
    this.callbackUrlProvider = provider;
  }

  /**
   * Generates an OAuth authorization URL for user consent.
   *
   * Creates a Bitbucket authorization URL that users can visit to grant
   * permissions to the application. After user consent, Bitbucket will
   * redirect to the specified URI with an authorization code.
   *
   * @param scopes - Array of OAuth scopes to request (default: repository, pullrequest:write)
   * @param redirectUri - Callback URL for authorization code (auto-generated from server config if not provided)
   * @returns Authorization URL for user to visit
   */
  getAuthorizationUrl(scopes: string[] = ['repository', 'pullrequest:write'], redirectUri?: string): string {
    this.logger.oauthStart('get_authorization_url');

    // Use provided redirectUri, or get from callback URL provider, or fallback to default
    const finalRedirectUri = redirectUri ||
                             (this.callbackUrlProvider ? this.callbackUrlProvider() : 'http://localhost:8080/callback');

    const authUrl = this.client.authorizeURL({
      redirect_uri: finalRedirectUri,
      scope: scopes.join(' '),
      state: 'bitbucket-mcp-auth',
    });
    
    this.logger.oauthSuccess('get_authorization_url', {
      scopes,
      redirectUri: finalRedirectUri,
    });
    
    return authUrl;
  }

  /**
   * Exchanges an authorization code for OAuth tokens.
   *
   * Takes the authorization code received from the OAuth callback and exchanges
   * it for access and refresh tokens. The tokens are automatically stored if
   * token storage is configured.
   *
   * @param code - Authorization code from OAuth callback
   * @param redirectUri - Callback URL used in authorization (must match original, auto-generated if not provided)
   * @returns Promise resolving to token information
   * @throws {AuthenticationError} If token exchange fails
   */
  async exchangeCodeForToken(code: string, redirectUri?: string): Promise<OAuthTokenInfo> {
    this.logger.oauthStart('exchange_code_for_token');

    try {
      // Use provided redirectUri, or get from callback URL provider, or fallback to default
      const finalRedirectUri = redirectUri ||
                               (this.callbackUrlProvider ? this.callbackUrlProvider() : 'http://localhost:8080/callback');

      const tokenParams = {
        code,
        redirect_uri: finalRedirectUri,
        scope: 'repository pullrequest:write',
      };

      const accessToken = await this.client.getToken(tokenParams);
      const tokenInfo = this.extractTokenInfo(accessToken);
      
      // Store the token
      this.currentToken = accessToken;
      await this.storeTokens(tokenInfo);
      
      this.logger.oauthSuccess('exchange_code_for_token', {
        hasRefreshToken: !!tokenInfo.refreshToken,
        expiresAt: tokenInfo.expiresAt,
      });
      
      return tokenInfo;
    } catch (error) {
      this.logger.oauthError('exchange_code_for_token', error);
      throw new AuthenticationError(`Failed to exchange code for token: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Refreshes the access token using the refresh token.
   *
   * Attempts to refresh the current access token to extend authentication.
   * Implements concurrency protection to prevent multiple simultaneous refresh
   * operations. If the current token is not expired (considering buffer time),
   * returns the existing token without making an API call.
   *
   * @returns Promise resolving to refreshed token information
   * @throws {AuthenticationError} If refresh fails or no refresh token available
   */
  async refreshAccessToken(): Promise<OAuthTokenInfo> {
    // Prevent concurrent refresh attempts
    if (this.tokenRefreshPromise) {
      this.logger.debug('Token refresh already in progress, waiting for completion');
      return this.tokenRefreshPromise;
    }

    this.tokenRefreshPromise = this.performTokenRefresh();
    
    try {
      const result = await this.tokenRefreshPromise;
      return result;
    } finally {
      this.tokenRefreshPromise = undefined;
    }
  }

  /**
   * Performs the actual token refresh operation.
   *
   * This private method handles the core token refresh logic, including
   * retrieving stored tokens, checking expiration, making the refresh API call,
   * and storing the new tokens. It implements proper error handling and
   * token cleanup on failure.
   *
   * @private
   * @returns Promise resolving to refreshed token information
   * @throws {AuthenticationError} If refresh fails
   */
  private async performTokenRefresh(): Promise<OAuthTokenInfo> {
    this.logger.oauthStart('refresh_access_token');
    
    try {
      // Get current token data
      const storedToken = await this.getStoredTokens();
      const refreshToken = storedToken?.refreshToken || this.config.refreshToken;
      
      if (!refreshToken) {
        throw new AuthenticationError('No refresh token available for token refresh');
      }

      // Create token object for refresh
      const tokenObject = this.client.createToken({
        access_token: storedToken?.accessToken || this.config.accessToken || '',
        refresh_token: refreshToken,
        expires_at: storedToken?.expiresAt ? new Date(storedToken.expiresAt) : undefined,
      });

      // Check if token needs refresh
      if (!tokenObject.expired()) {
        this.logger.debug('Token is not expired, skipping refresh');
        return {
          accessToken: tokenObject.token.access_token as string,
          refreshToken: tokenObject.token.refresh_token as string,
          expiresAt: storedToken?.expiresAt,
          tokenType: storedToken?.tokenType || 'Bearer',
        };
      }

      // Perform the refresh
      const refreshedToken = await tokenObject.refresh();
      const tokenInfo = this.extractTokenInfo(refreshedToken);
      
      // Store the refreshed token
      this.currentToken = refreshedToken;
      await this.storeTokens(tokenInfo);
      
      this.logger.oauthSuccess('refresh_access_token', {
        hasRefreshToken: !!tokenInfo.refreshToken,
        expiresAt: tokenInfo.expiresAt,
      });
      
      return tokenInfo;
    } catch (error) {
      this.logger.oauthError('refresh_access_token', error);
      
      if (error instanceof AuthenticationError) {
        throw error;
      }
      
      // If refresh fails, clear stored tokens
      if (this.tokenStorage) {
        await this.tokenStorage.clearTokens();
      }
      
      throw new AuthenticationError(`Failed to refresh token: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Gets a valid access token, refreshing if necessary.
   *
   * This is the primary method for obtaining access tokens for API calls.
   * It automatically handles token expiration by refreshing tokens when needed,
   * ensuring that API requests always have valid authentication.
   *
   * @returns Promise resolving to a valid access token
   * @throws {AuthenticationError} If no token available or refresh fails
   */
  async getValidAccessToken(): Promise<string> {
    try {
      // Try to get current token
      let tokenInfo = await this.getCurrentTokenInfo();

      // Check if token exists
      if (!tokenInfo || !tokenInfo.accessToken) {
        throw new AuthenticationError('No access token available. Please authenticate first.');
      }

      // Check if token is expired
      if (this.isTokenExpired(tokenInfo)) {
        this.logger.debug('Access token is expired, attempting to refresh');
        tokenInfo = await this.refreshAccessToken();
      }

      return tokenInfo.accessToken;
    } catch (error) {
      if (error instanceof AuthenticationError) {
        throw error;
      }
      throw new AuthenticationError(`Failed to get valid access token: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Gets an access token without throwing errors.
   *
   * This is a convenience method that wraps getValidAccessToken() and returns
   * undefined instead of throwing errors. Useful for optional authentication
   * checks where failure should be handled gracefully.
   *
   * @returns Promise resolving to access token or undefined if unavailable
   */
  async getAccessToken(): Promise<string | undefined> {
    try {
      return await this.getValidAccessToken();
    } catch {
      return undefined;
    }
  }

  /**
   * Checks if the service has valid authentication.
   *
   * Verifies that valid authentication tokens are available and attempts
   * to refresh expired tokens. This method provides a boolean result without
   * throwing errors, making it suitable for authentication status checks.
   *
   * @returns Promise resolving to true if authenticated, false otherwise
   */
  async isAuthenticated(): Promise<boolean> {
    try {
      const tokenInfo = await this.getCurrentTokenInfo();

      if (!tokenInfo || !tokenInfo.accessToken) {
        return false;
      }

      // If token is expired, try to refresh it
      if (this.isTokenExpired(tokenInfo)) {
        try {
          await this.refreshAccessToken();
          return true;
        } catch {
          return false;
        }
      }

      return true;
    } catch {
      return false;
    }
  }

  /**
   * Sets new OAuth tokens and stores them securely.
   *
   * Updates the current token information and persists it to storage if available.
   * This method is typically called after successful token exchange or refresh
   * operations to update the service's authentication state.
   *
   * @param tokenInfo - New token information to set
   */
  async setTokens(tokenInfo: OAuthTokenInfo): Promise<void> {
    this.logger.debug('Setting OAuth tokens', {
      hasAccessToken: !!tokenInfo.accessToken,
      hasRefreshToken: !!tokenInfo.refreshToken,
      expiresAt: tokenInfo.expiresAt,
    });

    // Create AccessToken object
    this.currentToken = this.client.createToken({
      access_token: tokenInfo.accessToken,
      refresh_token: tokenInfo.refreshToken,
      expires_at: tokenInfo.expiresAt ? new Date(tokenInfo.expiresAt) : undefined,
      token_type: tokenInfo.tokenType,
    });

    // Store tokens
    await this.storeTokens(tokenInfo);
  }

  /**
   * Clears all stored OAuth tokens.
   *
   * Removes tokens from both memory and persistent storage, effectively
   * logging out the user. After calling this method, the service will
   * require re-authentication to access protected resources.
   */
  async clearTokens(): Promise<void> {
    this.logger.info('Clearing OAuth tokens');

    this.currentToken = undefined;

    if (this.tokenStorage) {
      await this.tokenStorage.clearTokens();
    }
  }

  /**
   * Gets token expiration information.
   *
   * Provides detailed information about the current token's expiration status,
   * including whether it's expired and how much time remains before expiration.
   *
   * @returns Promise resolving to expiration information
   */
  async getTokenExpiry(): Promise<{ isExpired: boolean; expiresAt?: number; expiresIn?: number }> {
    const tokenInfo = await this.getCurrentTokenInfo();

    if (!tokenInfo || !tokenInfo.expiresAt) {
      return { isExpired: false };
    }

    const now = Date.now();
    const isExpired = tokenInfo.expiresAt < now;
    const expiresIn = isExpired ? 0 : tokenInfo.expiresAt - now;

    return {
      isExpired,
      expiresAt: tokenInfo.expiresAt,
      expiresIn,
    };
  }

  /**
   * Sets access token directly (legacy method).
   *
   * @deprecated Use setTokens() instead for full token management
   * @param token - Access token to set
   */
  setAccessToken(token: string): void {
    this.logger.warn('Using deprecated setAccessToken method. Use setTokens() instead.');
    this.setTokens({
      accessToken: token,
      tokenType: 'Bearer',
    });
  }

  /**
   * Initializes tokens from storage or configuration.
   *
   * This method runs during service construction to restore authentication
   * state from previous sessions. It first attempts to load tokens from
   * secure storage, then falls back to configuration-provided tokens.
   *
   * @private
   */
  private async initializeTokens(): Promise<void> {
    try {
      // Try to load from storage first
      if (this.tokenStorage) {
        const storedTokens = await this.tokenStorage.getTokens();
        if (storedTokens) {
          this.currentToken = this.client.createToken({
            access_token: storedTokens.accessToken,
            refresh_token: storedTokens.refreshToken,
            expires_at: storedTokens.expiresAt ? new Date(storedTokens.expiresAt) : undefined,
            token_type: storedTokens.tokenType,
          });
          this.logger.debug('Loaded tokens from storage');
          return;
        }
      }

      // Fall back to config tokens
      if (this.config.accessToken) {
        this.currentToken = this.client.createToken({
          access_token: this.config.accessToken,
          refresh_token: this.config.refreshToken,
          expires_at: this.config.expiresAt ? new Date(this.config.expiresAt) : undefined,
          token_type: this.config.tokenType,
        });

        // Store in token storage if available
        if (this.tokenStorage) {
          await this.storeTokens({
            accessToken: this.config.accessToken,
            refreshToken: this.config.refreshToken,
            expiresAt: this.config.expiresAt,
            tokenType: this.config.tokenType,
          });
        }

        this.logger.debug('Loaded tokens from configuration');
      }
    } catch (error) {
      this.logger.warn('Failed to initialize tokens', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  /**
   * Gets current token information from storage or memory.
   *
   * Retrieves the current token information, preferring stored tokens
   * over in-memory tokens for consistency across service restarts.
   *
   * @private
   * @returns Promise resolving to current token info or null if unavailable
   */
  private async getCurrentTokenInfo(): Promise<OAuthTokenInfo | null> {
    // Try stored tokens first
    if (this.tokenStorage) {
      const storedTokens = await this.tokenStorage.getTokens();
      if (storedTokens) {
        return {
          accessToken: storedTokens.accessToken,
          refreshToken: storedTokens.refreshToken,
          expiresAt: storedTokens.expiresAt,
          tokenType: storedTokens.tokenType,
        };
      }
    }

    // Fall back to current token
    if (this.currentToken) {
      return this.extractTokenInfo(this.currentToken);
    }

    return null;
  }

  /**
   * Gets tokens from persistent storage.
   *
   * @private
   * @returns Promise resolving to stored token data or null
   */
  private async getStoredTokens(): Promise<TokenData | null> {
    if (!this.tokenStorage) {
      return null;
    }

    return this.tokenStorage.getTokens();
  }

  /**
   * Stores tokens to persistent storage.
   *
   * @private
   * @param tokenInfo - Token information to store
   */
  private async storeTokens(tokenInfo: OAuthTokenInfo): Promise<void> {
    if (!this.tokenStorage) {
      return;
    }

    const tokenData: TokenData = {
      accessToken: tokenInfo.accessToken,
      refreshToken: tokenInfo.refreshToken,
      expiresAt: tokenInfo.expiresAt,
      tokenType: tokenInfo.tokenType,
    };

    await this.tokenStorage.storeTokens(tokenData);
  }

  /**
   * Extracts token information from OAuth library token object.
   *
   * Converts the OAuth library's token format to our internal token format
   * for consistent handling throughout the service.
   *
   * @private
   * @param accessToken - OAuth library token object
   * @returns Standardized token information
   */
  private extractTokenInfo(accessToken: AccessToken): OAuthTokenInfo {
    const token = accessToken.token;
    let expiresAt: number | undefined;
    if (token.expires_at && (typeof token.expires_at === 'string' || typeof token.expires_at === 'number' || token.expires_at instanceof Date)) {
      expiresAt = new Date(token.expires_at).getTime();
    }

    return {
      accessToken: token.access_token as string,
      refreshToken: token.refresh_token as string,
      expiresAt,
      tokenType: (token.token_type as string) || 'Bearer',
    };
  }

  /**
   * Checks if a token is expired or will expire soon.
   *
   * Uses a 5-minute buffer before the actual expiration time to ensure
   * tokens are refreshed before they become invalid, preventing API
   * request failures due to timing issues.
   *
   * @private
   * @param tokenInfo - Token information to check
   * @returns True if token is expired or will expire within buffer time
   */
  private isTokenExpired(tokenInfo: OAuthTokenInfo): boolean {
    if (!tokenInfo.expiresAt) {
      return false; // No expiry info, assume not expired
    }

    // Add 5 minute buffer before expiry
    const bufferMs = 5 * 60 * 1000;
    return tokenInfo.expiresAt - bufferMs < Date.now();
  }
}
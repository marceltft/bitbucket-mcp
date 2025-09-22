import { AuthorizationCode, AccessToken } from 'simple-oauth2';
import { EnhancedBitbucketOAuthConfig, TokenData, AuthenticationError } from './types.js';
import { TokenStorage } from './token-storage.js';
import { getLogger } from './logger.js';
import { getErrorHandler } from './error-handler.js';

export interface OAuthTokenInfo {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
  tokenType: string;
}

export class BitbucketOAuthService {
  private client: AuthorizationCode;
  private config: EnhancedBitbucketOAuthConfig;
  private tokenStorage?: TokenStorage;
  private logger = getLogger();
  private errorHandler = getErrorHandler();
  private currentToken?: AccessToken;
  private tokenRefreshPromise?: Promise<OAuthTokenInfo>;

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

  getAuthorizationUrl(scopes: string[] = ['repository', 'pullrequest:write'], redirectUri: string = 'http://localhost:8080/callback'): string {
    this.logger.oauthStart('get_authorization_url');
    
    const authUrl = this.client.authorizeURL({
      redirect_uri: redirectUri,
      scope: scopes.join(' '),
      state: 'bitbucket-mcp-auth',
    });
    
    this.logger.oauthSuccess('get_authorization_url', {
      scopes,
      redirectUri,
    });
    
    return authUrl;
  }

  async exchangeCodeForToken(code: string, redirectUri: string = 'http://localhost:8080/callback'): Promise<OAuthTokenInfo> {
    this.logger.oauthStart('exchange_code_for_token');
    
    try {
      const tokenParams = {
        code,
        redirect_uri: redirectUri,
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

  async getAccessToken(): Promise<string | undefined> {
    try {
      return await this.getValidAccessToken();
    } catch {
      return undefined;
    }
  }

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

  async clearTokens(): Promise<void> {
    this.logger.info('Clearing OAuth tokens');
    
    this.currentToken = undefined;
    
    if (this.tokenStorage) {
      await this.tokenStorage.clearTokens();
    }
  }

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

  // Legacy method for backward compatibility
  setAccessToken(token: string): void {
    this.logger.warn('Using deprecated setAccessToken method. Use setTokens() instead.');
    this.setTokens({
      accessToken: token,
      tokenType: 'Bearer',
    });
  }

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

  private async getStoredTokens(): Promise<TokenData | null> {
    if (!this.tokenStorage) {
      return null;
    }
    
    return this.tokenStorage.getTokens();
  }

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

  private isTokenExpired(tokenInfo: OAuthTokenInfo): boolean {
    if (!tokenInfo.expiresAt) {
      return false; // No expiry info, assume not expired
    }
    
    // Add 5 minute buffer before expiry
    const bufferMs = 5 * 60 * 1000;
    return tokenInfo.expiresAt - bufferMs < Date.now();
  }
}
import * as fs from 'fs/promises';
import * as path from 'path';
import * as crypto from 'crypto';
import CryptoJS from 'crypto-js';
import { getLogger } from './logger.js';
import { TokenData, TokenDataSchema } from './types.js';

export interface TokenStorageConfig {
  encryptionKey: string;
  filePath: string;
}

export class TokenStorage {
  private logger = getLogger();
  private config: TokenStorageConfig;
  private cache: TokenData | null = null;
  private cacheExpiry: number = 0;
  private readonly CACHE_TTL = 5 * 60 * 1000; // 5 minutes

  constructor(config: TokenStorageConfig) {
    this.config = config;
    this.validateConfig();
  }

  /**
   * Store token data securely with encryption
   */
  async storeTokens(tokenData: TokenData): Promise<void> {
    try {
      // Validate token data
      const validatedData = TokenDataSchema.parse(tokenData);

      this.logger.debug('Storing token data', {
        operation: 'store_tokens',
        hasAccessToken: !!validatedData.accessToken,
        hasRefreshToken: !!validatedData.refreshToken,
        expiresAt: validatedData.expiresAt,
      });

      // Encrypt the token data
      const encryptedData = this.encryptData(validatedData);

      // Ensure directory exists
      const dir = path.dirname(this.config.filePath);
      await fs.mkdir(dir, { recursive: true });

      // Write encrypted data to file with atomic operation
      const tempFilePath = `${this.config.filePath}.tmp`;
      await fs.writeFile(tempFilePath, encryptedData, { mode: 0o600 });
      await fs.rename(tempFilePath, this.config.filePath);

      // Update cache
      this.cache = validatedData;
      this.cacheExpiry = Date.now() + this.CACHE_TTL;

      this.logger.info('Token data stored successfully', {
        operation: 'store_tokens',
        filePath: this.config.filePath,
      });
    } catch (error) {
      this.logger.error('Failed to store token data', error, {
        operation: 'store_tokens',
        filePath: this.config.filePath,
      });
      throw new Error(`Failed to store token data: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Retrieve token data from secure storage
   */
  async getTokens(): Promise<TokenData | null> {
    try {
      // Check cache first
      if (this.cache && Date.now() < this.cacheExpiry) {
        this.logger.debug('Returning cached token data', {
          operation: 'get_tokens',
          source: 'cache',
        });
        return this.cache;
      }

      // Check if file exists
      try {
        await fs.access(this.config.filePath);
      } catch {
        this.logger.debug('Token file does not exist', {
          operation: 'get_tokens',
          filePath: this.config.filePath,
        });
        return null;
      }

      // Read encrypted data from file
      const encryptedData = await fs.readFile(this.config.filePath, 'utf-8');

      // Decrypt the data
      const decryptedData = this.decryptData(encryptedData);

      // Validate decrypted data
      const tokenData = TokenDataSchema.parse(decryptedData);

      // Update cache
      this.cache = tokenData;
      this.cacheExpiry = Date.now() + this.CACHE_TTL;

      this.logger.debug('Token data retrieved successfully', {
        operation: 'get_tokens',
        source: 'file',
        hasAccessToken: !!tokenData.accessToken,
        hasRefreshToken: !!tokenData.refreshToken,
        expiresAt: tokenData.expiresAt,
      });

      return tokenData;
    } catch (error) {
      this.logger.error('Failed to retrieve token data', error, {
        operation: 'get_tokens',
        filePath: this.config.filePath,
      });
      
      // If decryption fails, the file might be corrupted
      if (error instanceof Error && error.message.includes('decrypt')) {
        this.logger.warn('Token file appears corrupted, clearing cache', {
          operation: 'get_tokens',
          filePath: this.config.filePath,
        });
        await this.clearTokens();
      }
      
      return null;
    }
  }

  /**
   * Check if stored tokens are valid and not expired
   */
  async hasValidTokens(): Promise<boolean> {
    try {
      const tokenData = await this.getTokens();
      
      if (!tokenData || !tokenData.accessToken) {
        return false;
      }

      // Check if token is expired
      if (tokenData.expiresAt && tokenData.expiresAt < Date.now()) {
        this.logger.debug('Stored token has expired', {
          operation: 'has_valid_tokens',
          expiresAt: tokenData.expiresAt,
          now: Date.now(),
        });
        return false;
      }

      return true;
    } catch (error) {
      this.logger.error('Error checking token validity', error, {
        operation: 'has_valid_tokens',
      });
      return false;
    }
  }

  /**
   * Clear stored token data
   */
  async clearTokens(): Promise<void> {
    try {
      // Clear cache
      this.cache = null;
      this.cacheExpiry = 0;

      // Remove file if it exists
      try {
        await fs.unlink(this.config.filePath);
        this.logger.info('Token file deleted successfully', {
          operation: 'clear_tokens',
          filePath: this.config.filePath,
        });
      } catch (error) {
        if ((error as any).code !== 'ENOENT') {
          throw error;
        }
        this.logger.debug('Token file did not exist', {
          operation: 'clear_tokens',
          filePath: this.config.filePath,
        });
      }
    } catch (error) {
      this.logger.error('Failed to clear token data', error, {
        operation: 'clear_tokens',
        filePath: this.config.filePath,
      });
      throw new Error(`Failed to clear token data: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Update specific token fields without losing other data
   */
  async updateTokens(updates: Partial<TokenData>): Promise<void> {
    try {
      const existingTokens = await this.getTokens();
      const updatedTokens = { ...existingTokens, ...updates } as TokenData;
      
      // Ensure required fields are present
      if (!updatedTokens.accessToken) {
        throw new Error('Access token is required');
      }

      await this.storeTokens(updatedTokens);
    } catch (error) {
      this.logger.error('Failed to update token data', error, {
        operation: 'update_tokens',
      });
      throw new Error(`Failed to update token data: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Get token expiry information
   */
  async getTokenExpiry(): Promise<{ isExpired: boolean; expiresAt?: number; expiresIn?: number }> {
    try {
      const tokenData = await this.getTokens();
      
      if (!tokenData || !tokenData.expiresAt) {
        return { isExpired: false }; // No expiry info available
      }

      const now = Date.now();
      const isExpired = tokenData.expiresAt < now;
      const expiresIn = isExpired ? 0 : tokenData.expiresAt - now;

      return {
        isExpired,
        expiresAt: tokenData.expiresAt,
        expiresIn,
      };
    } catch (error) {
      this.logger.error('Error checking token expiry', error, {
        operation: 'get_token_expiry',
      });
      return { isExpired: true }; // Assume expired on error
    }
  }

  private validateConfig(): void {
    if (!this.config.encryptionKey) {
      throw new Error('Encryption key is required for token storage');
    }

    if (this.config.encryptionKey.length < 32) {
      throw new Error('Encryption key must be at least 32 characters long');
    }

    if (!this.config.filePath) {
      throw new Error('File path is required for token storage');
    }
  }

  private encryptData(data: TokenData): string {
    try {
      const jsonString = JSON.stringify(data);
      const encrypted = CryptoJS.AES.encrypt(jsonString, this.config.encryptionKey).toString();
      
      // Add integrity check with HMAC
      const hmac = CryptoJS.HmacSHA256(encrypted, this.config.encryptionKey).toString();
      
      return JSON.stringify({ encrypted, hmac });
    } catch (error) {
      throw new Error(`Encryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private decryptData(encryptedData: string): TokenData {
    try {
      const parsed = JSON.parse(encryptedData);
      
      if (!parsed.encrypted || !parsed.hmac) {
        throw new Error('Invalid encrypted data format');
      }

      // Verify integrity
      const expectedHmac = CryptoJS.HmacSHA256(parsed.encrypted, this.config.encryptionKey).toString();
      if (parsed.hmac !== expectedHmac) {
        throw new Error('Data integrity check failed');
      }

      // Decrypt data
      const decryptedBytes = CryptoJS.AES.decrypt(parsed.encrypted, this.config.encryptionKey);
      const decryptedString = decryptedBytes.toString(CryptoJS.enc.Utf8);
      
      if (!decryptedString) {
        throw new Error('Decryption failed - invalid key or corrupted data');
      }

      return JSON.parse(decryptedString);
    } catch (error) {
      throw new Error(`Decryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
}

// Factory function
export function createTokenStorage(config: TokenStorageConfig): TokenStorage {
  return new TokenStorage(config);
}
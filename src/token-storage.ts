/**
 * @fileoverview Secure token storage system for OAuth credentials.
 *
 * This module provides encrypted storage for OAuth tokens with features including:
 * - AES encryption with integrity verification using HMAC-SHA256
 * - Atomic file operations to prevent data corruption
 * - In-memory caching with TTL for performance optimization
 * - Token validation and expiration checking
 * - Safe error handling with automatic cleanup of corrupted data
 *
 * The storage system ensures that sensitive OAuth credentials are never
 * stored in plain text while providing fast access through intelligent caching.
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import * as crypto from 'crypto';
import CryptoJS from 'crypto-js';
import { getLogger } from './logger.js';
import { TokenData, TokenDataSchema } from './types.js';

/**
 * Configuration interface for TokenStorage initialization.
 *
 * Defines the security and storage parameters required for encrypted token storage.
 */
export interface TokenStorageConfig {
  /** Encryption key for AES encryption (minimum 32 characters) */
  encryptionKey: string;
  /** File system path where encrypted tokens will be stored */
  filePath: string;
}

/**
 * Secure encrypted storage for OAuth tokens.
 *
 * This class provides a secure storage mechanism for OAuth tokens using AES encryption
 * with HMAC-SHA256 integrity verification. Features include:
 *
 * - **Encryption**: AES encryption ensures tokens are never stored in plain text
 * - **Integrity**: HMAC-SHA256 verification prevents data tampering
 * - **Atomic Operations**: Uses temporary files to prevent corruption during writes
 * - **Caching**: In-memory cache with TTL reduces file system access
 * - **Validation**: Automatic schema validation and expiration checking
 * - **Recovery**: Automatic cleanup of corrupted or invalid token files
 *
 * The storage system is designed to be resilient against various failure modes
 * including power failures, disk corruption, and invalid encryption keys.
 *
 * @example
 * ```typescript
 * const storage = new TokenStorage({
 *   encryptionKey: 'your-32-character-or-longer-key',
 *   filePath: './tokens/oauth.enc'
 * });
 *
 * // Store tokens securely
 * await storage.storeTokens({
 *   accessToken: 'access_token_value',
 *   refreshToken: 'refresh_token_value',
 *   expiresAt: Date.now() + 3600000
 * });
 *
 * // Retrieve tokens
 * const tokens = await storage.getTokens();
 * ```
 */
export class TokenStorage {
  /** Logger instance for operation tracking and debugging */
  private logger = getLogger();

  /** Storage configuration including encryption key and file path */
  private config: TokenStorageConfig;

  /** In-memory cache for token data to reduce file system access */
  private cache: TokenData | null = null;

  /** Timestamp when the current cache expires */
  private cacheExpiry: number = 0;

  /** Cache time-to-live in milliseconds (5 minutes) */
  private readonly CACHE_TTL = 5 * 60 * 1000;

  /**
   * Creates a new TokenStorage instance.
   *
   * Initializes the storage system with the provided configuration and validates
   * that all required security parameters are properly set.
   *
   * @param config - Storage configuration with encryption key and file path
   * @throws {Error} If configuration validation fails
   */
  constructor(config: TokenStorageConfig) {
    this.config = config;
    this.validateConfig();
  }

  /**
   * Store token data securely with encryption.
   *
   * Encrypts the token data using AES encryption with HMAC-SHA256 integrity
   * verification and stores it atomically to prevent corruption. The operation
   * includes schema validation, directory creation, and cache updates.
   *
   * @param tokenData - Token information to store securely
   * @throws {Error} If validation fails, encryption fails, or file operations fail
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
   * Retrieve token data from secure storage.
   *
   * Attempts to load token data from cache first, then from encrypted file storage.
   * Performs automatic decryption, integrity verification, and schema validation.
   * If the stored data is corrupted or invalid, automatically cleans up the file.
   *
   * @returns Promise resolving to token data or null if no valid tokens exist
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
   * Check if stored tokens are valid and not expired.
   *
   * Verifies that tokens exist, contain a valid access token, and have not
   * expired based on their expiration timestamp. This method provides a
   * quick way to check authentication status without exposing token values.
   *
   * @returns Promise resolving to true if valid tokens exist, false otherwise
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
   * Clear stored token data.
   *
   * Removes tokens from both memory cache and persistent storage. This operation
   * is used for logout functionality or when tokens become invalid. The file
   * deletion is performed safely with proper error handling.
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
   * Update specific token fields without losing other data.
   *
   * Performs a partial update of stored token data, preserving existing values
   * for fields not specified in the updates. Useful for updating only the
   * access token while keeping the refresh token, or updating expiration times.
   *
   * @param updates - Partial token data with fields to update
   * @throws {Error} If no access token is present after the update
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
   * Get token expiry information.
   *
   * Provides detailed information about token expiration status, including
   * whether the token is currently expired and how much time remains until
   * expiration. Used for proactive token refresh decisions.
   *
   * @returns Promise resolving to expiration information object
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

  /**
   * Validates the storage configuration for security requirements.
   *
   * Ensures that the encryption key meets minimum security standards and
   * that all required configuration parameters are provided.
   *
   * @private
   * @throws {Error} If configuration validation fails
   */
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

  /**
   * Encrypts token data using AES encryption with integrity verification.
   *
   * Uses AES encryption to secure the token data and adds an HMAC-SHA256
   * signature for integrity verification. This ensures both confidentiality
   * and authenticity of the stored data.
   *
   * @private
   * @param data - Token data to encrypt
   * @returns Encrypted data string with integrity signature
   * @throws {Error} If encryption fails
   */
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

  /**
   * Decrypts token data and verifies integrity.
   *
   * Performs the reverse of encryptData by verifying the HMAC signature
   * and then decrypting the data using AES. Includes integrity checks
   * to detect tampering or corruption.
   *
   * @private
   * @param encryptedData - Encrypted data string to decrypt
   * @returns Decrypted and validated token data
   * @throws {Error} If decryption fails or integrity check fails
   */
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

/**
 * Factory function for creating TokenStorage instances.
 *
 * Provides a convenient way to create TokenStorage instances without
 * using the 'new' keyword. Useful for dependency injection and testing.
 *
 * @param config - Storage configuration with encryption key and file path
 * @returns New TokenStorage instance
 */
export function createTokenStorage(config: TokenStorageConfig): TokenStorage {
  return new TokenStorage(config);
}
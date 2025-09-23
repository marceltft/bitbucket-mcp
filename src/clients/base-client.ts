/**
 * @fileoverview Base HTTP client for Bitbucket Cloud API integration.
 *
 * This module provides the foundational HTTP client functionality that all
 * domain-specific clients inherit from. It handles common concerns like:
 * - OAuth 2.0 authentication and automatic token refresh
 * - Request/response interceptors for logging and debugging
 * - Rate limiting to respect API quotas
 * - Error handling with retry logic
 * - Pagination utilities for multi-page responses
 *
 * @author Bitbucket MCP Team
 */

import axios, { AxiosInstance, AxiosResponse, AxiosError, AxiosRequestConfig } from 'axios';
import { BitbucketOAuthService } from '../oauth-service.js';
import { getLogger } from '../logger.js';
import { getErrorHandler } from '../error-handler.js';
import { getRateLimiter } from '../rate-limiter.js';
import { AuthenticationError } from '../types/common.js';

/**
 * Context information for API requests used in logging and rate limiting.
 */
export interface RequestContext {
  /** HTTP method for the request (GET, POST, PUT, DELETE) */
  method: string;
  /** API endpoint path being accessed */
  endpoint: string;
  /** Human-readable operation name for logging */
  operationName: string;
  /** Priority level for rate limiting (1=highest, 10=lowest) */
  priority?: number;
}

/**
 * Generic interface for paginated Bitbucket API responses.
 * @template T - The type of items in the response array
 */
export interface BitbucketApiResponse<T> {
  /** Array of items for the current page */
  values: T[];
  /** Current page number (optional) */
  page?: number;
  /** Number of items per page (optional) */
  pagelen?: number;
  /** Total number of items across all pages (optional) */
  size?: number;
  /** URL for the next page of results (optional) */
  next?: string;
}

/**
 * Abstract base client for Bitbucket API operations.
 *
 * This class provides the core HTTP functionality that all domain-specific
 * clients extend. It handles authentication, rate limiting, error handling,
 * and pagination in a consistent manner across all API operations.
 */
export abstract class BaseClient {
  /** Axios HTTP client instance configured for Bitbucket API */
  protected client: AxiosInstance;

  /** OAuth service for token management and authentication */
  protected oauthService: BitbucketOAuthService;

  /** Logger instance for API request/response tracking */
  protected logger = getLogger();

  /** Error handler with retry logic for failed requests */
  protected errorHandler = getErrorHandler();

  /** Rate limiter to respect Bitbucket API quotas */
  protected rateLimiter = getRateLimiter();

  /**
   * Creates a new base Bitbucket API client.
   *
   * @param oauthService - OAuth service for handling authentication tokens
   */
  constructor(oauthService: BitbucketOAuthService) {
    this.oauthService = oauthService;
    this.client = axios.create({
      baseURL: 'https://api.bitbucket.org/2.0',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'User-Agent': 'bitbucket-mcp/1.0.0',
      },
      timeout: 30000, // 30 second timeout
    });

    this.setupInterceptors();
  }

  /**
   * Sets up request and response interceptors for the HTTP client.
   * @private
   */
  private setupInterceptors(): void {
    // Request interceptor for authentication
    this.client.interceptors.request.use(
      async (config) => {
        try {
          // Get valid access token (automatically refreshes if needed)
          const token = await this.oauthService.getValidAccessToken();
          if (token) {
            config.headers.Authorization = `Bearer ${token}`;
          }

          // Log API request
          this.logger.apiRequest(
            config.method?.toUpperCase() || 'UNKNOWN',
            config.url || 'unknown',
            {
              params: config.params,
              hasData: !!config.data,
            }
          );

          return config;
        } catch (error) {
          // If we can't get a valid token, the request should still proceed
          // The server will return 401 and we'll handle it in the response interceptor
          this.logger.warn('Failed to get access token for request', {
            error: error instanceof Error ? error.message : 'Unknown error',
            url: config.url,
          });
          return config;
        }
      },
      (error) => {
        this.logger.error('Request interceptor error', error);
        return Promise.reject(error);
      }
    );

    // Response interceptor for error handling and token refresh
    this.client.interceptors.response.use(
      (response) => {
        // Log successful API response
        this.logger.apiResponse(
          response.config.method?.toUpperCase() || 'UNKNOWN',
          response.config.url || 'unknown',
          response.status,
          0 // Duration will be calculated in the rate limiter
        );
        return response;
      },
      async (error: AxiosError) => {
        const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean };

        // Handle 401 Unauthorized - token may be expired
        if (error.response?.status === 401 && !originalRequest._retry) {
          originalRequest._retry = true;

          try {
            this.logger.debug('Received 401, attempting token refresh', {
              url: originalRequest.url,
            });

            // Try to refresh the token
            const refreshedTokenInfo = await this.oauthService.refreshAccessToken();

            // Update the original request with the new token
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${refreshedTokenInfo.accessToken}`;
            }

            this.logger.debug('Token refreshed, retrying request', {
              url: originalRequest.url,
            });

            // Retry the original request
            return this.client.request(originalRequest);
          } catch (refreshError) {
            this.logger.error('Token refresh failed', refreshError, {
              url: originalRequest.url,
            });

            // If refresh fails, clear tokens and throw authentication error
            await this.oauthService.clearTokens();
            throw new AuthenticationError('Authentication failed. Please re-authenticate.');
          }
        }

        // Handle rate limiting from Bitbucket
        if (error.response?.status === 429) {
          const retryAfter = this.extractRetryAfter(error.response.headers);
          this.logger.rateLimitHit('bitbucket-api', retryAfter);
        }

        // Log API error
        this.logger.apiError(
          originalRequest.method?.toUpperCase() || 'UNKNOWN',
          originalRequest.url || 'unknown',
          error,
          0 // Duration will be calculated in the rate limiter
        );

        return Promise.reject(error);
      }
    );
  }

  /**
   * Makes a GET request to the specified endpoint.
   *
   * @template T - Expected response type
   * @param endpoint - API endpoint path (relative to base URL)
   * @param params - Optional query parameters
   * @param context - Optional request context for logging and rate limiting
   * @returns Promise resolving to the response data
   */
  protected async get<T>(endpoint: string, params?: Record<string, any>, context?: Partial<RequestContext>): Promise<T> {
    return this.executeRequest<T>('GET', endpoint, undefined, params, context);
  }

  /**
   * Makes a POST request to the specified endpoint.
   *
   * @template T - Expected response type
   * @param endpoint - API endpoint path (relative to base URL)
   * @param data - Optional request body data
   * @param context - Optional request context for logging and rate limiting
   * @returns Promise resolving to the response data
   */
  protected async post<T>(endpoint: string, data?: any, context?: Partial<RequestContext>): Promise<T> {
    return this.executeRequest<T>('POST', endpoint, data, undefined, context);
  }

  /**
   * Makes a PUT request to the specified endpoint.
   *
   * @template T - Expected response type
   * @param endpoint - API endpoint path (relative to base URL)
   * @param data - Optional request body data
   * @param context - Optional request context for logging and rate limiting
   * @returns Promise resolving to the response data
   */
  protected async put<T>(endpoint: string, data?: any, context?: Partial<RequestContext>): Promise<T> {
    return this.executeRequest<T>('PUT', endpoint, data, undefined, context);
  }

  /**
   * Makes a DELETE request to the specified endpoint.
   *
   * @template T - Expected response type
   * @param endpoint - API endpoint path (relative to base URL)
   * @param context - Optional request context for logging and rate limiting
   * @returns Promise resolving to the response data
   */
  protected async delete<T>(endpoint: string, context?: Partial<RequestContext>): Promise<T> {
    return this.executeRequest<T>('DELETE', endpoint, undefined, undefined, context);
  }

  /**
   * Executes an HTTP request with comprehensive error handling and rate limiting.
   * @private
   */
  private async executeRequest<T>(
    method: string,
    endpoint: string,
    data?: any,
    params?: Record<string, any>,
    context?: Partial<RequestContext>
  ): Promise<T> {
    const requestContext: RequestContext = {
      method,
      endpoint,
      operationName: context?.operationName || `${method.toLowerCase()}_${endpoint.split('/').pop()}`,
      priority: context?.priority || 5,
    };

    return this.rateLimiter.execute(
      async () => {
        return this.errorHandler.withRetry(
          async () => {
            const response: AxiosResponse<T> = await this.client.request({
              method,
              url: endpoint,
              data,
              params,
            });
            return response.data;
          },
          {
            operationName: requestContext.operationName,
            toolName: 'bitbucket-client',
          }
        );
      },
      {
        operationName: requestContext.operationName,
        toolName: 'bitbucket-client',
        priority: requestContext.priority,
      }
    );
  }

  /**
   * Fetches all pages of a paginated API endpoint and returns combined results.
   *
   * @template T - The type of items being paginated
   * @param endpoint - Initial API endpoint path (relative to base URL)
   * @param params - Optional query parameters for the first request
   * @param context - Optional request context for logging and rate limiting
   * @param maxPages - Maximum number of pages to fetch (default: 50)
   * @param maxItems - Maximum total items to fetch (default: 5000)
   * @returns Promise resolving to array of all items across all pages
   */
  protected async getAllPages<T>(
    endpoint: string,
    params?: Record<string, any>,
    context?: Partial<RequestContext>,
    maxPages: number = 50,
    maxItems: number = 5000
  ): Promise<T[]> {
    const allItems: T[] = [];
    let currentEndpoint = endpoint;
    let currentParams = params;
    let pageCount = 0;

    this.logger.debug('Starting paginated fetch', {
      operation: 'get_all_pages',
      endpoint,
      maxPages,
      maxItems,
    });

    while (currentEndpoint && pageCount < maxPages) {
      pageCount++;

      try {
        // Fetch current page
        const response = await this.get<BitbucketApiResponse<T>>(
          currentEndpoint,
          currentParams,
          {
            ...context,
            operationName: `${context?.operationName || 'paginated_fetch'}_page_${pageCount}`,
          }
        );

        // Add items from current page
        allItems.push(...response.values);

        this.logger.debug('Fetched page', {
          operation: 'get_all_pages',
          page: pageCount,
          itemsThisPage: response.values.length,
          totalItemsSoFar: allItems.length,
          hasNext: !!response.next,
        });

        // Check if we've hit the item limit
        if (allItems.length >= maxItems) {
          this.logger.warn('Hit maximum items limit during pagination', {
            operation: 'get_all_pages',
            maxItems,
            actualItems: allItems.length,
            endpoint,
          });
          return allItems.slice(0, maxItems);
        }

        // Check if there's a next page
        if (!response.next) {
          this.logger.debug('Pagination complete - no more pages', {
            operation: 'get_all_pages',
            totalPages: pageCount,
            totalItems: allItems.length,
            endpoint,
          });
          break;
        }

        // Parse next URL to extract endpoint and params for next iteration
        const nextUrl = new URL(response.next);
        currentEndpoint = nextUrl.pathname.replace('/2.0', ''); // Remove API version prefix
        currentParams = Object.fromEntries(nextUrl.searchParams.entries());

      } catch (error) {
        this.logger.error('Error during paginated fetch', error, {
          operation: 'get_all_pages',
          page: pageCount,
          endpoint: currentEndpoint,
          totalItemsSoFar: allItems.length,
        });
        throw error;
      }
    }

    // Check if we hit the page limit
    if (pageCount >= maxPages) {
      this.logger.warn('Hit maximum pages limit during pagination', {
        operation: 'get_all_pages',
        maxPages,
        actualPages: pageCount,
        totalItems: allItems.length,
        endpoint,
      });
    }

    this.logger.info('Pagination fetch completed', {
      operation: 'get_all_pages',
      totalPages: pageCount,
      totalItems: allItems.length,
      endpoint,
    });

    return allItems;
  }

  /**
   * Fetches a single page with optional page size control.
   *
   * @template T - The type of items being paginated
   * @param endpoint - API endpoint path (relative to base URL)
   * @param page - Page number to fetch (1-based indexing)
   * @param pageSize - Number of items per page (typically 10-100)
   * @param params - Optional additional query parameters
   * @param context - Optional request context for logging and rate limiting
   * @returns Promise resolving to paginated response for the specified page
   */
  protected async getPage<T>(
    endpoint: string,
    page: number = 1,
    pageSize: number = 50,
    params?: Record<string, any>,
    context?: Partial<RequestContext>
  ): Promise<BitbucketApiResponse<T>> {
    const paginationParams = {
      page: page.toString(),
      pagelen: pageSize.toString(),
      ...params,
    };

    return this.get<BitbucketApiResponse<T>>(endpoint, paginationParams, {
      ...context,
      operationName: `${context?.operationName || 'get_page'}_page_${page}`,
    });
  }

  /**
   * Extracts retry-after delay from HTTP response headers.
   * @private
   */
  private extractRetryAfter(headers: any): number | undefined {
    const retryAfter = headers['retry-after'] || headers['x-ratelimit-reset'];
    if (retryAfter) {
      const seconds = parseInt(retryAfter, 10);
      return isNaN(seconds) ? undefined : seconds * 1000; // Convert to milliseconds
    }
    return undefined;
  }
}
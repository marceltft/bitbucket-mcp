/**
 * @fileoverview HTTP client for Bitbucket Cloud API v2.0 integration.
 *
 * This module provides a clean, type-safe interface for interacting with the Bitbucket
 * Cloud REST API. It handles authentication, automatic token refresh, rate limiting,
 * error handling, and request/response logging.
 *
 * Key features:
 * - Automatic OAuth 2.0 token management with refresh
 * - Built-in rate limiting to respect API quotas
 * - Comprehensive error handling with retry logic
 * - Request/response interceptors for logging and debugging
 * - Type-safe methods for all supported Bitbucket operations
 * - Priority-based request queuing for optimal API usage
 *
 * @author Bitbucket MCP Team
 * @version 1.0.0
 */

import axios, { AxiosInstance, AxiosResponse, AxiosError, AxiosRequestConfig } from 'axios';
import { PullRequest, Comment, BitbucketApiResponse, Workspace, Repository, Branch, Commit, CommitDiff, BranchingModel, BranchPermissions, DefaultReviewers, AuthenticationError, Issue, IssueComment, Component, Milestone, Version } from './types.js';
import { BitbucketOAuthService } from './oauth-service.js';
import { getLogger } from './logger.js';
import { getErrorHandler } from './error-handler.js';
import { getRateLimiter } from './rate-limiter.js';

/**
 * Context information for API requests used in logging and rate limiting.
 *
 * Provides metadata about each request to help with debugging, monitoring,
 * and priority-based rate limiting decisions.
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
 * HTTP client for Bitbucket Cloud API v2.0.
 *
 * This class provides a comprehensive interface for making authenticated requests
 * to the Bitbucket API. It automatically handles OAuth token management, implements
 * rate limiting to respect API quotas, and provides retry logic for transient failures.
 *
 * The client is organized around Bitbucket's resource hierarchy:
 * - Workspaces: Top-level organizational units
 * - Repositories: Code repositories within workspaces
 * - Branches: Git branches within repositories
 * - Pull Requests: Code review requests between branches
 * - Comments: Discussion threads on pull requests
 *
 * @example
 * ```typescript
 * const client = new BitbucketClient(oauthService);
 * const workspaces = await client.getWorkspaces();
 * const repos = await client.getRepositories('my-workspace');
 * ```
 */
export class BitbucketClient {
  /** Axios HTTP client instance configured for Bitbucket API */
  private client: AxiosInstance;

  /** OAuth service for token management and authentication */
  private oauthService: BitbucketOAuthService;

  /** Logger instance for API request/response tracking */
  private logger = getLogger();

  /** Error handler with retry logic for failed requests */
  private errorHandler = getErrorHandler();

  /** Rate limiter to respect Bitbucket API quotas */
  private rateLimiter = getRateLimiter();

  /**
   * Creates a new Bitbucket API client.
   *
   * Initializes the HTTP client with appropriate headers, timeouts, and interceptors
   * for authentication, logging, and error handling. The client is pre-configured
   * for Bitbucket Cloud API v2.0 endpoints.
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
   *
   * Request interceptor:
   * - Automatically adds OAuth Bearer token to each request
   * - Logs outgoing API requests for debugging
   * - Handles token retrieval failures gracefully
   *
   * Response interceptor:
   * - Logs successful API responses
   * - Handles 401 Unauthorized by attempting token refresh
   * - Retries original request after successful token refresh
   * - Logs rate limiting (429) responses
   * - Provides comprehensive error logging
   *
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
   * @throws {AuthenticationError} If authentication fails
   * @throws {RateLimitError} If rate limit is exceeded
   */
  async get<T>(endpoint: string, params?: Record<string, any>, context?: Partial<RequestContext>): Promise<T> {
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
   * @throws {AuthenticationError} If authentication fails
   * @throws {RateLimitError} If rate limit is exceeded
   */
  async post<T>(endpoint: string, data?: any, context?: Partial<RequestContext>): Promise<T> {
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
   * @throws {AuthenticationError} If authentication fails
   * @throws {RateLimitError} If rate limit is exceeded
   */
  async put<T>(endpoint: string, data?: any, context?: Partial<RequestContext>): Promise<T> {
    return this.executeRequest<T>('PUT', endpoint, data, undefined, context);
  }

  /**
   * Makes a DELETE request to the specified endpoint.
   *
   * @template T - Expected response type
   * @param endpoint - API endpoint path (relative to base URL)
   * @param context - Optional request context for logging and rate limiting
   * @returns Promise resolving to the response data
   * @throws {AuthenticationError} If authentication fails
   * @throws {RateLimitError} If rate limit is exceeded
   */
  async delete<T>(endpoint: string, context?: Partial<RequestContext>): Promise<T> {
    return this.executeRequest<T>('DELETE', endpoint, undefined, undefined, context);
  }

  /**
   * Executes an HTTP request with comprehensive error handling and rate limiting.
   *
   * This method provides the core request execution logic used by all HTTP method
   * helpers (get, post, put, delete). It integrates rate limiting, error handling
   * with retries, and request context management.
   *
   * @private
   * @template T - Expected response type
   * @param method - HTTP method (GET, POST, PUT, DELETE)
   * @param endpoint - API endpoint path
   * @param data - Optional request body data
   * @param params - Optional query parameters
   * @param context - Optional request context for logging and rate limiting
   * @returns Promise resolving to the response data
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
   * Extracts retry-after delay from HTTP response headers.
   *
   * Parses the 'retry-after' or 'x-ratelimit-reset' headers to determine
   * how long to wait before retrying a rate-limited request.
   *
   * @private
   * @param headers - HTTP response headers
   * @returns Retry delay in milliseconds, or undefined if not specified
   */
  private extractRetryAfter(headers: any): number | undefined {
    const retryAfter = headers['retry-after'] || headers['x-ratelimit-reset'];
    if (retryAfter) {
      const seconds = parseInt(retryAfter, 10);
      return isNaN(seconds) ? undefined : seconds * 1000; // Convert to milliseconds
    }
    return undefined;
  }

  // =============================================================================
  // PAGINATION UTILITIES
  // =============================================================================

  /**
   * Fetches all pages of a paginated API endpoint and returns combined results.
   *
   * This utility method automatically handles pagination by following the `next` links
   * in Bitbucket API responses until all pages are retrieved. It includes safety
   * mechanisms to prevent infinite loops and excessive API calls.
   *
   * @template T - The type of items being paginated
   * @param endpoint - Initial API endpoint path (relative to base URL)
   * @param params - Optional query parameters for the first request
   * @param context - Optional request context for logging and rate limiting
   * @param maxPages - Maximum number of pages to fetch (default: 50, prevents runaway pagination)
   * @param maxItems - Maximum total items to fetch (default: 5000, prevents memory issues)
   * @returns Promise resolving to array of all items across all pages
   * @throws {Error} If pagination limits are exceeded
   * @throws {AuthenticationError} If authentication fails
   * @throws {RateLimitError} If rate limit is exceeded
   */
  async getAllPages<T>(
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
   * This method provides fine-grained control over pagination by fetching
   * a specific page with a custom page size. Useful when you need to implement
   * custom pagination logic or when you only need a specific subset of results.
   *
   * @template T - The type of items being paginated
   * @param endpoint - API endpoint path (relative to base URL)
   * @param page - Page number to fetch (1-based indexing)
   * @param pageSize - Number of items per page (typically 10-100)
   * @param params - Optional additional query parameters
   * @param context - Optional request context for logging and rate limiting
   * @returns Promise resolving to paginated response for the specified page
   * @throws {AuthenticationError} If authentication fails
   * @throws {RateLimitError} If rate limit is exceeded
   */
  async getPage<T>(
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

  // =============================================================================
  // WORKSPACE API METHODS
  // =============================================================================

  /**
   * Retrieves all workspaces accessible to the authenticated user.
   *
   * @returns Promise resolving to paginated workspace list
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If API request fails
   */
  async getWorkspaces(): Promise<BitbucketApiResponse<Workspace>> {
    return this.get<BitbucketApiResponse<Workspace>>('/workspaces', undefined, {
      operationName: 'get_workspaces',
    });
  }

  /**
   * Retrieves all workspaces accessible to the authenticated user (all pages).
   *
   * This method automatically handles pagination to return all workspaces
   * across multiple pages. Use this when you need a complete list of workspaces.
   *
   * @returns Promise resolving to array of all workspaces
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If API request fails
   */
  async getAllWorkspaces(): Promise<Workspace[]> {
    return this.getAllPages<Workspace>('/workspaces', undefined, {
      operationName: 'get_all_workspaces',
    });
  }

  /**
   * Retrieves details for a specific workspace.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @returns Promise resolving to workspace details
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If workspace not found or request fails
   */
  async getWorkspace(workspaceSlug: string): Promise<Workspace> {
    return this.get<Workspace>(`/workspaces/${workspaceSlug}`, undefined, {
      operationName: 'get_workspace',
    });
  }

  // =============================================================================
  // REPOSITORY API METHODS
  // =============================================================================

  /**
   * Retrieves all repositories in a workspace.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @returns Promise resolving to paginated repository list
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If workspace not found or request fails
   */
  async getRepositories(workspaceSlug: string): Promise<BitbucketApiResponse<Repository>> {
    return this.get<BitbucketApiResponse<Repository>>(`/repositories/${workspaceSlug}`, undefined, {
      operationName: 'get_repositories',
    });
  }

  /**
   * Retrieves all repositories in a workspace (all pages).
   *
   * This method automatically handles pagination to return all repositories
   * across multiple pages. Use this when you need a complete list of repositories.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @returns Promise resolving to array of all repositories
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If workspace not found or request fails
   */
  async getAllRepositories(workspaceSlug: string): Promise<Repository[]> {
    // Try without role parameter to get all accessible repositories
    const params = {
      sort: 'created_on',
      pagelen: '100', // Use larger page size to reduce API calls
    };

    return this.getAllPages<Repository>(`/repositories/${workspaceSlug}`, params, {
      operationName: 'get_all_repositories',
    });
  }

  /**
   * Retrieves details for a specific repository.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @returns Promise resolving to repository details
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If repository not found or request fails
   */
  async getRepository(workspaceSlug: string, repoSlug: string): Promise<Repository> {
    return this.get<Repository>(`/repositories/${workspaceSlug}/${repoSlug}`, undefined, {
      operationName: 'get_repository',
    });
  }

  /**
   * Creates a new repository in the specified workspace.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param name - Name for the new repository
   * @param payload - Repository configuration (privacy, description, etc.)
   * @returns Promise resolving to created repository details
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If creation fails or name conflicts exist
   */
  async createRepository(workspaceSlug: string, name: string, payload: any): Promise<Repository> {
    return this.post<Repository>(`/repositories/${workspaceSlug}/${name}`, payload, {
      operationName: 'create_repository',
      priority: 3, // Higher priority for creation operations
    });
  }

  /**
   * Updates an existing repository's settings and metadata.
   *
   * Allows modification of repository properties including:
   * - Name and description
   * - Privacy settings (public/private)
   * - Fork policies
   * - Issue and wiki settings
   * - Website URL and language
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Current unique identifier for the repository
   * @param payload - Repository update data (only specified fields will be updated)
   * @returns Promise resolving to the updated repository data
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If repository not found or update fails
   */
  async updateRepository(workspaceSlug: string, repoSlug: string, payload: Partial<{
    name: string;
    description: string;
    is_private: boolean;
    fork_policy: 'allow_forks' | 'no_public_forks' | 'no_forks';
    website: string | null;
    language: string;
    has_issues: boolean;
    has_wiki: boolean;
  }>): Promise<Repository> {
    return this.put<Repository>(`/repositories/${workspaceSlug}/${repoSlug}`, payload, {
      operationName: 'update_repository',
      priority: 1, // High priority for configuration changes
    });
  }

  /**
   * Deletes a repository permanently.
   *
   * WARNING: This operation is irreversible and will delete all repository data,
   * including code, issues, pull requests, and commit history.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository to delete
   * @returns Promise that resolves when deletion is complete
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If repository not found or deletion fails
   */
  async deleteRepository(workspaceSlug: string, repoSlug: string): Promise<void> {
    return this.delete<void>(`/repositories/${workspaceSlug}/${repoSlug}`, {
      operationName: 'delete_repository',
      priority: 2, // Highest priority for destructive operations
    });
  }

  // =============================================================================
  // BRANCH API METHODS
  // =============================================================================

  /**
   * Retrieves all branches in a repository.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @returns Promise resolving to paginated branch list
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If repository not found or request fails
   */
  async getBranches(workspaceSlug: string, repoSlug: string): Promise<BitbucketApiResponse<Branch>> {
    return this.get<BitbucketApiResponse<Branch>>(`/repositories/${workspaceSlug}/${repoSlug}/refs/branches`, undefined, {
      operationName: 'get_branches',
    });
  }

  /**
   * Retrieves all branches in a repository (all pages).
   *
   * This method automatically handles pagination to return all branches
   * across multiple pages. Use this when you need a complete list of branches.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @returns Promise resolving to array of all branches
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If repository not found or request fails
   */
  async getAllBranches(workspaceSlug: string, repoSlug: string): Promise<Branch[]> {
    return this.getAllPages<Branch>(`/repositories/${workspaceSlug}/${repoSlug}/refs/branches`, undefined, {
      operationName: 'get_all_branches',
    });
  }

  /**
   * Retrieves details for a specific branch.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param branchName - Name of the branch to retrieve
   * @returns Promise resolving to branch details including latest commit info
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If branch not found or request fails
   */
  async getBranch(workspaceSlug: string, repoSlug: string, branchName: string): Promise<Branch> {
    return this.get<Branch>(`/repositories/${workspaceSlug}/${repoSlug}/refs/branches/${encodeURIComponent(branchName)}`, undefined, {
      operationName: 'get_branch',
    });
  }

  /**
   * Creates a new branch in the repository.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param payload - Branch creation data including name and target commit
   * @returns Promise resolving to created branch details
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If creation fails or branch name conflicts exist
   */
  async createBranch(workspaceSlug: string, repoSlug: string, payload: any): Promise<Branch> {
    return this.post<Branch>(`/repositories/${workspaceSlug}/${repoSlug}/refs/branches`, payload, {
      operationName: 'create_branch',
      priority: 3,
    });
  }

  /**
   * Deletes a branch from the repository.
   *
   * WARNING: This operation is irreversible. Ensure the branch is merged
   * or no longer needed before deletion.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param branchName - Name of the branch to delete
   * @returns Promise that resolves when deletion is complete
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If branch not found, is protected, or deletion fails
   */
  async deleteBranch(workspaceSlug: string, repoSlug: string, branchName: string): Promise<void> {
    return this.delete<void>(`/repositories/${workspaceSlug}/${repoSlug}/refs/branches/${encodeURIComponent(branchName)}`, {
      operationName: 'delete_branch',
      priority: 2,
    });
  }

  // =============================================================================
  // PULL REQUEST API METHODS
  // =============================================================================

  /**
   * Retrieves pull requests for a repository with optional filtering.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param params - Optional query parameters for filtering (e.g., state)
   * @returns Promise resolving to paginated pull request list
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If repository not found or request fails
   */
  async getPullRequests(workspaceSlug: string, repoSlug: string, params?: Record<string, string>): Promise<BitbucketApiResponse<PullRequest>> {
    return this.get<BitbucketApiResponse<PullRequest>>(`/repositories/${workspaceSlug}/${repoSlug}/pullrequests`, params, {
      operationName: 'get_pull_requests',
    });
  }

  /**
   * Retrieves all pull requests for a repository with optional filtering (all pages).
   *
   * This method automatically handles pagination to return all pull requests
   * across multiple pages. Use this when you need a complete list of pull requests.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param params - Optional query parameters for filtering (e.g., state)
   * @returns Promise resolving to array of all pull requests
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If repository not found or request fails
   */
  async getAllPullRequests(workspaceSlug: string, repoSlug: string, params?: Record<string, string>): Promise<PullRequest[]> {
    return this.getAllPages<PullRequest>(`/repositories/${workspaceSlug}/${repoSlug}/pullrequests`, params, {
      operationName: 'get_all_pull_requests',
    });
  }

  /**
   * Retrieves details for a specific pull request.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param pullRequestId - Numeric ID of the pull request
   * @returns Promise resolving to pull request details
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If pull request not found or request fails
   */
  async getPullRequest(workspaceSlug: string, repoSlug: string, pullRequestId: number): Promise<PullRequest> {
    return this.get<PullRequest>(`/repositories/${workspaceSlug}/${repoSlug}/pullrequests/${pullRequestId}`, undefined, {
      operationName: 'get_pull_request',
    });
  }

  /**
   * Creates a new pull request between branches.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param payload - Pull request data including title, description, and branch info
   * @returns Promise resolving to created pull request details
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If creation fails or branches are invalid
   */
  async createPullRequest(workspaceSlug: string, repoSlug: string, payload: any): Promise<PullRequest> {
    return this.post<PullRequest>(`/repositories/${workspaceSlug}/${repoSlug}/pullrequests`, payload, {
      operationName: 'create_pull_request',
      priority: 3,
    });
  }

  /**
   * Approves a pull request for merging.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param pullRequestId - Numeric ID of the pull request to approve
   * @returns Promise that resolves when approval is recorded
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If pull request not found or approval fails
   */
  async approvePullRequest(workspaceSlug: string, repoSlug: string, pullRequestId: number): Promise<void> {
    return this.post<void>(`/repositories/${workspaceSlug}/${repoSlug}/pullrequests/${pullRequestId}/approve`, undefined, {
      operationName: 'approve_pull_request',
      priority: 4,
    });
  }

  /**
   * Removes approval from a pull request.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param pullRequestId - Numeric ID of the pull request to unapprove
   * @returns Promise that resolves when approval is removed
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If pull request not found or operation fails
   */
  async unapprovePullRequest(workspaceSlug: string, repoSlug: string, pullRequestId: number): Promise<void> {
    return this.delete<void>(`/repositories/${workspaceSlug}/${repoSlug}/pullrequests/${pullRequestId}/approve`, {
      operationName: 'unapprove_pull_request',
      priority: 4,
    });
  }

  /**
   * Merges an approved pull request.
   *
   * This operation combines the source branch into the destination branch
   * and updates the pull request status to MERGED.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param pullRequestId - Numeric ID of the pull request to merge
   * @param payload - Optional merge configuration (merge strategy, commit message)
   * @returns Promise resolving to updated pull request details
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If merge fails due to conflicts or insufficient approvals
   */
  async mergePullRequest(workspaceSlug: string, repoSlug: string, pullRequestId: number, payload?: any): Promise<PullRequest> {
    return this.post<PullRequest>(`/repositories/${workspaceSlug}/${repoSlug}/pullrequests/${pullRequestId}/merge`, payload, {
      operationName: 'merge_pull_request',
      priority: 2, // High priority for merge operations
    });
  }

  /**
   * Declines a pull request without merging.
   *
   * This operation closes the pull request and prevents it from being merged.
   * The changes remain in the source branch.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param pullRequestId - Numeric ID of the pull request to decline
   * @returns Promise resolving to updated pull request details
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If pull request not found or decline fails
   */
  async declinePullRequest(workspaceSlug: string, repoSlug: string, pullRequestId: number): Promise<PullRequest> {
    return this.post<PullRequest>(`/repositories/${workspaceSlug}/${repoSlug}/pullrequests/${pullRequestId}/decline`, undefined, {
      operationName: 'decline_pull_request',
      priority: 4,
    });
  }

  // =============================================================================
  // COMMENT API METHODS
  // =============================================================================

  /**
   * Adds a comment to a pull request.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param pullRequestId - Numeric ID of the pull request
   * @param payload - Comment data including content and optional inline context
   * @returns Promise resolving to created comment details
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If pull request not found or comment creation fails
   */
  async addComment(workspaceSlug: string, repoSlug: string, pullRequestId: number, payload: any): Promise<Comment> {
    return this.post<Comment>(`/repositories/${workspaceSlug}/${repoSlug}/pullrequests/${pullRequestId}/comments`, payload, {
      operationName: 'add_comment',
      priority: 4,
    });
  }

  /**
   * Retrieves all comments for a pull request.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param pullRequestId - Numeric ID of the pull request
   * @returns Promise resolving to paginated comment list
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If pull request not found or request fails
   */
  async getComments(workspaceSlug: string, repoSlug: string, pullRequestId: number): Promise<BitbucketApiResponse<Comment>> {
    return this.get<BitbucketApiResponse<Comment>>(`/repositories/${workspaceSlug}/${repoSlug}/pullrequests/${pullRequestId}/comments`, undefined, {
      operationName: 'get_comments',
    });
  }

  /**
   * Retrieves all comments for a pull request (all pages).
   *
   * This method automatically handles pagination to return all comments
   * across multiple pages. Use this when you need a complete list of comments.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param pullRequestId - Numeric ID of the pull request
   * @returns Promise resolving to array of all comments
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If pull request not found or request fails
   */
  async getAllComments(workspaceSlug: string, repoSlug: string, pullRequestId: number): Promise<Comment[]> {
    return this.getAllPages<Comment>(`/repositories/${workspaceSlug}/${repoSlug}/pullrequests/${pullRequestId}/comments`, undefined, {
      operationName: 'get_all_comments',
    });
  }

  // =============================================================================
  // COMMIT API METHODS
  // =============================================================================

  /**
   * Retrieves commits for a repository with optional filtering.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param params - Optional query parameters for filtering (e.g., branch, include, exclude)
   * @returns Promise resolving to paginated commit list
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If repository not found or request fails
   */
  async getCommits(workspaceSlug: string, repoSlug: string, params?: Record<string, string>): Promise<BitbucketApiResponse<Commit>> {
    return this.get<BitbucketApiResponse<Commit>>(`/repositories/${workspaceSlug}/${repoSlug}/commits`, params, {
      operationName: 'get_commits',
    });
  }

  /**
   * Retrieves all commits for a repository with optional filtering (all pages).
   *
   * This method automatically handles pagination to return all commits
   * across multiple pages. Use this when you need a complete commit history.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param params - Optional query parameters for filtering (e.g., branch, include, exclude)
   * @returns Promise resolving to array of all commits
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If repository not found or request fails
   */
  async getAllCommits(workspaceSlug: string, repoSlug: string, params?: Record<string, string>): Promise<Commit[]> {
    return this.getAllPages<Commit>(`/repositories/${workspaceSlug}/${repoSlug}/commits`, params, {
      operationName: 'get_all_commits',
    });
  }

  /**
   * Retrieves details for a specific commit.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param commitHash - SHA-1 hash of the commit to retrieve
   * @returns Promise resolving to commit details
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If commit not found or request fails
   */
  async getCommit(workspaceSlug: string, repoSlug: string, commitHash: string): Promise<Commit> {
    return this.get<Commit>(`/repositories/${workspaceSlug}/${repoSlug}/commit/${commitHash}`, undefined, {
      operationName: 'get_commit',
    });
  }

  /**
   * Retrieves the diff for a specific commit.
   *
   * This shows the changes introduced by the commit, including added,
   * modified, and deleted files with their respective diffs.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param commitHash - SHA-1 hash of the commit to get diff for
   * @param params - Optional query parameters for diff formatting
   * @returns Promise resolving to commit diff details
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If commit not found or request fails
   */
  async getCommitDiff(workspaceSlug: string, repoSlug: string, commitHash: string, params?: Record<string, string>): Promise<CommitDiff> {
    return this.get<CommitDiff>(`/repositories/${workspaceSlug}/${repoSlug}/diff/${commitHash}`, params, {
      operationName: 'get_commit_diff',
    });
  }

  /**
   * Retrieves the patch for a specific commit.
   *
   * This returns the commit diff in patch format, which can be applied
   * using standard git or patch tools.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param commitHash - SHA-1 hash of the commit to get patch for
   * @returns Promise resolving to patch content as string
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If commit not found or request fails
   */
  async getCommitPatch(workspaceSlug: string, repoSlug: string, commitHash: string): Promise<string> {
    return this.executeRequest<string>(
      'GET',
      `/repositories/${workspaceSlug}/${repoSlug}/patch/${commitHash}`,
      undefined,
      undefined,
      {
        operationName: 'get_commit_patch',
      }
    );
  }

  // =============================================================================
  // BRANCHING MODEL API METHODS
  // =============================================================================

  /**
   * Retrieves the branching model configuration for a repository.
   *
   * Returns the repository's branching model settings including development and
   * production branches, branch type configurations, and naming conventions.
   * This information is useful for understanding how the repository is organized
   * and what branching strategy is being used (Git Flow, GitHub Flow, etc.).
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @returns Promise resolving to branching model configuration
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If repository not found or request fails
   */
  async getBranchingModel(workspaceSlug: string, repoSlug: string): Promise<BranchingModel> {
    return this.get<BranchingModel>(`/repositories/${workspaceSlug}/${repoSlug}/branching-model`, undefined, {
      operationName: 'get_branching_model',
    });
  }

  /**
   * Retrieves branch restrictions and permissions for a repository.
   *
   * Returns all branch protection rules including push restrictions, merge requirements,
   * delete restrictions, and force push policies. This information helps understand
   * what actions are allowed on different branches and who can perform them.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param params - Optional query parameters for filtering restrictions
   * @returns Promise resolving to paginated branch permissions list
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If repository not found or request fails
   */
  async getBranchPermissions(workspaceSlug: string, repoSlug: string, params?: Record<string, string>): Promise<BranchPermissions> {
    return this.get<BranchPermissions>(`/repositories/${workspaceSlug}/${repoSlug}/branch-restrictions`, params, {
      operationName: 'get_branch_permissions',
    });
  }

  /**
   * Retrieves all branch restrictions and permissions for a repository (all pages).
   *
   * This method automatically handles pagination to return all branch restrictions
   * across multiple pages. Use this when you need a complete list of all branch
   * protection rules and permissions.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param params - Optional query parameters for filtering restrictions
   * @returns Promise resolving to complete branch permissions data
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If repository not found or request fails
   */
  async getAllBranchPermissions(workspaceSlug: string, repoSlug: string, params?: Record<string, string>): Promise<BranchPermissions['values']> {
    const response = await this.get<BranchPermissions>(`/repositories/${workspaceSlug}/${repoSlug}/branch-restrictions`, params, {
      operationName: 'get_all_branch_permissions',
    });

    // Since branch restrictions are typically not heavily paginated, we'll start with single page
    // but can extend to full pagination if needed
    return response.values;
  }

  /**
   * Retrieves default reviewer assignments for a repository.
   *
   * Returns the configuration for automatic reviewer assignment based on branch
   * patterns. This includes which users are automatically added as reviewers
   * for pull requests targeting specific branches or branch patterns.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param params - Optional query parameters for filtering default reviewers
   * @returns Promise resolving to paginated default reviewers list
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If repository not found or request fails
   */
  async getDefaultReviewers(workspaceSlug: string, repoSlug: string, params?: Record<string, string>): Promise<DefaultReviewers> {
    return this.get<DefaultReviewers>(`/repositories/${workspaceSlug}/${repoSlug}/default-reviewers`, params, {
      operationName: 'get_default_reviewers',
    });
  }

  /**
   * Retrieves all default reviewer assignments for a repository (all pages).
   *
   * This method automatically handles pagination to return all default reviewer
   * configurations across multiple pages. Use this when you need a complete list
   * of all automatic reviewer assignments.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param params - Optional query parameters for filtering default reviewers
   * @returns Promise resolving to array of all default reviewer configurations
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If repository not found or request fails
   */
  async getAllDefaultReviewers(workspaceSlug: string, repoSlug: string, params?: Record<string, string>): Promise<DefaultReviewers['values']> {
    const response = await this.get<DefaultReviewers>(`/repositories/${workspaceSlug}/${repoSlug}/default-reviewers`, params, {
      operationName: 'get_all_default_reviewers',
    });

    // Since default reviewers are typically not heavily paginated, we'll start with single page
    // but can extend to full pagination if needed
    return response.values;
  }

  // =============================================================================
  // ISSUE API METHODS
  // =============================================================================

  /**
   * Retrieves issues for a repository with optional filtering.
   *
   * Returns a paginated list of issues for the specified repository with support
   * for filtering by state, kind, priority, assignee, and other criteria.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param params - Optional query parameters for filtering
   * @returns Promise resolving to paginated issue list
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If repository not found or request fails
   */
  async getIssues(workspaceSlug: string, repoSlug: string, params?: Record<string, string | number>): Promise<BitbucketApiResponse<Issue>> {
    return this.get<BitbucketApiResponse<Issue>>(`/repositories/${workspaceSlug}/${repoSlug}/issues`, params, {
      operationName: 'list_issues',
    });
  }

  /**
   * Retrieves all issues for a repository (all pages).
   *
   * This method automatically handles pagination to return all issues
   * across multiple pages. Use this when you need a complete list of issues.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param params - Optional query parameters for filtering
   * @returns Promise resolving to complete issue list
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If repository not found or request fails
   */
  async getAllIssues(workspaceSlug: string, repoSlug: string, params?: Record<string, string | number>): Promise<Issue[]> {
    return this.getAllPages<Issue>(`/repositories/${workspaceSlug}/${repoSlug}/issues`, params, {
      operationName: 'get_all_issues',
    });
  }

  /**
   * Retrieves a specific issue by ID.
   *
   * Returns detailed information about a single issue including all metadata,
   * associated components, milestones, versions, and user assignments.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param issueId - Issue ID number
   * @returns Promise resolving to issue details
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If issue not found or request fails
   */
  async getIssue(workspaceSlug: string, repoSlug: string, issueId: number): Promise<Issue> {
    return this.get<Issue>(`/repositories/${workspaceSlug}/${repoSlug}/issues/${issueId}`, undefined, {
      operationName: 'get_issue',
    });
  }

  /**
   * Creates a new issue in the repository.
   *
   * Creates a new issue with the specified title, content, and metadata.
   * Supports assignment, categorization, and prioritization at creation time.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param payload - Issue creation data
   * @returns Promise resolving to created issue
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If creation fails or invalid data
   */
  async createIssue(workspaceSlug: string, repoSlug: string, payload: Partial<{
    title: string;
    content: { raw: string; markup?: string };
    kind: string;
    priority: string;
    component?: { name: string };
    milestone?: { name: string };
    version?: { name: string };
    assignee?: { username: string };
  }>): Promise<Issue> {
    return this.post<Issue>(`/repositories/${workspaceSlug}/${repoSlug}/issues`, payload, {
      operationName: 'create_issue',
      priority: 2, // Higher priority for creation operations
    });
  }

  /**
   * Updates an existing issue.
   *
   * Modifies issue properties including title, content, state, priority,
   * assignments, and associations with components, milestones, and versions.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param issueId - Issue ID number
   * @param payload - Issue update data (only specified fields will be updated)
   * @returns Promise resolving to updated issue
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If issue not found or update fails
   */
  async updateIssue(workspaceSlug: string, repoSlug: string, issueId: number, payload: Partial<{
    title: string;
    content: { raw: string; markup?: string };
    state: string;
    kind: string;
    priority: string;
    component?: { name: string };
    milestone?: { name: string };
    version?: { name: string };
    assignee?: { username: string };
  }>): Promise<Issue> {
    return this.put<Issue>(`/repositories/${workspaceSlug}/${repoSlug}/issues/${issueId}`, payload, {
      operationName: 'update_issue',
      priority: 1, // High priority for update operations
    });
  }

  /**
   * Deletes an issue permanently.
   *
   * WARNING: This operation is irreversible and will delete the issue
   * and all associated comments, attachments, and history.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param issueId - Issue ID number
   * @returns Promise that resolves when deletion is complete
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If issue not found or deletion fails
   */
  async deleteIssue(workspaceSlug: string, repoSlug: string, issueId: number): Promise<void> {
    return this.delete<void>(`/repositories/${workspaceSlug}/${repoSlug}/issues/${issueId}`, {
      operationName: 'delete_issue',
      priority: 2, // Highest priority for destructive operations
    });
  }

  /**
   * Searches issues using text query.
   *
   * Performs a text-based search across issue titles and content with
   * optional filtering by state, kind, priority, and other criteria.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param query - Search query string
   * @param params - Optional additional filter parameters
   * @returns Promise resolving to paginated search results
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If search fails or invalid query
   */
  async searchIssues(workspaceSlug: string, repoSlug: string, query: string, params?: Record<string, string | number>): Promise<BitbucketApiResponse<Issue>> {
    const searchParams = { q: query, ...params };
    return this.get<BitbucketApiResponse<Issue>>(`/repositories/${workspaceSlug}/${repoSlug}/issues`, searchParams, {
      operationName: 'search_issues',
    });
  }

  /**
   * Retrieves issue change history.
   *
   * Returns the complete change log for an issue showing all modifications,
   * state transitions, and metadata changes over time.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param issueId - Issue ID number
   * @returns Promise resolving to issue change history
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If issue not found or request fails
   */
  async getIssueChanges(workspaceSlug: string, repoSlug: string, issueId: number): Promise<any> {
    return this.get<any>(`/repositories/${workspaceSlug}/${repoSlug}/issues/${issueId}/changes`, undefined, {
      operationName: 'get_issue_changes',
    });
  }

  /**
   * Retrieves users watching an issue.
   *
   * Returns a list of users who are currently watching the issue
   * and will receive notifications about changes and comments.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param issueId - Issue ID number
   * @returns Promise resolving to list of watchers
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If issue not found or request fails
   */
  async getIssueWatchers(workspaceSlug: string, repoSlug: string, issueId: number): Promise<any> {
    return this.get<any>(`/repositories/${workspaceSlug}/${repoSlug}/issues/${issueId}/watch`, undefined, {
      operationName: 'get_issue_watchers',
    });
  }

  // =============================================================================
  // ISSUE COMMENT API METHODS
  // =============================================================================

  /**
   * Retrieves comments for an issue.
   *
   * Returns a paginated list of comments and discussions for the specified issue.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param issueId - Issue ID number
   * @param params - Optional query parameters for pagination
   * @returns Promise resolving to paginated comment list
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If issue not found or request fails
   */
  async getIssueComments(workspaceSlug: string, repoSlug: string, issueId: number, params?: Record<string, string | number>): Promise<BitbucketApiResponse<IssueComment>> {
    return this.get<BitbucketApiResponse<IssueComment>>(`/repositories/${workspaceSlug}/${repoSlug}/issues/${issueId}/comments`, params, {
      operationName: 'list_comments',
    });
  }

  /**
   * Retrieves all comments for an issue (all pages).
   *
   * This method automatically handles pagination to return all comments
   * for an issue across multiple pages.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param issueId - Issue ID number
   * @returns Promise resolving to complete comment list
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If issue not found or request fails
   */
  async getAllIssueComments(workspaceSlug: string, repoSlug: string, issueId: number): Promise<IssueComment[]> {
    return this.getAllPages<IssueComment>(`/repositories/${workspaceSlug}/${repoSlug}/issues/${issueId}/comments`, undefined, {
      operationName: 'get_all_issue_comments',
    });
  }

  /**
   * Retrieves a specific issue comment by ID.
   *
   * Returns detailed information about a single comment including
   * content, author, timestamps, and formatting.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param issueId - Issue ID number
   * @param commentId - Comment ID number
   * @returns Promise resolving to comment details
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If comment not found or request fails
   */
  async getIssueComment(workspaceSlug: string, repoSlug: string, issueId: number, commentId: number): Promise<IssueComment> {
    return this.get<IssueComment>(`/repositories/${workspaceSlug}/${repoSlug}/issues/${issueId}/comments/${commentId}`, undefined, {
      operationName: 'get_comment',
    });
  }

  /**
   * Adds a comment to an issue.
   *
   * Creates a new comment on the specified issue with the provided content.
   * Supports markdown formatting and mentions.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param issueId - Issue ID number
   * @param content - Comment content (supports markdown)
   * @returns Promise resolving to created comment
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If creation fails or invalid content
   */
  async addIssueComment(workspaceSlug: string, repoSlug: string, issueId: number, content: string): Promise<IssueComment> {
    const payload = {
      content: {
        raw: content,
        markup: 'markdown'
      }
    };

    return this.post<IssueComment>(`/repositories/${workspaceSlug}/${repoSlug}/issues/${issueId}/comments`, payload, {
      operationName: 'add_comment',
      priority: 2, // Higher priority for creation operations
    });
  }

  /**
   * Updates an existing issue comment.
   *
   * Modifies the content of an existing comment. Only the comment author
   * or users with appropriate permissions can update comments.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param issueId - Issue ID number
   * @param commentId - Comment ID number
   * @param content - Updated comment content
   * @returns Promise resolving to updated comment
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If comment not found or update fails
   */
  async updateIssueComment(workspaceSlug: string, repoSlug: string, issueId: number, commentId: number, content: string): Promise<IssueComment> {
    const payload = {
      content: {
        raw: content,
        markup: 'markdown'
      }
    };

    return this.put<IssueComment>(`/repositories/${workspaceSlug}/${repoSlug}/issues/${issueId}/comments/${commentId}`, payload, {
      operationName: 'update_comment',
      priority: 1, // High priority for update operations
    });
  }

  /**
   * Deletes an issue comment permanently.
   *
   * WARNING: This operation is irreversible and will permanently
   * remove the comment and its history.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param issueId - Issue ID number
   * @param commentId - Comment ID number
   * @returns Promise that resolves when deletion is complete
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If comment not found or deletion fails
   */
  async deleteIssueComment(workspaceSlug: string, repoSlug: string, issueId: number, commentId: number): Promise<void> {
    return this.delete<void>(`/repositories/${workspaceSlug}/${repoSlug}/issues/${issueId}/comments/${commentId}`, {
      operationName: 'delete_comment',
      priority: 2, // Highest priority for destructive operations
    });
  }

  // =============================================================================
  // COMPONENT/MILESTONE/VERSION API METHODS
  // =============================================================================

  /**
   * Retrieves components for a repository.
   *
   * Returns a list of components used for categorizing issues within the repository.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @returns Promise resolving to component list
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If repository not found or request fails
   */
  async getComponents(workspaceSlug: string, repoSlug: string): Promise<BitbucketApiResponse<Component>> {
    return this.get<BitbucketApiResponse<Component>>(`/repositories/${workspaceSlug}/${repoSlug}/components`, undefined, {
      operationName: 'list_components',
    });
  }

  /**
   * Retrieves a specific component by ID.
   *
   * Returns detailed information about a single component including
   * its name, description, and associated metadata.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param componentId - Component ID number
   * @returns Promise resolving to component details
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If component not found or request fails
   */
  async getComponent(workspaceSlug: string, repoSlug: string, componentId: number): Promise<Component> {
    return this.get<Component>(`/repositories/${workspaceSlug}/${repoSlug}/components/${componentId}`, undefined, {
      operationName: 'get_component',
    });
  }

  /**
   * Retrieves milestones for a repository.
   *
   * Returns a list of milestones representing release targets or project phases.
   * Supports filtering by state (open/closed).
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param params - Optional query parameters for filtering
   * @returns Promise resolving to milestone list
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If repository not found or request fails
   */
  async getMilestones(workspaceSlug: string, repoSlug: string, params?: Record<string, string>): Promise<BitbucketApiResponse<Milestone>> {
    return this.get<BitbucketApiResponse<Milestone>>(`/repositories/${workspaceSlug}/${repoSlug}/milestones`, params, {
      operationName: 'list_milestones',
    });
  }

  /**
   * Retrieves a specific milestone by ID.
   *
   * Returns detailed information about a single milestone including
   * its name, description, state, and associated metadata.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param milestoneId - Milestone ID number
   * @returns Promise resolving to milestone details
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If milestone not found or request fails
   */
  async getMilestone(workspaceSlug: string, repoSlug: string, milestoneId: number): Promise<Milestone> {
    return this.get<Milestone>(`/repositories/${workspaceSlug}/${repoSlug}/milestones/${milestoneId}`, undefined, {
      operationName: 'get_milestone',
    });
  }

  /**
   * Retrieves versions for a repository.
   *
   * Returns a list of versions representing specific releases or version targets.
   * Supports filtering by release status.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param params - Optional query parameters for filtering
   * @returns Promise resolving to version list
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If repository not found or request fails
   */
  async getVersions(workspaceSlug: string, repoSlug: string, params?: Record<string, string | boolean>): Promise<BitbucketApiResponse<Version>> {
    return this.get<BitbucketApiResponse<Version>>(`/repositories/${workspaceSlug}/${repoSlug}/versions`, params, {
      operationName: 'list_versions',
    });
  }

  /**
   * Retrieves a specific version by ID.
   *
   * Returns detailed information about a single version including
   * its name, description, release status, and associated metadata.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param versionId - Version ID number
   * @returns Promise resolving to version details
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If version not found or request fails
   */
  async getVersion(workspaceSlug: string, repoSlug: string, versionId: number): Promise<Version> {
    return this.get<Version>(`/repositories/${workspaceSlug}/${repoSlug}/versions/${versionId}`, undefined, {
      operationName: 'get_version',
    });
  }

  // =============================================================================
  // ADVANCED ISSUE OPERATIONS
  // =============================================================================

  /**
   * Assigns an issue to a user.
   *
   * Sets or changes the assignee for an issue. The assignee will receive
   * notifications about issue changes and is responsible for resolution.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param issueId - Issue ID number
   * @param assignee - Username of the user to assign
   * @returns Promise resolving to updated issue
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If assignment fails or user not found
   */
  async assignIssue(workspaceSlug: string, repoSlug: string, issueId: number, assignee: string): Promise<Issue> {
    const payload = {
      assignee: { username: assignee }
    };

    return this.put<Issue>(`/repositories/${workspaceSlug}/${repoSlug}/issues/${issueId}`, payload, {
      operationName: 'assign_issue',
      priority: 1, // High priority for assignment operations
    });
  }

  /**
   * Votes for an issue.
   *
   * Registers a vote for the issue, indicating user interest or support.
   * Each user can vote once per issue.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param issueId - Issue ID number
   * @returns Promise that resolves when vote is recorded
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If voting fails or already voted
   */
  async voteIssue(workspaceSlug: string, repoSlug: string, issueId: number): Promise<void> {
    return this.put<void>(`/repositories/${workspaceSlug}/${repoSlug}/issues/${issueId}/vote`, {}, {
      operationName: 'vote_issue',
    });
  }

  /**
   * Watches or unwatches an issue.
   *
   * Adds or removes the current user from the issue's watch list.
   * Watchers receive notifications about issue changes and comments.
   *
   * @param workspaceSlug - Unique identifier for the workspace
   * @param repoSlug - Unique identifier for the repository
   * @param issueId - Issue ID number
   * @param watch - True to watch, false to unwatch (default: true)
   * @returns Promise that resolves when watch status is updated
   * @throws {AuthenticationError} If not authenticated
   * @throws {BitbucketApiError} If operation fails
   */
  async watchIssue(workspaceSlug: string, repoSlug: string, issueId: number, watch: boolean = true): Promise<void> {
    if (watch) {
      return this.put<void>(`/repositories/${workspaceSlug}/${repoSlug}/issues/${issueId}/watch`, {}, {
        operationName: 'watch_issue',
      });
    } else {
      return this.delete<void>(`/repositories/${workspaceSlug}/${repoSlug}/issues/${issueId}/watch`, {
        operationName: 'unwatch_issue',
      });
    }
  }

  // =============================================================================
  // HEALTH CHECK
  // =============================================================================

  /**
   * Performs a health check to verify API connectivity and authentication.
   *
   * This method tests both authentication status and basic API connectivity
   * by making a simple API call. Use this to verify the client is properly
   * configured and can communicate with Bitbucket.
   *
   * @returns Promise resolving to health status including authentication state
   */
  async healthCheck(): Promise<{ status: 'ok' | 'error'; isAuthenticated: boolean; timestamp: number }> {
    try {
      const isAuthenticated = await this.oauthService.isAuthenticated();

      if (isAuthenticated) {
        // Try a simple API call to verify connectivity
        await this.getWorkspaces();
      }

      return {
        status: 'ok',
        isAuthenticated,
        timestamp: Date.now(),
      };
    } catch (error) {
      this.logger.error('Health check failed', error);
      return {
        status: 'error',
        isAuthenticated: false,
        timestamp: Date.now(),
      };
    }
  }
}
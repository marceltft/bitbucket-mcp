import axios, { AxiosInstance, AxiosResponse, AxiosError, AxiosRequestConfig } from 'axios';
import { PullRequest, Comment, BitbucketApiResponse, Workspace, Repository, Branch, AuthenticationError } from './types.js';
import { BitbucketOAuthService } from './oauth-service.js';
import { getLogger } from './logger.js';
import { getErrorHandler } from './error-handler.js';
import { getRateLimiter } from './rate-limiter.js';

export interface RequestContext {
  method: string;
  endpoint: string;
  operationName: string;
  priority?: number;
}

export class BitbucketClient {
  private client: AxiosInstance;
  private oauthService: BitbucketOAuthService;
  private logger = getLogger();
  private errorHandler = getErrorHandler();
  private rateLimiter = getRateLimiter();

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

  // Generic API methods with enhanced error handling and rate limiting
  async get<T>(endpoint: string, params?: Record<string, any>, context?: Partial<RequestContext>): Promise<T> {
    return this.executeRequest<T>('GET', endpoint, undefined, params, context);
  }

  async post<T>(endpoint: string, data?: any, context?: Partial<RequestContext>): Promise<T> {
    return this.executeRequest<T>('POST', endpoint, data, undefined, context);
  }

  async put<T>(endpoint: string, data?: any, context?: Partial<RequestContext>): Promise<T> {
    return this.executeRequest<T>('PUT', endpoint, data, undefined, context);
  }

  async delete<T>(endpoint: string, context?: Partial<RequestContext>): Promise<T> {
    return this.executeRequest<T>('DELETE', endpoint, undefined, undefined, context);
  }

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

  private extractRetryAfter(headers: any): number | undefined {
    const retryAfter = headers['retry-after'] || headers['x-ratelimit-reset'];
    if (retryAfter) {
      const seconds = parseInt(retryAfter, 10);
      return isNaN(seconds) ? undefined : seconds * 1000; // Convert to milliseconds
    }
    return undefined;
  }

  // Workspace API methods
  async getWorkspaces(): Promise<BitbucketApiResponse<Workspace>> {
    return this.get<BitbucketApiResponse<Workspace>>('/workspaces', undefined, {
      operationName: 'get_workspaces',
    });
  }

  async getWorkspace(workspaceSlug: string): Promise<Workspace> {
    return this.get<Workspace>(`/workspaces/${workspaceSlug}`, undefined, {
      operationName: 'get_workspace',
    });
  }

  // Repository API methods
  async getRepositories(workspaceSlug: string): Promise<BitbucketApiResponse<Repository>> {
    return this.get<BitbucketApiResponse<Repository>>(`/repositories/${workspaceSlug}`, undefined, {
      operationName: 'get_repositories',
    });
  }

  async getRepository(workspaceSlug: string, repoSlug: string): Promise<Repository> {
    return this.get<Repository>(`/repositories/${workspaceSlug}/${repoSlug}`, undefined, {
      operationName: 'get_repository',
    });
  }

  async createRepository(workspaceSlug: string, name: string, payload: any): Promise<Repository> {
    return this.post<Repository>(`/repositories/${workspaceSlug}/${name}`, payload, {
      operationName: 'create_repository',
      priority: 3, // Higher priority for creation operations
    });
  }

  async deleteRepository(workspaceSlug: string, repoSlug: string): Promise<void> {
    return this.delete<void>(`/repositories/${workspaceSlug}/${repoSlug}`, {
      operationName: 'delete_repository',
      priority: 2, // Highest priority for destructive operations
    });
  }

  // Branch API methods
  async getBranches(workspaceSlug: string, repoSlug: string): Promise<BitbucketApiResponse<Branch>> {
    return this.get<BitbucketApiResponse<Branch>>(`/repositories/${workspaceSlug}/${repoSlug}/refs/branches`, undefined, {
      operationName: 'get_branches',
    });
  }

  async getBranch(workspaceSlug: string, repoSlug: string, branchName: string): Promise<Branch> {
    return this.get<Branch>(`/repositories/${workspaceSlug}/${repoSlug}/refs/branches/${encodeURIComponent(branchName)}`, undefined, {
      operationName: 'get_branch',
    });
  }

  async createBranch(workspaceSlug: string, repoSlug: string, payload: any): Promise<Branch> {
    return this.post<Branch>(`/repositories/${workspaceSlug}/${repoSlug}/refs/branches`, payload, {
      operationName: 'create_branch',
      priority: 3,
    });
  }

  async deleteBranch(workspaceSlug: string, repoSlug: string, branchName: string): Promise<void> {
    return this.delete<void>(`/repositories/${workspaceSlug}/${repoSlug}/refs/branches/${encodeURIComponent(branchName)}`, {
      operationName: 'delete_branch',
      priority: 2,
    });
  }

  // Pull Request API methods
  async getPullRequests(workspaceSlug: string, repoSlug: string, params?: Record<string, string>): Promise<BitbucketApiResponse<PullRequest>> {
    return this.get<BitbucketApiResponse<PullRequest>>(`/repositories/${workspaceSlug}/${repoSlug}/pullrequests`, params, {
      operationName: 'get_pull_requests',
    });
  }

  async getPullRequest(workspaceSlug: string, repoSlug: string, pullRequestId: number): Promise<PullRequest> {
    return this.get<PullRequest>(`/repositories/${workspaceSlug}/${repoSlug}/pullrequests/${pullRequestId}`, undefined, {
      operationName: 'get_pull_request',
    });
  }

  async createPullRequest(workspaceSlug: string, repoSlug: string, payload: any): Promise<PullRequest> {
    return this.post<PullRequest>(`/repositories/${workspaceSlug}/${repoSlug}/pullrequests`, payload, {
      operationName: 'create_pull_request',
      priority: 3,
    });
  }

  async approvePullRequest(workspaceSlug: string, repoSlug: string, pullRequestId: number): Promise<void> {
    return this.post<void>(`/repositories/${workspaceSlug}/${repoSlug}/pullrequests/${pullRequestId}/approve`, undefined, {
      operationName: 'approve_pull_request',
      priority: 4,
    });
  }

  async unapprovePullRequest(workspaceSlug: string, repoSlug: string, pullRequestId: number): Promise<void> {
    return this.delete<void>(`/repositories/${workspaceSlug}/${repoSlug}/pullrequests/${pullRequestId}/approve`, {
      operationName: 'unapprove_pull_request',
      priority: 4,
    });
  }

  async mergePullRequest(workspaceSlug: string, repoSlug: string, pullRequestId: number, payload?: any): Promise<PullRequest> {
    return this.post<PullRequest>(`/repositories/${workspaceSlug}/${repoSlug}/pullrequests/${pullRequestId}/merge`, payload, {
      operationName: 'merge_pull_request',
      priority: 2, // High priority for merge operations
    });
  }

  async declinePullRequest(workspaceSlug: string, repoSlug: string, pullRequestId: number): Promise<PullRequest> {
    return this.post<PullRequest>(`/repositories/${workspaceSlug}/${repoSlug}/pullrequests/${pullRequestId}/decline`, undefined, {
      operationName: 'decline_pull_request',
      priority: 4,
    });
  }

  // Comment API methods
  async addComment(workspaceSlug: string, repoSlug: string, pullRequestId: number, payload: any): Promise<Comment> {
    return this.post<Comment>(`/repositories/${workspaceSlug}/${repoSlug}/pullrequests/${pullRequestId}/comments`, payload, {
      operationName: 'add_comment',
      priority: 4,
    });
  }

  async getComments(workspaceSlug: string, repoSlug: string, pullRequestId: number): Promise<BitbucketApiResponse<Comment>> {
    return this.get<BitbucketApiResponse<Comment>>(`/repositories/${workspaceSlug}/${repoSlug}/pullrequests/${pullRequestId}/comments`, undefined, {
      operationName: 'get_comments',
    });
  }

  // Health check method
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
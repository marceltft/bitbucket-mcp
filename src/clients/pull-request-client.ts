/**
 * @fileoverview Pull request-specific HTTP client for Bitbucket API operations.
 */

import { BaseClient, BitbucketApiResponse } from './base-client.js';
import { PullRequest, Comment } from '../types/pull-request/index.js';

export class PullRequestClient extends BaseClient {
  async getPullRequests(workspaceSlug: string, repoSlug: string, params?: Record<string, string>): Promise<BitbucketApiResponse<PullRequest>> {
    return this.get<BitbucketApiResponse<PullRequest>>(`/repositories/${workspaceSlug}/${repoSlug}/pullrequests`, params, {
      operationName: 'get_pull_requests',
    });
  }

  async getAllPullRequests(workspaceSlug: string, repoSlug: string, params?: Record<string, string>): Promise<PullRequest[]> {
    return this.getAllPages<PullRequest>(`/repositories/${workspaceSlug}/${repoSlug}/pullrequests`, params, {
      operationName: 'get_all_pull_requests',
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
      priority: 2,
    });
  }

  async declinePullRequest(workspaceSlug: string, repoSlug: string, pullRequestId: number): Promise<PullRequest> {
    return this.post<PullRequest>(`/repositories/${workspaceSlug}/${repoSlug}/pullrequests/${pullRequestId}/decline`, undefined, {
      operationName: 'decline_pull_request',
      priority: 4,
    });
  }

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

  async getAllComments(workspaceSlug: string, repoSlug: string, pullRequestId: number): Promise<Comment[]> {
    return this.getAllPages<Comment>(`/repositories/${workspaceSlug}/${repoSlug}/pullrequests/${pullRequestId}/comments`, undefined, {
      operationName: 'get_all_comments',
    });
  }
}
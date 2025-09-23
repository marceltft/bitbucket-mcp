/**
 * @fileoverview Issue-specific HTTP client for Bitbucket API operations.
 */

import { BaseClient, BitbucketApiResponse } from './base-client.js';
import { Issue, IssueComment, Component, Milestone, Version } from '../types/issue/index.js';

export class IssueClient extends BaseClient {
  // Issue operations
  async getIssues(workspaceSlug: string, repoSlug: string, params?: Record<string, string | number>): Promise<BitbucketApiResponse<Issue>> {
    return this.get<BitbucketApiResponse<Issue>>(`/repositories/${workspaceSlug}/${repoSlug}/issues`, params, {
      operationName: 'list_issues',
    });
  }

  async getAllIssues(workspaceSlug: string, repoSlug: string, params?: Record<string, string | number>): Promise<Issue[]> {
    return this.getAllPages<Issue>(`/repositories/${workspaceSlug}/${repoSlug}/issues`, params, {
      operationName: 'get_all_issues',
    });
  }

  async getIssue(workspaceSlug: string, repoSlug: string, issueId: number): Promise<Issue> {
    return this.get<Issue>(`/repositories/${workspaceSlug}/${repoSlug}/issues/${issueId}`, undefined, {
      operationName: 'get_issue',
    });
  }

  async createIssue(workspaceSlug: string, repoSlug: string, payload: any): Promise<Issue> {
    return this.post<Issue>(`/repositories/${workspaceSlug}/${repoSlug}/issues`, payload, {
      operationName: 'create_issue',
      priority: 2,
    });
  }

  async updateIssue(workspaceSlug: string, repoSlug: string, issueId: number, payload: any): Promise<Issue> {
    return this.put<Issue>(`/repositories/${workspaceSlug}/${repoSlug}/issues/${issueId}`, payload, {
      operationName: 'update_issue',
      priority: 1,
    });
  }

  async deleteIssue(workspaceSlug: string, repoSlug: string, issueId: number): Promise<void> {
    return this.delete<void>(`/repositories/${workspaceSlug}/${repoSlug}/issues/${issueId}`, {
      operationName: 'delete_issue',
      priority: 2,
    });
  }

  // Issue comments
  async getIssueComments(workspaceSlug: string, repoSlug: string, issueId: number, params?: Record<string, string | number>): Promise<BitbucketApiResponse<IssueComment>> {
    return this.get<BitbucketApiResponse<IssueComment>>(`/repositories/${workspaceSlug}/${repoSlug}/issues/${issueId}/comments`, params, {
      operationName: 'list_comments',
    });
  }

  async addIssueComment(workspaceSlug: string, repoSlug: string, issueId: number, content: string): Promise<IssueComment> {
    const payload = {
      content: {
        raw: content,
        markup: 'markdown'
      }
    };

    return this.post<IssueComment>(`/repositories/${workspaceSlug}/${repoSlug}/issues/${issueId}/comments`, payload, {
      operationName: 'add_comment',
      priority: 2,
    });
  }

  // Components, milestones, versions
  async getComponents(workspaceSlug: string, repoSlug: string): Promise<BitbucketApiResponse<Component>> {
    return this.get<BitbucketApiResponse<Component>>(`/repositories/${workspaceSlug}/${repoSlug}/components`, undefined, {
      operationName: 'list_components',
    });
  }

  async getMilestones(workspaceSlug: string, repoSlug: string, params?: Record<string, string>): Promise<BitbucketApiResponse<Milestone>> {
    return this.get<BitbucketApiResponse<Milestone>>(`/repositories/${workspaceSlug}/${repoSlug}/milestones`, params, {
      operationName: 'list_milestones',
    });
  }

  async getVersions(workspaceSlug: string, repoSlug: string, params?: Record<string, string | boolean>): Promise<BitbucketApiResponse<Version>> {
    return this.get<BitbucketApiResponse<Version>>(`/repositories/${workspaceSlug}/${repoSlug}/versions`, params, {
      operationName: 'list_versions',
    });
  }

  // Advanced operations
  async assignIssue(workspaceSlug: string, repoSlug: string, issueId: number, assignee: string): Promise<Issue> {
    const payload = {
      assignee: { username: assignee }
    };

    return this.put<Issue>(`/repositories/${workspaceSlug}/${repoSlug}/issues/${issueId}`, payload, {
      operationName: 'assign_issue',
      priority: 1,
    });
  }

  async voteIssue(workspaceSlug: string, repoSlug: string, issueId: number): Promise<void> {
    return this.put<void>(`/repositories/${workspaceSlug}/${repoSlug}/issues/${issueId}/vote`, {}, {
      operationName: 'vote_issue',
    });
  }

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
}
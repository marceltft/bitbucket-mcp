/**
 * @fileoverview Commit-specific HTTP client for Bitbucket API operations.
 */

import { BaseClient, BitbucketApiResponse } from './base-client.js';
import { Commit, CommitDiff } from '../types/commit/index.js';

export class CommitClient extends BaseClient {
  async getCommits(workspaceSlug: string, repoSlug: string, params?: Record<string, string>): Promise<BitbucketApiResponse<Commit>> {
    return this.get<BitbucketApiResponse<Commit>>(`/repositories/${workspaceSlug}/${repoSlug}/commits`, params, {
      operationName: 'get_commits',
    });
  }

  async getAllCommits(workspaceSlug: string, repoSlug: string, params?: Record<string, string>): Promise<Commit[]> {
    return this.getAllPages<Commit>(`/repositories/${workspaceSlug}/${repoSlug}/commits`, params, {
      operationName: 'get_all_commits',
    });
  }

  async getCommit(workspaceSlug: string, repoSlug: string, commitHash: string): Promise<Commit> {
    return this.get<Commit>(`/repositories/${workspaceSlug}/${repoSlug}/commit/${commitHash}`, undefined, {
      operationName: 'get_commit',
    });
  }

  async getCommitDiff(workspaceSlug: string, repoSlug: string, commitHash: string, params?: Record<string, string>): Promise<CommitDiff> {
    return this.get<CommitDiff>(`/repositories/${workspaceSlug}/${repoSlug}/diff/${commitHash}`, params, {
      operationName: 'get_commit_diff',
    });
  }

  async getCommitPatch(workspaceSlug: string, repoSlug: string, commitHash: string): Promise<string> {
    return this.get<string>(`/repositories/${workspaceSlug}/${repoSlug}/patch/${commitHash}`, undefined, {
      operationName: 'get_commit_patch',
    });
  }
}
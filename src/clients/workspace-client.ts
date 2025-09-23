/**
 * @fileoverview Workspace-specific HTTP client for Bitbucket API operations.
 *
 * This module provides workspace-related functionality including:
 * - Listing all accessible workspaces
 * - Getting detailed workspace information
 * - Workspace discovery and inspection
 *
 * @author Bitbucket MCP Team
 */

import { BaseClient, BitbucketApiResponse } from './base-client.js';
import { Workspace } from '../types/workspace/index.js';

/**
 * HTTP client for Bitbucket workspace operations.
 *
 * Provides methods for workspace discovery and inspection. Workspaces are
 * the top-level organizational units in Bitbucket that contain repositories,
 * teams, and settings.
 */
export class WorkspaceClient extends BaseClient {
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
}
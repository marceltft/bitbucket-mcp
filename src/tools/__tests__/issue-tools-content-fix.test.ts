/**
 * @fileoverview Unit tests for Issue Tools content field fix (Issue #7).
 *
 * Tests that the manage_issues tool correctly formats content/description
 * as an object with 'raw' and 'markup' properties when sent to Bitbucket API.
 *
 * Regression tests ensure backward compatibility with title-only issues.
 */

import { ManageIssuesTool } from '../issue-tools.js';
import { BitbucketClient } from '../../clients/index.js';

describe('ManageIssuesTool - Content Field Fix (Issue #7)', () => {
  let tool: ManageIssuesTool;
  let mockClient: any;

  beforeEach(() => {
    // Create a minimal mock BitbucketClient
    mockClient = {
      createIssue: jest.fn(),
      updateIssue: jest.fn(),
      getIssues: jest.fn(),
      getIssue: jest.fn(),
      deleteIssue: jest.fn(),
      searchIssues: jest.fn(),
      getIssueChanges: jest.fn(),
      getIssueWatchers: jest.fn(),
      getIssueComments: jest.fn(),
      getIssueComment: jest.fn(),
      addIssueComment: jest.fn(),
      updateIssueComment: jest.fn(),
      deleteIssueComment: jest.fn(),
      getComponents: jest.fn(),
      getComponent: jest.fn(),
      getMilestones: jest.fn(),
      getMilestone: jest.fn(),
      getVersions: jest.fn(),
      getVersion: jest.fn()
    } as any;

    tool = new ManageIssuesTool(mockClient);
  });

  describe('Create Issue - Content Field Formatting', () => {
    it('should format content as object with raw and markup when provided', async () => {
      // Setup
      const args = {
        action: 'create',
        workspaceSlug: 'gohcl',
        repoSlug: 'bitbucket-mcp',
        title: 'Test Issue',
        content: 'This is a test description',
        kind: 'bug',
        priority: 'major'
      };

      // Mock the createIssue method to capture the payload
      let capturedPayload: any;
      mockClient.createIssue = jest.fn(async (workspace, repo, payload) => {
        capturedPayload = payload;
        return {
          id: 1,
          title: payload.title,
          content: payload.content,
          kind: payload.kind,
          priority: payload.priority,
          created_on: new Date().toISOString(),
          updated_on: new Date().toISOString(),
          state: 'new'
        };
      });

      // Execute
      const response = await tool.execute(args);

      // Assert
      expect(response.isError).toBe(false);
      expect(capturedPayload).toBeDefined();
      expect(capturedPayload.content).toBeDefined();
      expect(typeof capturedPayload.content).toBe('object');
      expect(capturedPayload.content.raw).toBe('This is a test description');
      expect(capturedPayload.content.markup).toBe('markdown');
    });

    it('should not include content in payload when not provided', async () => {
      // Setup
      const args = {
        action: 'create',
        workspaceSlug: 'gohcl',
        repoSlug: 'bitbucket-mcp',
        title: 'Title Only Issue'
      };

      // Mock the createIssue method
      let capturedPayload: any;
      mockClient.createIssue = jest.fn(async (workspace, repo, payload) => {
        capturedPayload = payload;
        return {
          id: 2,
          title: payload.title,
          created_on: new Date().toISOString(),
          updated_on: new Date().toISOString(),
          state: 'new'
        };
      });

      // Execute
      const response = await tool.execute(args);

      // Assert
      expect(response.isError).toBe(false);
      expect(capturedPayload).toBeDefined();
      expect(capturedPayload.content).toBeUndefined();
      expect(capturedPayload.title).toBe('Title Only Issue');
    });

    it('should handle empty content string gracefully', async () => {
      // Setup
      const args = {
        action: 'create',
        workspaceSlug: 'gohcl',
        repoSlug: 'bitbucket-mcp',
        title: 'Issue with Empty Content',
        content: ''
      };

      // Mock the createIssue method
      let capturedPayload: any;
      mockClient.createIssue = jest.fn(async (workspace, repo, payload) => {
        capturedPayload = payload;
        return {
          id: 3,
          title: payload.title,
          content: payload.content,
          created_on: new Date().toISOString(),
          updated_on: new Date().toISOString(),
          state: 'new'
        };
      });

      // Execute
      const response = await tool.execute(args);

      // Assert
      expect(response.isError).toBe(false);
      expect(capturedPayload).toBeDefined();
      // Empty string is falsy, so content should not be included
      expect(capturedPayload.content).toBeUndefined();
    });

    it('should format multiline content correctly', async () => {
      // Setup
      const multilineContent = `This is a multi-line issue description.

It contains multiple paragraphs.

And includes:
- A bullet point list
- Another item
- And more details`;

      const args = {
        action: 'create',
        workspaceSlug: 'gohcl',
        repoSlug: 'bitbucket-mcp',
        title: 'Complex Issue',
        content: multilineContent
      };

      // Mock the createIssue method
      let capturedPayload: any;
      mockClient.createIssue = jest.fn(async (workspace, repo, payload) => {
        capturedPayload = payload;
        return {
          id: 4,
          title: payload.title,
          content: payload.content,
          created_on: new Date().toISOString(),
          updated_on: new Date().toISOString(),
          state: 'new'
        };
      });

      // Execute
      const response = await tool.execute(args);

      // Assert
      expect(response.isError).toBe(false);
      expect(capturedPayload.content.raw).toBe(multilineContent);
      expect(capturedPayload.content.markup).toBe('markdown');
    });

    it('should preserve all other fields when creating with content', async () => {
      // Setup
      const args = {
        action: 'create',
        workspaceSlug: 'gohcl',
        repoSlug: 'bitbucket-mcp',
        title: 'Complete Issue',
        content: 'Full description',
        kind: 'feature',
        priority: 'critical'
      };

      // Mock the createIssue method
      let capturedPayload: any;
      mockClient.createIssue = jest.fn(async (workspace, repo, payload) => {
        capturedPayload = payload;
        return {
          id: 5,
          title: payload.title,
          content: payload.content,
          kind: payload.kind,
          priority: payload.priority,
          created_on: new Date().toISOString(),
          updated_on: new Date().toISOString(),
          state: 'new'
        };
      });

      // Execute
      const response = await tool.execute(args);

      // Assert
      expect(response.isError).toBe(false);
      expect(capturedPayload.title).toBe('Complete Issue');
      expect(capturedPayload.content.raw).toBe('Full description');
      expect(capturedPayload.kind).toBe('feature');
      expect(capturedPayload.priority).toBe('critical');
    });
  });

  describe('Update Issue - Content Field Formatting', () => {
    it('should format content as object when updating issue with new description', async () => {
      // Setup
      const args = {
        action: 'update',
        workspaceSlug: 'gohcl',
        repoSlug: 'bitbucket-mcp',
        issueId: 1,
        content: 'Updated issue description'
      };

      // Mock the updateIssue method
      let capturedPayload: any;
      mockClient.updateIssue = jest.fn(async (workspace, repo, issueId, payload) => {
        capturedPayload = payload;
        return {
          id: issueId,
          title: 'Existing Title',
          content: payload.content,
          created_on: new Date().toISOString(),
          updated_on: new Date().toISOString(),
          state: 'new'
        };
      });

      // Execute
      const response = await tool.execute(args);

      // Assert
      expect(response.isError).toBe(false);
      expect(capturedPayload).toBeDefined();
      expect(capturedPayload.content).toBeDefined();
      expect(typeof capturedPayload.content).toBe('object');
      expect(capturedPayload.content.raw).toBe('Updated issue description');
      expect(capturedPayload.content.markup).toBe('markdown');
    });

    it('should not include content in update payload when not provided', async () => {
      // Setup
      const args = {
        action: 'update',
        workspaceSlug: 'gohcl',
        repoSlug: 'bitbucket-mcp',
        issueId: 1,
        state: 'resolved'
      };

      // Mock the updateIssue method
      let capturedPayload: any;
      mockClient.updateIssue = jest.fn(async (workspace, repo, issueId, payload) => {
        capturedPayload = payload;
        return {
          id: issueId,
          title: 'Existing Title',
          created_on: new Date().toISOString(),
          updated_on: new Date().toISOString(),
          state: 'resolved'
        };
      });

      // Execute
      const response = await tool.execute(args);

      // Assert
      expect(response.isError).toBe(false);
      expect(capturedPayload).toBeDefined();
      expect(capturedPayload.content).toBeUndefined();
      expect(capturedPayload.state).toBe('resolved');
    });

    it('should handle update with multiple fields including content', async () => {
      // Setup
      const args = {
        action: 'update',
        workspaceSlug: 'gohcl',
        repoSlug: 'bitbucket-mcp',
        issueId: 1,
        title: 'Updated Title',
        content: 'Updated description',
        state: 'resolved',
        priority: 'low'
      };

      // Mock the updateIssue method
      let capturedPayload: any;
      mockClient.updateIssue = jest.fn(async (workspace, repo, issueId, payload) => {
        capturedPayload = payload;
        return {
          id: issueId,
          ...payload,
          created_on: new Date().toISOString(),
          updated_on: new Date().toISOString()
        };
      });

      // Execute
      const response = await tool.execute(args);

      // Assert
      expect(response.isError).toBe(false);
      expect(capturedPayload.title).toBe('Updated Title');
      expect(capturedPayload.content.raw).toBe('Updated description');
      expect(capturedPayload.content.markup).toBe('markdown');
      expect(capturedPayload.state).toBe('resolved');
      expect(capturedPayload.priority).toBe('low');
    });

    it('should handle update with null content gracefully', async () => {
      // Setup
      const args = {
        action: 'update',
        workspaceSlug: 'gohcl',
        repoSlug: 'bitbucket-mcp',
        issueId: 1,
        content: null,
        state: 'open'
      };

      // Mock the updateIssue method
      let capturedPayload: any;
      mockClient.updateIssue = jest.fn(async (workspace, repo, issueId, payload) => {
        capturedPayload = payload;
        return {
          id: issueId,
          title: 'Title',
          state: 'open',
          created_on: new Date().toISOString(),
          updated_on: new Date().toISOString()
        };
      });

      // Execute
      const response = await tool.execute(args);

      // Assert
      expect(response.isError).toBe(false);
      expect(capturedPayload.content).toBeUndefined();
      expect(capturedPayload.state).toBe('open');
    });
  });

  describe('Content Field Edge Cases', () => {
    it('should handle special characters in content', async () => {
      // Setup
      const specialContent = 'Description with special chars: @#$%^&*() <script>alert("xss")</script>';
      const args = {
        action: 'create',
        workspaceSlug: 'gohcl',
        repoSlug: 'bitbucket-mcp',
        title: 'Special Chars Issue',
        content: specialContent
      };

      // Mock the createIssue method
      let capturedPayload: any;
      mockClient.createIssue = jest.fn(async (workspace, repo, payload) => {
        capturedPayload = payload;
        return {
          id: 6,
          title: payload.title,
          content: payload.content,
          created_on: new Date().toISOString(),
          updated_on: new Date().toISOString(),
          state: 'new'
        };
      });

      // Execute
      const response = await tool.execute(args);

      // Assert
      expect(response.isError).toBe(false);
      expect(capturedPayload.content.raw).toBe(specialContent);
    });

    it('should handle unicode characters in content', async () => {
      // Setup
      const unicodeContent = 'Issue with unicode: 你好世界 🎉 Ñoño Ελληνικά';
      const args = {
        action: 'create',
        workspaceSlug: 'gohcl',
        repoSlug: 'bitbucket-mcp',
        title: 'Unicode Issue',
        content: unicodeContent
      };

      // Mock the createIssue method
      let capturedPayload: any;
      mockClient.createIssue = jest.fn(async (workspace, repo, payload) => {
        capturedPayload = payload;
        return {
          id: 7,
          title: payload.title,
          content: payload.content,
          created_on: new Date().toISOString(),
          updated_on: new Date().toISOString(),
          state: 'new'
        };
      });

      // Execute
      const response = await tool.execute(args);

      // Assert
      expect(response.isError).toBe(false);
      expect(capturedPayload.content.raw).toBe(unicodeContent);
    });

    it('should handle very long content string', async () => {
      // Setup
      const longContent = 'A'.repeat(10000) + '\n' + 'B'.repeat(10000);
      const args = {
        action: 'create',
        workspaceSlug: 'gohcl',
        repoSlug: 'bitbucket-mcp',
        title: 'Long Content Issue',
        content: longContent
      };

      // Mock the createIssue method
      let capturedPayload: any;
      mockClient.createIssue = jest.fn(async (workspace, repo, payload) => {
        capturedPayload = payload;
        return {
          id: 8,
          title: payload.title,
          content: payload.content,
          created_on: new Date().toISOString(),
          updated_on: new Date().toISOString(),
          state: 'new'
        };
      });

      // Execute
      const response = await tool.execute(args);

      // Assert
      expect(response.isError).toBe(false);
      expect(capturedPayload.content.raw.length).toBe(longContent.length);
      expect(capturedPayload.content.raw).toBe(longContent);
    });
  });

  describe('Backward Compatibility - Regression Tests', () => {
    it('should continue to work with title-only issue creation (regression test)', async () => {
      // Setup
      const args = {
        action: 'create',
        workspaceSlug: 'gohcl',
        repoSlug: 'bitbucket-mcp',
        title: 'Simple Title Only Issue'
      };

      // Mock the createIssue method
      let capturedPayload: any;
      mockClient.createIssue = jest.fn(async (workspace, repo, payload) => {
        capturedPayload = payload;
        return {
          id: 9,
          title: payload.title,
          created_on: new Date().toISOString(),
          updated_on: new Date().toISOString(),
          state: 'new'
        };
      });

      // Execute
      const response = await tool.execute(args);

      // Assert
      expect(response.isError).toBe(false);
      expect(capturedPayload.title).toBe('Simple Title Only Issue');
      expect(capturedPayload.content).toBeUndefined();
    });

    it('should continue to work with kind and priority (regression test)', async () => {
      // Setup
      const args = {
        action: 'create',
        workspaceSlug: 'gohcl',
        repoSlug: 'bitbucket-mcp',
        title: 'Bug Report',
        kind: 'bug',
        priority: 'critical'
      };

      // Mock the createIssue method
      let capturedPayload: any;
      mockClient.createIssue = jest.fn(async (workspace, repo, payload) => {
        capturedPayload = payload;
        return {
          id: 10,
          title: payload.title,
          kind: payload.kind,
          priority: payload.priority,
          created_on: new Date().toISOString(),
          updated_on: new Date().toISOString(),
          state: 'new'
        };
      });

      // Execute
      const response = await tool.execute(args);

      // Assert
      expect(response.isError).toBe(false);
      expect(capturedPayload.kind).toBe('bug');
      expect(capturedPayload.priority).toBe('critical');
    });
  });
});

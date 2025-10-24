/**
 * @fileoverview Unit tests for ConsolidatedBaseTool abstract class.
 *
 * Tests the core functionality of action routing, parameter validation,
 * and error handling in consolidated tools.
 */

import { ConsolidatedBaseTool } from '../consolidated-base-tool.js';
import { ToolHandler, ToolResponse } from '../base-tool.js';
import { BitbucketClient } from '../../clients/index.js';
import { ToolCategory } from '../../auth-capabilities.js';
import { Tool } from '@modelcontextprotocol/sdk/types.js';

// Mock tool for testing
type TestAction = 'list' | 'get' | 'create';

class TestConsolidatedTool extends ConsolidatedBaseTool<TestAction> {
  constructor(client: BitbucketClient) {
    super(client);
  }

  getTools(): Tool[] {
    return [
      {
        name: 'test_tool',
        description: 'Test consolidated tool',
        inputSchema: {
          type: 'object',
          properties: {
            action: { type: 'string', enum: ['list', 'get', 'create'] },
          },
          required: ['action'],
        },
      },
    ];
  }

  getHandlers(): Map<string, ToolHandler> {
    const handlers = new Map<string, ToolHandler>();
    handlers.set('list', this.handleList.bind(this));
    handlers.set('get', this.handleGet.bind(this));
    handlers.set('create', this.handleCreate.bind(this));
    return handlers;
  }

  getToolCategory(): ToolCategory {
    return ToolCategory.WORKSPACE;
  }

  protected getActionHandler(action: TestAction): ToolHandler | null {
    const handlers = this.getHandlers();
    return handlers.get(action) || null;
  }

  protected validateActionParams(action: TestAction, args: Record<string, any>): void {
    switch (action) {
      case 'list':
        this.validateRequired(args, ['workspaceSlug'], 'list');
        break;
      case 'get':
        this.validateRequired(args, ['workspaceSlug', 'id'], 'get');
        break;
      case 'create':
        this.validateRequired(args, ['workspaceSlug', 'name'], 'create');
        break;
    }
  }

  private async handleList(args: Record<string, any>): Promise<ToolResponse> {
    return this.createTextResponse('Listed items');
  }

  private async handleGet(args: Record<string, any>): Promise<ToolResponse> {
    return this.createTextResponse(`Retrieved item ${args.id}`);
  }

  private async handleCreate(args: Record<string, any>): Promise<ToolResponse> {
    return this.createTextResponse(`Created item ${args.name}`);
  }
}

describe('ConsolidatedBaseTool', () => {
  let mockClient: jest.Mocked<BitbucketClient>;
  let tool: TestConsolidatedTool;

  beforeEach(() => {
    // Create a mock BitbucketClient
    mockClient = {
      request: jest.fn(),
      get: jest.fn(),
      post: jest.fn(),
      put: jest.fn(),
      delete: jest.fn(),
      patch: jest.fn(),
    } as unknown as jest.Mocked<BitbucketClient>;

    tool = new TestConsolidatedTool(mockClient);
  });

  describe('handleAction', () => {
    it('should route to correct handler for valid action', async () => {
      const args = { action: 'list', workspaceSlug: 'my-workspace' };
      const response = await tool['handleAction']('test_tool', 'list', args);

      expect(response).toBeDefined();
      expect(response.content).toBeDefined();
      expect(response.content[0].text).toContain('Listed items');
    });

    it('should return error for unknown action', async () => {
      const args = { action: 'unknown', workspaceSlug: 'my-workspace' };
      const response = await tool['handleAction']('test_tool', 'unknown' as TestAction, args);

      expect(response).toBeDefined();
      expect(response.content).toBeDefined();
      expect(response.content[0].text).toContain('Unknown action');
    });

    it('should validate parameters before calling handler', async () => {
      // Missing required 'workspaceSlug' parameter
      const args = { action: 'list' };
      const response = await tool['handleAction']('test_tool', 'list', args);

      expect(response).toBeDefined();
      expect(response.content[0].text).toContain('Missing required parameter');
    });

    it('should pass correct arguments to handler', async () => {
      const args = { action: 'get', workspaceSlug: 'my-workspace', id: '42' };
      const response = await tool['handleAction']('test_tool', 'get', args);

      expect(response).toBeDefined();
      expect(response.content[0].text).toContain('Retrieved item 42');
    });

    it('should handle handler errors gracefully', async () => {
      const args = { action: 'list', workspaceSlug: 'my-workspace' };
      // Mock the handler to throw an error
      const handlers = tool.getHandlers();
      handlers.set('list', jest.fn().mockRejectedValue(new Error('Handler error')));

      const response = await tool['handleAction']('test_tool', 'list', args);

      expect(response).toBeDefined();
      expect(response.content[0].text).toContain('Handler error');
    });
  });

  describe('validateRequired', () => {
    it('should pass when all required fields are present', () => {
      const args = { workspaceSlug: 'workspace', repoSlug: 'repo' };
      expect(() => {
        tool['validateRequired'](args, ['workspaceSlug', 'repoSlug'], 'test_operation');
      }).not.toThrow();
    });

    it('should throw when required field is missing', () => {
      const args = { workspaceSlug: 'workspace' };
      expect(() => {
        tool['validateRequired'](args, ['workspaceSlug', 'repoSlug'], 'test_operation');
      }).toThrow('Missing required parameter(s) for test_operation: repoSlug');
    });

    it('should throw when required field is null', () => {
      const args = { workspaceSlug: 'workspace', repoSlug: null };
      expect(() => {
        tool['validateRequired'](args, ['workspaceSlug', 'repoSlug'], 'test_operation');
      }).toThrow('Missing required parameter(s) for test_operation: repoSlug');
    });

    it('should throw when required field is undefined', () => {
      const args = { workspaceSlug: 'workspace', repoSlug: undefined };
      expect(() => {
        tool['validateRequired'](args, ['workspaceSlug', 'repoSlug'], 'test_operation');
      }).toThrow('Missing required parameter(s) for test_operation: repoSlug');
    });

    it('should throw with all missing field names', () => {
      const args = {};
      expect(() => {
        tool['validateRequired'](args, ['workspaceSlug', 'repoSlug', 'issueId'], 'test_operation');
      }).toThrow('Missing required parameter(s) for test_operation: workspaceSlug, repoSlug, issueId');
    });
  });

  describe('validateEnum', () => {
    it('should pass with valid enum value', () => {
      expect(() => {
        tool['validateEnum']('list', ['list', 'get', 'create'] as const, 'action');
      }).not.toThrow();
    });

    it('should throw with invalid enum value', () => {
      expect(() => {
        tool['validateEnum']('invalid', ['list', 'get', 'create'] as const, 'action');
      }).toThrow('Invalid value for action: invalid. Must be one of: list, get, create');
    });

    it('should include all valid values in error message', () => {
      expect(() => {
        tool['validateEnum']('bad', ['a', 'b', 'c'] as const, 'param');
      }).toThrow('Must be one of: a, b, c');
    });
  });

  describe('createUnknownActionError', () => {
    it('should create proper error response', () => {
      const response = tool['createUnknownActionError']('invalid_action', 'test_tool');

      expect(response).toBeDefined();
      expect(response.content).toBeDefined();
      expect(response.content.length).toBeGreaterThan(0);
      expect(response.content[0].text).toContain("Unknown action");
      expect(response.content[0].text).toContain('invalid_action');
      expect(response.content[0].text).toContain('test_tool');
    });
  });

  describe('logActionInvocation', () => {
    it('should log action invocation', () => {
      const debugSpy = jest.spyOn(tool['logger'], 'debug');
      const args = { workspaceSlug: 'workspace', repoSlug: 'repo', action: 'list' };

      tool['logActionInvocation']('test_tool', 'list', args);

      expect(debugSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          tool: 'test_tool',
          action: 'list',
          workspace: 'workspace',
          repo: 'repo',
        }),
        expect.any(String)
      );

      debugSpy.mockRestore();
    });
  });
});

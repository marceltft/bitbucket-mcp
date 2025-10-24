/**
 * @fileoverview Unit tests for action router utilities.
 *
 * Tests handler map creation, action routing, and related utilities.
 */

import {
  createHandlerMap,
  routeToHandler,
  getHandler,
  getSupportedActions,
  isActionSupported,
} from '../action-router.js';
import { ToolHandler } from '../../tools/base-tool.js';

describe('action-router', () => {
  let mockHandlers: Record<string, ToolHandler>;

  beforeEach(() => {
    // Create mock handlers
    mockHandlers = {
      list: jest.fn(async () => ({
        content: [{ type: 'text', text: 'listed' }],
      })),
      get: jest.fn(async () => ({
        content: [{ type: 'text', text: 'got' }],
      })),
      create: jest.fn(async () => ({
        content: [{ type: 'text', text: 'created' }],
      })),
    };
  });

  describe('createHandlerMap', () => {
    it('should create Map from object', () => {
      const map = createHandlerMap(mockHandlers);

      expect(map).toBeInstanceOf(Map);
      expect(map.size).toBe(3);
    });

    it('should preserve all handlers', () => {
      const map = createHandlerMap(mockHandlers);

      expect(map.get('list')).toBe(mockHandlers.list);
      expect(map.get('get')).toBe(mockHandlers.get);
      expect(map.get('create')).toBe(mockHandlers.create);
    });

    it('should preserve handler functions', () => {
      const map = createHandlerMap(mockHandlers);
      const listHandler = map.get('list');

      expect(listHandler).toBeDefined();
      expect(typeof listHandler).toBe('function');
    });

    it('should handle empty object', () => {
      const map = createHandlerMap({});

      expect(map).toBeInstanceOf(Map);
      expect(map.size).toBe(0);
    });
  });

  describe('routeToHandler', () => {
    it('should call correct handler', async () => {
      const map = createHandlerMap(mockHandlers);
      const args = { workspaceSlug: 'test' };

      await routeToHandler('list', map, args);

      expect(mockHandlers.list).toHaveBeenCalledWith(args);
    });

    it('should return handler response', async () => {
      const map = createHandlerMap(mockHandlers);
      const response = await routeToHandler('list', map, {});

      expect(response).toBeDefined();
      expect(response?.content[0].text).toBe('listed');
    });

    it('should return null for unknown action', async () => {
      const map = createHandlerMap(mockHandlers);
      const response = await routeToHandler('unknown' as any, map, {});

      expect(response).toBeNull();
    });

    it('should pass all args to handler', async () => {
      const map = createHandlerMap(mockHandlers);
      const args = {
        workspaceSlug: 'workspace',
        repoSlug: 'repo',
        issueId: 123,
      };

      await routeToHandler('get', map, args);

      expect(mockHandlers.get).toHaveBeenCalledWith(args);
    });

    it('should handle handler errors', async () => {
      const errorHandler = jest.fn().mockRejectedValue(new Error('Handler error'));
      const map = new Map([['error', errorHandler]]);

      await expect(routeToHandler('error', map, {})).rejects.toThrow('Handler error');
    });
  });

  describe('getHandler', () => {
    it('should return handler for valid action', () => {
      const map = createHandlerMap(mockHandlers);
      const handler = getHandler('list', map);

      expect(handler).toBe(mockHandlers.list);
    });

    it('should return null for unknown action', () => {
      const map = createHandlerMap(mockHandlers);
      const handler = getHandler('unknown' as any, map);

      expect(handler).toBeNull();
    });

    it('should return correct handler for each action', () => {
      const map = createHandlerMap(mockHandlers);

      expect(getHandler('list', map)).toBe(mockHandlers.list);
      expect(getHandler('get', map)).toBe(mockHandlers.get);
      expect(getHandler('create', map)).toBe(mockHandlers.create);
    });
  });

  describe('getSupportedActions', () => {
    it('should return array of action names', () => {
      const map = createHandlerMap(mockHandlers);
      const actions = getSupportedActions(map);

      expect(Array.isArray(actions)).toBe(true);
      expect(actions).toContain('list');
      expect(actions).toContain('get');
      expect(actions).toContain('create');
    });

    it('should have correct length', () => {
      const map = createHandlerMap(mockHandlers);
      const actions = getSupportedActions(map);

      expect(actions.length).toBe(3);
    });

    it('should return empty array for empty map', () => {
      const map = new Map<string, ToolHandler>();
      const actions = getSupportedActions(map);

      expect(actions).toEqual([]);
    });

    it('should work with subset of handlers', () => {
      const map = new Map([
        ['list', mockHandlers.list],
        ['get', mockHandlers.get],
      ]);
      const actions = getSupportedActions(map);

      expect(actions).toHaveLength(2);
      expect(actions).toContain('list');
      expect(actions).toContain('get');
      expect(actions).not.toContain('create');
    });
  });

  describe('isActionSupported', () => {
    it('should return true for supported action', () => {
      const map = createHandlerMap(mockHandlers);

      expect(isActionSupported('list', map)).toBe(true);
      expect(isActionSupported('get', map)).toBe(true);
      expect(isActionSupported('create', map)).toBe(true);
    });

    it('should return false for unsupported action', () => {
      const map = createHandlerMap(mockHandlers);

      expect(isActionSupported('delete', map)).toBe(false);
      expect(isActionSupported('unknown', map)).toBe(false);
    });

    it('should return false for empty map', () => {
      const map = new Map<string, ToolHandler>();

      expect(isActionSupported('list', map)).toBe(false);
    });
  });
});

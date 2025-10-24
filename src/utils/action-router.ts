/**
 * @fileoverview Utilities for action routing in consolidated tools.
 *
 * Provides reusable functions for creating and managing handler maps
 * that route actions to their corresponding handler functions.
 */

import { ToolHandler, ToolResponse } from '../tools/base-tool.js';

/**
 * Creates a handler map from an object of action handlers.
 *
 * Converts a record object to a Map for faster lookup and type safety.
 * Useful for consolidating handler definitions in tools.
 *
 * @template TAction - Union type of all valid action strings
 * @param handlers - Object mapping action names to handler functions
 * @returns Map with action names as keys and handlers as values
 *
 * @example
 * ```typescript
 * const handlers = createHandlerMap({
 *   list: this.handleListWorkspaces.bind(this),
 *   get: this.handleGetWorkspace.bind(this),
 * });
 * // handlers: Map<'list' | 'get', ToolHandler>
 * ```
 */
export function createHandlerMap<TAction extends string>(
  handlers: Record<TAction, ToolHandler>
): Map<TAction, ToolHandler> {
  return new Map(Object.entries(handlers) as [TAction, ToolHandler][]);
}

/**
 * Routes an action to the appropriate handler from a handler map.
 *
 * Looks up the handler for the given action and executes it with the provided args.
 * Returns null if the action is not found in the handler map.
 *
 * @template TAction - Union type of all valid action strings
 * @param action - The action to route
 * @param handlers - Map of action names to handler functions
 * @param args - Arguments to pass to the handler
 * @returns Promise resolving to ToolResponse, or null if action not found
 *
 * @example
 * ```typescript
 * const response = await routeToHandler('list', handlers, args);
 * if (response === null) {
 *   return createUnknownActionError('list', 'manage_workspaces');
 * }
 * return response;
 * ```
 */
export async function routeToHandler<TAction extends string>(
  action: TAction,
  handlers: Map<TAction, ToolHandler>,
  args: Record<string, any>
): Promise<ToolResponse | null> {
  const handler = handlers.get(action);
  if (!handler) {
    return null;
  }
  return handler(args);
}

/**
 * Gets the handler for an action from a handler map.
 *
 * Simple lookup utility for getting a handler without execution.
 * Useful for checking if an action is supported.
 *
 * @template TAction - Union type of all valid action strings
 * @param action - The action to look up
 * @param handlers - Map of action names to handler functions
 * @returns The handler function, or null if not found
 *
 * @example
 * ```typescript
 * const handler = getHandler('list', handlers);
 * if (!handler) {
 *   throw new Error('Unknown action: list');
 * }
 * ```
 */
export function getHandler<TAction extends string>(
  action: TAction,
  handlers: Map<TAction, ToolHandler>
): ToolHandler | null {
  return handlers.get(action) || null;
}

/**
 * Gets all supported actions from a handler map.
 *
 * Useful for documentation, error messages, or listing valid actions.
 *
 * @template TAction - Union type of all valid action strings
 * @param handlers - Map of action names to handler functions
 * @returns Array of supported action names
 *
 * @example
 * ```typescript
 * const actions = getSupportedActions(handlers);
 * // ['list', 'get', 'create', 'update', 'delete']
 * ```
 */
export function getSupportedActions<TAction extends string>(
  handlers: Map<TAction, ToolHandler>
): TAction[] {
  return Array.from(handlers.keys());
}

/**
 * Checks if an action is supported by the handler map.
 *
 * @template TAction - Union type of all valid action strings
 * @param action - The action to check
 * @param handlers - Map of action names to handler functions
 * @returns true if the action has a handler, false otherwise
 *
 * @example
 * ```typescript
 * if (isActionSupported('list', handlers)) {
 *   // Action is supported
 * }
 * ```
 */
export function isActionSupported<TAction extends string>(
  action: TAction,
  handlers: Map<TAction, ToolHandler>
): boolean {
  return handlers.has(action);
}

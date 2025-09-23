/**
 * @fileoverview TypeScript types for Bitbucket workspace operations.
 *
 * @author Bitbucket MCP Team
 */

/**
 * Bitbucket workspace entity type.
 * Represents a workspace (organization) in Bitbucket.
 */
export interface Workspace {
  /** Unique UUID identifier for the workspace */
  uuid: string;
  /** Human-readable workspace name */
  name: string;
  /** URL-safe workspace identifier */
  slug: string;
  /** Whether the workspace is private */
  is_private: boolean;
  /** Creation timestamp (ISO string) */
  created_on: string;
  /** Last update timestamp (ISO string) */
  updated_on: string;
  /** Related links for the workspace */
  links: {
    html: {
      href: string;
    };
    avatar?: {
      href: string;
    };
  };
}
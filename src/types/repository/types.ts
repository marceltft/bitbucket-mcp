/**
 * @fileoverview TypeScript types for Bitbucket repository operations.
 *
 * @author Bitbucket MCP Team
 */

/**
 * Bitbucket repository entity type.
 * Represents a repository in Bitbucket with all its metadata.
 */
export interface Repository {
  /** Unique UUID identifier for the repository */
  uuid: string;
  /** Repository name */
  name: string;
  /** Full repository name including workspace */
  full_name: string;
  /** Optional repository description */
  description?: string;
  /** Whether the repository is private */
  is_private: boolean;
  /** Repository fork policy */
  fork_policy: 'allow_forks' | 'no_public_forks' | 'no_forks';
  /** Creation timestamp (ISO string) */
  created_on: string;
  /** Last update timestamp (ISO string) */
  updated_on: string;
  /** Repository size in bytes */
  size: number;
  /** Primary programming language (optional) */
  language?: string;
  /** Whether issues are enabled */
  has_issues: boolean;
  /** Whether wiki is enabled */
  has_wiki: boolean;
  /** Main branch information (optional) */
  mainbranch?: {
    name: string;
  };
  /** Repository owner information */
  owner: {
    display_name: string;
    uuid: string;
  };
  /** Workspace information */
  workspace: {
    name: string;
    slug: string;
  };
  /** Related links for the repository */
  links: {
    html: {
      href: string;
    };
    clone: Array<{
      name: string;
      href: string;
    }>;
  };
}
/**
 * @fileoverview TypeScript types for Bitbucket pull request operations.
 *
 * @author Bitbucket MCP Team
 */

/**
 * Bitbucket pull request entity type.
 * Represents a pull request in Bitbucket with all its metadata.
 */
export interface PullRequest {
  /** Unique numeric identifier for the pull request */
  id: number;
  /** Pull request title */
  title: string;
  /** Optional pull request description */
  description?: string;
  /** Current state of the pull request */
  state: 'OPEN' | 'MERGED' | 'DECLINED' | 'SUPERSEDED';
  /** Pull request author information */
  author: {
    display_name: string;
    uuid: string;
  };
  /** Source branch information */
  source: {
    branch: {
      name: string;
    };
    repository: {
      name: string;
    };
  };
  /** Destination branch information */
  destination: {
    branch: {
      name: string;
    };
    repository: {
      name: string;
    };
  };
  /** Creation timestamp (ISO string) */
  created_on: string;
  /** Last update timestamp (ISO string) */
  updated_on: string;
  /** Related links for the pull request */
  links: {
    html: {
      href: string;
    };
  };
}

/**
 * Bitbucket pull request comment entity type.
 * Represents a comment on a pull request.
 */
export interface Comment {
  /** Unique numeric identifier for the comment */
  id: number;
  /** Comment content */
  content: {
    /** Raw comment text */
    raw: string;
  };
  /** Comment author information */
  user: {
    display_name: string;
  };
  /** Creation timestamp (ISO string) */
  created_on: string;
  /** Last update timestamp (ISO string) */
  updated_on: string;
}
/**
 * @fileoverview TypeScript types for Bitbucket branch operations.
 *
 * @author Bitbucket MCP Team
 */

/**
 * Bitbucket branch entity type.
 * Represents a branch in a Bitbucket repository.
 */
export interface Branch {
  /** Branch name */
  name: string;
  /** Target commit information */
  target: {
    /** Commit hash */
    hash: string;
    /** Commit date (ISO string) */
    date: string;
    /** Commit author information */
    author: {
      user?: {
        display_name: string;
        uuid: string;
      };
    };
    /** Commit message */
    message: string;
  };
  /** Related links for the branch */
  links: {
    commits: {
      href: string;
    };
    html: {
      href: string;
    };
  };
}

/**
 * Bitbucket branching model configuration type.
 * Defines the Git Flow or custom branching strategy for a repository.
 */
export interface BranchingModel {
  /** Type of branching model (GitFlow, GitHub Flow, etc.) */
  type?: 'git_flow' | 'github_flow' | 'custom';
  /** Development branch configuration */
  development?: {
    /** Development branch name */
    name: string;
    /** Whether this branch uses the main branch */
    use_mainbranch: boolean;
  };
  /** Production/main branch configuration */
  production?: {
    /** Production branch name */
    name: string;
    /** Whether this branch uses the main branch */
    use_mainbranch: boolean;
  };
  /** Branch type configurations */
  branch_types?: Array<{
    /** Branch type kind (feature, bugfix, release, hotfix, etc.) */
    kind: 'feature' | 'bugfix' | 'release' | 'hotfix' | 'custom';
    /** Branch naming prefix */
    prefix: string;
    /** Whether branches of this type are enabled */
    enabled: boolean;
  }>;
  /** Related links */
  links?: {
    self: {
      href: string;
    };
  };
}

/**
 * Bitbucket branch permissions/restrictions type.
 * Defines branch protection rules and merge restrictions.
 */
export interface BranchPermissions {
  /** Array of branch restrictions */
  values: Array<{
    /** Unique restriction ID */
    id: number;
    /** Restriction type */
    kind: 'push' | 'force' | 'delete' | 'restrict_merges' | 'enforce_merge_checks';
    /** Branch name pattern this restriction applies to */
    pattern: string;
    /** Users affected by this restriction */
    users?: Array<{
      display_name: string;
      uuid: string;
    }>;
    /** Groups affected by this restriction */
    groups?: Array<{
      name: string;
      slug: string;
    }>;
    /** Restriction value/configuration */
    value?: string | number | boolean;
    /** Related links */
    links?: {
      self: {
        href: string;
      };
    };
  }>;
  /** Pagination information */
  page?: number;
  pagelen?: number;
  size?: number;
  next?: string;
}

/**
 * Bitbucket default reviewers configuration type.
 * Defines automatic reviewer assignment based on branch patterns.
 */
export interface DefaultReviewers {
  /** Array of default reviewer configurations */
  values: Array<{
    /** Default reviewer user information */
    user: {
      display_name: string;
      uuid: string;
      account_id: string;
      links: {
        avatar: {
          href: string;
        };
        html: {
          href: string;
        };
      };
    };
    /** Branch name pattern this reviewer applies to */
    pattern?: string;
    /** Repository information */
    repository?: {
      name: string;
      full_name: string;
      uuid: string;
    };
  }>;
  /** Pagination information */
  page?: number;
  pagelen?: number;
  size?: number;
  next?: string;
}
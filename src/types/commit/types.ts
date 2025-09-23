/**
 * @fileoverview TypeScript types for Bitbucket commit operations.
 */

export interface Commit {
  hash: string;
  date: string;
  message: string;
  author: {
    raw: string;
    user?: {
      display_name: string;
      uuid: string;
      links: {
        avatar: {
          href: string;
        };
      };
    };
  };
  parents: Array<{
    hash: string;
    links: {
      self: {
        href: string;
      };
    };
  }>;
  repository: {
    name: string;
    full_name: string;
    uuid: string;
  };
  links: {
    self: {
      href: string;
    };
    html: {
      href: string;
    };
    diff: {
      href: string;
    };
    patch: {
      href: string;
    };
  };
  summary?: {
    raw: string;
    markup: string;
    html: string;
    type: string;
  };
}

export interface CommitDiff {
  values: Array<{
    type: 'add' | 'modify' | 'delete' | 'rename';
    old?: {
      path: string;
      type: 'commit_file' | 'commit_directory';
      links: {
        self: {
          href: string;
        };
      };
    };
    new?: {
      path: string;
      type: 'commit_file' | 'commit_directory';
      links: {
        self: {
          href: string;
        };
      };
    };
    diff?: string;
  }>;
  page?: number;
  pagelen?: number;
  size?: number;
  next?: string;
}
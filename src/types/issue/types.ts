/**
 * @fileoverview TypeScript types for Bitbucket issue operations.
 */

export type IssueState = 'new' | 'open' | 'resolved' | 'on hold' | 'invalid' | 'duplicate' | 'wontfix' | 'closed';
export type IssueKind = 'bug' | 'enhancement' | 'proposal' | 'task';
export type IssuePriority = 'trivial' | 'minor' | 'major' | 'critical' | 'blocker';

export interface Content {
  raw: string;
  markup: string;
  html?: string;
}

export interface User {
  display_name: string;
  uuid: string;
  account_id: string;
  nickname: string;
  type: 'user';
  links?: {
    self: { href: string };
    avatar: { href: string };
    html: { href: string };
  };
}

export interface Component {
  id: number;
  name: string;
  description?: string;
  links?: {
    self: { href: string };
  };
}

export interface Milestone {
  id: number;
  name: string;
  description?: string;
  state: 'open' | 'closed';
  links?: {
    self: { href: string };
  };
}

export interface Version {
  id: number;
  name: string;
  description?: string;
  released: boolean;
  links?: {
    self: { href: string };
  };
}

export interface Issue {
  id: number;
  title: string;
  content?: Content;
  state: IssueState;
  kind: IssueKind;
  priority: IssuePriority;
  component?: Component;
  milestone?: Milestone;
  version?: Version;
  assignee?: User;
  reporter: User;
  created_on: string;
  updated_on: string;
  votes: number;
  watches: number;
  type: 'issue';
  links?: {
    self: { href: string };
    html: { href: string };
    comments: { href: string };
    attachments: { href: string };
    watch: { href: string };
    vote: { href: string };
  };
}

export interface IssueComment {
  id: number;
  content: Content;
  user: User;
  created_on: string;
  updated_on: string;
  issue: {
    id: number;
  };
  type: 'issue_comment';
  links?: {
    self: { href: string };
    html: { href: string };
  };
}
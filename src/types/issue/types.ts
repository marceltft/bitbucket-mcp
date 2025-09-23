/**
 * @fileoverview TypeScript types for Bitbucket issue operations.
 *
 * This module contains TypeScript interfaces and types that correspond to
 * issue tracking entities returned by the Bitbucket API v2.0. Issues provide
 * a way to track bugs, feature requests, tasks, and other work items within
 * repositories, enabling project management and collaboration.
 *
 * These types cover:
 * - Issue entities with state, priority, and categorization
 * - Issue comments and discussions
 * - Project management entities (components, milestones, versions)
 * - User information and assignment
 * - Content formatting and markup
 *
 * These types are used throughout the MCP server for:
 * - Parsing Bitbucket issue API responses
 * - Ensuring type safety in issue management operations
 * - Supporting project management and tracking workflows
 * - Managing issue discussions and collaboration
 */

/**
 * Issue lifecycle states representing the current status of an issue.
 *
 * Issues progress through various states from creation to resolution:
 * - 'new': Recently created, not yet triaged
 * - 'open': Actively being worked on or awaiting work
 * - 'resolved': Work completed, issue fixed
 * - 'on hold': Temporarily paused, waiting for external factors
 * - 'invalid': Not a valid issue, incorrectly reported
 * - 'duplicate': Same as another existing issue
 * - 'wontfix': Valid issue but will not be addressed
 * - 'closed': Final state, issue is complete or dismissed
 */
export type IssueState = 'new' | 'open' | 'resolved' | 'on hold' | 'invalid' | 'duplicate' | 'wontfix' | 'closed';
/**
 * Issue categories defining the type of work or problem being tracked.
 *
 * - 'bug': Defects or errors in existing functionality
 * - 'enhancement': Improvements to existing features
 * - 'proposal': New feature requests or major changes
 * - 'task': General work items or maintenance tasks
 */
export type IssueKind = 'bug' | 'enhancement' | 'proposal' | 'task';
/**
 * Issue priority levels indicating urgency and importance.
 *
 * - 'trivial': Very low impact, cosmetic issues
 * - 'minor': Low impact, nice-to-have fixes
 * - 'major': Significant impact, important to address
 * - 'critical': High impact, affects core functionality
 * - 'blocker': Prevents other work, must be fixed immediately
 */
export type IssuePriority = 'trivial' | 'minor' | 'major' | 'critical' | 'blocker';

/**
 * Content entity representing formatted text with multiple representations.
 *
 * Used for issue descriptions, comments, and other rich text content that
 * can be authored in markdown and rendered in various formats.
 *
 * @example
 * ```typescript
 * const content: Content = {
 *   raw: "## Bug Report\n\nSteps to reproduce:\n1. Click login\n2. Enter credentials",
 *   markup: "markdown",
 *   html: "<h2>Bug Report</h2><p>Steps to reproduce:</p><ol><li>Click login</li>..."
 * };
 * ```
 */
export interface Content {
  /**
   * Raw content as entered by the user.
   *
   * Contains the original text with markup syntax (typically markdown)
   * as authored by the user. This is the source format used for editing.
   */
  raw: string;

  /**
   * Markup language used for the content.
   *
   * Indicates the format of the raw content, typically "markdown"
   * for Bitbucket issues and comments.
   */
  markup: string;

  /**
   * Optional HTML-rendered version of the content.
   *
   * Contains the processed HTML output when the raw markup has been
   * rendered for display. May not always be present in API responses.
   */
  html?: string;
}

/**
 * User entity representing a Bitbucket account holder.
 *
 * Contains comprehensive information about a user including identification,
 * display information, and links to related resources. Used throughout
 * issue tracking for assignees, reporters, and commenters.
 *
 * @example
 * ```typescript
 * const user: User = {
 *   display_name: "Kurt Wolf",
 *   uuid: "{user-uuid}",
 *   account_id: "557058:12345678-1234-1234-1234-123456789abc",
 *   nickname: "kurtwolf",
 *   type: "user",
 *   links: {
 *     self: { href: "https://api.bitbucket.org/2.0/users/{uuid}" },
 *     avatar: { href: "https://secure.gravatar.com/avatar/..." },
 *     html: { href: "https://bitbucket.org/kurtwolf" }
 *   }
 * };
 * ```
 */
export interface User {
  /**
   * Human-readable display name for the user.
   *
   * This is the full name shown in the interface and typically
   * contains the user's real name rather than their username.
   */
  display_name: string;

  /**
   * Unique UUID identifier for the user.
   *
   * This is Bitbucket's internal identifier for the user account,
   * used for API references and relationships.
   */
  uuid: string;

  /**
   * Atlassian account ID for cross-product integration.
   *
   * This identifier is used across all Atlassian products including
   * Jira and Confluence. Format: "557058:xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
   */
  account_id: string;

  /**
   * User's chosen nickname or username.
   *
   * This is the short, unique identifier used in URLs and @mentions.
   * May be different from the display name.
   */
  nickname: string;

  /**
   * Entity type discriminator.
   *
   * Always "user" for user entities, used for type discrimination
   * in systems that handle multiple entity types.
   */
  type: 'user';

  /**
   * Optional collection of related URLs for the user.
   *
   * Provides direct access to user profile, avatar, and API endpoints.
   */
  links?: {
    /** API endpoint for this user's details */
    self: { href: string };
    /** URL to the user's avatar image */
    avatar: { href: string };
    /** URL to the user's profile page */
    html: { href: string };
  };
}

/**
 * Component entity for categorizing issues by functional area.
 *
 * Components help organize issues by the part of the system they affect,
 * such as "Authentication", "UI", "Database", or "API". This enables
 * filtering and assignment of issues to appropriate team members.
 *
 * @example
 * ```typescript
 * const component: Component = {
 *   id: 123,
 *   name: "Authentication",
 *   description: "Login, logout, and user management features",
 *   links: {
 *     self: { href: "https://api.bitbucket.org/2.0/repositories/gohcl/bitbucket-mcp/components/123" }
 *   }
 * };
 * ```
 */
export interface Component {
  /**
   * Unique numeric identifier for the component.
   *
   * Used to reference this component in API calls and issue assignments.
   */
  id: number;

  /**
   * Human-readable name of the component.
   *
   * Should be descriptive and help users understand what part of
   * the system this component represents.
   */
  name: string;

  /**
   * Optional detailed description of the component.
   *
   * Provides additional context about what types of issues should
   * be assigned to this component.
   */
  description?: string;

  /**
   * Optional collection of related URLs for the component.
   */
  links?: {
    /** API endpoint for this component's details */
    self: { href: string };
  };
}

/**
 * Milestone entity for tracking project goals and release targets.
 *
 * Milestones group issues that should be completed together, typically
 * representing releases, sprints, or major feature deliveries. They help
 * with project planning and progress tracking.
 *
 * @example
 * ```typescript
 * const milestone: Milestone = {
 *   id: 456,
 *   name: "v1.0 Release",
 *   description: "Initial public release with core features",
 *   state: "open",
 *   links: {
 *     self: { href: "https://api.bitbucket.org/2.0/repositories/gohcl/bitbucket-mcp/milestones/456" }
 *   }
 * };
 * ```
 */
export interface Milestone {
  /**
   * Unique numeric identifier for the milestone.
   *
   * Used to reference this milestone in API calls and issue assignments.
   */
  id: number;

  /**
   * Human-readable name of the milestone.
   *
   * Should clearly indicate the goal or target this milestone represents.
   */
  name: string;

  /**
   * Optional detailed description of the milestone.
   *
   * Provides context about the goals, scope, and success criteria
   * for this milestone.
   */
  description?: string;

  /**
   * Current state of the milestone.
   *
   * - 'open': Milestone is active and accepting issues
   * - 'closed': Milestone is complete or no longer active
   */
  state: 'open' | 'closed';

  /**
   * Optional collection of related URLs for the milestone.
   */
  links?: {
    /** API endpoint for this milestone's details */
    self: { href: string };
  };
}

/**
 * Version entity for tracking software releases and versions.
 *
 * Versions represent specific releases of the software, helping to
 * categorize issues by which version they affect or which version
 * will contain the fix. Useful for release planning and change tracking.
 *
 * @example
 * ```typescript
 * const version: Version = {
 *   id: 789,
 *   name: "1.2.0",
 *   description: "OAuth authentication and improved error handling",
 *   released: true,
 *   links: {
 *     self: { href: "https://api.bitbucket.org/2.0/repositories/gohcl/bitbucket-mcp/versions/789" }
 *   }
 * };
 * ```
 */
export interface Version {
  /**
   * Unique numeric identifier for the version.
   *
   * Used to reference this version in API calls and issue assignments.
   */
  id: number;

  /**
   * Version name or number.
   *
   * Typically follows semantic versioning (e.g., "1.2.0") or other
   * consistent naming schemes for releases.
   */
  name: string;

  /**
   * Optional description of what's included in this version.
   *
   * May contain release notes, feature summaries, or other relevant
   * information about this version.
   */
  description?: string;

  /**
   * Whether this version has been released.
   *
   * - true: Version is publicly available
   * - false: Version is planned but not yet released
   */
  released: boolean;

  /**
   * Optional collection of related URLs for the version.
   */
  links?: {
    /** API endpoint for this version's details */
    self: { href: string };
  };
}

/**
 * Issue entity representing a tracked work item or problem report.
 *
 * Issues are the core entities in Bitbucket's issue tracking system,
 * representing bugs, feature requests, tasks, or other work items that
 * need attention. They contain comprehensive metadata for project
 * management, assignment, and progress tracking.
 *
 * @example
 * ```typescript
 * const issue: Issue = {
 *   id: 42,
 *   title: "Add OAuth 2.0 authentication support",
 *   content: {
 *     raw: "## Description\n\nWe need to implement OAuth 2.0...",
 *     markup: "markdown",
 *     html: "<h2>Description</h2><p>We need to implement OAuth 2.0...</p>"
 *   },
 *   state: "open",
 *   kind: "enhancement",
 *   priority: "major",
 *   component: {
 *     id: 123,
 *     name: "Authentication"
 *   },
 *   assignee: {
 *     display_name: "Kurt Wolf",
 *     uuid: "{user-uuid}",
 *     account_id: "557058:12345...",
 *     nickname: "kurtwolf",
 *     type: "user"
 *   },
 *   reporter: {
 *     display_name: "Jane Smith",
 *     uuid: "{reporter-uuid}",
 *     account_id: "557058:67890...",
 *     nickname: "janesmith",
 *     type: "user"
 *   },
 *   created_on: "2025-09-23T10:30:00.000Z",
 *   updated_on: "2025-09-23T14:22:33.456Z",
 *   votes: 5,
 *   watches: 12,
 *   type: "issue"
 * };
 * ```
 */
export interface Issue {
  /**
   * Unique numeric identifier for the issue.
   *
   * This is the sequential ID assigned by Bitbucket when the issue
   * is created, used in URLs and references to this specific issue.
   */
  id: number;

  /**
   * Brief title summarizing the issue.
   *
   * Should be descriptive and help users quickly understand what
   * the issue is about. Displayed in lists and notifications.
   */
  title: string;

  /**
   * Optional detailed description of the issue.
   *
   * Contains comprehensive information about the problem, feature request,
   * or task, including steps to reproduce, expected behavior, acceptance
   * criteria, or other relevant details.
   */
  content?: Content;

  /**
   * Current lifecycle state of the issue.
   *
   * Indicates where the issue is in its progression from creation
   * to resolution. See IssueState type for possible values.
   */
  state: IssueState;

  /**
   * Category or type of the issue.
   *
   * Helps classify the nature of the work or problem being tracked.
   * See IssueKind type for possible values.
   */
  kind: IssueKind;

  /**
   * Priority level indicating urgency and importance.
   *
   * Used for prioritization and resource allocation decisions.
   * See IssuePriority type for possible values.
   */
  priority: IssuePriority;

  /**
   * Optional component categorizing the functional area.
   *
   * Helps organize issues by which part of the system they affect,
   * enabling better filtering and assignment workflows.
   */
  component?: Component;

  /**
   * Optional milestone for project planning and grouping.
   *
   * Associates the issue with a specific release, sprint, or
   * project goal for tracking and planning purposes.
   */
  milestone?: Milestone;

  /**
   * Optional version information for release tracking.
   *
   * Indicates which version the issue affects or which version
   * will contain the fix or feature.
   */
  version?: Version;

  /**
   * Optional user assigned to work on this issue.
   *
   * When present, indicates who is responsible for addressing
   * the issue. Issues can be unassigned if no one is actively
   * working on them.
   */
  assignee?: User;

  /**
   * User who originally reported or created the issue.
   *
   * Always present and provides accountability and contact information
   * for questions about the issue requirements or context.
   */
  reporter: User;

  /**
   * ISO 8601 timestamp when the issue was created.
   *
   * Set when the issue is first created and never changes.
   * Used for sorting and age calculations.
   */
  created_on: string;

  /**
   * ISO 8601 timestamp when the issue was last modified.
   *
   * Updated whenever any aspect of the issue changes, including
   * state, assignment, content, or comments. Used for activity tracking.
   */
  updated_on: string;

  /**
   * Number of users who have voted for this issue.
   *
   * Voting allows users to express interest or support for an issue,
   * helping with prioritization decisions. Higher vote counts may
   * indicate higher community demand.
   */
  votes: number;

  /**
   * Number of users watching this issue for updates.
   *
   * Watchers receive notifications when the issue is updated.
   * High watch counts may indicate issues of broad interest.
   */
  watches: number;

  /**
   * Entity type discriminator.
   *
   * Always "issue" for issue entities, used for type discrimination
   * in systems that handle multiple entity types.
   */
  type: 'issue';

  /**
   * Optional collection of related URLs and actions for the issue.
   *
   * Provides direct access to various views and operations related
   * to this issue through different interfaces.
   */
  links?: {
    /** API endpoint for this issue's details */
    self: { href: string };
    /** URL to the issue page in Bitbucket web interface */
    html: { href: string };
    /** API endpoint for comments on this issue */
    comments: { href: string };
    /** API endpoint for file attachments on this issue */
    attachments: { href: string };
    /** API endpoint to watch/unwatch this issue */
    watch: { href: string };
    /** API endpoint to vote/unvote for this issue */
    vote: { href: string };
  };
}

/**
 * Issue comment entity representing discussion and feedback on issues.
 *
 * Comments enable collaboration and discussion around issues, allowing
 * team members to ask questions, provide updates, share ideas, and
 * document progress. They form a chronological discussion thread
 * attached to each issue.
 *
 * @example
 * ```typescript
 * const comment: IssueComment = {
 *   id: 98765,
 *   content: {
 *     raw: "I think we should also consider implementing refresh tokens for better security.",
 *     markup: "markdown",
 *     html: "<p>I think we should also consider implementing refresh tokens for better security.</p>"
 *   },
 *   user: {
 *     display_name: "Alice Johnson",
 *     uuid: "{user-uuid}",
 *     account_id: "557058:11111...",
 *     nickname: "alicej",
 *     type: "user"
 *   },
 *   created_on: "2025-09-23T15:30:00.000Z",
 *   updated_on: "2025-09-23T15:30:00.000Z",
 *   issue: {
 *     id: 42
 *   },
 *   type: "issue_comment",
 *   links: {
 *     self: { href: "https://api.bitbucket.org/2.0/repositories/gohcl/bitbucket-mcp/issues/42/comments/98765" },
 *     html: { href: "https://bitbucket.org/gohcl/bitbucket-mcp/issues/42#comment-98765" }
 *   }
 * };
 * ```
 */
export interface IssueComment {
  /**
   * Unique numeric identifier for the comment.
   *
   * Used to reference this specific comment in API calls, links,
   * and when updating or deleting the comment.
   */
  id: number;

  /**
   * Comment content with markup and formatting.
   *
   * Contains the actual text of the comment in various formats,
   * supporting rich text through markdown or other markup languages.
   */
  content: Content;

  /**
   * User who authored the comment.
   *
   * Provides attribution and contact information for the comment author,
   * used for notifications and follow-up discussions.
   */
  user: User;

  /**
   * ISO 8601 timestamp when the comment was created.
   *
   * Set when the comment is first posted and never changes.
   * Used for chronological ordering and age display.
   */
  created_on: string;

  /**
   * ISO 8601 timestamp when the comment was last modified.
   *
   * Updated whenever the comment content is edited. If the comment
   * has never been edited, this will be the same as created_on.
   */
  updated_on: string;

  /**
   * Reference to the parent issue.
   *
   * Contains the ID of the issue this comment belongs to,
   * establishing the relationship between comments and issues.
   */
  issue: {
    /** Numeric ID of the parent issue */
    id: number;
  };

  /**
   * Entity type discriminator.
   *
   * Always "issue_comment" for comment entities, used for type
   * discrimination in systems that handle multiple entity types.
   */
  type: 'issue_comment';

  /**
   * Optional collection of related URLs for the comment.
   *
   * Provides direct access to the comment through different interfaces
   * and API endpoints for management operations.
   */
  links?: {
    /** API endpoint for this comment's details */
    self: { href: string };
    /** URL to view this comment in the Bitbucket web interface */
    html: { href: string };
  };
}
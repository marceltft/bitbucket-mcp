# Architecture Documentation

This document provides a comprehensive overview of the Bitbucket MCP Server architecture, covering design patterns, system components, data flow, and extensibility patterns.

## Table of Contents

- [Overview](#overview)
- [Architectural Principles](#architectural-principles)
- [System Architecture](#system-architecture)
- [Core Infrastructure](#core-infrastructure)
- [Client Architecture](#client-architecture)
- [Tool System Architecture](#tool-system-architecture)
- [Web Interface Architecture](#web-interface-architecture)
- [Type System Architecture](#type-system-architecture)
- [Data Flow](#data-flow)
- [Authentication Architecture](#authentication-architecture)
- [Error Handling Architecture](#error-handling-architecture)
- [Logging Architecture](#logging-architecture)
- [Rate Limiting Architecture](#rate-limiting-architecture)
- [Configuration Architecture](#configuration-architecture)
- [Security Architecture](#security-architecture)
- [Extensibility Patterns](#extensibility-patterns)
- [Performance Considerations](#performance-considerations)
- [Deployment Architecture](#deployment-architecture)

## Overview

The Bitbucket MCP Server is built using a **modular, domain-driven architecture** that provides a comprehensive integration between Claude (via the Model Context Protocol) and the Bitbucket Cloud API. The system emphasizes type safety, separation of concerns, and extensibility through well-defined interfaces and patterns.

### Key Architectural Goals

- **Type Safety**: Full TypeScript implementation with Zod validation
- **Modularity**: Clear separation of concerns with pluggable components
- **Scalability**: Rate limiting and connection pooling for high-throughput scenarios
- **Security**: OAuth 2.0 with secure token storage and input sanitization
- **Maintainability**: Clean abstractions and consistent patterns
- **Extensibility**: Easy addition of new tools and API endpoints

## Architectural Principles

### 1. Domain-Driven Design (DDD)

The system is organized around Bitbucket's domain concepts:

```
Workspace Domain ← Repository Domain ← Branch Domain
                                    ← Pull Request Domain
                                    ← Commit Domain
                                    ← Issue Domain
```

Each domain has its own:
- **Client**: HTTP operations specific to the domain
- **Tools**: MCP tool implementations for domain operations
- **Types**: Domain-specific TypeScript interfaces and schemas

### 2. Single Responsibility Principle

Each component has a focused responsibility:

- **BitbucketClient**: HTTP communication and authentication
- **OAuthService**: Token management and OAuth flows
- **ConfigManager**: Configuration validation and access
- **ErrorHandler**: Centralized error processing and retry logic
- **RateLimiter**: API throttling and backpressure management

### 3. Dependency Inversion

Higher-level modules depend on abstractions, not concrete implementations:

```typescript
// Tools depend on client abstraction
class RepositoryTools extends BaseTool {
  constructor(private client: BitbucketClient) { ... }
}

// Clients depend on OAuth abstraction
class BaseClient {
  constructor(private oauthService: BitbucketOAuthService) { ... }
}
```

### 4. Template Method Pattern

Common functionality is abstracted into base classes:

- **BaseTool**: Common tool operations (validation, formatting, error handling)
- **BaseClient**: Common HTTP operations (authentication, rate limiting, pagination)

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     Bitbucket MCP Server                        │
├─────────────────────────────────────────────────────────────────┤
│  MCP Protocol Layer (Claude Integration)                       │
│  ├── Tool Registry                                             │
│  ├── Request Routing                                           │
│  └── Response Formatting                                       │
├─────────────────────────────────────────────────────────────────┤
│  Tool Module Layer                                             │
│  ├── OAuth Tools      ├── Workspace Tools  ├── Repository Tools│
│  ├── Branch Tools     ├── PR Tools        ├── Commit Tools    │
│  └── Issue Tools                                               │
├─────────────────────────────────────────────────────────────────┤
│  Client Architecture Layer                                     │
│  ├── Base Client (HTTP/Auth/Rate Limiting)                    │
│  ├── Domain Clients (Workspace/Repo/Branch/PR/Commit/Issue)   │
│  └── Facade Client (Unified Interface)                        │
├─────────────────────────────────────────────────────────────────┤
│  Infrastructure Layer                                          │
│  ├── OAuth Service    ├── Token Storage    ├── Error Handler  │
│  ├── Rate Limiter     ├── Logger           ├── Config Manager │
│  └── Web Server                                               │
├─────────────────────────────────────────────────────────────────┤
│  Web Interface Layer                                           │
│  ├── OAuth Callbacks  ├── Log Viewer       ├── Health Checks │
│  └── Status Endpoints                                         │
└─────────────────────────────────────────────────────────────────┘
```

## Core Infrastructure

### Server Orchestrator (`src/index.ts`)

The main server class orchestrates system initialization:

```typescript
class BitbucketMCPServer {
  // Service coordination
  private server: Server;                    // MCP protocol server
  private bitbucketClient: BitbucketClient;  // API client facade
  private oauthService: BitbucketOAuthService; // Authentication
  private webServer: WebServer;              // HTTP interface
  
  // Tool management
  private toolModules: BaseTool[];           // Domain tool modules
  private toolHandlers: Map<string, ToolHandler>; // Tool registry
}
```

**Initialization Sequence:**
1. **Configuration Validation**: Load and validate environment variables
2. **Infrastructure Services**: Initialize logging, error handling, rate limiting
3. **Authentication**: Set up OAuth service and token storage
4. **Client Architecture**: Create domain clients and facade
5. **Tool Registration**: Register all tool modules and handlers
6. **Web Interface**: Start web server for callbacks and monitoring
7. **MCP Integration**: Connect to stdio transport for Claude communication

### Configuration Manager (`src/config.ts`)

Centralized configuration management with type safety:

```typescript
class ConfigManager {
  // Singleton pattern for global access
  private static instance: ConfigManager;
  
  // Type-safe configuration objects
  private config: ServerConfig;
  private oauthConfig: EnhancedBitbucketOAuthConfig;
  private environment: Environment;
  
  // Runtime configuration updates
  updateOAuthTokens(accessToken: string, refreshToken?: string): void;
  validateConfig(): { isValid: boolean; errors: string[] };
}
```

**Configuration Layers:**
1. **Environment Variables**: Raw input from process.env
2. **Zod Validation**: Type coercion and validation
3. **Configuration Building**: Structured configuration objects
4. **Runtime Updates**: OAuth token updates without restart

## Client Architecture

### Domain-Driven Client Design

The client architecture is organized around Bitbucket's domain model:

```
BaseClient (Abstract)
├── Authentication & Rate Limiting
├── HTTP Request/Response Handling
├── Error Handling & Retry Logic
└── Pagination Utilities

Domain-Specific Clients:
├── WorkspaceClient    (Workspace operations)
├── RepositoryClient   (Repository CRUD)
├── BranchClient       (Branch management)
├── PullRequestClient  (PR workflows)
├── CommitClient       (Commit analysis)
└── IssueClient        (Issue tracking)

BitbucketClient (Facade)
└── Unified interface to all domain clients
```

### Base Client (`src/clients/base-client.ts`)

Provides foundational HTTP functionality:

```typescript
abstract class BaseClient {
  // Core HTTP operations
  protected async get<T>(endpoint: string, params?: Record<string, any>): Promise<T>
  protected async post<T>(endpoint: string, data?: any): Promise<T>
  protected async put<T>(endpoint: string, data?: any): Promise<T>
  protected async delete<T>(endpoint: string): Promise<T>
  
  // Advanced features
  protected async getAllPages<T>(): Promise<T[]>     // Pagination handling
  protected async executeRequest<T>(): Promise<T>    // Rate limiting & retry
}
```

**Key Features:**
- **Automatic Authentication**: Bearer token injection via interceptors
- **Token Refresh**: Automatic OAuth token renewal on 401 responses
- **Rate Limiting**: Integration with bottleneck rate limiter
- **Error Handling**: Retry logic for transient failures
- **Request/Response Logging**: Structured logging for debugging

### Domain Clients

Each domain client focuses on specific Bitbucket operations:

**Repository Client:**
```typescript
class RepositoryClient extends BaseClient {
  // Repository lifecycle
  async listRepositories(workspace: string): Promise<Repository[]>
  async getRepository(workspace: string, repoSlug: string): Promise<Repository>
  async createRepository(workspace: string, repo: CreateRepositoryRequest): Promise<Repository>
  async updateRepository(workspace: string, repoSlug: string, updates: UpdateRepositoryRequest): Promise<Repository>
  async deleteRepository(workspace: string, repoSlug: string): Promise<void>
}
```

**Pull Request Client:**
```typescript
class PullRequestClient extends BaseClient {
  // PR workflow
  async createPullRequest(workspace: string, repoSlug: string, pr: CreatePullRequestRequest): Promise<PullRequest>
  async approvePullRequest(workspace: string, repoSlug: string, prId: number): Promise<void>
  async mergePullRequest(workspace: string, repoSlug: string, prId: number): Promise<void>
  
  // Comments and reviews
  async addComment(workspace: string, repoSlug: string, prId: number, content: string): Promise<Comment>
  async getComments(workspace: string, repoSlug: string, prId: number): Promise<Comment[]>
}
```

### Client Facade (`src/clients/bitbucket-client.ts`)

The facade provides a unified interface to all domain clients:

```typescript
class BitbucketClient implements BitbucketClientInterface {
  // Composition of domain clients
  readonly workspace: WorkspaceClient;
  readonly repository: RepositoryClient;
  readonly branch: BranchClient;
  readonly pullRequest: PullRequestClient;
  readonly commit: CommitClient;
  readonly issue: IssueClient;
  
  // Backward compatibility methods
  async getWorkspaces(): Promise<Workspace[]> {
    return this.workspace.getWorkspaces();
  }
}
```

## Tool System Architecture

### Tool Module Organization

Tools are organized into domain-specific modules that inherit from `BaseTool`:

```
BaseTool (Abstract)
├── Input Validation & Sanitization
├── Error Handling & Response Formatting
├── Rate Limiting & Safeguards
└── Logging & Monitoring

Tool Modules:
├── OAuthTools         (Authentication flow)
├── WorkspaceTools     (Workspace management)
├── RepositoryTools    (Repository operations)
├── BranchTools        (Branch management)
├── PullRequestTools   (PR workflows)
├── CommitTools        (Commit analysis)
└── IssueTools         (Issue tracking)
```

### Base Tool (`src/tools/base-tool.ts`)

Provides common tool functionality:

```typescript
abstract class BaseTool {
  // Tool definition
  abstract getTools(): Tool[];                    // MCP tool definitions
  abstract getHandlers(): Map<string, ToolHandler>; // Tool implementations
  
  // Input handling
  protected validateAndSanitizeInput<T>(schema: z.ZodSchema<T>, input: unknown): T
  protected extractWorkspaceAndRepo(args: Record<string, any>): { workspace: string; repo_slug: string }
  
  // Response formatting
  protected createSuccessResponse(data: any): ToolResponse
  protected createErrorResponse(error: any, toolName: string): ToolResponse
  protected createTextResponse(message: string): ToolResponse
  
  // Execution safeguards
  protected async executeWithSafeguards<T>(operation: () => Promise<T>, context: ExecutionContext): Promise<T>
  protected async executeWithRetry<T>(operation: () => Promise<T>, context: RetryContext): Promise<T>
}
```

### Tool Implementation Pattern

Each tool module follows a consistent pattern:

```typescript
class RepositoryTools extends BaseTool {
  getTools(): Tool[] {
    return [
      {
        name: 'create_repository',
        description: 'Create a new repository',
        inputSchema: CreateRepositoryInputSchema,
      },
      // ... other tools
    ];
  }
  
  getHandlers(): Map<string, ToolHandler> {
    return new Map([
      ['create_repository', this.handleCreateRepository.bind(this)],
      // ... other handlers
    ]);
  }
  
  private async handleCreateRepository(args: any): Promise<ToolResponse> {
    return this.createToolResponse(
      async () => {
        const input = this.validateAndSanitizeInput(CreateRepositoryInputSchema, args);
        return await this.client.repository.createRepository(
          input.workspace,
          input.repoSlug,
          input
        );
      },
      {
        toolName: 'create_repository',
        operationName: 'repository_create',
        args: this.sanitizeArgsForLogging(args),
      }
    );
  }
}
```

## Web Interface Architecture

### Modular Web Server

The web server uses a modular service architecture:

```
WebServer (Coordinator)
├── Service Registration & Lifecycle
├── Express Middleware Coordination
├── WebSocket Management
└── Health Check Aggregation

Web Service Modules:
├── OAuthWebService    (OAuth callbacks)
├── WebLogViewerService (Real-time logs)
└── Future services...
```

### Web Server (`src/web-server.ts`)

Orchestrates multiple web service modules:

```typescript
class WebServer implements HealthProvider {
  // Service management
  private services: Map<string, WebServiceModule> = new Map();
  
  // Server lifecycle
  async initialize(): Promise<void>      // Initialize all services
  async start(): Promise<void>           // Start HTTP server
  async stop(): Promise<void>            // Graceful shutdown
  
  // Service coordination
  registerService(service: WebServiceModule): void
  unregisterService(serviceName: string): boolean
  getService<T>(serviceName: string): T | undefined
}
```

### OAuth Web Service (`src/web-oauth.ts`)

Handles OAuth authorization callbacks:

```typescript
class OAuthWebService implements WebServiceModule {
  // OAuth callback handling
  private callbackHandler?: OAuthCallbackHandler;
  
  // Route registration
  registerRoutes(app: express.Application, basePath: string): void {
    app.get(`${basePath}/callback`, this.handleOAuthCallback.bind(this));
    app.get(`${basePath}/oauth/success`, this.renderSuccessPage.bind(this));
    app.get(`${basePath}/oauth/error`, this.renderErrorPage.bind(this));
  }
}
```

### Log Viewer Service (`src/web-log-viewer.ts`)

Provides real-time log monitoring via WebSocket:

```typescript
class WebLogViewerService implements WebServiceModule {
  // WebSocket management
  private wss?: WebSocket.Server;
  private clients: Set<WebSocket> = new Set();
  
  // Real-time log streaming
  setupWebSocket(server: any): void
  private broadcastLog(entry: LogEntry): void
  
  // Log sanitization
  private sanitizeLogEntry(entry: LogEntry): LogEntry
}
```

## Type System Architecture

### Domain-Driven Type Organization

Types are organized by domain with co-located schemas:

```
src/types/
├── common.ts           (Shared types and utilities)
├── index.ts           (Central type exports)
├── workspace/
│   ├── types.ts       (Workspace interfaces)
│   ├── schemas.ts     (Zod validation schemas)
│   └── index.ts       (Domain exports)
├── repository/        (Repository types)
├── branch/           (Branch types)
├── pull-request/     (Pull request types)
├── commit/           (Commit types)
└── issue/            (Issue types)
```

### Type Definition Pattern

Each domain follows a consistent type pattern:

```typescript
// Domain types (interfaces)
export interface Repository {
  uuid: string;
  name: string;
  full_name: string;
  description?: string;
  is_private: boolean;
  owner: Account;
  links: RepositoryLinks;
  // ... other properties
}

// Request/response types
export interface CreateRepositoryRequest {
  name: string;
  description?: string;
  is_private?: boolean;
  scm?: 'git';
  // ... other options
}

// Zod schemas for validation
export const RepositorySchema = z.object({
  uuid: z.string(),
  name: z.string(),
  full_name: z.string(),
  description: z.string().optional(),
  is_private: z.boolean(),
  // ... validation rules
}) satisfies z.ZodType<Repository>;
```

### Schema Validation Strategy

All external inputs are validated using Zod schemas:

```typescript
// Input validation with detailed error messages
const CreateRepositoryInputSchema = z.object({
  workspace: z.string().min(1, 'Workspace is required'),
  name: z.string()
    .min(1, 'Repository name is required')
    .max(63, 'Repository name must be 63 characters or less')
    .regex(/^[a-zA-Z0-9._-]+$/, 'Repository name contains invalid characters'),
  description: z.string().max(1000, 'Description too long').optional(),
  is_private: z.boolean().optional().default(true),
});
```

## Data Flow

### Request Processing Flow

```
1. Claude Request → MCP Protocol → Server
2. Server → Tool Registry → Domain Tool
3. Domain Tool → Input Validation → Sanitization
4. Domain Tool → Rate Limiter → Client
5. Client → Authentication → HTTP Request
6. Bitbucket API → HTTP Response → Client
7. Client → Error Handling → Domain Tool
8. Domain Tool → Response Formatting → Server
9. Server → MCP Protocol → Claude Response
```

### Authentication Flow

```
1. Tool Call → OAuth Check → Token Validation
2. If Invalid → Token Refresh → Retry Request
3. If No Token → Return Auth Required Message
4. If Valid → Proceed with API Request
```

### Error Flow

```
1. Error Occurs → Error Handler → Error Classification
2. If Retryable → Retry Logic → Exponential Backoff
3. If Auth Error → Token Refresh → Retry Once
4. If Final Error → Error Response → User Message
```

## Authentication Architecture

### OAuth 2.0 Implementation

The authentication system implements a complete OAuth 2.0 flow:

```typescript
class BitbucketOAuthService {
  // Authorization flow
  async getAuthorizationUrl(scopes: string[]): Promise<string>
  async exchangeCodeForToken(code: string): Promise<TokenInfo>
  
  // Token management
  async getValidAccessToken(): Promise<string | null>
  async refreshAccessToken(): Promise<TokenInfo>
  async clearTokens(): Promise<void>
  
  // Token persistence
  private async saveTokens(tokenInfo: TokenInfo): Promise<void>
  private async loadTokens(): Promise<TokenInfo | null>
}
```

### Token Storage Architecture

Secure token storage with encryption:

```typescript
class TokenStorage {
  // Encrypted storage
  async saveTokens(tokens: TokenInfo): Promise<void>  // AES-256-CBC encryption
  async loadTokens(): Promise<TokenInfo | null>       // Decryption and validation
  async deleteTokens(): Promise<void>                 // Secure deletion
  
  // Security features
  private encrypt(data: string): string              // Encryption with random IV
  private decrypt(encryptedData: string): string     // Decryption with validation
}
```

### Authentication Integration

Authentication is seamlessly integrated into HTTP clients:

```typescript
// Request interceptor adds authentication
this.client.interceptors.request.use(async (config) => {
  const token = await this.oauthService.getValidAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor handles token refresh
this.client.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401 && !error.config._retry) {
      const newToken = await this.oauthService.refreshAccessToken();
      error.config.headers.Authorization = `Bearer ${newToken.accessToken}`;
      return this.client.request(error.config);
    }
    throw error;
  }
);
```

## Error Handling Architecture

### Centralized Error Management

The error handling system provides consistent error processing:

```typescript
class ErrorHandler {
  // Retry logic with exponential backoff
  async withRetry<T>(operation: () => Promise<T>, context: RetryContext): Promise<T>
  
  // Error classification and response formatting
  createErrorResponse(error: Error, toolName: string): ToolResponse
  handleValidationError(error: ValidationError, toolName: string): never
  
  // Specific error types
  isRetryableError(error: Error): boolean
  isAuthenticationError(error: Error): boolean
  isRateLimitError(error: Error): boolean
}
```

### Error Classification

Errors are classified for appropriate handling:

```typescript
// Retryable errors (network issues, rate limits)
const RetryableErrors = [
  'ECONNRESET', 'ENOTFOUND', 'ECONNREFUSED',
  'TIMEOUT', 'RATE_LIMITED'
];

// Authentication errors (token expired, invalid)
const AuthErrors = [401, 403];

// Client errors (bad request, not found)
const ClientErrors = [400, 404, 422];

// Server errors (internal server error, service unavailable)
const ServerErrors = [500, 502, 503, 504];
```

### Retry Strategy

Sophisticated retry logic with exponential backoff:

```typescript
const retryConfig = {
  maxRetries: 3,                 // Maximum retry attempts
  baseDelay: 1000,              // Initial delay (1 second)
  maxDelay: 30000,              // Maximum delay (30 seconds)
  backoffFactor: 2,             // Exponential backoff multiplier
  jitter: true,                 // Add randomness to prevent thundering herd
};
```

## Logging Architecture

### Multi-Transport Logging System

The logging system supports multiple output targets:

```typescript
// Transport configuration
const transports = [
  new ConsoleTransport({        // Development debugging
    level: 'debug',
    format: 'pretty'
  }),
  new FileTransport({           // Production logging
    level: 'info',
    filename: 'bitbucket-mcp.log',
    format: 'json'
  }),
  new WebSocketTransport({      // Real-time monitoring
    level: 'info',
    maxEntries: 1000
  }),
  new MemoryTransport({         // In-memory buffering
    level: 'debug',
    maxEntries: 500
  })
];
```

### Structured Logging

All log entries follow a structured format:

```typescript
interface LogEntry {
  timestamp: string;            // ISO 8601 timestamp
  level: LogLevel;             // error|warn|info|debug
  message: string;             // Human-readable message
  service: string;             // Service name
  operation?: string;          // Operation identifier
  duration?: number;           // Operation duration (ms)
  error?: ErrorInfo;           // Error details (if applicable)
  metadata?: Record<string, any>; // Additional context
}
```

### Log Sanitization

Sensitive information is automatically redacted:

```typescript
const sensitivePatterns = [
  /client_secret/i,
  /access_token/i,
  /refresh_token/i,
  /authorization/i,
  /password/i,
];

function sanitizeLogEntry(entry: LogEntry): LogEntry {
  // Recursively scan and redact sensitive values
  return deepSanitize(entry, sensitivePatterns);
}
```

## Rate Limiting Architecture

### Token Bucket Algorithm

Rate limiting uses a sophisticated token bucket implementation:

```typescript
class RateLimiter {
  // Token bucket configuration
  private maxConcurrent: number;        // Maximum simultaneous requests
  private minTime: number;              // Minimum time between requests
  private reservoir: number;            // Bucket capacity
  private reservoirRefreshAmount: number; // Tokens added per interval
  private reservoirRefreshInterval: number; // Refresh frequency
  
  // Priority queue for request scheduling
  private priorityQueue: PriorityQueue<Request>;
  
  // Execution with backpressure handling
  async execute<T>(operation: () => Promise<T>, context: RequestContext): Promise<T>
}
```

### Priority-Based Scheduling

Requests are prioritized to ensure critical operations complete first:

```typescript
enum Priority {
  CRITICAL = 1,    // Authentication, token refresh
  HIGH = 2,        // User-initiated operations
  NORMAL = 5,      // Standard API calls
  LOW = 8,         // Background operations
  BATCH = 10       // Bulk operations
}
```

### Adaptive Rate Limiting

The rate limiter adapts to API responses:

```typescript
// Detect rate limiting from API responses
if (response.status === 429) {
  const retryAfter = response.headers['retry-after'];
  await this.adaptRateLimit(retryAfter);
}

// Adjust rate limiting parameters
private async adaptRateLimit(retryAfter: number): Promise<void> {
  this.temporarySlowdown = Math.max(retryAfter * 1000, this.minTime * 2);
  setTimeout(() => this.temporarySlowdown = 0, retryAfter * 1000);
}
```

## Security Architecture

### Input Sanitization

All external inputs are sanitized to prevent injection attacks:

```typescript
function sanitizeString(input: string): string {
  return input
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '') // Remove scripts
    .replace(/javascript:/gi, '')                                        // Remove javascript: URLs
    .replace(/on\w+\s*=/gi, '')                                         // Remove event handlers
    .replace(/[\x00-\x1F\x7F]/g, '')                                    // Remove control characters
    .trim();                                                            // Remove whitespace
}
```

### Secure Token Storage

OAuth tokens are encrypted before storage:

```typescript
class TokenStorage {
  private encrypt(data: string): string {
    const iv = crypto.randomBytes(16);                           // Random initialization vector
    const cipher = crypto.createCipher('aes-256-cbc', this.encryptionKey);
    const encrypted = cipher.update(data, 'utf8', 'hex') + cipher.final('hex');
    return iv.toString('hex') + ':' + encrypted;                 // IV:encryptedData format
  }
  
  private decrypt(encryptedData: string): string {
    const [ivHex, encrypted] = encryptedData.split(':');
    const iv = Buffer.from(ivHex, 'hex');
    const decipher = crypto.createDecipher('aes-256-cbc', this.encryptionKey);
    return decipher.update(encrypted, 'hex', 'utf8') + decipher.final('utf8');
  }
}
```

### Request Validation

All API requests include security headers and validation:

```typescript
// Security headers
const securityHeaders = {
  'X-Content-Type-Options': 'nosniff',     // Prevent MIME sniffing
  'X-Frame-Options': 'DENY',               // Prevent clickjacking
  'X-XSS-Protection': '1; mode=block',     // Enable XSS protection
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};

// Request validation
function validateRequest(req: express.Request): void {
  // Size limits
  if (req.body && JSON.stringify(req.body).length > MAX_REQUEST_SIZE) {
    throw new ValidationError('Request too large');
  }
  
  // Content type validation
  if (req.method === 'POST' && !req.is('application/json')) {
    throw new ValidationError('Invalid content type');
  }
}
```

## Extensibility Patterns

### Adding New Tools

To add a new tool category:

1. **Create Domain Client**:
```typescript
class NewDomainClient extends BaseClient {
  async newOperation(params: NewOperationParams): Promise<NewResult> {
    return this.get<NewResult>(`/new-domain/${params.id}`, {
      operationName: 'new_operation',
    });
  }
}
```

2. **Create Tool Module**:
```typescript
class NewDomainTools extends BaseTool {
  getTools(): Tool[] {
    return [{
      name: 'new_tool',
      description: 'Performs new operation',
      inputSchema: NewToolInputSchema,
    }];
  }
  
  getHandlers(): Map<string, ToolHandler> {
    return new Map([
      ['new_tool', this.handleNewTool.bind(this)],
    ]);
  }
}
```

3. **Register with Server**:
```typescript
// In BitbucketMCPServer.initializeToolModules()
this.toolModules.push(new NewDomainTools(this.bitbucketClient));
```

### Adding Web Services

To add a new web service module:

```typescript
class NewWebService implements WebServiceModule {
  readonly name = 'new-service';
  readonly enabled = true;
  
  registerRoutes(app: express.Application, basePath: string): void {
    app.get(`${basePath}/new-endpoint`, this.handleNewEndpoint.bind(this));
  }
  
  getInfo(): ServiceInfo {
    return {
      name: this.name,
      paths: { endpoint: '/new-endpoint' },
    };
  }
}

// Register with web server
webServer.registerService(new NewWebService());
```

### Custom Authentication

To add alternative authentication methods:

```typescript
interface AuthProvider {
  authenticate(credentials: any): Promise<AuthResult>;
  getValidToken(): Promise<string | null>;
  refreshToken(): Promise<AuthResult>;
}

class CustomAuthProvider implements AuthProvider {
  // Implement custom authentication logic
}
```

## Performance Considerations

### Connection Pooling

HTTP connections are pooled for optimal performance:

```typescript
const httpAgent = new http.Agent({
  keepAlive: true,                    // Reuse connections
  maxSockets: 50,                     // Maximum concurrent connections
  maxFreeSockets: 10,                 // Keep connections alive
  timeout: 30000,                     // Connection timeout
});
```

### Request Batching

Multiple API requests can be batched for efficiency:

```typescript
async function batchRequests<T>(
  requests: Array<() => Promise<T>>,
  batchSize: number = 5
): Promise<T[]> {
  const results: T[] = [];
  
  for (let i = 0; i < requests.length; i += batchSize) {
    const batch = requests.slice(i, i + batchSize);
    const batchResults = await Promise.all(batch.map(req => req()));
    results.push(...batchResults);
  }
  
  return results;
}
```

### Memory Management

Pagination and streaming prevent memory exhaustion:

```typescript
// Paginated data processing
async function processAllItems<T>(
  fetcher: (page: number) => Promise<T[]>,
  processor: (items: T[]) => Promise<void>
): Promise<void> {
  let page = 1;
  let hasMore = true;
  
  while (hasMore) {
    const items = await fetcher(page);
    await processor(items);
    hasMore = items.length > 0;
    page++;
  }
}
```

### Caching Strategy

Response caching reduces API calls:

```typescript
class ResponseCache {
  private cache = new Map<string, CacheEntry>();
  private readonly ttl = 5 * 60 * 1000; // 5 minutes
  
  get<T>(key: string): T | null {
    const entry = this.cache.get(key);
    if (entry && Date.now() - entry.timestamp < this.ttl) {
      return entry.data;
    }
    return null;
  }
  
  set<T>(key: string, data: T): void {
    this.cache.set(key, { data, timestamp: Date.now() });
  }
}
```

## Deployment Architecture

### Production Configuration

Production deployments require specific configurations:

```bash
# Production environment variables
NODE_ENV=production
LOG_LEVEL=warn
ENABLE_FILE_LOGGING=true
ENABLE_CONSOLE_LOGGING=false
RATE_LIMIT_MAX_CONCURRENT=5
RATE_LIMIT_MIN_TIME=200
TOKEN_ENCRYPTION_KEY=production-grade-encryption-key
```

### Health Monitoring

Comprehensive health checks for production monitoring:

```typescript
// Health check endpoint aggregation
async function getSystemHealth(): Promise<SystemHealth> {
  const checks = await Promise.allSettled([
    checkDatabaseConnection(),
    checkAPIConnectivity(),
    checkTokenValidity(),
    checkDiskSpace(),
    checkMemoryUsage(),
  ]);
  
  return aggregateHealthResults(checks);
}
```

### Container Deployment

Docker configuration for containerized deployment:

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY dist/ ./dist/
EXPOSE 8080
CMD ["node", "dist/index.js"]
```

### Scaling Considerations

For high-throughput scenarios:

1. **Horizontal Scaling**: Multiple server instances with load balancing
2. **Rate Limit Coordination**: Shared rate limiting across instances
3. **Token Sharing**: Centralized token storage (Redis, database)
4. **Connection Pooling**: Optimize HTTP connection reuse

This architectural documentation provides a comprehensive foundation for understanding, maintaining, and extending the Bitbucket MCP Server system.
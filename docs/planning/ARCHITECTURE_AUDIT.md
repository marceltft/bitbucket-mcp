# Current Architecture Audit: OAuth & Web Server Infrastructure

**Document**: Task 1.2 - Architecture Documentation Audit
**Date**: 2025-10-23
**Status**: Complete
**Purpose**: Document components to be removed in v2.0 before deletion

## 1. OAuth 2.0 Service Architecture

### File: `src/oauth-service.ts` (~650 lines)

#### Class: `BitbucketOAuthService`

**Purpose**: Complete OAuth 2.0 Authorization Code flow implementation with automatic token refresh

**Key Responsibilities**:
1. Generate OAuth authorization URLs for user consent
2. Exchange authorization codes for access/refresh tokens
3. Automatically refresh tokens when expiration approaches (5-minute buffer)
4. Prevent concurrent refresh operations (singleton pattern)
5. Provide valid access tokens to BitbucketClient
6. Integrate with TokenStorage for persistent token storage

**Key Methods**:
- `getAuthorizationUrl(scopes)` - Generates URL for user to authorize
- `exchangeCodeForToken(code)` - Exchanges auth code for tokens
- `getValidAccessToken()` - Returns current valid token (refreshes if needed)
- `setTokenRefreshCallback(callback)` - Notifies of token changes
- `validateToken()` - Validates token is properly formed

**Dependencies**:
- `simple-oauth2` library (OAuth 2.0 client)
- `TokenStorage` (encrypted token persistence)
- Bitbucket OAuth endpoints:
  - `https://bitbucket.org/site/oauth2/authorize` (authorization)
  - `https://bitbucket.org/site/oauth2/access_token` (token exchange)
  - `https://bitbucket.org/site/oauth2/authorize/refresh_token` (refresh)

**Token Lifecycle**:
```
1. User initiates authentication
   ↓
2. OAuth service generates auth URL
   ↓
3. User visits URL and authorizes (via browser)
   ↓
4. OAuth provider redirects to callback with code
   ↓
5. Web server receives code at /callback
   ↓
6. OAuth service exchanges code for tokens
   ↓
7. Tokens stored in TokenStorage (encrypted)
   ↓
8. Client uses token for API requests
   ↓
9. Token refresh triggered (every request checks expiration)
   ↓
10. New tokens stored, cycle continues
```

### File: `src/token-storage.ts` (~200 lines)

#### Class: `TokenStorage`

**Purpose**: Secure encrypted storage of OAuth tokens with caching

**Encryption Details**:
- Algorithm: AES encryption with HMAC-SHA256 integrity
- Key source: `TOKEN_ENCRYPTION_KEY` environment variable
- File location: `TOKEN_STORAGE_FILE_PATH` (default: `.claude/tokens.enc`)
- Atomic operations: Uses temp files to prevent corruption

**Key Methods**:
- `storeTokens(tokenData)` - Encrypts and writes tokens to disk
- `getTokens()` - Decrypts and retrieves tokens from disk
- `clearTokens()` - Securely deletes stored tokens
- `validateTokens()` - Checks token format and expiration

**Caching Strategy**:
- In-memory cache with TTL (300 seconds)
- Reduces file system access during high-frequency API usage
- Automatic invalidation on token refresh

**Dependencies**:
- `crypto-js` library (AES encryption)
- Node.js `crypto` (HMAC-SHA256)
- File system access with atomic write operations

## 2. Web Server Infrastructure

### File: `src/web-server.ts` (~200 lines)

#### Class: `WebServer`

**Purpose**: Modular Express server coordinator for multiple web services

**Server Configuration**:
- Port: `MCP_SERVER_PORT` (default: 8081)
- CORS enabled for local development
- Middleware: Express parsers, security headers
- Lifecycle: Initialize → Start → Shutdown

**Core Endpoints**:
- `GET /` - Root status endpoint
- `GET /health` - Health check aggregation
- `GET /status` - Server status information

**Service Registration**:
- OAuth service module
- Log viewer WebSocket service
- Health check providers

**Key Methods**:
- `initialize()` - Setup Express, middleware, services
- `start()` - Bind to port and listen
- `shutdown()` - Graceful shutdown with service cleanup
- `registerService(module)` - Register new service module

**Dependencies**:
- `express` framework
- `cors` middleware
- HTTP server (Node.js)

### File: `src/web-oauth.ts` (~150 lines)

#### Class: `OAuthWebModule`

**Purpose**: Express route handlers for OAuth callback flow

**Endpoints**:
- `GET /callback` - OAuth redirect endpoint
  - Receives: `code`, `error`, `error_description` query params
  - Returns: HTML page showing authorization result
  - Actions:
    - Validates state parameter (CSRF protection)
    - Exchanges code for tokens
    - Stores tokens in TokenStorage
    - Shows success/error message to user
    - Can auto-close browser window

**Callback URL**:
- Configured in Bitbucket OAuth Consumer: `http://localhost:8081/callback`
- Must match registered redirect URI in Bitbucket settings
- Only accepts requests from localhost (security)

**Error Handling**:
- Invalid state parameter → CSRF attack detected
- Missing code and error → Invalid request
- Token exchange failure → Shows error to user
- User denies authorization → Shows user refusal message

**Key Methods**:
- `handleCallback(req, res)` - Main callback handler
- `validateState(state)` - CSRF protection check
- `sendSuccessResponse(res)` - Display success to user
- `sendErrorResponse(res, error)` - Display error to user

**Dependencies**:
- `OAuthService` for token exchange
- `TokenStorage` for persistence
- Session state management for CSRF

### File: `src/web-log-viewer.ts` (~300 lines)

#### Class: `LogViewerWebModule`

**Purpose**: Real-time web-based log viewer with WebSocket streaming

**Endpoints**:
- `GET /logs` - Log viewer HTML page
- `WebSocket /logs/stream` - Real-time log streaming

**Features**:
- In-memory log entry buffer (configurable max entries)
- Real-time updates via WebSocket
- Log filtering by level (ERROR, WARN, INFO, DEBUG)
- Log filtering by timestamp range
- HTML interface with search and pagination
- Auto-refresh when new logs arrive

**Web Interface**:
- Scrollable log display
- Level-based color coding
- Timestamp for each entry
- Ability to clear log buffer
- Real-time update notifications

**Key Methods**:
- `getLogsPage(req, res)` - Serve log viewer HTML
- `handleLogStream(ws)` - WebSocket connection handler
- `broadcastLog(entry)` - Notify all connected clients of new log
- `addLogEntry(entry)` - Add to buffer and broadcast
- `getLogBuffer()` - Retrieve all buffered logs

**Dependencies**:
- `ws` library (WebSocket server)
- Integrated with `logger.ts` for log capture
- HTML/JavaScript frontend code embedded in response

### File: `src/web-interfaces.ts` (~100 lines)

**Purpose**: TypeScript type definitions for web services

**Key Types**:
- `WebServerConfig` - Server configuration interface
- `WebServiceModule` - Interface for pluggable services
- `HealthProvider` - Interface for health check providers
- `HealthInfo` - Health check response format
- `WebLogger` - Logger interface for web services

## 3. Integration Points

### Initialization Sequence (in `src/index.ts`)

```typescript
1. Load configuration
2. Initialize OAuth service
3. Create TokenStorage instance
4. Initialize web server
5. Register OAuth web module
6. Register log viewer module
7. Start web server on configured port
8. Register MCP tools (including OAuth tools)
9. Start MCP server
```

### OAuth Tool Usage

#### Tool: `get_auth_url`
- Calls: `oauthService.getAuthorizationUrl(scopes)`
- Returns: Authorization URL for user to visit
- Starts: Web server to receive callback
- Client action: User visits URL in browser

#### Tool: `exchange_code_for_token`
- Waits for: User to complete authorization in browser
- Receives: Code via POST to `/callback`
- Calls: `oauthService.exchangeCodeForToken(code)`
- Returns: Confirmation that tokens obtained
- Stores: Tokens in TokenStorage (encrypted)

### API Client Integration

**File**: `src/clients/bitbucket-client.ts`
```typescript
// Current implementation
constructor(
  private oauthService: BitbucketOAuthService,
  private rateLimiter: RateLimiter
)

// Every API request:
const token = await oauthService.getValidAccessToken();
headers['Authorization'] = `Bearer ${token}`;
// Token auto-refreshes if expired (within 5-min buffer)
```

## 4. Dependencies to Remove

### npm Packages

| Package | Purpose | Size | Required By |
|---------|---------|------|------------|
| `simple-oauth2` | OAuth 2.0 client | ~50KB | oauth-service.ts |
| `express` | Web server | ~50KB | web-server.ts |
| `@types/express` | Express types | ~20KB | TypeScript |
| `ws` | WebSocket library | ~100KB | web-log-viewer.ts |
| `@types/ws` | WebSocket types | ~10KB | TypeScript |
| `crypto-js` | AES encryption | ~20KB | token-storage.ts |
| `@types/crypto-js` | Crypto types | ~10KB | TypeScript |
| **Total** | | **~260KB** | |

### Code Lines to Remove

| File | Lines | Reason |
|------|-------|--------|
| oauth-service.ts | ~650 | Entire OAuth implementation |
| web-server.ts | ~200 | Web server coordinator |
| web-oauth.ts | ~150 | OAuth callback handler |
| web-log-viewer.ts | ~300 | Log viewer WebSocket service |
| web-interfaces.ts | ~100 | Web types |
| token-storage.ts | ~200 | Encrypted token storage |
| tools/oauth-tools.ts | ~150 | OAuth MCP tools |
| log-transport.ts | ~150 | Web log transport |
| **Total** | **~1,900** | All OAuth/web infrastructure |

## 5. Files Not Affected

These files use OAuth but will be refactored (not deleted):

### Files Using OAuth Service

| File | Usage | v2.0 Approach |
|------|-------|---------------|
| `src/index.ts` | Initializes OAuth service | Remove OAuth init, add auth validation |
| `src/config.ts` | OAuth config schema | Replace with token auth schema |
| `src/types.ts` | OAuth config types | Replace with token auth types |
| `src/bitbucket-client.ts` | Gets tokens from OAuth | Use AuthService instead |
| `src/logger.ts` | Optional web transport | Remove web transport |
| `src/tools/index.ts` | Registers OAuth tools | Remove OAuth tool registration |
| `src/error-handler.ts` | OAuth error handling | Update for token auth errors |

## 6. Component Dependency Diagram

```
Current Architecture (v1.x):
================================

┌─────────────────────────────────────────┐
│         MCP Server (index.ts)           │
├─────────────────────────────────────────┤
│                                         │
│  ┌────────────────────────────────────┐ │
│  │    OAuth Tools (2 tools)           │ │
│  │  - get_auth_url                    │ │
│  │  - exchange_code_for_token         │ │
│  └────────────────────────────────────┘ │
│                │                        │
│                ↓                        │
│  ┌────────────────────────────────────┐ │
│  │  BitbucketClient (api calls)       │ │
│  └────────────────────────────────────┘ │
│                │                        │
│                ↓                        │
│  ┌────────────────────────────────────┐ │
│  │  OAuthService                      │ │
│  │  - getValidAccessToken()           │ │
│  │  - exchangeCodeForToken()          │ │
│  │  - Token refresh logic             │ │
│  └────────────────────────────────────┘ │
│         │              │                │
│         ↓              ↓                │
│  ┌─────────────┐  ┌──────────────────┐ │
│  │TokenStorage │  │OAuth Callback    │ │
│  │(encrypted)  │  │Handler           │ │
│  └─────────────┘  └──────────────────┘ │
│         │              │                │
│         ↓              ↓                │
│  ┌──────────────────────────────────┐  │
│  │  WebServer (Express)             │  │
│  │  - /callback endpoint            │  │
│  │  - /logs endpoint                │  │
│  │  - /health endpoint              │  │
│  │  - WebSocket for logs            │  │
│  └──────────────────────────────────┘  │
│                │                        │
│                ↓                        │
│  ┌──────────────────────────────────┐  │
│  │  External Services               │  │
│  │  - Bitbucket OAuth endpoints     │  │
│  │  - Browser for authorization     │  │
│  │  - File system (token.enc)       │  │
│  └──────────────────────────────────┘  │
└─────────────────────────────────────────┘
```

## 7. Data Flow: OAuth Authorization

```
User/Claude                           MCP Server                        Bitbucket
     │                                    │                                 │
     ├─────── Call: get_auth_url ────────→│                                │
     │                                    │                                │
     │                              Start WebServer                         │
     │                                    │                                │
     │                           Generate auth URL                         │
     │                                    │                                │
     │←── Return auth URL with                                             │
     │    http://localhost:8081/callback ───┐                             │
     │                                      │                             │
     ├─── User visits auth URL ────────────────────────────────────────────→│
     │                                      │                             │
     │                                      │←── Display auth page ────────┤
     │                                      │                             │
     ├────────── User clicks "Grant" ─────────────────────────────────────→│
     │                                      │                             │
     │                                      │←── Redirect to /callback ────┤
     │                                      │     with code=XXX           │
     │                                      │                             │
     │                                      │ Receive code on /callback   │
     │                                      │ Exchange code for tokens    │
     │                                      │ Encrypt & store tokens      │
     │                                      │                             │
     │← Success page shown to user ────────┘                             │
     │   (can auto-close)                                                 │
     │                                                                     │
     ├── Call: exchange_code_for_token →│                                │
     │                                    │ Return stored tokens          │
     │←──────────────────────────────────┤                                │
     │                                    │                                │
   Done! Now can use API tools                                             │
```

## 8. Security Considerations Being Removed

### Currently Removed in v2.0

1. **Token Encryption**: AES encryption of stored tokens
   - v2.0: Uses OS-level security (environment variables, locked down)

2. **CSRF Protection in OAuth**: State parameter validation
   - v2.0: N/A - no OAuth flow

3. **Token Refresh Buffer**: 5-minute expiration buffer
   - v2.0: N/A - tokens don't expire

4. **Concurrent Refresh Protection**: Singleton pattern to prevent simultaneous refreshes
   - v2.0: N/A - no refresh needed

### Security Maintained in v2.0

1. **Basic Auth**: Username + token authenticated every request
2. **HTTPS**: All API communication is encrypted
3. **Bitbucket API**: Rate limiting, permissions validation
4. **Environment Variables**: Credentials via env vars (no code storage)

## 9. Timeline for Component Removal

These components will be deleted in Phase 4 (OAuth Removal):

1. ✅ Identified
2. ⏳ Dependencies removed (Phase 4)
3. ⏳ Files deleted (Phase 4)
4. ⏳ Build verified (Phase 6)
5. ⏳ Tests updated (Phase 6)

## Summary

**Total components to remove: 8 files, ~1,900 lines of code**
- OAuth service: 650 lines
- Web server infrastructure: 650 lines
- Token storage/encryption: 200 lines
- Type definitions: 100 lines
- Tool definitions: 150 lines

**Impact**: Simplifies from complex OAuth + web server to simple token-based auth with file logging.

---

**Task 1.2 Status**: ✅ COMPLETE

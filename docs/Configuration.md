# Configuration Guide

This document provides comprehensive information about configuring the Bitbucket MCP Server, including environment variables, authentication options, and advanced configuration patterns.

## Table of Contents

- [Overview](#overview)
- [Configuration Architecture](#configuration-architecture)
- [Environment Variables](#environment-variables)
- [Authentication Methods](#authentication-methods)
- [Server Configuration](#server-configuration)
- [Logging Configuration](#logging-configuration)
- [Rate Limiting Configuration](#rate-limiting-configuration)
- [Token Storage Configuration](#token-storage-configuration)
- [Web Server Configuration](#web-server-configuration)
- [Pull Request Configuration](#pull-request-configuration)
- [Configuration Validation](#configuration-validation)
- [Configuration Examples](#configuration-examples)
- [Security Considerations](#security-considerations)
- [Troubleshooting](#troubleshooting)

## Overview

The Bitbucket MCP Server uses a comprehensive configuration system built on top of Zod schemas for type-safe validation and environment variable management. The configuration is managed by the `ConfigManager` singleton class, which validates all settings on startup and provides type-safe access throughout the application.

### Key Features

- **Type-Safe Configuration**: All configuration values are validated using Zod schemas
- **Environment Variable Validation**: Comprehensive validation with clear error messages
- **Hot Configuration Updates**: OAuth tokens can be updated at runtime
- **Configuration Sanitization**: Sensitive values are redacted in logs
- **Flexible Defaults**: Sensible defaults for development and production environments

## Configuration Architecture

The configuration system is organized into several layers:

```
Environment Variables (.env file)
         ↓
    Zod Validation (EnvironmentSchema)
         ↓
    Configuration Building (buildConfigs)
         ↓
    Typed Configuration Objects
    ├── ServerConfig
    ├── EnhancedBitbucketOAuthConfig
    └── Individual Service Configs
```

### Configuration Manager

The `ConfigManager` class serves as the central configuration coordinator:

- **Singleton Pattern**: Ensures consistent configuration across the application
- **Lazy Initialization**: Configuration is loaded and validated on first access
- **Runtime Updates**: OAuth tokens can be updated without server restart
- **Validation**: Comprehensive validation with detailed error reporting

## Environment Variables

All configuration is controlled through environment variables. Create a `.env` file in the project root based on `.env.sample`.

### Required Variables

```bash
# OAuth Credentials (Required for API access)
BITBUCKET_CLIENT_ID=your_oauth_client_id_here
BITBUCKET_CLIENT_SECRET=your_oauth_client_secret_here
```

### Authentication Variables

```bash
# Pre-obtained tokens (optional - skips OAuth flow)
BITBUCKET_ACCESS_TOKEN=your_access_token_here
BITBUCKET_REFRESH_TOKEN=your_refresh_token_here
```

### Server Variables

```bash
# Server port for web interface and OAuth callbacks
MCP_SERVER_PORT=8080                    # Default: 8080

# Node environment
NODE_ENV=development                    # Default: development
```

### Logging Variables

```bash
# Log level control
LOG_LEVEL=info                          # Default: info (error|warn|info|debug)

# Logging transports
ENABLE_LOG_VIEWER=true                  # Default: true
ENABLE_CONSOLE_LOGGING=true             # Default: true
ENABLE_FILE_LOGGING=false               # Default: false
LOG_FILE_PATH=./logs/bitbucket-mcp.log  # Default: ./logs/bitbucket-mcp.log

# Log viewer configuration
LOG_VIEWER_MAX_ENTRIES=1000             # Default: 1000
ENABLE_STRUCTURED_LOGGING=true          # Default: true
```

### Rate Limiting Variables

```bash
# Concurrency limits
RATE_LIMIT_MAX_CONCURRENT=10            # Default: 10

# Timing controls
RATE_LIMIT_MIN_TIME=100                 # Default: 100ms

# Token bucket configuration
RATE_LIMIT_RESERVOIR=100                # Default: 100
RATE_LIMIT_RESERVOIR_REFRESH_AMOUNT=100 # Default: 100
RATE_LIMIT_RESERVOIR_REFRESH_INTERVAL=60000  # Default: 60000ms (1 minute)
```

### Security Variables

```bash
# Token encryption (recommended for production)
TOKEN_ENCRYPTION_KEY=your-32-character-or-longer-encryption-key
TOKEN_STORAGE_FILE_PATH=./tokens.enc    # Default: ./tokens.enc
```

### Pull Request Variables

```bash
# PR behavior configuration
AUTO_CLOSE_BRANCH_ON_PR_MERGE=true      # Default: true
```

## Authentication Methods

The server supports multiple authentication methods to accommodate different use cases and environments.

### 1. OAuth 2.0 (Recommended)

OAuth 2.0 provides the most secure and flexible authentication method:

```bash
# Required for OAuth
BITBUCKET_CLIENT_ID=your_client_id
BITBUCKET_CLIENT_SECRET=your_client_secret

# Optional for enhanced security
TOKEN_ENCRYPTION_KEY=your-encryption-key
```

**Setup Process:**
1. Create OAuth consumer in Bitbucket Settings → OAuth
2. Set callback URL to `http://localhost:8080/callback`
3. Grant permissions: Repositories (Read/Write), Pull requests (Read/Write)
4. Use `get_auth_url` tool to start authentication flow

**Benefits:**
- Fine-grained permission scopes
- Automatic token refresh
- Secure token storage
- No password management required

### 2. Pre-obtained Tokens

For automated environments or when tokens are managed externally:

```bash
BITBUCKET_CLIENT_ID=your_client_id
BITBUCKET_CLIENT_SECRET=your_client_secret
BITBUCKET_ACCESS_TOKEN=your_access_token
BITBUCKET_REFRESH_TOKEN=your_refresh_token
```

**Use Cases:**
- CI/CD environments
- Server-to-server integrations
- When tokens are managed by external systems

### 3. Development Authentication

For local development and testing, you can use app passwords:

```bash
# Note: App passwords are not directly supported by this server
# but can be used to obtain initial tokens through OAuth flow
```

## Server Configuration

### Port Configuration

The server runs a web interface for OAuth callbacks and log viewing:

```bash
MCP_SERVER_PORT=8080  # Port for web interface
```

**Port Selection Guidelines:**
- **Development**: Use 8080 (default)
- **Production**: Use environment-specific ports
- **Multiple Instances**: Use different ports for each instance

### Environment Settings

```bash
NODE_ENV=development  # development|production|test
```

**Environment Effects:**
- **Development**: Enhanced logging, relaxed security
- **Production**: Optimized performance, strict security
- **Test**: Minimal logging, mock configurations

## Logging Configuration

The server supports multiple logging transports with extensive configurability.

### Log Levels

```bash
LOG_LEVEL=info  # error|warn|info|debug
```

**Level Guidelines:**
- **error**: Production systems, only critical issues
- **warn**: Production systems with enhanced monitoring
- **info**: Development and staging environments
- **debug**: Troubleshooting and development

### Transport Configuration

#### Console Logging

```bash
ENABLE_CONSOLE_LOGGING=true  # Enable/disable console output
```

**Features:**
- Pretty-printed output in development
- Structured JSON in production
- Color-coded log levels
- Error stack traces

#### File Logging

```bash
ENABLE_FILE_LOGGING=false
LOG_FILE_PATH=./logs/bitbucket-mcp.log
```

**Features:**
- JSON format for log aggregation
- Automatic log rotation
- Structured metadata
- Error context preservation

#### Web Log Viewer

```bash
ENABLE_LOG_VIEWER=true
LOG_VIEWER_MAX_ENTRIES=1000
```

**Features:**
- Real-time log streaming via WebSockets
- Web-based log filtering and search
- Automatic log sanitization
- Export capabilities

### Structured Logging

```bash
ENABLE_STRUCTURED_LOGGING=true
```

**Benefits:**
- Consistent log format across services
- Enhanced searchability
- Automatic correlation IDs
- Performance metrics

## Rate Limiting Configuration

The server implements sophisticated rate limiting to respect Bitbucket API limits while maintaining performance.

### Algorithm: Token Bucket

The rate limiter uses a token bucket algorithm that provides:
- **Burst Capacity**: Handle sudden spikes in requests
- **Sustained Rate**: Maintain consistent throughput
- **Backpressure**: Graceful handling of rate limit exceeded

### Configuration Options

#### Concurrency Control

```bash
RATE_LIMIT_MAX_CONCURRENT=10  # Maximum simultaneous requests
```

**Guidelines:**
- **Small Teams**: 5-10 concurrent requests
- **Medium Teams**: 10-20 concurrent requests
- **Large Organizations**: 20-50 concurrent requests

#### Timing Control

```bash
RATE_LIMIT_MIN_TIME=100  # Minimum milliseconds between requests
```

**Calculation:**
- 100ms = 10 requests per second
- 200ms = 5 requests per second
- 50ms = 20 requests per second

#### Token Bucket Parameters

```bash
RATE_LIMIT_RESERVOIR=100                      # Initial token capacity
RATE_LIMIT_RESERVOIR_REFRESH_AMOUNT=100       # Tokens added per interval
RATE_LIMIT_RESERVOIR_REFRESH_INTERVAL=60000   # Refresh interval (1 minute)
```

**Example Configuration for Different Scenarios:**

**High-Volume Development:**
```bash
RATE_LIMIT_MAX_CONCURRENT=20
RATE_LIMIT_MIN_TIME=50
RATE_LIMIT_RESERVOIR=200
RATE_LIMIT_RESERVOIR_REFRESH_AMOUNT=200
RATE_LIMIT_RESERVOIR_REFRESH_INTERVAL=30000
```

**Conservative Production:**
```bash
RATE_LIMIT_MAX_CONCURRENT=5
RATE_LIMIT_MIN_TIME=200
RATE_LIMIT_RESERVOIR=50
RATE_LIMIT_RESERVOIR_REFRESH_AMOUNT=50
RATE_LIMIT_RESERVOIR_REFRESH_INTERVAL=60000
```

## Token Storage Configuration

Secure storage for OAuth tokens prevents frequent re-authentication and provides persistence across server restarts.

### Encryption Configuration

```bash
TOKEN_ENCRYPTION_KEY=your-32-character-or-longer-encryption-key
TOKEN_STORAGE_FILE_PATH=./tokens.enc
```

### Security Requirements

**Encryption Key Guidelines:**
- **Length**: Minimum 32 characters
- **Complexity**: Use random, high-entropy keys
- **Storage**: Store securely, never commit to version control
- **Rotation**: Rotate periodically for enhanced security

**Example Key Generation:**
```bash
# Generate a secure encryption key
openssl rand -base64 32
```

### File Storage

**Default Location:** `./tokens.enc`
**Format:** AES-256-CBC encrypted JSON

**File Permissions:**
```bash
chmod 600 tokens.enc  # Owner read/write only
```

## Web Server Configuration

The integrated web server provides OAuth callbacks and log viewing functionality.

### Service Architecture

The web server uses a modular service architecture:

```
WebServer (Core)
├── OAuthWebService (OAuth callbacks)
├── WebLogViewerService (Log viewer)
└── Future services...
```

### OAuth Service Configuration

```typescript
const oauthConfig: OAuthServiceConfig = {
  enabled: true,
  paths: {
    callback: '/callback',
    success: '/oauth/success',
    error: '/oauth/error',
  },
};
```

### Log Viewer Service Configuration

```typescript
const logViewerConfig: LogViewerServiceConfig = {
  enabled: true,
  maxLogs: 1000,
  enableWebSocket: true,
  paths: {
    viewer: '/',
    api: '/api',
    websocket: '/ws',
  },
  security: {
    sanitizeLogs: true,
    sensitivePatterns: [
      /client_secret/i,
      /access_token/i,
      /refresh_token/i,
    ],
  },
};
```

## Pull Request Configuration

### Auto-Close Branch Configuration

```bash
AUTO_CLOSE_BRANCH_ON_PR_MERGE=true  # Default: true
```

**Behavior:**
- `true`: Automatically close source branch when PR is merged
- `false`: Leave source branch open after merge

**Use Cases:**
- **true**: Feature branch workflows, clean repository management
- **false**: Shared development branches, manual branch management

## Configuration Validation

The server performs comprehensive configuration validation on startup.

### Validation Process

1. **Environment Variable Loading**: Read from process.env
2. **Schema Validation**: Apply Zod schemas with type coercion
3. **Business Logic Validation**: Check relationships and constraints
4. **Configuration Building**: Construct typed configuration objects
5. **Runtime Validation**: Ongoing validation during operation

### Validation Categories

#### Required Field Validation

```typescript
BITBUCKET_CLIENT_ID: z.string().min(1, 'BITBUCKET_CLIENT_ID is required')
BITBUCKET_CLIENT_SECRET: z.string().min(1, 'BITBUCKET_CLIENT_SECRET is required')
```

#### Type Validation with Coercion

```typescript
MCP_SERVER_PORT: z.string()
  .regex(/^\d+$/, 'MCP_SERVER_PORT must be a number')
  .transform(Number)
  .pipe(z.number().int().min(1).max(65535))
```

#### Boolean Parsing

```typescript
ENABLE_LOG_VIEWER: z.string()
  .transform(val => val === 'true')
  .pipe(z.boolean())
```

### Error Handling

**Validation Failure Example:**
```
Environment validation failed:
  - BITBUCKET_CLIENT_ID: BITBUCKET_CLIENT_ID is required
  - MCP_SERVER_PORT: MCP_SERVER_PORT must be a number
  - TOKEN_ENCRYPTION_KEY: TOKEN_ENCRYPTION_KEY must be at least 32 characters
```

## Configuration Examples

### Development Environment

```bash
# .env.development
BITBUCKET_CLIENT_ID=dev_client_id
BITBUCKET_CLIENT_SECRET=dev_client_secret
MCP_SERVER_PORT=8080
LOG_LEVEL=debug
ENABLE_LOG_VIEWER=true
ENABLE_CONSOLE_LOGGING=true
ENABLE_FILE_LOGGING=false
NODE_ENV=development
```

### Production Environment

```bash
# .env.production
BITBUCKET_CLIENT_ID=prod_client_id
BITBUCKET_CLIENT_SECRET=prod_client_secret
BITBUCKET_ACCESS_TOKEN=prod_access_token
BITBUCKET_REFRESH_TOKEN=prod_refresh_token
MCP_SERVER_PORT=8081
LOG_LEVEL=info
ENABLE_LOG_VIEWER=true
ENABLE_CONSOLE_LOGGING=false
ENABLE_FILE_LOGGING=true
LOG_FILE_PATH=/var/log/bitbucket-mcp/server.log
TOKEN_ENCRYPTION_KEY=production-grade-32-char-encryption-key
RATE_LIMIT_MAX_CONCURRENT=5
RATE_LIMIT_MIN_TIME=200
NODE_ENV=production
```

### CI/CD Environment

```bash
# .env.ci
BITBUCKET_CLIENT_ID=${CI_BITBUCKET_CLIENT_ID}
BITBUCKET_CLIENT_SECRET=${CI_BITBUCKET_CLIENT_SECRET}
BITBUCKET_ACCESS_TOKEN=${CI_BITBUCKET_ACCESS_TOKEN}
MCP_SERVER_PORT=8082
LOG_LEVEL=warn
ENABLE_LOG_VIEWER=false
ENABLE_CONSOLE_LOGGING=true
ENABLE_FILE_LOGGING=false
RATE_LIMIT_MAX_CONCURRENT=3
NODE_ENV=test
```

### High-Performance Environment

```bash
# .env.high-performance
BITBUCKET_CLIENT_ID=hp_client_id
BITBUCKET_CLIENT_SECRET=hp_client_secret
MCP_SERVER_PORT=8080
LOG_LEVEL=warn
ENABLE_STRUCTURED_LOGGING=false
RATE_LIMIT_MAX_CONCURRENT=50
RATE_LIMIT_MIN_TIME=25
RATE_LIMIT_RESERVOIR=500
RATE_LIMIT_RESERVOIR_REFRESH_AMOUNT=500
RATE_LIMIT_RESERVOIR_REFRESH_INTERVAL=30000
```

## Security Considerations

### Environment Variable Security

**Best Practices:**
- Never commit `.env` files to version control
- Use `.env.sample` for documentation
- Set restrictive file permissions (600)
- Use environment-specific variable names

**Secret Management:**
```bash
# Use secret management systems in production
BITBUCKET_CLIENT_SECRET=$(vault kv get -field=client_secret secret/bitbucket)
TOKEN_ENCRYPTION_KEY=$(vault kv get -field=encryption_key secret/bitbucket)
```

### Token Security

**Encryption:**
- Use strong encryption keys (minimum 32 characters)
- Rotate encryption keys periodically
- Store keys separately from application code

**Token Handling:**
- Tokens are automatically sanitized in logs
- Encrypted storage prevents plaintext exposure
- Automatic token refresh reduces exposure window

### Network Security

**HTTPS Configuration:**
```bash
# Use HTTPS in production
# Configure reverse proxy (nginx, Apache) for SSL termination
```

**CORS Configuration:**
- CORS is disabled by default for security
- Enable only when necessary for web integrations

## Troubleshooting

### Common Configuration Issues

#### 1. OAuth Configuration Errors

**Symptom:** Authentication failures
**Solution:**
```bash
# Verify OAuth credentials
echo $BITBUCKET_CLIENT_ID
echo $BITBUCKET_CLIENT_SECRET

# Check OAuth consumer configuration in Bitbucket
# Verify callback URL: http://localhost:8080/callback
```

#### 2. Port Conflicts

**Symptom:** Server fails to start
**Solution:**
```bash
# Check if port is in use
lsof -i :8080

# Use different port
MCP_SERVER_PORT=8081
```

#### 3. Token Storage Errors

**Symptom:** Token persistence failures
**Solution:**
```bash
# Check file permissions
ls -la tokens.enc

# Verify encryption key length
echo ${#TOKEN_ENCRYPTION_KEY}  # Should be ≥ 32
```

#### 4. Rate Limiting Issues

**Symptom:** Slow performance or API errors
**Solution:**
```bash
# Increase rate limits for development
RATE_LIMIT_MAX_CONCURRENT=20
RATE_LIMIT_MIN_TIME=50

# Monitor rate limiting in logs
LOG_LEVEL=debug
```

### Validation Debugging

**Enable Debug Logging:**
```bash
LOG_LEVEL=debug
DEBUG_MODE=true
```

**Check Configuration Summary:**
```typescript
const config = ConfigManager.getInstance();
console.log(config.getConfigSummary());
```

### Environment Variable Debugging

**List All Environment Variables:**
```bash
env | grep BITBUCKET
env | grep MCP
env | grep LOG
env | grep RATE_LIMIT
```

**Validate Environment Loading:**
```bash
node -e "console.log(process.env.BITBUCKET_CLIENT_ID)"
```

### Log Analysis

**Enable Structured Logging:**
```bash
ENABLE_STRUCTURED_LOGGING=true
LOG_LEVEL=debug
```

**Monitor Configuration Loading:**
```bash
# Watch for configuration-related log entries
tail -f logs/bitbucket-mcp.log | grep config
```

## Configuration Best Practices

### Development

1. **Use Separate Environments**: Maintain separate `.env` files for development, staging, and production
2. **Enable Debug Logging**: Use `LOG_LEVEL=debug` for development troubleshooting
3. **Relaxed Rate Limits**: Use higher concurrency and lower delays for development
4. **Enable All Logging Transports**: Use console and web viewer for comprehensive debugging

### Production

1. **Secure Secret Management**: Use dedicated secret management systems
2. **Minimal Logging**: Use `LOG_LEVEL=warn` or `LOG_LEVEL=error` in production
3. **Conservative Rate Limits**: Respect API quotas with conservative settings
4. **Token Encryption**: Always encrypt stored tokens in production
5. **File Logging**: Use structured file logging for production monitoring

### Security

1. **Regular Key Rotation**: Rotate encryption keys and OAuth credentials periodically
2. **Principle of Least Privilege**: Use minimal OAuth scopes required
3. **Environment Isolation**: Keep development and production environments completely separate
4. **Access Control**: Restrict access to configuration files and environment variables

This configuration guide provides the foundation for secure, performant, and maintainable Bitbucket MCP Server deployments across different environments and use cases.
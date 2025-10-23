# Bitbucket MCP Server v2.0 - Configuration Guide

This comprehensive guide documents all configuration options for the Bitbucket MCP Server v2.0, including authentication methods, environment variables, logging, rate limiting, and deployment scenarios.

## Table of Contents

- [Overview](#overview)
- [Configuration Loading](#configuration-loading)
- [Environment Variables Reference](#environment-variables-reference)
  - [Authentication Configuration](#authentication-configuration)
  - [Server Configuration](#server-configuration)
  - [Logging Configuration](#logging-configuration)
  - [Rate Limiting Configuration](#rate-limiting-configuration)
  - [Pull Request Configuration](#pull-request-configuration)
- [Authentication Methods](#authentication-methods)
- [Configuration Files](#configuration-files)
- [Configuration Validation](#configuration-validation)
- [Security Considerations](#security-considerations)
- [Common Configuration Scenarios](#common-configuration-scenarios)
- [Troubleshooting](#troubleshooting)

## Overview

The Bitbucket MCP Server v2.0 uses a simplified configuration system based on environment variables and token-based authentication. The configuration is managed by the `ConfigManager` singleton class, which validates all settings on startup and provides type-safe access throughout the application.

### What Changed in v2.0

**Removed in v2.0:**
- OAuth 2.0 authentication flow (replaced with direct token authentication)
- Web server and OAuth callbacks
- Token storage encryption system
- Token refresh mechanisms

**New in v2.0:**
- Direct API Token authentication (HTTP Basic Auth)
- Repository Access Token authentication (Bearer token)
- Simplified configuration with fewer variables
- Static authentication without token expiration concerns

### Key Configuration Features

- **Type-Safe Validation**: All configuration values validated using Zod schemas
- **Clear Error Messages**: Detailed validation feedback on startup
- **Flexible Authentication**: Two authentication methods to choose from
- **Environment-Based**: Configuration via `.env` files or environment variables
- **Secure by Default**: Sensitive values redacted in logs

## Configuration Loading

Configuration is loaded in the following order:

```
1. Environment Variables (process.env)
   ↓
2. Zod Schema Validation (EnvironmentSchema)
   ↓
3. Type Coercion and Transformation
   ↓
4. Configuration Object Construction
   ↓
5. Business Logic Validation
   ↓
6. ConfigManager Singleton Instance
```

### Variable Naming Conventions

All environment variables follow these conventions:

- **Prefix-based grouping**: Variables grouped by function (e.g., `BITBUCKET_*`, `LOG_*`, `RATE_LIMIT_*`)
- **Uppercase with underscores**: Standard environment variable naming (`BITBUCKET_USERNAME`)
- **Boolean values**: String `'true'` or `'false'` (converted to boolean during validation)
- **Numeric values**: String representation of numbers (validated and converted to numbers)

## Environment Variables Reference

### Authentication Configuration

v2.0 supports **two authentication methods**. Choose ONE method based on your needs.

#### Method 1: API Token Authentication (Recommended)

Uses HTTP Basic Auth with your Bitbucket username and an API Token (App Password).

```bash
# Required for API Token method
BITBUCKET_USERNAME=your_bitbucket_username
BITBUCKET_API_TOKEN=ATBBTyour_api_token_here
```

**Variable Details:**

| Variable | Type | Required | Validation | Description |
|----------|------|----------|------------|-------------|
| `BITBUCKET_USERNAME` | string | Yes* | min 1 character | Your Bitbucket account username |
| `BITBUCKET_API_TOKEN` | string | Yes* | Must start with `ATBBT` | API Token (App Password) from Bitbucket |

*Required only when using API Token authentication method

**How to Create an API Token:**

1. Go to https://bitbucket.org/account/settings/app-passwords/new
2. Set label: "Bitbucket MCP Server"
3. Grant permissions: "Repositories (Read, Write)"
4. Copy the generated token (starts with `ATBBT`)
5. Add to your `.env` file

**Validation Rules:**
- `BITBUCKET_USERNAME`: Must be provided when `BITBUCKET_API_TOKEN` is set
- `BITBUCKET_API_TOKEN`: Must be provided when `BITBUCKET_USERNAME` is set
- `BITBUCKET_API_TOKEN`: Must start with "ATBBT" prefix
- Both values are required together (cannot use one without the other)

**Example Error Messages:**
```
BITBUCKET_USERNAME is required when BITBUCKET_API_TOKEN is provided
BITBUCKET_API_TOKEN must start with ATBBT (invalid token format)
```

#### Method 2: Repository Access Token (Alternative)

Uses Bearer token authentication scoped to a single repository.

```bash
# Required for Repository Token method
BITBUCKET_REPOSITORY_ACCESS_TOKEN=your_repository_access_token_here
```

**Variable Details:**

| Variable | Type | Required | Validation | Description |
|----------|------|----------|------------|-------------|
| `BITBUCKET_REPOSITORY_ACCESS_TOKEN` | string | Yes* | min 1 character | Repository-scoped access token |

*Required only when using Repository Token authentication method

**How to Create a Repository Access Token:**

1. Go to your repository settings in Bitbucket
2. Navigate to **Repository Access Tokens**
3. Click "Create Repository Access Token"
4. Set permissions: Read, Write (as needed)
5. Copy the generated token
6. Add to your `.env` file

**Use Cases:**
- Limiting access to a single repository
- Automated systems that should only access one repository
- Enhanced security through minimal scope

**Limitations:**
- Token is scoped to a single repository
- Cannot access other repositories in the workspace
- May have different API capabilities than user-level tokens

#### Optional: Default Workspace

```bash
# Optional - set a default workspace for commands
BITBUCKET_WORKSPACE=your_workspace_name
```

**Variable Details:**

| Variable | Type | Required | Default | Description |
|----------|------|----------|---------|-------------|
| `BITBUCKET_WORKSPACE` | string | No | (none) | Default workspace to use when not specified in commands |

**Usage:**
- If set, commands can omit the workspace parameter
- If not set, workspace must be provided for each command
- Useful for single-workspace deployments

### Server Configuration

#### Node Environment

```bash
NODE_ENV=development
```

**Variable Details:**

| Variable | Type | Required | Default | Options | Description |
|----------|------|----------|---------|---------|-------------|
| `NODE_ENV` | enum | No | `development` | `development`, `production`, `test` | Runtime environment mode |

**Environment Effects:**

| Environment | Log Behavior | Performance | Security |
|-------------|--------------|-------------|----------|
| `development` | Enhanced debug logs | Standard | Relaxed validation |
| `production` | Minimal logs | Optimized | Strict validation |
| `test` | Test-focused logs | Standard | Test mode |

### Logging Configuration

Control how the MCP server outputs log information.

```bash
# Log Level
LOG_LEVEL=info

# Console Logging
ENABLE_CONSOLE_LOGGING=true

# File Logging
ENABLE_FILE_LOGGING=false
LOG_FILE_PATH=./logs/bitbucket-mcp.log

# Structured Logging
ENABLE_STRUCTURED_LOGGING=true
```

**Variable Details:**

| Variable | Type | Required | Default | Options | Description |
|----------|------|----------|---------|---------|-------------|
| `LOG_LEVEL` | enum | No | `info` | `error`, `warn`, `info`, `debug` | Minimum log level to output |
| `ENABLE_CONSOLE_LOGGING` | boolean | No | `true` | `true`, `false` | Enable console output with pretty formatting |
| `ENABLE_FILE_LOGGING` | boolean | No | `false` | `true`, `false` | Enable JSON log file output |
| `LOG_FILE_PATH` | string | No | `./logs/bitbucket-mcp.log` | Any valid path | Path to log file when file logging enabled |
| `ENABLE_STRUCTURED_LOGGING` | boolean | No | `true` | `true`, `false` | Include additional metadata in logs |

**Log Level Guidelines:**

| Level | When to Use | What Gets Logged |
|-------|-------------|------------------|
| `error` | Production systems | Only critical errors that require immediate attention |
| `warn` | Production monitoring | Errors plus warnings about potential issues |
| `info` | Development/Staging | Standard operation info, API calls, config changes |
| `debug` | Troubleshooting | Detailed debugging info, request/response data |

**Console Logging:**
- **Enabled** (`true`): Logs output to stdout with colors and formatting
- **Disabled** (`false`): No console output (useful for production)
- **Format**: Pretty-printed in development, structured in production

**File Logging:**
- **Enabled** (`true`): Logs written to file in JSON format
- **Disabled** (`false`): No file output
- **Format**: Always JSON for log aggregation tools
- **Rotation**: Manual - implement external log rotation

**Structured Logging:**
- **Enabled** (`true`): Adds metadata (timestamps, request IDs, context)
- **Disabled** (`false`): Simple message-only logging
- **Metadata Included**: Timestamp, level, source, correlation IDs

### Rate Limiting Configuration

Control API request throttling to respect Bitbucket API limits.

```bash
# Concurrency Control
RATE_LIMIT_MAX_CONCURRENT=10

# Request Timing
RATE_LIMIT_MIN_TIME=100

# Token Bucket Algorithm Parameters
RATE_LIMIT_RESERVOIR=100
RATE_LIMIT_RESERVOIR_REFRESH_AMOUNT=100
RATE_LIMIT_RESERVOIR_REFRESH_INTERVAL=60000
```

**Variable Details:**

| Variable | Type | Required | Default | Range | Description |
|----------|------|----------|---------|-------|-------------|
| `RATE_LIMIT_MAX_CONCURRENT` | number | No | `10` | ≥ 1 | Maximum simultaneous API requests |
| `RATE_LIMIT_MIN_TIME` | number | No | `100` | ≥ 0 | Minimum milliseconds between requests |
| `RATE_LIMIT_RESERVOIR` | number | No | `100` | ≥ 1 | Initial burst capacity (tokens) |
| `RATE_LIMIT_RESERVOIR_REFRESH_AMOUNT` | number | No | `100` | ≥ 1 | Tokens added per refresh interval |
| `RATE_LIMIT_RESERVOIR_REFRESH_INTERVAL` | number | No | `60000` | ≥ 1000 | Refresh interval in milliseconds |

**How Rate Limiting Works:**

The server uses a **Token Bucket Algorithm** that provides:

1. **Burst Capacity**: Initial reservoir allows burst of requests
2. **Sustained Rate**: Tokens replenish at configured intervals
3. **Concurrency Limit**: Maximum simultaneous connections
4. **Request Spacing**: Minimum time delay between requests

**Calculating Request Rates:**

```
Requests per second = 1000 / RATE_LIMIT_MIN_TIME
Requests per minute = RATE_LIMIT_RESERVOIR_REFRESH_AMOUNT / (RATE_LIMIT_RESERVOIR_REFRESH_INTERVAL / 60000)
```

**Examples:**

| Scenario | MAX_CONCURRENT | MIN_TIME | Requests/sec | Requests/min |
|----------|----------------|----------|--------------|--------------|
| Default | 10 | 100ms | 10 | 100 |
| Conservative | 5 | 200ms | 5 | 50 |
| Aggressive | 20 | 50ms | 20 | 200 |

**Configuration Guidelines:**

| Team Size | Recommended MAX_CONCURRENT | Recommended MIN_TIME |
|-----------|---------------------------|---------------------|
| Small (1-5) | 5-10 | 100-200ms |
| Medium (6-20) | 10-20 | 75-150ms |
| Large (20+) | 20-50 | 50-100ms |

**Validation Rules:**
- `RATE_LIMIT_MAX_CONCURRENT`: Must be at least 1
- `RATE_LIMIT_MIN_TIME`: Must be non-negative
- `RATE_LIMIT_RESERVOIR`: Must be at least 1
- `RATE_LIMIT_RESERVOIR_REFRESH_AMOUNT`: Must be at least 1
- `RATE_LIMIT_RESERVOIR_REFRESH_INTERVAL`: Must be at least 1000ms

### Pull Request Configuration

Configure default behavior for pull request operations.

```bash
AUTO_CLOSE_BRANCH_ON_PR_MERGE=true
```

**Variable Details:**

| Variable | Type | Required | Default | Options | Description |
|----------|------|----------|---------|---------|-------------|
| `AUTO_CLOSE_BRANCH_ON_PR_MERGE` | boolean | No | `true` | `true`, `false` | Automatically close source branch when PR is merged |

**Behavior:**

| Value | Behavior | Use Case |
|-------|----------|----------|
| `true` | Branch automatically closed on PR merge | Feature branch workflows, clean repo management |
| `false` | Branch remains open after PR merge | Shared development branches, manual management |

**Note:** This is a default setting. Individual merge operations can override this behavior.

## Authentication Methods

### Method 1: API Token (Recommended)

**Overview:**
- Uses HTTP Basic Authentication
- Requires username + API Token (App Password)
- Works across all repositories you have access to
- User-level permissions

**Creating an API Token:**

1. **Navigate to Bitbucket Settings:**
   ```
   https://bitbucket.org/account/settings/app-passwords/new
   ```

2. **Configure the App Password:**
   - **Label**: "Bitbucket MCP Server" (or descriptive name)
   - **Permissions**: Select "Repositories (Read, Write)"
   - Optional: Add other permissions as needed

3. **Generate and Copy:**
   - Click "Create"
   - Copy the generated token (starts with `ATBBT`)
   - **Important**: Save immediately - token shown only once

4. **Add to Configuration:**
   ```bash
   BITBUCKET_USERNAME=your_username
   BITBUCKET_API_TOKEN=ATBBTabcdef123456...
   ```

**Advantages:**
- ✅ Works across all repositories in all workspaces
- ✅ User-level permissions and access
- ✅ Easy to create and manage
- ✅ Can be regenerated if compromised

**Disadvantages:**
- ❌ Requires both username and token
- ❌ User-level access (might be broader than needed)

**Security Considerations:**
- Tokens inherit your user permissions
- Revoke unused tokens regularly
- Use separate tokens for different services
- Never share tokens or commit to version control

### Method 2: Repository Access Token

**Overview:**
- Uses Bearer token authentication
- Scoped to a single repository
- No username required
- Repository-specific permissions

**Creating a Repository Access Token:**

1. **Navigate to Repository Settings:**
   ```
   https://bitbucket.org/[workspace]/[repo]/admin/access-tokens/
   ```

2. **Create Access Token:**
   - Click "Create repository access token"
   - Set permissions: Read, Write (as needed)
   - Copy the generated token

3. **Add to Configuration:**
   ```bash
   BITBUCKET_REPOSITORY_ACCESS_TOKEN=your_token_here
   ```

**Advantages:**
- ✅ Repository-specific scope (enhanced security)
- ✅ No username required
- ✅ Easier credential management
- ✅ Fine-grained access control

**Disadvantages:**
- ❌ Limited to single repository
- ❌ Cannot access other repositories
- ❌ May have fewer API capabilities

**Security Considerations:**
- Minimal scope = enhanced security
- Easier to audit and control access
- Ideal for automated systems

### Choosing an Authentication Method

| Factor | API Token | Repository Token |
|--------|-----------|-----------------|
| **Scope** | All accessible repositories | Single repository only |
| **Setup Complexity** | Medium (username + token) | Low (token only) |
| **Security** | User-level access | Repository-specific |
| **Use Case** | Multi-repository work | Single-repository automation |
| **Management** | User settings | Repository settings |
| **Best For** | Development, multi-repo | Production, single-repo |

**Recommendations:**

- **Use API Token if:**
  - Working with multiple repositories
  - Need user-level permissions
  - Development environment
  - Interactive usage

- **Use Repository Token if:**
  - Only accessing one repository
  - Want minimal scope for security
  - Automated/CI/CD environment
  - Production deployments

## Configuration Files

### .env File Structure

Create a `.env` file in the project root directory:

```bash
# =============================================================================
# Bitbucket MCP Server v2.0 Configuration
# =============================================================================

# -----------------------------------------------------------------------------
# AUTHENTICATION (Choose ONE method)
# -----------------------------------------------------------------------------

# Method 1: API Token (Recommended for multi-repository access)
BITBUCKET_USERNAME=your_username
BITBUCKET_API_TOKEN=ATBBTyour_token_here

# Method 2: Repository Token (Alternative for single-repository access)
# BITBUCKET_REPOSITORY_ACCESS_TOKEN=your_repo_token_here

# Optional: Default workspace
BITBUCKET_WORKSPACE=your_workspace

# -----------------------------------------------------------------------------
# LOGGING
# -----------------------------------------------------------------------------
LOG_LEVEL=info
ENABLE_CONSOLE_LOGGING=true
ENABLE_FILE_LOGGING=false
LOG_FILE_PATH=./logs/bitbucket-mcp.log
ENABLE_STRUCTURED_LOGGING=true

# -----------------------------------------------------------------------------
# RATE LIMITING
# -----------------------------------------------------------------------------
RATE_LIMIT_MAX_CONCURRENT=10
RATE_LIMIT_MIN_TIME=100
RATE_LIMIT_RESERVOIR=100
RATE_LIMIT_RESERVOIR_REFRESH_AMOUNT=100
RATE_LIMIT_RESERVOIR_REFRESH_INTERVAL=60000

# -----------------------------------------------------------------------------
# PULL REQUESTS
# -----------------------------------------------------------------------------
AUTO_CLOSE_BRANCH_ON_PR_MERGE=true

# -----------------------------------------------------------------------------
# SERVER
# -----------------------------------------------------------------------------
NODE_ENV=development
```

### .env.example Reference

The project includes `.env.example` as a template:

```bash
# Copy to .env and update with your values
cp .env.example .env
```

**What's Included:**
- All available configuration options
- Detailed comments and examples
- Default values
- Troubleshooting tips

### Environment-Specific Configurations

**Development (.env.development):**
```bash
BITBUCKET_USERNAME=dev_user
BITBUCKET_API_TOKEN=ATBBT_dev_token
LOG_LEVEL=debug
ENABLE_CONSOLE_LOGGING=true
ENABLE_FILE_LOGGING=false
RATE_LIMIT_MAX_CONCURRENT=20
RATE_LIMIT_MIN_TIME=50
NODE_ENV=development
```

**Production (.env.production):**
```bash
BITBUCKET_USERNAME=prod_user
BITBUCKET_API_TOKEN=ATBBT_prod_token
LOG_LEVEL=warn
ENABLE_CONSOLE_LOGGING=false
ENABLE_FILE_LOGGING=true
LOG_FILE_PATH=/var/log/bitbucket-mcp/server.log
RATE_LIMIT_MAX_CONCURRENT=5
RATE_LIMIT_MIN_TIME=200
NODE_ENV=production
```

**CI/CD (.env.ci):**
```bash
BITBUCKET_REPOSITORY_ACCESS_TOKEN=${CI_REPO_TOKEN}
LOG_LEVEL=info
ENABLE_CONSOLE_LOGGING=true
ENABLE_FILE_LOGGING=false
RATE_LIMIT_MAX_CONCURRENT=3
NODE_ENV=test
```

### Loading Environment Files

The server loads environment variables from:

1. **System environment variables** (highest priority)
2. **.env file** in project root
3. **Default values** from schemas (lowest priority)

**Loading with dotenv:**
```javascript
// Automatically loaded by the server
// No additional configuration needed
```

## Configuration Validation

### Validation Process

The server validates configuration on startup:

```
1. Load environment variables
2. Parse with Zod schemas
3. Type coercion (strings to numbers/booleans)
4. Validation rules check
5. Business logic validation
6. Configuration object construction
```

### Validation Rules

#### Authentication Validation

```typescript
// Must have ONE authentication method
if (!hasApiTokenAuth && !hasRepositoryTokenAuth) {
  Error: "Authentication required: Either (BITBUCKET_USERNAME + BITBUCKET_API_TOKEN)
         or BITBUCKET_REPOSITORY_ACCESS_TOKEN must be configured"
}

// API Token method validation
if (BITBUCKET_USERNAME && !BITBUCKET_API_TOKEN) {
  Error: "BITBUCKET_API_TOKEN is required when BITBUCKET_USERNAME is provided"
}

if (BITBUCKET_API_TOKEN && !BITBUCKET_USERNAME) {
  Error: "BITBUCKET_USERNAME is required when BITBUCKET_API_TOKEN is provided"
}

if (BITBUCKET_API_TOKEN && !startsWith('ATBBT')) {
  Error: "BITBUCKET_API_TOKEN must start with ATBBT (invalid token format)"
}
```

#### Numeric Validation

```typescript
// Port validation (legacy field, ignored in v2.0)
if (port < 1 || port > 65535) {
  Error: "Port must be between 1 and 65535"
}

// Rate limit validation
if (maxConcurrent < 1) {
  Error: "Rate limit maxConcurrent must be at least 1"
}

if (minTime < 0) {
  Error: "Rate limit minTime must be non-negative"
}
```

#### Boolean Validation

```typescript
// String to boolean conversion
ENABLE_CONSOLE_LOGGING='true'  // → true
ENABLE_CONSOLE_LOGGING='false' // → false
ENABLE_CONSOLE_LOGGING='yes'   // → false (only 'true' converts to true)
```

### Error Messages

**Example Validation Failure:**

```
Environment validation failed:
  BITBUCKET_API_TOKEN: BITBUCKET_API_TOKEN must start with ATBBT (invalid token format)
  RATE_LIMIT_MAX_CONCURRENT: RATE_LIMIT_MAX_CONCURRENT must be a number
  LOG_LEVEL: Invalid enum value. Expected 'error' | 'warn' | 'info' | 'debug'
```

**Clear Error Categories:**

| Error Type | Cause | Resolution |
|------------|-------|------------|
| Missing Required | Variable not set | Set the required environment variable |
| Invalid Format | Wrong format/pattern | Check format requirements |
| Invalid Range | Number out of range | Use value within specified range |
| Invalid Enum | Unknown option value | Use one of the allowed values |
| Validation Logic | Business rule violation | Fix configuration relationship |

### Configuration Summary

View sanitized configuration on startup:

```javascript
const config = ConfigManager.getInstance();
console.log(config.getConfigSummary());
```

**Output Example:**
```json
{
  "server": {
    "logLevel": "info",
    "environment": "development"
  },
  "authentication": {
    "method": "API Token",
    "username": "[SET]",
    "apiToken": "[SET]",
    "repositoryToken": "[NOT SET]",
    "workspace": "gohcl"
  },
  "logging": {
    "level": "info",
    "consoleLogging": true,
    "fileLogging": false,
    "logFilePath": "./logs/bitbucket-mcp.log",
    "structuredLogging": true
  },
  "rateLimit": {
    "maxConcurrent": 10,
    "minTime": 100,
    "reservoir": 100
  },
  "pullRequest": {
    "autoCloseBranchOnMerge": true
  }
}
```

**Note:** Sensitive values (tokens, secrets) are replaced with status indicators (`[SET]`, `[NOT SET]`).

## Security Considerations

### Environment Variable Security

**Best Practices:**

1. **Never Commit .env Files**
   ```bash
   # Add to .gitignore
   .env
   .env.local
   .env.*.local
   ```

2. **Use .env.example for Documentation**
   ```bash
   # Safe to commit - no actual credentials
   .env.example
   ```

3. **Set Restrictive File Permissions**
   ```bash
   chmod 600 .env
   # Owner: read/write
   # Group: none
   # Others: none
   ```

4. **Use Environment-Specific Names**
   ```bash
   # Separate files per environment
   .env.development
   .env.production
   .env.test
   ```

### Secret Management

**Development:**
```bash
# Simple .env file
BITBUCKET_API_TOKEN=ATBBTabcd1234
```

**Production - Secrets Manager:**
```bash
# AWS Secrets Manager
BITBUCKET_API_TOKEN=$(aws secretsmanager get-secret-value \
  --secret-id bitbucket/api-token \
  --query SecretString \
  --output text)

# HashiCorp Vault
BITBUCKET_API_TOKEN=$(vault kv get -field=api-token secret/bitbucket)

# Azure Key Vault
BITBUCKET_API_TOKEN=$(az keyvault secret show \
  --name bitbucket-api-token \
  --vault-name mykeyvault \
  --query value -o tsv)
```

**Docker Secrets:**
```bash
# Docker Swarm
docker secret create bitbucket_token ./token.txt

# Docker Compose
services:
  mcp-server:
    environment:
      BITBUCKET_API_TOKEN_FILE: /run/secrets/bitbucket_token
    secrets:
      - bitbucket_token
```

### Token Security

**Token Management Best Practices:**

1. **Rotate Regularly**
   - Rotate tokens every 90 days
   - Immediate rotation if compromised
   - Document rotation schedule

2. **Minimal Permissions**
   - Grant only required permissions
   - Use repository tokens when possible
   - Regular permission audits

3. **Separate Tokens Per Service**
   - Different token for each application
   - Easier to track and revoke
   - Isolated security scope

4. **Monitor Token Usage**
   - Review access logs
   - Set up alerts for unusual activity
   - Regular security audits

### Logging Security

**Sensitive Data Redaction:**

The server automatically redacts sensitive information:

```javascript
// Automatically redacted in logs:
- access_token
- refresh_token
- api_token
- client_secret
- password
- authorization headers
```

**Safe Logging Example:**
```json
{
  "message": "Authentication configured",
  "method": "API Token",
  "username": "user123",
  "token": "[REDACTED]"
}
```

### Network Security

**HTTPS/TLS:**
- Use HTTPS for all API communications
- Bitbucket API uses HTTPS by default
- Validate SSL certificates

**Firewall Rules:**
```bash
# Allow outbound to Bitbucket
# api.bitbucket.org (443/tcp)
# bitbucket.org (443/tcp)
```

## Common Configuration Scenarios

### Scenario 1: Local Development Setup

**Requirements:**
- Single developer
- Multi-repository access
- Enhanced debugging
- Fast iteration

**Configuration:**
```bash
# .env.development
BITBUCKET_USERNAME=developer
BITBUCKET_API_TOKEN=ATBBTdev_token_here
BITBUCKET_WORKSPACE=my_workspace

LOG_LEVEL=debug
ENABLE_CONSOLE_LOGGING=true
ENABLE_FILE_LOGGING=false
ENABLE_STRUCTURED_LOGGING=true

RATE_LIMIT_MAX_CONCURRENT=20
RATE_LIMIT_MIN_TIME=50

AUTO_CLOSE_BRANCH_ON_PR_MERGE=false

NODE_ENV=development
```

**Rationale:**
- API Token for multi-repo access
- Debug logging for troubleshooting
- High rate limits for fast development
- Keep branches open for experimentation

### Scenario 2: Production Deployment

**Requirements:**
- High reliability
- Security-focused
- Performance monitoring
- Minimal logging overhead

**Configuration:**
```bash
# .env.production
BITBUCKET_USERNAME=prod_service_account
BITBUCKET_API_TOKEN=${SECRET_BITBUCKET_TOKEN}
BITBUCKET_WORKSPACE=production_workspace

LOG_LEVEL=warn
ENABLE_CONSOLE_LOGGING=false
ENABLE_FILE_LOGGING=true
LOG_FILE_PATH=/var/log/bitbucket-mcp/server.log
ENABLE_STRUCTURED_LOGGING=true

RATE_LIMIT_MAX_CONCURRENT=5
RATE_LIMIT_MIN_TIME=200
RATE_LIMIT_RESERVOIR=50
RATE_LIMIT_RESERVOIR_REFRESH_AMOUNT=50

AUTO_CLOSE_BRANCH_ON_PR_MERGE=true

NODE_ENV=production
```

**Rationale:**
- Service account with minimal permissions
- Secrets from environment/secrets manager
- File logging for centralized log management
- Conservative rate limits
- Standard PR workflow

### Scenario 3: CI/CD Pipeline

**Requirements:**
- Single repository access
- Automated operation
- Minimal output
- Fast execution

**Configuration:**
```bash
# .env.ci
BITBUCKET_REPOSITORY_ACCESS_TOKEN=${CI_REPOSITORY_TOKEN}

LOG_LEVEL=info
ENABLE_CONSOLE_LOGGING=true
ENABLE_FILE_LOGGING=false
ENABLE_STRUCTURED_LOGGING=false

RATE_LIMIT_MAX_CONCURRENT=3
RATE_LIMIT_MIN_TIME=100

AUTO_CLOSE_BRANCH_ON_PR_MERGE=true

NODE_ENV=test
```

**Rationale:**
- Repository token for minimal scope
- Token injected by CI system
- Console logging only (captured by CI)
- Low concurrency to avoid overwhelming CI
- Clean simple logs

### Scenario 4: Docker/Container Deployment

**Requirements:**
- Container-friendly configuration
- External secret management
- Health monitoring
- Scalable

**Docker Compose:**
```yaml
version: '3.8'

services:
  bitbucket-mcp:
    image: bitbucket-mcp:v2.0
    environment:
      BITBUCKET_USERNAME: ${BITBUCKET_USERNAME}
      BITBUCKET_API_TOKEN: ${BITBUCKET_API_TOKEN}
      LOG_LEVEL: info
      ENABLE_CONSOLE_LOGGING: "true"
      ENABLE_FILE_LOGGING: "true"
      LOG_FILE_PATH: /var/log/mcp/server.log
      RATE_LIMIT_MAX_CONCURRENT: "10"
      NODE_ENV: production
    volumes:
      - ./logs:/var/log/mcp
    restart: unless-stopped
```

**Environment File (.env.docker):**
```bash
BITBUCKET_USERNAME=docker_user
BITBUCKET_API_TOKEN=ATBBTdocker_token
```

**Kubernetes ConfigMap:**
```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: bitbucket-mcp-config
data:
  LOG_LEVEL: "info"
  ENABLE_CONSOLE_LOGGING: "true"
  ENABLE_FILE_LOGGING: "true"
  RATE_LIMIT_MAX_CONCURRENT: "10"
  NODE_ENV: "production"
```

**Kubernetes Secret:**
```yaml
apiVersion: v1
kind: Secret
metadata:
  name: bitbucket-credentials
type: Opaque
stringData:
  username: prod_user
  api-token: ATBBTprod_token
```

### Scenario 5: Multi-Instance Deployment

**Requirements:**
- Multiple server instances
- Different workspaces
- Isolated configurations
- Load distribution

**Instance 1 (Workspace A):**
```bash
# .env.workspace-a
BITBUCKET_USERNAME=workspace_a_user
BITBUCKET_API_TOKEN=ATBBTworkspace_a_token
BITBUCKET_WORKSPACE=workspace_a

LOG_LEVEL=info
ENABLE_CONSOLE_LOGGING=true
ENABLE_FILE_LOGGING=true
LOG_FILE_PATH=/var/log/mcp/workspace-a.log

RATE_LIMIT_MAX_CONCURRENT=10
NODE_ENV=production
```

**Instance 2 (Workspace B):**
```bash
# .env.workspace-b
BITBUCKET_USERNAME=workspace_b_user
BITBUCKET_API_TOKEN=ATBBTworkspace_b_token
BITBUCKET_WORKSPACE=workspace_b

LOG_LEVEL=info
ENABLE_CONSOLE_LOGGING=true
ENABLE_FILE_LOGGING=true
LOG_FILE_PATH=/var/log/mcp/workspace-b.log

RATE_LIMIT_MAX_CONCURRENT=10
NODE_ENV=production
```

**Load Balancer Setup:**
```bash
# Run multiple instances
# Each instance handles different workspace
# Route requests based on workspace parameter
```

### Scenario 6: High-Performance Setup

**Requirements:**
- Maximum throughput
- Large team
- Heavy API usage
- Performance optimization

**Configuration:**
```bash
# .env.high-performance
BITBUCKET_USERNAME=high_perf_user
BITBUCKET_API_TOKEN=ATBBThigh_perf_token

LOG_LEVEL=error
ENABLE_CONSOLE_LOGGING=false
ENABLE_FILE_LOGGING=true
LOG_FILE_PATH=/var/log/mcp/server.log
ENABLE_STRUCTURED_LOGGING=false

RATE_LIMIT_MAX_CONCURRENT=50
RATE_LIMIT_MIN_TIME=25
RATE_LIMIT_RESERVOIR=500
RATE_LIMIT_RESERVOIR_REFRESH_AMOUNT=500
RATE_LIMIT_RESERVOIR_REFRESH_INTERVAL=30000

AUTO_CLOSE_BRANCH_ON_PR_MERGE=true

NODE_ENV=production
```

**Rationale:**
- Minimal logging overhead
- Maximum concurrency
- Fast request timing
- Large token bucket
- Frequent refills

## Troubleshooting

### Authentication Issues

#### Problem: "Authentication required" error

**Symptoms:**
```
Environment validation failed:
  Authentication required: Either (BITBUCKET_USERNAME + BITBUCKET_API_TOKEN)
  or BITBUCKET_REPOSITORY_ACCESS_TOKEN must be configured
```

**Solutions:**

1. **Check environment variables are set:**
   ```bash
   echo $BITBUCKET_USERNAME
   echo $BITBUCKET_API_TOKEN
   # OR
   echo $BITBUCKET_REPOSITORY_ACCESS_TOKEN
   ```

2. **Verify .env file exists and is loaded:**
   ```bash
   ls -la .env
   cat .env | grep BITBUCKET
   ```

3. **Check for typos in variable names**

4. **Ensure proper authentication method:**
   ```bash
   # Either THIS:
   BITBUCKET_USERNAME=user
   BITBUCKET_API_TOKEN=ATBBTtoken

   # OR THIS:
   BITBUCKET_REPOSITORY_ACCESS_TOKEN=token

   # NOT BOTH
   ```

#### Problem: "Invalid token format" error

**Symptoms:**
```
BITBUCKET_API_TOKEN must start with ATBBT (invalid token format)
```

**Solutions:**

1. **Verify token starts with ATBBT:**
   ```bash
   echo $BITBUCKET_API_TOKEN | head -c 5
   # Should output: ATBBT
   ```

2. **Regenerate token if incorrect format:**
   - Go to Bitbucket App Passwords
   - Create new App Password
   - Copy complete token including ATBBT prefix

3. **Check for whitespace or newlines:**
   ```bash
   # Token should be single line, no spaces
   BITBUCKET_API_TOKEN=ATBBTabcdef123456  # ✓ Correct
   BITBUCKET_API_TOKEN="ATBBT abcdef"     # ✗ Has space
   ```

#### Problem: API authentication failures

**Symptoms:**
```
401 Unauthorized
Authentication failed
```

**Solutions:**

1. **Test credentials with curl:**
   ```bash
   # API Token method
   curl -u username:ATBBT_token https://api.bitbucket.org/2.0/user

   # Repository Token method
   curl -H "Authorization: Bearer your_token" https://api.bitbucket.org/2.0/repositories/workspace/repo
   ```

2. **Check token permissions:**
   - Verify token has "Repositories (Read, Write)" permission
   - Check token hasn't been revoked
   - Ensure token hasn't expired

3. **Verify username is correct:**
   ```bash
   # Must be exact Bitbucket username
   # Not display name or email
   ```

### Configuration Validation Errors

#### Problem: "must be a number" error

**Symptoms:**
```
RATE_LIMIT_MAX_CONCURRENT must be a number
```

**Solutions:**

1. **Use numeric values without quotes:**
   ```bash
   RATE_LIMIT_MAX_CONCURRENT=10        # ✓ Correct
   RATE_LIMIT_MAX_CONCURRENT="10"      # ✓ Also correct (will be parsed)
   RATE_LIMIT_MAX_CONCURRENT=ten       # ✗ Not a number
   ```

2. **Check for special characters:**
   ```bash
   # Remove any commas, spaces, or units
   RATE_LIMIT_MIN_TIME=100     # ✓ Correct
   RATE_LIMIT_MIN_TIME=100ms   # ✗ Has unit
   ```

#### Problem: "Invalid enum value" error

**Symptoms:**
```
LOG_LEVEL: Invalid enum value. Expected 'error' | 'warn' | 'info' | 'debug'
```

**Solutions:**

1. **Use exact lowercase values:**
   ```bash
   LOG_LEVEL=info    # ✓ Correct
   LOG_LEVEL=INFO    # ✗ Wrong case
   LOG_LEVEL=verbose # ✗ Not a valid option
   ```

2. **Check spelling:**
   ```bash
   NODE_ENV=development  # ✓ Correct
   NODE_ENV=develop      # ✗ Wrong spelling
   ```

### Rate Limiting Issues

#### Problem: Requests too slow

**Symptoms:**
- Operations taking longer than expected
- Frequent "waiting for rate limit" logs

**Solutions:**

1. **Increase concurrency:**
   ```bash
   RATE_LIMIT_MAX_CONCURRENT=20  # Up from 10
   ```

2. **Decrease minimum time:**
   ```bash
   RATE_LIMIT_MIN_TIME=50  # Down from 100
   ```

3. **Increase reservoir:**
   ```bash
   RATE_LIMIT_RESERVOIR=200
   RATE_LIMIT_RESERVOIR_REFRESH_AMOUNT=200
   ```

#### Problem: Rate limit errors from Bitbucket

**Symptoms:**
```
429 Too Many Requests
Rate limit exceeded
```

**Solutions:**

1. **Decrease concurrency:**
   ```bash
   RATE_LIMIT_MAX_CONCURRENT=5  # Down from 10
   ```

2. **Increase minimum time:**
   ```bash
   RATE_LIMIT_MIN_TIME=200  # Up from 100
   ```

3. **Reduce reservoir refill rate:**
   ```bash
   RATE_LIMIT_RESERVOIR_REFRESH_AMOUNT=50
   RATE_LIMIT_RESERVOIR_REFRESH_INTERVAL=60000
   ```

### Logging Issues

#### Problem: No log output

**Symptoms:**
- No console output
- Empty log files

**Solutions:**

1. **Enable console logging:**
   ```bash
   ENABLE_CONSOLE_LOGGING=true
   ```

2. **Lower log level:**
   ```bash
   LOG_LEVEL=debug  # See all logs
   ```

3. **Enable file logging:**
   ```bash
   ENABLE_FILE_LOGGING=true
   LOG_FILE_PATH=./logs/debug.log
   ```

4. **Check file permissions:**
   ```bash
   mkdir -p logs
   chmod 755 logs
   ```

#### Problem: Too much log output

**Symptoms:**
- Excessive console output
- Large log files
- Performance impact

**Solutions:**

1. **Raise log level:**
   ```bash
   LOG_LEVEL=error  # Only errors
   ```

2. **Disable console logging:**
   ```bash
   ENABLE_CONSOLE_LOGGING=false
   ```

3. **Disable structured logging:**
   ```bash
   ENABLE_STRUCTURED_LOGGING=false
   ```

### Environment Variable Loading

#### Problem: Variables not being loaded

**Symptoms:**
- Default values used instead of .env values
- Configuration doesn't match .env file

**Solutions:**

1. **Verify .env file location:**
   ```bash
   # Must be in project root
   ls -la .env
   pwd
   ```

2. **Check file format:**
   ```bash
   # No spaces around =
   VARIABLE=value    # ✓ Correct
   VARIABLE = value  # ✗ Spaces around =
   ```

3. **Verify no BOM or encoding issues:**
   ```bash
   file .env
   # Should show: ASCII text
   ```

4. **Check for quotes:**
   ```bash
   # Usually don't need quotes
   LOG_LEVEL=info           # ✓ Correct
   LOG_LEVEL="info"         # ✓ Also works
   LOG_LEVEL='info'         # ✓ Also works
   ```

### Docker-Specific Issues

#### Problem: Environment variables not passed to container

**Solutions:**

1. **Use env_file in docker-compose:**
   ```yaml
   services:
     mcp:
       env_file: .env
   ```

2. **Or pass explicitly:**
   ```yaml
   services:
     mcp:
       environment:
         BITBUCKET_USERNAME: ${BITBUCKET_USERNAME}
         BITBUCKET_API_TOKEN: ${BITBUCKET_API_TOKEN}
   ```

3. **For docker run:**
   ```bash
   docker run --env-file .env bitbucket-mcp
   ```

### Debugging Tips

**Enable maximum verbosity:**
```bash
LOG_LEVEL=debug
ENABLE_CONSOLE_LOGGING=true
ENABLE_STRUCTURED_LOGGING=true
```

**View configuration summary on startup:**
```javascript
// Automatically logged at startup
// Check for [SET] vs [NOT SET] status
```

**Test environment variable loading:**
```bash
node -e "
require('dotenv').config();
console.log('Username:', process.env.BITBUCKET_USERNAME);
console.log('Token:', process.env.BITBUCKET_API_TOKEN ? '[SET]' : '[NOT SET]');
"
```

**Validate configuration programmatically:**
```javascript
import { ConfigManager } from './src/config.js';

const config = ConfigManager.getInstance();
const validation = config.validateConfig();

if (!validation.isValid) {
  console.error('Configuration errors:');
  validation.errors.forEach(err => console.error(`  - ${err}`));
}
```

## Best Practices Summary

### Security
- ✅ Never commit .env files
- ✅ Use restrictive file permissions (600)
- ✅ Rotate tokens regularly
- ✅ Use secrets managers in production
- ✅ Minimal token permissions

### Configuration
- ✅ Use .env.example for documentation
- ✅ Separate configs per environment
- ✅ Validate configuration on startup
- ✅ Use clear variable naming
- ✅ Document custom configurations

### Performance
- ✅ Tune rate limits for your use case
- ✅ Use appropriate log levels
- ✅ Monitor API usage
- ✅ Adjust concurrency as needed
- ✅ Profile and optimize

### Operations
- ✅ Monitor logs for issues
- ✅ Set up alerts for errors
- ✅ Document custom setups
- ✅ Test configuration changes
- ✅ Keep backups of working configs

## Additional Resources

- **Getting Started Guide**: See [docs/Getting-Started.md](docs/Getting-Started.md)
- **API Reference**: See [docs/API-Reference.md](docs/API-Reference.md)
- **Architecture**: See [docs/Architecture.md](docs/Architecture.md)
- **Migration Guide**: See [MIGRATION.md](MIGRATION.md) for v1 to v2 upgrade
- **Bitbucket API Documentation**: https://developer.atlassian.com/cloud/bitbucket/rest/
- **App Passwords**: https://support.atlassian.com/bitbucket-cloud/docs/app-passwords/

## Version History

- **v2.0**: Simplified token-based authentication, removed OAuth flow
- **v1.0**: Initial release with OAuth 2.0 authentication

---

**Last Updated**: 2025-10-23
**Document Version**: 2.0.0
**For**: Bitbucket MCP Server v2.0

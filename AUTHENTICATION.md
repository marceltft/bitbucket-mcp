# Bitbucket MCP Server - Authentication Guide

**Version**: 2.0
**Last Updated**: 2025-10-23
**Authentication Type**: Token-Based (Simplified)

---

## Table of Contents

1. [Overview](#overview)
2. [Authentication Methods](#authentication-methods)
   - [Method 1: API Token Authentication](#method-1-api-token-authentication-recommended)
   - [Method 2: Repository Access Token](#method-2-repository-access-token)
3. [Choosing the Right Method](#choosing-the-right-method)
4. [Setup Instructions](#setup-instructions)
5. [How Authentication Works](#how-authentication-works)
6. [Troubleshooting](#troubleshooting)
7. [Security Best Practices](#security-best-practices)
8. [Migration from v1.0](#migration-from-v10-oauth)

---

## Overview

The Bitbucket MCP Server v2.0 uses **simple token-based authentication** to access the Bitbucket API. This is a major simplification from v1.0, which used OAuth 2.0.

### What Changed in v2.0

**v1.0 (OAuth 2.0)**:
- Required OAuth consumer setup in Bitbucket
- Complex browser-based authorization flow
- Persistent web server for OAuth callbacks
- Token refresh mechanism
- Encrypted token storage

**v2.0 (Token-Based)**:
- Simple API token or repository token
- No browser authorization required
- No persistent web server needed
- No token refresh (tokens don't expire)
- Configuration via environment variables only

### Why This Simplification?

1. **Simplicity**: OAuth adds significant complexity with minimal benefit for MCP servers
2. **Reliability**: Tokens don't expire, eliminating refresh failures
3. **Ease of Setup**: No OAuth consumer registration required
4. **Multi-Instance**: Easy to run multiple instances with different credentials
5. **Security**: Controlled, revocable access without OAuth complexity

---

## Authentication Methods

The Bitbucket MCP Server v2.0 supports **two authentication methods**. You must choose ONE method - do not configure both.

### Method 1: API Token Authentication (Recommended)

**What is an API Token?**

API Tokens (also called App Passwords in Bitbucket) are user-account level tokens that provide programmatic access to your Bitbucket account. They work across all repositories you have access to and use HTTP Basic Authentication.

**When to Use:**
- You need access to multiple repositories
- You want full-account access with user-level permissions
- You're working across multiple workspaces
- You need the most flexible authentication option

**Format:**
- Bitbucket App Passwords: start with `ATBBT` (e.g., `ATBBTabcdef1234567890...`)
- Atlassian API Tokens: start with `ATATT` or other valid formats (e.g., `ATATT3xFfGF0a1b2c3d4e5f6...`)
- Both token types work with the same authentication method

**Required Environment Variables:**
```bash
BITBUCKET_USERNAME=your_bitbucket_username
BITBUCKET_API_TOKEN=ATBBTabcdef1234567890...
BITBUCKET_WORKSPACE=your_workspace  # Optional
```

### Method 2: Repository Access Token

**What is a Repository Access Token?**

Repository Access Tokens are repository-scoped tokens that provide access to a single, specific repository. They use Bearer token authentication and have more limited permissions than API Tokens.

**When to Use:**
- You only need access to a single repository
- You want to limit the token's scope for security
- You're working in a team environment with repository-specific access controls
- You want to provide narrower permissions

**Format:**
- Repository tokens are arbitrary strings
- No specific prefix required

**Required Environment Variables:**
```bash
BITBUCKET_REPOSITORY_ACCESS_TOKEN=your_repository_token_here
BITBUCKET_WORKSPACE=your_workspace  # Optional
```

---

## Choosing the Right Method

| Feature | API Token | Repository Token |
|---------|-----------|------------------|
| **Scope** | User account (all accessible repos) | Single repository only |
| **Permissions** | Based on user permissions | Limited to repository access |
| **Authentication Type** | HTTP Basic Auth | Bearer Token |
| **Setup Complexity** | Simple | Simple |
| **Multi-Repository** | ✅ Yes | ❌ No |
| **Cross-Workspace** | ✅ Yes | ❌ No |
| **Security Isolation** | User-level | Repository-level |
| **Token Format** | ATBBT... (Bitbucket) or ATATT.../other (Atlassian) | No specific format |
| **Best For** | General use, development | Production, limited scope |

### Recommendation

**Use API Token Authentication** unless you have specific security requirements for repository-scoped access. API Tokens provide the most flexibility and work with all MCP server features.

---

## Setup Instructions

### Method 1: API Token Authentication

#### Step 1: Generate an API Token in Bitbucket

1. **Navigate to Bitbucket Settings**
   - Log in to [Bitbucket.org](https://bitbucket.org)
   - Click your profile icon (bottom-left corner)
   - Select **Personal Settings**

2. **Create a New App Password**
   - In the left sidebar, click **App passwords** (under ACCESS MANAGEMENT)
   - Click **Create app password**

3. **Configure the Token**
   - **Label**: Enter a descriptive name (e.g., "MCP Server - Development")
   - **Permissions**: Select the following:
     - ✅ **Repositories**: Read, Write
     - ✅ **Pull requests**: Read, Write
     - ✅ **Issues**: Read, Write
     - ✅ **Webhooks**: Read, Write (if needed)

4. **Generate and Copy the Token**
   - Click **Create**
   - **IMPORTANT**: Copy the generated token immediately
   - The token will start with `ATBBT` (Bitbucket App Password)
   - You won't be able to see it again after leaving the page

#### Step 2: Configure Environment Variables

1. **Create or Edit Your `.env` File**
   ```bash
   cd /path/to/bitbucket-mcp
   cp .env.example .env
   nano .env  # Or use your preferred editor
   ```

2. **Add Your Credentials**
   ```bash
   # API Token Authentication
   BITBUCKET_USERNAME=your_bitbucket_username
   BITBUCKET_API_TOKEN=ATBBTabcdef1234567890...

   # Optional: Default workspace
   BITBUCKET_WORKSPACE=my_workspace
   ```

3. **Save and Close the File**

#### Step 3: Verify Configuration

```bash
# Start the MCP server
npm start

# Look for authentication confirmation in logs
# You should see: "Authentication method: API Token"
```

---

### Method 1b: Atlassian API Token (Alternative to Bitbucket App Password)

**What is an Atlassian API Token?**

Atlassian API Tokens are generated from your Atlassian account and work with Bitbucket Cloud when your workspace is managed through Atlassian. These tokens are created at [https://id.atlassian.com/manage-profile/security/api-tokens](https://id.atlassian.com/manage-profile/security/api-tokens).

**When to Use:**
- Your Bitbucket workspace is managed through Atlassian
- You cannot generate Bitbucket App Passwords
- You need to use the same token across multiple Atlassian services
- Your organization requires Atlassian-managed authentication

**Format:**
- Atlassian API Tokens typically start with `ATATT` or other Atlassian prefixes
- Example: `ATATT3xFfGF0a1b2c3d4e5f6...`

**Required Environment Variables:**
```bash
BITBUCKET_USERNAME=your_atlassian_username_or_email
BITBUCKET_API_TOKEN=ATATT3xFfGF0a1b2c3d4e5f6...
BITBUCKET_WORKSPACE=your_workspace  # Optional
```

#### Step 1: Generate an Atlassian API Token

1. **Navigate to Atlassian Account Settings**
   - Go to [https://id.atlassian.com/manage-profile/security/api-tokens](https://id.atlassian.com/manage-profile/security/api-tokens)
   - Log in with your Atlassian account

2. **Create a New API Token**
   - Click **Create API token**
   - Enter a label (e.g., "Bitbucket MCP Server")
   - Click **Create**

3. **Copy the Token**
   - **IMPORTANT**: Copy the generated token immediately
   - The token will start with `ATATT` or similar Atlassian prefix
   - You won't be able to see it again after leaving the page

#### Step 2: Configure Environment Variables

1. **Edit Your `.env` File**
   ```bash
   cd /path/to/bitbucket-mcp
   nano .env  # Or use your preferred editor
   ```

2. **Add Your Credentials**
   ```bash
   # Atlassian API Token Authentication
   BITBUCKET_USERNAME=your_atlassian_username_or_email
   BITBUCKET_API_TOKEN=ATATT3xFfGF0a1b2c3d4e5f6...

   # Optional: Default workspace
   BITBUCKET_WORKSPACE=my_workspace
   ```

3. **Save and Close the File**

#### Step 3: Verify Configuration

```bash
# Start the MCP server
npm start

# Look for authentication confirmation in logs
# You should see: "Authentication method: API Token"
```

---

### Method 2: Repository Access Token

#### Step 1: Generate a Repository Access Token

1. **Navigate to Repository Settings**
   - Go to your repository on Bitbucket
   - Click **Repository settings** (gear icon)

2. **Access Repository Tokens**
   - In the left sidebar, scroll to **SECURITY**
   - Click **Access tokens**

3. **Create a New Token**
   - Click **Create repository access token**
   - Enter a label (e.g., "MCP Server Access")
   - Select permissions (Read, Write as needed)
   - Click **Create**

4. **Copy the Token**
   - Copy the generated token
   - Store it securely - you won't see it again

#### Step 2: Configure Environment Variables

1. **Edit Your `.env` File**
   ```bash
   cd /path/to/bitbucket-mcp
   nano .env
   ```

2. **Add Your Token**
   ```bash
   # Repository Access Token Authentication
   BITBUCKET_REPOSITORY_ACCESS_TOKEN=your_repository_token_here

   # Optional: Default workspace
   BITBUCKET_WORKSPACE=my_workspace
   ```

3. **Important**: Make sure you have NOT set `BITBUCKET_USERNAME` or `BITBUCKET_API_TOKEN`
   - These variables are for API Token method
   - Having both methods configured will cause conflicts

#### Step 3: Verify Configuration

```bash
# Start the MCP server
npm start

# Look for authentication confirmation in logs
# You should see: "Authentication method: Repository Token"
```

---

## How Authentication Works

### API Token Authentication (HTTP Basic Auth)

When you configure API Token authentication, the MCP server:

1. **Reads Credentials from Environment Variables**
   ```
   BITBUCKET_USERNAME=yourname
   BITBUCKET_API_TOKEN=ATBBTabcdef...
   ```

2. **Validates Token Format**
   - Checks that the token is a valid Bitbucket App Password (ATBBT prefix), Atlassian API token (ATATT prefix), or at least 20 characters
   - Ensures both username and token are provided

3. **Creates HTTP Basic Auth Header**
   ```
   Authorization: Basic base64(username:apiToken)
   ```
   - Combines username and token: `username:ATBBTabcdef...`
   - Encodes with base64
   - Adds to all API requests

4. **Sends Authenticated Requests**
   ```
   GET /2.0/repositories/{workspace}/{repo}
   Headers:
     Authorization: Basic YXNkZmFzZGY6QVRCQlRhYmNkZWY...
   ```

### Repository Token Authentication (Bearer Token)

When you configure Repository Token authentication, the MCP server:

1. **Reads Token from Environment Variables**
   ```
   BITBUCKET_REPOSITORY_ACCESS_TOKEN=your_token
   ```

2. **Validates Token Presence**
   - Ensures token is not empty
   - No specific format requirements

3. **Creates Bearer Token Header**
   ```
   Authorization: Bearer your_repository_token
   ```

4. **Sends Authenticated Requests**
   ```
   GET /2.0/repositories/{workspace}/{repo}
   Headers:
     Authorization: Bearer your_repository_token
   ```

### Startup Validation

On server startup, the authentication service:

1. **Detects configured method** automatically based on environment variables
2. **Validates configuration** (required fields present, correct format)
3. **Tests authentication** by making a test API call to `/user` endpoint
4. **Reports status** in startup logs with authentication method confirmation

---

## Troubleshooting

### Common Issues and Solutions

#### Issue: "401 Unauthorized" Error

**Symptoms:**
```
Error: Authentication failed: Invalid credentials
Status: 401 Unauthorized
```

**Possible Causes and Solutions:**

1. **Invalid Token or Username**
   - **Check**: Token copied correctly without extra spaces
   - **Check**: Username is spelled correctly and matches your Bitbucket account
   - **Solution**: Regenerate the token and update `.env`

2. **Token Format Invalid**
   - **Check**: API Token must be a Bitbucket App Password (ATBBT prefix), Atlassian API token (ATATT prefix), or at least 20 characters
   - **Solution**: Verify you're using a valid App Password or Atlassian API token, not OAuth token or password

3. **Expired or Revoked Token**
   - **Check**: Log in to Bitbucket and verify token is still active
   - **Solution**: Regenerate the token if expired/revoked

4. **Wrong Authentication Method**
   - **Check**: Don't mix API Token and Repository Token variables
   - **Solution**: Use only one method's environment variables

#### Issue: Token Validation Fails on Startup

**Symptoms:**
```
Token validation failed: The provided token or username is incorrect
```

**Solutions:**

1. **Verify Environment Variables are Loaded**
   ```bash
   # Add debug logging
   LOG_LEVEL=debug npm start

   # Check loaded configuration
   # Look for: "Authentication method: ..."
   ```

2. **Test Token Manually with curl**
   ```bash
   # API Token method
   curl -u username:ATBBTabcdef... https://api.bitbucket.org/2.0/user

   # Repository Token method
   curl -H "Authorization: Bearer your_token" https://api.bitbucket.org/2.0/user
   ```

3. **Check Token Permissions**
   - Go to Bitbucket App Passwords settings
   - Verify "Repositories: Read, Write" is enabled
   - Regenerate with correct permissions if needed

#### Issue: "403 Forbidden" Error

**Symptoms:**
```
Error: Forbidden: The token lacks required permissions
Status: 403 Forbidden
```

**Solutions:**

1. **Insufficient Permissions**
   - Go to Bitbucket App Password settings
   - Add missing permissions (Repositories, Pull Requests, Issues)
   - Regenerate token with updated permissions

2. **Repository Access Denied**
   - Verify you have access to the repository
   - Check workspace membership
   - Use a token with appropriate access level

#### Issue: Both Authentication Methods Configured

**Symptoms:**
```
Warning: Multiple authentication methods detected
Configuration conflict
```

**Solution:**

Edit `.env` and remove one method:

```bash
# WRONG - Both methods configured
BITBUCKET_USERNAME=user
BITBUCKET_API_TOKEN=ATBBT...
BITBUCKET_REPOSITORY_ACCESS_TOKEN=repo_token  # ❌ Conflict!

# CORRECT - Only one method
BITBUCKET_USERNAME=user
BITBUCKET_API_TOKEN=ATBBT...
# BITBUCKET_REPOSITORY_ACCESS_TOKEN removed
```

#### Issue: Environment Variables Not Loaded

**Symptoms:**
```
Error: Authentication required: Either (BITBUCKET_USERNAME + BITBUCKET_API_TOKEN)
or BITBUCKET_REPOSITORY_ACCESS_TOKEN must be configured
```

**Solutions:**

1. **Verify .env File Exists**
   ```bash
   ls -la .env
   # Should exist in project root
   ```

2. **Check .env File Format**
   - No quotes around values (unless value contains spaces)
   - No spaces around `=` sign
   - Each variable on its own line

   ```bash
   # CORRECT
   BITBUCKET_USERNAME=myuser
   BITBUCKET_API_TOKEN=ATBBTabcdef123

   # WRONG
   BITBUCKET_USERNAME = "myuser"  # ❌ Spaces and quotes
   ```

3. **Restart After .env Changes**
   ```bash
   # Environment variables loaded on startup
   # Must restart server after editing .env
   npm start
   ```

### Testing Authentication Manually

You can test your credentials before configuring the MCP server:

#### Test API Token Authentication

```bash
# Replace with your actual credentials
USERNAME="your_username"
API_TOKEN="ATBBTabcdef123..."

# Test authentication
curl -v -u "${USERNAME}:${API_TOKEN}" \
  https://api.bitbucket.org/2.0/user

# Expected: 200 OK with your user information
# If successful, you'll see your account details in JSON
```

#### Test Repository Token Authentication

```bash
# Replace with your actual token
REPO_TOKEN="your_repository_token"

# Test authentication
curl -v -H "Authorization: Bearer ${REPO_TOKEN}" \
  https://api.bitbucket.org/2.0/user

# Expected: 200 OK with user information
```

### Enable Debug Logging

For detailed authentication troubleshooting:

```bash
# Edit .env
LOG_LEVEL=debug
ENABLE_CONSOLE_LOGGING=true

# Restart server
npm start

# Look for authentication debug messages:
# - "Validating authentication token"
# - "Token validation successful"
# - "Authentication method: ..."
```

---

## Security Best Practices

### 1. Never Commit Tokens to Version Control

**Do:**
```bash
# .gitignore should include:
.env
.env.local
.env.*.local
*.token
```

**Don't:**
```bash
# ❌ Never commit .env with real tokens
git add .env  # DANGER!
```

### 2. Use Environment Variables

**Best Practice:**
```bash
# Development: Use .env file (git-ignored)
BITBUCKET_API_TOKEN=ATBBTabcdef...

# Production: Use system environment variables or secrets manager
export BITBUCKET_API_TOKEN="ATBBTabcdef..."

# Docker: Use secrets or environment injection
docker run -e BITBUCKET_API_TOKEN="${TOKEN}" ...
```

### 3. Rotate Tokens Regularly

1. **Create a Token Rotation Schedule**
   - Development tokens: Rotate quarterly
   - Production tokens: Rotate monthly
   - Compromised tokens: Rotate immediately

2. **Token Rotation Process**
   - Generate new token in Bitbucket
   - Update `.env` with new token
   - Restart MCP server
   - Verify authentication works
   - Revoke old token in Bitbucket

### 4. Use Minimum Required Permissions

**API Token Permissions:**

Only enable what you need:
- ✅ **Repositories**: Read, Write (required)
- ✅ **Pull Requests**: Read, Write (if using PR features)
- ✅ **Issues**: Read, Write (if using issue tracking)
- ❌ **Account**: Usually not needed
- ❌ **Team membership**: Usually not needed
- ❌ **Webhooks**: Only if using webhook features

**Repository Token Permissions:**

Select minimum viable permissions:
- Repository Read for read-only operations
- Repository Write only if creating/modifying content
- Never grant more than needed

### 5. Revoke Compromised Tokens Immediately

**If a token is exposed:**

1. **Immediately Revoke in Bitbucket**
   - Go to Personal Settings → App Passwords
   - Click the 🗑️ icon next to the compromised token
   - Confirm deletion

2. **Generate New Token**
   - Create new token with same permissions
   - Update `.env` file

3. **Investigate Exposure**
   - Check git history: `git log -p | grep ATBBT`
   - Review recent repository access logs
   - Audit recent API activity

4. **Prevent Future Exposure**
   - Add `.env` to `.gitignore`
   - Use git-secrets or similar tools
   - Implement pre-commit hooks

### 6. Secure .env Files

**File Permissions:**
```bash
# Make .env readable only by owner
chmod 600 .env

# Verify permissions
ls -la .env
# Should show: -rw------- (600)
```

**Multiple Environments:**
```bash
# Use separate .env files for different environments
.env.development  # Local development
.env.staging      # Staging environment
.env.production   # Production environment

# Load appropriate file based on NODE_ENV
```

### 7. Use Different Tokens for Different Instances

**Multi-Instance Setup:**

```bash
# Instance 1 (Development)
BITBUCKET_API_TOKEN=ATBBTabcdef...dev...

# Instance 2 (Production)
BITBUCKET_API_TOKEN=ATBBTabcdef...prod...

# Benefits:
# - Separate rate limiting
# - Independent revocation
# - Better audit trails
# - Isolated permissions
```

### 8. Monitor Token Usage

**Audit Regular Activity:**
1. Review Bitbucket audit logs periodically
2. Check for unexpected API access patterns
3. Monitor for failed authentication attempts
4. Set up alerts for suspicious activity

### 9. Secrets Management for Production

**For production deployments, use a secrets manager:**

**AWS Secrets Manager:**
```bash
# Store token
aws secretsmanager create-secret \
  --name bitbucket-mcp/api-token \
  --secret-string ATBBTabcdef...

# Retrieve in application
aws secretsmanager get-secret-value \
  --secret-id bitbucket-mcp/api-token
```

**HashiCorp Vault:**
```bash
# Store token
vault kv put secret/bitbucket-mcp \
  api_token=ATBBTabcdef...

# Retrieve in application
vault kv get secret/bitbucket-mcp
```

**Docker Secrets:**
```bash
# Create secret
echo "ATBBTabcdef..." | docker secret create bitbucket_token -

# Use in service
docker service create \
  --secret bitbucket_token \
  bitbucket-mcp
```

---

## Migration from v1.0 (OAuth)

If you're upgrading from v1.0 that used OAuth 2.0, follow these migration steps:

### What's Different

| v1.0 (OAuth) | v2.0 (Token-Based) |
|--------------|-------------------|
| OAuth consumer setup required | No OAuth setup needed |
| Browser authorization flow | Direct token configuration |
| Persistent web server | No web server |
| OAuth callback handling | No callbacks |
| Token refresh mechanism | Tokens don't expire |
| Encrypted token storage | Environment variables only |
| `get_auth_url` tool | Removed |
| `exchange_code_for_token` tool | Removed |

### Migration Steps

#### Step 1: Generate API Token

Follow the [API Token setup instructions](#method-1-api-token-authentication) above to create a new token.

#### Step 2: Update Environment Variables

**Remove OLD v1.0 variables:**
```bash
# Delete or comment out these in .env:
# BITBUCKET_CLIENT_ID=...
# BITBUCKET_CLIENT_SECRET=...
# BITBUCKET_ACCESS_TOKEN=...
# BITBUCKET_REFRESH_TOKEN=...
# MCP_SERVER_PORT=...
# ENABLE_LOG_VIEWER=...
# TOKEN_ENCRYPTION_KEY=...
# TOKEN_STORAGE_FILE_PATH=...
```

**Add NEW v2.0 variables:**
```bash
# Add these to .env:
BITBUCKET_USERNAME=your_username
BITBUCKET_API_TOKEN=ATBBTabcdef...
BITBUCKET_WORKSPACE=your_workspace  # Optional
```

#### Step 3: Remove OAuth Configuration Files

v2.0 no longer uses these files:
```bash
# Safe to delete if they exist:
rm .claude/tokens.enc  # Encrypted token storage (no longer used)
```

#### Step 4: Update Your Claude Workflows

**Remove OAuth tool usage:**
```
# OLD v1.0 workflow:
1. "Get the Bitbucket authorization URL"
2. Visit URL in browser
3. "Exchange this code for token: ABC123"

# NEW v2.0 workflow:
# No authentication workflow needed!
# Just configure .env and start using tools immediately
```

#### Step 5: Test Migration

```bash
# Rebuild and start server
npm run build
npm start

# Verify authentication in logs
# Should see: "Authentication method: API Token"

# Test a simple operation
# Ask Claude: "List repositories in my workspace"
```

### Advantages of v2.0 Authentication

1. **Simpler Setup**: No OAuth consumer registration needed
2. **Faster Start**: No browser authorization flow
3. **More Reliable**: Tokens don't expire or need refresh
4. **Easier Debugging**: Clearer error messages, direct token testing
5. **Better Multi-Instance**: Easy to run multiple servers with different tokens
6. **Cleaner Code**: ~1,900 lines of OAuth code removed
7. **Fewer Dependencies**: Removed `simple-oauth2`, `express`, `crypto-js`

### Breaking Changes

Be aware of these breaking changes:

1. **Tools Removed**: `get_auth_url` and `exchange_code_for_token` no longer exist
2. **Environment Variables**: Complete restructure of authentication configuration
3. **No Web Server**: Log viewer and OAuth endpoints removed
4. **No Token Storage**: Tokens not persisted (configured via environment only)

---

## Quick Reference

### Environment Variables Cheat Sheet

```bash
# ============================================
# API TOKEN METHOD (Recommended)
# ============================================
BITBUCKET_USERNAME=your_username          # Required
BITBUCKET_API_TOKEN=ATBBTabcdef...        # Required (Bitbucket App Password or Atlassian API token)
BITBUCKET_WORKSPACE=workspace_name        # Optional

# ============================================
# REPOSITORY TOKEN METHOD (Alternative)
# ============================================
BITBUCKET_REPOSITORY_ACCESS_TOKEN=token   # Required
BITBUCKET_WORKSPACE=workspace_name        # Optional

# ============================================
# LOGGING (Optional)
# ============================================
LOG_LEVEL=info                            # error|warn|info|debug
ENABLE_CONSOLE_LOGGING=true               # true|false
ENABLE_FILE_LOGGING=false                 # true|false
LOG_FILE_PATH=./logs/bitbucket-mcp.log

# ============================================
# RATE LIMITING (Optional)
# ============================================
RATE_LIMIT_MAX_CONCURRENT=10
RATE_LIMIT_MIN_TIME=100
RATE_LIMIT_RESERVOIR=100
RATE_LIMIT_RESERVOIR_REFRESH_AMOUNT=100
RATE_LIMIT_RESERVOIR_REFRESH_INTERVAL=60000
```

### Common Commands

```bash
# Generate API Token (Bitbucket Web UI)
# 1. Profile → Personal Settings → App Passwords
# 2. Create app password → Select permissions
# 3. Copy token (starts with ATBBT)

# Configure authentication
cp .env.example .env
nano .env  # Add credentials

# Verify configuration
npm start  # Check logs for "Authentication method: ..."

# Test authentication manually
curl -u username:ATBBTabcdef... https://api.bitbucket.org/2.0/user

# Enable debug logging
# Edit .env: LOG_LEVEL=debug
npm start

# Revoke token (Bitbucket Web UI)
# Profile → Personal Settings → App Passwords → Delete
```

---

## Additional Resources

- **[Bitbucket API Documentation](https://developer.atlassian.com/cloud/bitbucket/rest/)** - Official API reference
- **[App Passwords Guide](https://support.atlassian.com/bitbucket-cloud/docs/app-passwords/)** - Bitbucket's official documentation
- **[Repository Access Tokens](https://support.atlassian.com/bitbucket-cloud/docs/repository-access-tokens/)** - Repository-scoped tokens
- **[Getting Started Guide](docs/Getting-Started.md)** - Complete setup walkthrough
- **[Configuration Guide](docs/Configuration.md)** - Advanced configuration options
- **[API Reference](docs/API-Reference.md)** - Complete tool documentation

---

## Support

If you encounter authentication issues not covered in this guide:

1. **Check Debug Logs**: `LOG_LEVEL=debug npm start`
2. **Test Token Manually**: Use curl to verify token works
3. **Review Environment**: Verify .env file format and values
4. **Check Permissions**: Ensure token has required scopes
5. **Regenerate Token**: Create fresh token if issues persist

For additional help, see the project README.md or open an issue on the repository.

---

**Last Updated**: 2025-10-23
**Version**: 2.0.0
**Authentication Type**: Token-Based (API Token / Repository Token)

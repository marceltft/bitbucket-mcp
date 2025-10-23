# Bitbucket Authentication Research Findings

**Date**: 2025-10-23
**Status**: DEFINITIVE ANSWER

## Critical Discovery: Three Authentication Types

Bitbucket Cloud offers **three distinct authentication mechanisms**, each with different requirements:

### 1. App Passwords (Legacy - Being Deprecated)
### 2. API Tokens (User-level - Recommended for v2.0)
### 3. Repository Access Tokens (Repository-level - Alternative)

---

## Authentication Type Comparison

### App Passwords (LEGACY - DO NOT USE)

**Status**: Being deprecated by Atlassian
- **Creation Disabled**: September 9, 2025
- **Complete Removal**: June 9, 2026

**Authentication Format**:
```bash
# HTTP Basic Auth REQUIRED
Authorization: Basic base64({username}:{app_password})
```

**Configuration Requirements**:
```bash
BITBUCKET_USERNAME=myusername
BITBUCKET_APP_PASSWORD=app_password_token
```

**Usage**: Basic Auth with username + app password
**Verdict**: ❌ **DO NOT USE** - Deprecated, will stop working June 2026

---

### API Tokens (RECOMMENDED FOR v2.0)

**Status**: ✅ **Current Recommended Method** - Long-term replacement for App Passwords

**Authentication Format**:
```bash
# HTTP Basic Auth with username + token
Authorization: Basic base64({username_or_email}:{api_token})

# OR using curl:
curl --user '{email}:{api_token}' https://api.bitbucket.org/2.0/...
```

**Configuration Requirements**:
```bash
# BOTH username/email AND token are REQUIRED
BITBUCKET_USERNAME=myusername
BITBUCKET_API_TOKEN=api_token_here

# OR with email:
BITBUCKET_EMAIL=user@example.com
BITBUCKET_API_TOKEN=api_token_here
```

**Key Characteristics**:
- ✅ Modern identity scopes (more secure than app passwords)
- ✅ Single-purpose with limited permissions
- ✅ Can be workspace-scoped
- ✅ Does not require 2FA
- ✅ Long-term supported by Atlassian
- ❌ **REQUIRES username or email** for HTTP Basic Auth
- ❌ Cannot be retrieved after creation (must regenerate if lost)

**Git Usage**:
```bash
# Interactive (prompts for token):
git clone https://{username}@bitbucket.org/{workspace}/{repo}.git

# Static username with token:
git clone https://x-bitbucket-api-token-auth:{api_token}@bitbucket.org/{workspace}/{repo}.git
```

**API Usage Examples**:
```bash
# Using curl with credentials:
curl --user 'user@example.com:API_TOKEN' \
  https://api.bitbucket.org/2.0/repositories/{workspace}/{repo}

# Using Basic Auth header:
curl -H "Authorization: Basic $(echo -n 'user@example.com:API_TOKEN' | base64)" \
  https://api.bitbucket.org/2.0/repositories/{workspace}/{repo}
```

**Verdict**: ✅ **RECOMMENDED** - Use this for v2.0 implementation

---

### Repository Access Tokens (ALTERNATIVE)

**Status**: ✅ Available, but limited scope

**Authentication Format**:
```bash
# Bearer Token (NO username required!)
Authorization: Bearer {repository_access_token}
```

**Configuration Requirements**:
```bash
# NO USERNAME NEEDED!
BITBUCKET_REPOSITORY_ACCESS_TOKEN=repo_access_token_here
```

**Key Characteristics**:
- ✅ **No username required** - pure Bearer token authentication
- ✅ Simpler configuration
- ✅ Repository-scoped (most secure)
- ❌ **Limited to single repository** - cannot access other repos
- ❌ Must create separate tokens for each repository
- ❌ Cannot be retrieved after creation (must regenerate if lost)

**Git Usage**:
```bash
# Interactive (prompts for token):
git clone https://x-token-auth@bitbucket.org/{workspace}/{repo}.git

# Token in URL:
git clone https://x-token-auth:{repo_token}@bitbucket.org/{workspace}/{repo}.git
```

**API Usage Example**:
```bash
curl --request GET \
  --url 'https://api.bitbucket.org/2.0/repositories/{workspace}/{repository}' \
  --header 'Authorization: Bearer REPO_ACCESS_TOKEN' \
  --header 'Accept: application/json'
```

**Verdict**: ⚠️ **LIMITED USE CASE** - Only suitable if you access a single repository

---

## Answer to Critical Question

**Q: Does Bitbucket access token authentication require a username?**

**A: IT DEPENDS ON THE TOKEN TYPE:**

1. **API Tokens**: YES - Requires username/email (HTTP Basic Auth)
2. **Repository Access Tokens**: NO - Pure Bearer token (no username needed)
3. **App Passwords**: YES - But deprecated, do not use

---

## Recommendation for v2.0 Implementation

### Primary Recommendation: API Tokens

**Use API Tokens (user-level)** as the primary authentication method because:

1. ✅ **Official Atlassian recommendation** - "long term replacement for App passwords"
2. ✅ **Full API access** - Can access all repos user has permission to
3. ✅ **Workspace-scoped** - Can limit to specific workspace
4. ✅ **Modern security** - Better permission scoping than app passwords
5. ✅ **Future-proof** - Will be supported long-term

### Secondary Option: Repository Access Tokens

**Support Repository Access Tokens** as an alternative for:
- Users who only need single-repository access
- Higher security requirement scenarios
- Simpler configuration preference

---

## Implementation Plan for v2.0

### Option A: API Tokens Only (Simpler)

**Configuration**:
```bash
BITBUCKET_USERNAME=myusername
BITBUCKET_API_TOKEN=api_token_here
```

**Pros**:
- Simpler implementation
- Single authentication path
- Full API access

**Cons**:
- Requires both username and token
- Slightly less secure than repo-specific tokens

### Option B: Support Both (Flexible)

**Configuration**:
```bash
# Option 1: API Token (user-level, full access)
BITBUCKET_USERNAME=myusername
BITBUCKET_API_TOKEN=api_token_here

# Option 2: Repository Access Token (repo-level, limited access)
BITBUCKET_REPOSITORY_ACCESS_TOKEN=repo_token_here
```

**Auto-detection Logic**:
```typescript
if (BITBUCKET_REPOSITORY_ACCESS_TOKEN) {
  // Use Bearer token auth (no username needed)
  headers['Authorization'] = `Bearer ${token}`;
} else if (BITBUCKET_API_TOKEN && BITBUCKET_USERNAME) {
  // Use Basic Auth with username + token
  const credentials = Buffer.from(`${username}:${token}`).toString('base64');
  headers['Authorization'] = `Basic ${credentials}`;
} else {
  throw new Error('Invalid authentication configuration');
}
```

**Pros**:
- Maximum flexibility
- Support different security models
- User can choose based on their needs

**Cons**:
- More complex implementation
- More configuration options to document

---

## Recommended Implementation: Option B (Support Both)

### Rationale:
1. **Flexibility**: Users can choose authentication level based on their needs
2. **Security**: Repo tokens are more secure for single-repo use cases
3. **Compatibility**: API tokens provide full functionality
4. **Future-proof**: Both methods are officially supported by Atlassian

### Configuration Schema:

```typescript
export interface AuthConfig {
  // Option 1: API Token (requires username)
  username?: string;
  apiToken?: string;

  // Option 2: Repository Access Token (standalone)
  repositoryAccessToken?: string;

  // Optional: User's email (can be used instead of username)
  email?: string;
}

export interface AuthValidation {
  isValid: boolean;
  authType: 'api_token' | 'repository_token' | 'none';
  errors: string[];
}
```

### Environment Variables:

```bash
# API Token Authentication (user-level, full access)
BITBUCKET_USERNAME=myusername          # Required with API token
BITBUCKET_API_TOKEN=api_token          # User-level token

# OR Repository Access Token Authentication (repo-level, limited)
BITBUCKET_REPOSITORY_ACCESS_TOKEN=token # Standalone, no username needed

# Optional
BITBUCKET_EMAIL=user@example.com       # Can be used instead of username
```

### Validation Logic:

```typescript
export function validateAuthConfig(config: AuthConfig): AuthValidation {
  // Repository token (highest priority)
  if (config.repositoryAccessToken) {
    return {
      isValid: true,
      authType: 'repository_token',
      errors: []
    };
  }

  // API token (requires username or email)
  if (config.apiToken) {
    if (!config.username && !config.email) {
      return {
        isValid: false,
        authType: 'none',
        errors: ['API token requires BITBUCKET_USERNAME or BITBUCKET_EMAIL']
      };
    }
    return {
      isValid: true,
      authType: 'api_token',
      errors: []
    };
  }

  // No valid configuration
  return {
    isValid: false,
    authType: 'none',
    errors: [
      'No authentication configured.',
      'Provide either:',
      '  1) BITBUCKET_REPOSITORY_ACCESS_TOKEN (standalone), or',
      '  2) BITBUCKET_USERNAME + BITBUCKET_API_TOKEN'
    ]
  };
}
```

---

## Code Implementation

### BitbucketClient Authentication

```typescript
export class BitbucketClient {
  private config: AuthConfig;
  private authHeaders: Record<string, string> = {};

  constructor(config: AuthConfig) {
    this.config = config;
    this.initializeAuthHeaders();
  }

  private initializeAuthHeaders(): void {
    // Repository Access Token (Bearer)
    if (this.config.repositoryAccessToken) {
      this.authHeaders['Authorization'] =
        `Bearer ${this.config.repositoryAccessToken}`;
      logger.info('Using Repository Access Token authentication');
      return;
    }

    // API Token (Basic Auth)
    if (this.config.apiToken) {
      const identifier = this.config.email || this.config.username;
      if (!identifier) {
        throw new Error('API Token requires username or email');
      }

      const credentials = Buffer
        .from(`${identifier}:${this.config.apiToken}`)
        .toString('base64');

      this.authHeaders['Authorization'] = `Basic ${credentials}`;
      logger.info('Using API Token authentication');
      return;
    }

    throw new Error('No valid authentication configured');
  }

  getAuthHeaders(): Record<string, string> {
    return { ...this.authHeaders };
  }
}
```

### Config Loader

```typescript
export function loadAuthConfig(): AuthConfig {
  return {
    // API Token method
    username: process.env.BITBUCKET_USERNAME,
    email: process.env.BITBUCKET_EMAIL,
    apiToken: process.env.BITBUCKET_API_TOKEN,

    // Repository Token method
    repositoryAccessToken: process.env.BITBUCKET_REPOSITORY_ACCESS_TOKEN
  };
}
```

---

## User Setup Instructions

### Method 1: API Token (Recommended for Full Access)

**Step 1: Create API Token**
1. Go to Bitbucket → Personal settings → API tokens
2. Click "Create API token"
3. Set label: "MCP Server"
4. Select permissions:
   - Repository: Read, Write
   - Pull requests: Read, Write
   - Webhooks: Read, Write (optional)
5. Click "Create"
6. **Copy token immediately** (cannot retrieve later)

**Step 2: Configure Environment**
```bash
export BITBUCKET_USERNAME=your_username
export BITBUCKET_API_TOKEN=copied_token_here
```

**Step 3: Verify**
```bash
curl --user 'your_username:YOUR_TOKEN' \
  https://api.bitbucket.org/2.0/user
```

### Method 2: Repository Access Token (For Single Repo)

**Step 1: Create Repository Token**
1. Go to Repository → Settings → Access tokens
2. Click "Create repository access token"
3. Set label: "MCP Server"
4. Select permissions: Repository read/write, Pull requests read/write
5. Click "Create"
6. **Copy token immediately** (cannot retrieve later)

**Step 2: Configure Environment**
```bash
export BITBUCKET_REPOSITORY_ACCESS_TOKEN=copied_token_here
```

**Step 3: Verify**
```bash
curl --request GET \
  --url 'https://api.bitbucket.org/2.0/repositories/workspace/repo' \
  --header 'Authorization: Bearer YOUR_TOKEN'
```

---

## Updates Required to Planning Documents

### Documents to Update:

1. **`/docs/v2/PLAN_01_ARCHITECTURE.md`**
   - Update authentication section with dual-method support
   - Add clarification on API token vs repository token

2. **`/docs/v2/PLAN_02_IMPLEMENTATION_TASKS.md`**
   - Update Task 2.1: Configuration & Environment
     - Add dual authentication config support
     - Add validation logic for both methods
   - Update Task 2.2: Authentication Service
     - Implement both Bearer and Basic Auth
     - Add auto-detection logic

3. **`/docs/v2/PLAN_03_TESTING_STRATEGY.md`**
   - Add test cases for both authentication methods
   - Add test for auto-detection logic
   - Add validation error test cases

4. **`README.md`**
   - Update authentication section
   - Add clear user instructions for both methods
   - Add troubleshooting guide

5. **`.env.example`**
   - Add new environment variables
   - Add clear comments explaining each method
   - Show both configuration options

---

## Security Considerations

### API Tokens
- ✅ Workspace-scoped (can limit access)
- ✅ Permission-scoped (granular controls)
- ⚠️ User-level access (all repos user can access)
- ⚠️ Requires username/email (slight information exposure)

### Repository Access Tokens
- ✅ Repository-scoped (maximum security)
- ✅ No username required (minimal information exposure)
- ✅ Cannot access other repositories
- ⚠️ One token per repository (management overhead)

### Recommendation
- Use **API tokens** for general development workflows
- Use **Repository tokens** for production/CI deployments with single repo
- Never commit tokens to version control
- Rotate tokens regularly

---

## Migration Path from OAuth 2.0

Current OAuth users can migrate to either method:

### To API Tokens:
1. Create API token in Bitbucket settings
2. Update config to use API token + username
3. Remove OAuth-related configuration
4. Test authentication with simple API call

### To Repository Tokens:
1. Create repository access token in repo settings
2. Update config to use repository token only
3. Remove OAuth-related configuration
4. Test authentication with repository API call

---

## Final Answer

**Q: Does Bitbucket access token authentication require a username?**

**A: For API Tokens (recommended): YES**
- Requires username or email
- Uses HTTP Basic Auth: `Basic base64(username:token)`

**A: For Repository Access Tokens: NO**
- Standalone Bearer token
- Uses Bearer Auth: `Bearer {token}`

**Recommendation for v2.0:**
Support both methods with auto-detection. This provides maximum flexibility while maintaining simplicity for users who only need single-repository access.

---

## References

1. **Bitbucket API Tokens**: https://support.atlassian.com/bitbucket-cloud/docs/api-tokens/
2. **Repository Access Tokens**: https://support.atlassian.com/bitbucket-cloud/docs/repository-access-tokens/
3. **App Password Deprecation**: https://www.atlassian.com/blog/bitbucket/bitbucket-cloud-transitions-to-api-tokens-enhancing-security-with-app-password-deprecation
4. **REST API Authentication**: https://developer.atlassian.com/cloud/bitbucket/rest/intro/#authentication

---

**Document Status**: ✅ COMPLETE - Ready for implementation

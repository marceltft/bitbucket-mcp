# Authentication Decision for v2.0 - Executive Summary

**Date**: 2025-10-23
**Status**: ✅ DECISION MADE

---

## The Question

**Does Bitbucket access token authentication require a username?**

## The Answer

**YES - For API Tokens (recommended method).**
**NO - For Repository Access Tokens (limited alternative).**

---

## Decision: Use API Tokens (Requires Username)

### What We're Implementing

**Primary Authentication: API Tokens with HTTP Basic Auth**

**Configuration Required**:
```bash
BITBUCKET_USERNAME=myusername
BITBUCKET_API_TOKEN=api_token_here
```

**Authentication Format**:
```typescript
Authorization: Basic base64(username:api_token)
```

---

## Why API Tokens?

1. ✅ **Official Recommendation**: Atlassian's designated replacement for App Passwords
2. ✅ **Full API Access**: Can access all repositories user has permissions for
3. ✅ **Long-term Support**: Will be maintained by Atlassian indefinitely
4. ✅ **Workspace Scoping**: Can limit access to specific workspaces
5. ✅ **Modern Security**: Better permission scoping than App Passwords

---

## Alternative: Repository Access Tokens

**Also Supporting** (as secondary option):
```bash
BITBUCKET_REPOSITORY_ACCESS_TOKEN=token_only
```

**Authentication Format**:
```typescript
Authorization: Bearer {token}
```

**Why Include This?**
- No username required (pure Bearer token)
- Maximum security (repository-scoped)
- Useful for single-repo CI/CD scenarios

**Limitation**: Only works with single repository

---

## Implementation Approach: Dual Support

### Configuration Schema

```typescript
export interface AuthConfig {
  // Option 1: API Token (recommended - full access)
  username?: string;
  apiToken?: string;

  // Option 2: Repository Access Token (limited - single repo)
  repositoryAccessToken?: string;
}
```

### Auto-Detection Logic

```typescript
if (repositoryAccessToken) {
  // Use Bearer token auth (no username needed)
  headers['Authorization'] = `Bearer ${repositoryAccessToken}`;
} else if (apiToken && username) {
  // Use Basic Auth with username + token
  const creds = Buffer.from(`${username}:${apiToken}`).toString('base64');
  headers['Authorization'] = `Basic ${creds}`;
} else {
  throw new Error('Invalid authentication configuration');
}
```

---

## User Experience

### Recommended Setup (API Token)

**Step 1**: Generate API Token
1. Go to Bitbucket → Personal settings → API tokens
2. Click "Create API token"
3. Select permissions: Repository (Read/Write), Pull requests (Read/Write)
4. Copy token immediately (cannot retrieve later)

**Step 2**: Configure
```bash
export BITBUCKET_USERNAME=your_username
export BITBUCKET_API_TOKEN=copied_token
```

**Step 3**: Verify
```bash
curl --user 'username:TOKEN' https://api.bitbucket.org/2.0/user
```

### Alternative Setup (Repository Token)

**Step 1**: Generate Repository Token
1. Go to Repository → Settings → Access tokens
2. Click "Create repository access token"
3. Select permissions
4. Copy token immediately

**Step 2**: Configure
```bash
export BITBUCKET_REPOSITORY_ACCESS_TOKEN=copied_token
```

**Step 3**: Verify
```bash
curl -H "Authorization: Bearer TOKEN" \
  https://api.bitbucket.org/2.0/repositories/workspace/repo
```

---

## Updates Required to Planning Documents

### 1. Environment Variables

**Update `/docs/planning/v2.0-tasks.md`**:

**Old Plan** (Line 45-46):
```bash
BITBUCKET_ACCESS_TOKEN=your_app_password_here
```

**New Plan**:
```bash
# Primary Method: API Token (requires username)
BITBUCKET_USERNAME=myusername
BITBUCKET_API_TOKEN=api_token_here

# Alternative: Repository Access Token (no username needed)
BITBUCKET_REPOSITORY_ACCESS_TOKEN=repo_token_here
```

### 2. Task 2.1: Environment Schema

**Update schema** (Lines 298-310):

```typescript
const EnvironmentSchema = z.object({
  // Authentication Configuration - API Token Method
  BITBUCKET_USERNAME: z.string().optional(),
  BITBUCKET_API_TOKEN: z.string().optional(),

  // Authentication Configuration - Repository Token Method
  BITBUCKET_REPOSITORY_ACCESS_TOKEN: z.string().optional(),

  // Logging Configuration...
});

// Add validation: must have either (username + apiToken) OR repositoryAccessToken
```

### 3. Task 2.3: Auth Config Types

**Update type structure** (Lines 371-390):

```typescript
export interface AuthConfig {
  // API Token authentication (user-level)
  username?: string;
  apiToken?: string;

  // Repository Token authentication (repo-level)
  repositoryAccessToken?: string;

  // Optional default workspace
  workspace?: string;
}

export const AuthConfigSchema = z.object({
  username: z.string().optional(),
  apiToken: z.string().optional(),
  repositoryAccessToken: z.string().optional(),
  workspace: z.string().optional(),
}).refine(
  (data) =>
    (data.username && data.apiToken) || data.repositoryAccessToken,
  { message: 'Must provide either (username + apiToken) or repositoryAccessToken' }
);
```

### 4. Task 3.1: Auth Service Implementation

**Update implementation** (Lines 530-574):

```typescript
export class AuthService {
  private authConfig: AuthConfig;
  private logger = getLogger();

  constructor(config: AuthConfig) {
    this.validateConfig(config);
    this.authConfig = config;
    this.logger.info('Authentication service initialized', {
      method: config.repositoryAccessToken ? 'repository_token' : 'api_token'
    });
  }

  private validateConfig(config: AuthConfig): void {
    if (config.repositoryAccessToken) {
      // Repository token: standalone
      return;
    }
    if (config.apiToken && config.username) {
      // API token: requires username
      return;
    }
    throw new AuthenticationError(
      'Invalid auth config. Provide either: ' +
      '(username + apiToken) or repositoryAccessToken'
    );
  }

  getAuthHeaders(): Record<string, string> {
    if (this.authConfig.repositoryAccessToken) {
      // Bearer token authentication
      return {
        'Authorization': `Bearer ${this.authConfig.repositoryAccessToken}`,
        'Content-Type': 'application/json',
      };
    } else {
      // Basic authentication with username + API token
      const credentials = Buffer
        .from(`${this.authConfig.username}:${this.authConfig.apiToken}`)
        .toString('base64');
      return {
        'Authorization': `Basic ${credentials}`,
        'Content-Type': 'application/json',
      };
    }
  }
}
```

### 5. Task 2.6: .env.example

**Update example file** (Lines 456-504):

```bash
# ============================================
# Bitbucket MCP Server v2.0 Configuration
# ============================================

# --------------------------------------------
# Authentication - Choose ONE method:
# --------------------------------------------

# METHOD 1 (RECOMMENDED): API Token
# - Full API access to all repositories
# - Workspace-scoped permissions
# - Official Atlassian recommendation
#
# To generate:
#   1. Go to Bitbucket Settings > Personal Settings > API tokens
#   2. Click "Create API token"
#   3. Give it a label (e.g., "MCP Server")
#   4. Select permissions: Repositories (Read/Write), Pull requests (Read/Write)
#   5. Copy the generated token
BITBUCKET_USERNAME=your_username
BITBUCKET_API_TOKEN=your_api_token_here

# METHOD 2 (ALTERNATIVE): Repository Access Token
# - Single repository access only
# - No username required
# - Higher security (repository-scoped)
#
# To generate:
#   1. Go to Repository Settings > Access tokens
#   2. Click "Create repository access token"
#   3. Select permissions
#   4. Copy the generated token
# BITBUCKET_REPOSITORY_ACCESS_TOKEN=your_repo_token_here

# Optional: Default workspace for operations
BITBUCKET_WORKSPACE=your_workspace_slug

# [Rest of configuration...]
```

### 6. Update Issue Description

**Update `docs/planning/v2.0-issue.md`** (Lines 44-46):

```markdown
**New Variables:**
- `BITBUCKET_USERNAME` (required with API token)
- `BITBUCKET_API_TOKEN` (required - user-level token)
- `BITBUCKET_REPOSITORY_ACCESS_TOKEN` (alternative - repo-level token)
- `BITBUCKET_WORKSPACE` (optional)
```

---

## Key Terminology Corrections

### ❌ OLD (Incorrect)
- "App Password" - Being deprecated by Atlassian (ends June 2026)
- "Access Token" - Ambiguous term

### ✅ NEW (Correct)
- "API Token" - User-level token for full API access (requires username)
- "Repository Access Token" - Repo-level token for single repository (no username)

---

## Benefits of Dual Support

### For Users:
1. **Flexibility**: Choose authentication level based on needs
2. **Security**: Can use more restrictive repo tokens when appropriate
3. **Migration**: Existing OAuth users can choose either method

### For Development:
1. **Future-proof**: Both methods officially supported by Atlassian
2. **Use Cases**: Covers both general development and CI/CD scenarios
3. **Documentation**: Clear guidance on which method to use

---

## Testing Requirements

### Test Both Authentication Methods:

**API Token Tests**:
- ✅ Valid username + token → Success
- ❌ Token without username → Error
- ❌ Username without token → Error
- ❌ Invalid credentials → 401 error

**Repository Token Tests**:
- ✅ Valid repository token → Success
- ❌ Invalid token → 401 error
- ❌ Token with wrong repository → 403 error

**Auto-Detection Tests**:
- ✅ Repository token takes precedence
- ✅ Falls back to API token if no repo token
- ❌ Errors if neither configured correctly

---

## Documentation Priority

### Critical Documents to Update:
1. ✅ **AUTH_RESEARCH_FINDINGS.md** - Complete technical details
2. ✅ **AUTH_DECISION_SUMMARY.md** - This document
3. 🔄 **v2.0-tasks.md** - Update all auth-related tasks
4. 🔄 **v2.0-issue.md** - Update environment variables section
5. 🔄 **README.md** - Add clear authentication setup instructions
6. 🔄 **MIGRATION.md** - Include both authentication methods

---

## Final Recommendation

### ✅ Implement Dual Authentication Support

**Primary**: API Token with username (full access)
**Secondary**: Repository Access Token (single repo)

**Rationale**:
- Provides maximum flexibility for different use cases
- Both methods officially supported by Atlassian
- Clear migration path from OAuth 2.0
- Simple to implement with auto-detection logic
- Better user experience (users choose based on needs)

---

## Next Steps

1. ✅ Complete research documentation (DONE)
2. 🔄 Update planning task document with auth details
3. 🔄 Update issue description with correct env variables
4. ⏳ Begin implementation with dual auth support
5. ⏳ Create comprehensive user documentation
6. ⏳ Implement thorough testing for both methods

---

**Status**: ✅ Ready for implementation
**Confidence**: High - Based on official Atlassian documentation
**Risk Level**: Low - Both methods are officially supported and tested

---

*See AUTH_RESEARCH_FINDINGS.md for complete technical details and supporting documentation.*

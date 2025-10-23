# Bitbucket Authentication Methods - Comparison Chart

**Date**: 2025-10-23

---

## Quick Comparison Table

| Feature | App Passwords (OLD) | API Tokens (RECOMMENDED) | Repository Tokens (ALTERNATIVE) |
|---------|---------------------|--------------------------|--------------------------------|
| **Status** | ⚠️ Deprecated | ✅ Current Standard | ✅ Available |
| **Sunset Date** | June 9, 2026 | N/A | N/A |
| **Username Required** | ✅ Yes | ✅ Yes | ❌ No |
| **Auth Method** | Basic Auth | Basic Auth | Bearer Token |
| **Scope** | User-level | User-level | Repository-level |
| **Access Level** | All repos | All repos | Single repo only |
| **Can Access Multiple Repos** | ✅ Yes | ✅ Yes | ❌ No |
| **Workspace Scoping** | ❌ No | ✅ Yes | N/A |
| **Permission Granularity** | Low | High | Highest |
| **Suitable for Development** | ✅ Yes (until 2026) | ✅ Yes | ⚠️ Limited |
| **Suitable for CI/CD** | ✅ Yes (until 2026) | ✅ Yes | ✅ Yes (single repo) |
| **Token Expiration** | No | No | No |
| **Can View After Creation** | ❌ No | ❌ No | ❌ No |
| **Atlassian Recommendation** | ❌ Migrate away | ✅ Use this | ⚠️ Specific use cases |

---

## Authentication Format Details

### App Passwords (Deprecated - Don't Use)

```bash
# Configuration
BITBUCKET_USERNAME=myusername
BITBUCKET_APP_PASSWORD=app_password

# HTTP Header
Authorization: Basic base64(username:app_password)

# Example curl
curl --user 'username:APP_PASSWORD' \
  https://api.bitbucket.org/2.0/repositories/workspace/repo
```

**Status**: 🛑 **DO NOT USE** - Creation disabled Sept 2025, stops working June 2026

---

### API Tokens (Recommended for v2.0)

```bash
# Configuration
BITBUCKET_USERNAME=myusername
BITBUCKET_API_TOKEN=api_token

# HTTP Header
Authorization: Basic base64(username:api_token)

# Example curl
curl --user 'username:API_TOKEN' \
  https://api.bitbucket.org/2.0/repositories/workspace/repo
```

**Status**: ✅ **RECOMMENDED** - Primary authentication method for v2.0

**Advantages**:
- ✅ Long-term supported by Atlassian
- ✅ Modern identity scopes (more secure)
- ✅ Can be workspace-scoped
- ✅ Full API access
- ✅ No token expiration

**Disadvantages**:
- ❌ Requires username (slight information exposure)
- ❌ User-level access (can access all repos user has access to)
- ❌ Cannot retrieve after creation (must regenerate)

**Best For**:
- General development workflows
- Multi-repository operations
- Workspace-level administration
- Full API access needs

---

### Repository Access Tokens (Alternative)

```bash
# Configuration
BITBUCKET_REPOSITORY_ACCESS_TOKEN=repo_token

# HTTP Header
Authorization: Bearer {repo_token}

# Example curl
curl -H "Authorization: Bearer REPO_TOKEN" \
  https://api.bitbucket.org/2.0/repositories/workspace/repo
```

**Status**: ✅ **ALTERNATIVE** - Secondary authentication method for v2.0

**Advantages**:
- ✅ No username required (maximum privacy)
- ✅ Repository-scoped (maximum security)
- ✅ Simple Bearer token format
- ✅ Perfect for single-repo CI/CD

**Disadvantages**:
- ❌ Limited to single repository
- ❌ Cannot access other repositories
- ❌ Must create separate tokens for each repo
- ❌ Cannot retrieve after creation

**Best For**:
- CI/CD pipelines (single repository)
- Production deployments (limited scope)
- Maximum security requirements
- Single repository automation

---

## Use Case Recommendations

### 👨‍💻 Development Workflow
**Use**: API Token + Username

**Why**:
- Need access to multiple repositories
- Switch between different repos frequently
- Workspace-level operations
- Full API functionality

**Setup**:
```bash
BITBUCKET_USERNAME=developer
BITBUCKET_API_TOKEN=ATBBxxx...
```

---

### 🔧 CI/CD Pipeline (Single Repository)
**Use**: Repository Access Token

**Why**:
- Only need access to one repository
- Maximum security (principle of least privilege)
- No username exposure
- Simple configuration

**Setup**:
```bash
BITBUCKET_REPOSITORY_ACCESS_TOKEN=MjUyOTxxx...
```

---

### 🏢 CI/CD Pipeline (Multiple Repositories)
**Use**: API Token + Username

**Why**:
- Need to access multiple repositories
- Cross-repository operations
- Monorepo workflows

**Setup**:
```bash
BITBUCKET_USERNAME=ci-bot
BITBUCKET_API_TOKEN=ATBBxxx...
```

---

### 🔒 Production Deployment (Maximum Security)
**Use**: Repository Access Token

**Why**:
- Principle of least privilege
- Repository-scoped access
- Cannot access other repos even if compromised

**Setup**:
```bash
BITBUCKET_REPOSITORY_ACCESS_TOKEN=MjUyOTxxx...
```

---

## Migration Path

### From OAuth 2.0 → API Token

**Scenario**: You're using OAuth 2.0 in v1.x

**Steps**:
1. Generate API token in Bitbucket settings
2. Update configuration:
   ```bash
   # Remove:
   BITBUCKET_CLIENT_ID=...
   BITBUCKET_CLIENT_SECRET=...

   # Add:
   BITBUCKET_USERNAME=your_username
   BITBUCKET_API_TOKEN=new_token
   ```
3. Restart MCP server
4. Verify authentication works

**Benefits**:
- ✅ Simpler configuration
- ✅ No token expiration
- ✅ No OAuth callback server needed
- ✅ Full API access maintained

---

### From OAuth 2.0 → Repository Token

**Scenario**: You only use one repository

**Steps**:
1. Generate repository access token in repo settings
2. Update configuration:
   ```bash
   # Remove:
   BITBUCKET_CLIENT_ID=...
   BITBUCKET_CLIENT_SECRET=...

   # Add:
   BITBUCKET_REPOSITORY_ACCESS_TOKEN=new_token
   ```
3. Restart MCP server
4. Verify authentication works

**Benefits**:
- ✅ Maximum security
- ✅ No username required
- ✅ Simplest configuration
- ⚠️ Limited to single repository

---

### From App Passwords → API Token

**Scenario**: You're using deprecated App Passwords

**Steps**:
1. Generate API token (same permissions as app password)
2. Update configuration:
   ```bash
   # Change:
   BITBUCKET_APP_PASSWORD=old_password

   # To:
   BITBUCKET_API_TOKEN=new_token
   # (Keep BITBUCKET_USERNAME unchanged)
   ```
3. Restart MCP server
4. Verify authentication works
5. Revoke old app password

**Benefits**:
- ✅ Future-proof (app passwords sunset 2026)
- ✅ Better permission scoping
- ✅ Modern security features

---

## Permission Scopes Comparison

### App Passwords
```
Permissions:
- Account: Read, Write, Email
- Workspace: Read, Write
- Projects: Read, Write, Admin
- Repositories: Read, Write, Admin, Delete
- Pull Requests: Read, Write
- Issues: Read, Write
- Webhooks: Read, Write, Delete
- Pipelines: Read, Write, Edit variables
- Runners: Read, Write
```

**Granularity**: Medium
**Limitation**: Cannot scope to specific workspaces

---

### API Tokens
```
Scopes (Modern Identity):
- repository: Read, Write
- repository:admin: Admin
- repository:delete: Delete
- pullrequest: Read, Write
- pipeline: Read, Write, Edit Variables, Run
- webhook: Read, Write
- issue: Read, Write
- wiki: Read, Write
- snippet: Read, Write
```

**Granularity**: High
**Advantage**: Can scope to specific workspaces
**Example**: "Only allow repository read/write in workspace 'gohcl'"

---

### Repository Access Tokens
```
Permissions:
- Repository: Read, Write, Admin
- Pull Requests: Read, Write
- Pipelines: Read, Write
- Issues: Read, Write
- Webhooks: Read, Write
```

**Granularity**: Highest (single repository only)
**Advantage**: Cannot access any other repository
**Security**: Best isolation

---

## Security Comparison

### Risk Level Assessment

| Risk | App Password | API Token | Repository Token |
|------|--------------|-----------|------------------|
| **Token Compromise** | High impact | High impact | Low impact |
| **Scope of Damage** | All repos | All repos | Single repo |
| **Username Exposure** | Yes | Yes | No |
| **Workspace Isolation** | No | Yes | N/A |
| **Revocation Impact** | All integrations | All integrations | Single integration |
| **Principle of Least Privilege** | ⚠️ Medium | ✅ Good | ✅ Excellent |

### Security Best Practices

**For API Tokens**:
1. ✅ Use workspace scoping when possible
2. ✅ Grant minimum required permissions
3. ✅ Rotate tokens regularly (every 90 days)
4. ✅ Use different tokens for different purposes
5. ✅ Store tokens in secure credential management

**For Repository Tokens**:
1. ✅ Use for single-repository automation
2. ✅ Perfect for CI/CD pipelines
3. ✅ Create separate token per deployment
4. ✅ Revoke unused tokens immediately
5. ✅ Monitor token usage in repository settings

---

## Error Handling Comparison

### API Token Errors

```
401 Unauthorized
- Invalid username or token
- Token has been revoked
- Insufficient permissions

Action:
1. Verify username is correct
2. Regenerate API token
3. Check token permissions
4. Ensure workspace scoping is correct
```

### Repository Token Errors

```
401 Unauthorized
- Invalid token
- Token has been revoked

403 Forbidden
- Token lacks required permissions
- Accessing wrong repository

Action:
1. Regenerate repository token
2. Check token permissions
3. Verify repository URL is correct
```

---

## Performance Considerations

### API Token

**Pros**:
- ✅ Single auth header for all repos
- ✅ No per-repo token management
- ✅ Workspace-level caching possible

**Cons**:
- ⚠️ Slight overhead from Basic Auth encoding

**Performance**: Excellent for multi-repo operations

---

### Repository Token

**Pros**:
- ✅ Simple Bearer token (no encoding)
- ✅ Minimal header size

**Cons**:
- ❌ Need separate token per repository
- ❌ Token management overhead

**Performance**: Excellent for single-repo operations

---

## Cost-Benefit Analysis

### API Token (Recommended)

**Setup Effort**: Low
**Maintenance**: Low
**Flexibility**: High
**Security**: Good
**Use Cases**: 95% of scenarios

**Verdict**: ✅ **Best choice for most users**

---

### Repository Token (Alternative)

**Setup Effort**: Medium (per repository)
**Maintenance**: Medium (multiple tokens)
**Flexibility**: Low (single repo)
**Security**: Excellent
**Use Cases**: 5% of scenarios (high-security, single-repo)

**Verdict**: ✅ **Best for specific security requirements**

---

## Final Recommendation for v2.0

### ✅ Implement Both Methods

**Primary**: API Token with Username
**Secondary**: Repository Access Token

**Configuration Detection Order**:
1. Check for `BITBUCKET_REPOSITORY_ACCESS_TOKEN` → Use Bearer auth
2. Check for `BITBUCKET_USERNAME` + `BITBUCKET_API_TOKEN` → Use Basic auth
3. Error if neither configured correctly

**Benefits**:
- Maximum flexibility for different use cases
- Future-proof (both officially supported)
- Clear migration path from OAuth 2.0
- Supports 100% of user scenarios

---

## Quick Decision Tree

```
Start
  |
  ├─ Need access to multiple repositories?
  |    ├─ YES → Use API Token + Username
  |    └─ NO → Continue
  |
  ├─ Maximum security requirement?
  |    ├─ YES → Use Repository Token
  |    └─ NO → Use API Token (simpler)
  |
  ├─ CI/CD for single repo?
  |    └─ YES → Use Repository Token
  |
  └─ General development?
       └─ Use API Token + Username
```

---

**Summary**: Support both authentication methods with API Token as the recommended default.

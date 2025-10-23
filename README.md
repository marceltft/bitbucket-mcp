# Bitbucket MCP Server

A comprehensive Model Context Protocol (MCP) server that enables Claude to interact with Bitbucket Cloud repositories through simple token-based authentication. Provides full repository management, pull request workflows, branch operations, commit analysis, and issue tracking capabilities.

## ✨ v2.0 Key Features

- 🔑 **Simple Token Authentication** - API Token or Repository Access Token (no OAuth complexity)
- 🛠️ **24 MCP Tools** - Complete Bitbucket API integration across 6 categories
- 📁 **Repository Management** - Full CRUD operations for repositories
- 🌿 **Branch Operations** - Git Flow support with branching model integration
- 🔄 **Pull Request Workflows** - Complete code review lifecycle with approvals and comments
- 📊 **Commit Analysis** - History tracking, diffs, and patch generation
- 🐛 **Issue Tracking** - Comprehensive issue management with project organization
- 📝 **Type-Safe** - Full TypeScript implementation with Zod validation
- 🚀 **High Performance** - Rate limiting and optimized connection pooling
- 📄 **File-Based Logging** - Structured logging to files (no web server overhead)

## 🚀 Quick Start

### Prerequisites

- Node.js 18+
- Bitbucket Cloud account
- Claude Desktop, Web, or API access

### Installation

```bash
# Clone the repository
git clone https://bitbucket.org/gohcl/bitbucket-mcp.git
cd bitbucket-mcp

# Install dependencies
npm install

# Build the project
npm run build
```

### Authentication Setup

**Choose ONE of the following authentication methods:**

#### Method 1: API Token (Recommended - Full Access)

1. **Generate API Token**:
   - Go to [Bitbucket Personal Settings → API tokens](https://bitbucket.org/account/settings/api-tokens/)
   - Click "Create API token"
   - Give it a descriptive label (e.g., "Claude MCP Server")
   - Select permissions: **Repositories (Read/Write)**, **Pull requests (Read/Write)**
   - Copy the token immediately (cannot retrieve later)

2. **Configure Environment**:
   ```bash
   # Copy environment template
   cp .env.example .env

   # Edit .env and add:
   BITBUCKET_USERNAME=your_bitbucket_username
   BITBUCKET_API_TOKEN=your_api_token_here
   BITBUCKET_WORKSPACE=your_workspace_slug  # Optional default workspace
   ```

#### Method 2: Repository Access Token (Single Repository Access)

1. **Generate Repository Token**:
   - Go to Repository → Settings → Access tokens
   - Click "Create repository access token"
   - Give it a label and select permissions
   - Copy the token immediately

2. **Configure Environment**:
   ```bash
   # Edit .env and add:
   BITBUCKET_REPOSITORY_ACCESS_TOKEN=your_repo_token_here
   BITBUCKET_WORKSPACE=your_workspace_slug  # Optional
   ```

### Claude Desktop Integration

Add to your Claude Desktop configuration file:

**macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`
**Windows**: `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "bitbucket": {
      "command": "node",
      "args": ["/absolute/path/to/bitbucket-mcp/dist/index.js"],
      "env": {
        "BITBUCKET_USERNAME": "your_username",
        "BITBUCKET_API_TOKEN": "your_token",
        "BITBUCKET_WORKSPACE": "your_workspace"
      }
    }
  }
}
```

### Start Using

```bash
# Start the server (if running standalone)
npm start

# Or restart Claude Desktop to load the MCP server
```

## 🛠️ Available Tools (24 Total)

| Category | Count | Tools |
|----------|-------|-------|
| **Workspace** | 2 | `list_workspaces`, `get_workspace` |
| **Repository** | 5 | `list_repositories`, `get_repository`, `create_repository`, `update_repository`, `delete_repository` |
| **Branch** | 7 | `list_branches`, `get_branch`, `create_branch`, `delete_branch`, `get_branching_model`, `get_branch_permissions`, `get_default_reviewers` |
| **Pull Request** | 8 | `list_pull_requests`, `get_pull_request`, `create_pull_request`, `approve_pull_request`, `unapprove_pull_request`, `merge_pull_request`, `decline_pull_request`, `add_comment`, `get_comments` |
| **Commit** | 4 | `list_commits`, `get_commit`, `get_commit_diff`, `get_commit_patch` |
| **Issue** | 21 | Issue CRUD, comments, components, milestones, versions, assignment, voting, watching |

### Workspace Management

**Tools**: `list_workspaces`, `get_workspace`

```
"List all my Bitbucket workspaces"
"Show details for workspace my-org"
```

### Repository Operations

**Tools**: `list_repositories`, `get_repository`, `create_repository`, `update_repository`, `delete_repository`

```
"List all repositories in my-workspace"
"Create a new private repository called 'awesome-project'"
"Update the description for my-workspace/my-repo"
"Delete repository my-workspace/old-project"
```

### Branch Management

**Tools**: `list_branches`, `get_branch`, `create_branch`, `delete_branch`, `get_branching_model`, `get_branch_permissions`, `get_default_reviewers`

```
"List all branches in my-workspace/my-repo"
"Create a new branch called 'feature/auth' from develop"
"Show the branching model for my-workspace/my-repo"
"Delete the old-feature branch"
```

### Pull Request Workflows

**Tools**: `list_pull_requests`, `get_pull_request`, `create_pull_request`, `approve_pull_request`, `unapprove_pull_request`, `merge_pull_request`, `decline_pull_request`, `add_comment`, `get_comments`

```
"List open pull requests in my-workspace/my-repo"
"Create a pull request from feature/auth to main titled 'Add authentication'"
"Approve pull request #42"
"Add a comment to PR #15: 'Great work! Just one suggestion...'"
"Merge pull request #42"
```

### Commit Analysis

**Tools**: `list_commits`, `get_commit`, `get_commit_diff`, `get_commit_patch`

```
"List recent commits on the main branch"
"Show me the diff for commit abc123"
"Get details for commit abc123def456"
"Generate a patch for commit abc123"
```

### Issue Tracking

**Tools**: 21 comprehensive issue management tools including creation, updates, comments, components, milestones, versions, assignment, voting, and watching

```
"Create a bug report titled 'Login page crashes on mobile'"
"List all open issues assigned to john-doe"
"Add a comment to issue #123: 'Fixed in latest commit'"
"Assign issue #45 to jane-smith"
```

## ⚙️ Configuration

### Environment Variables

#### Authentication (Required)

```bash
# Method 1: API Token (Recommended - Full Access)
BITBUCKET_USERNAME=your_username
BITBUCKET_API_TOKEN=your_api_token

# Method 2: Repository Access Token (Alternative - Single Repo)
BITBUCKET_REPOSITORY_ACCESS_TOKEN=your_repo_token

# Optional Default Workspace
BITBUCKET_WORKSPACE=your_workspace_slug
```

#### Logging Configuration (Optional)

```bash
# Log level: debug, info, warn, error
LOG_LEVEL=info

# Enable console logging
ENABLE_CONSOLE_LOGGING=true

# Enable file logging
ENABLE_FILE_LOGGING=false

# Log file path (if file logging enabled)
LOG_FILE_PATH=./logs/bitbucket-mcp.log

# Enable structured logging with metadata
ENABLE_STRUCTURED_LOGGING=true
```

#### Rate Limiting Configuration (Optional)

```bash
# Maximum concurrent requests
RATE_LIMIT_MAX_CONCURRENT=10

# Minimum time between requests (ms)
RATE_LIMIT_MIN_TIME=100

# Request reservoir size (burst capacity)
RATE_LIMIT_RESERVOIR=100

# Amount to refill reservoir
RATE_LIMIT_RESERVOIR_REFRESH_AMOUNT=100

# Refresh interval (ms) - 1 minute default
RATE_LIMIT_RESERVOIR_REFRESH_INTERVAL=60000
```

### Authentication Methods Compared

| Feature | API Token | Repository Token |
|---------|-----------|------------------|
| **Username Required** | ✅ Yes | ❌ No |
| **Access Scope** | All repositories user can access | Single repository only |
| **Use Case** | General development, multiple repos | CI/CD, single repo automation |
| **Token Format** | Starts with `ATBBT` | Repository-specific |
| **Atlassian Recommendation** | ✅ Official recommendation | Specialized use cases |
| **Generate At** | Personal Settings → API tokens | Repository → Settings → Access tokens |

## 🏗️ Architecture Overview

### v2.0 Simplified Design

The v2.0 architecture removes OAuth complexity and persistent web services in favor of simple token-based authentication:

**Removed in v2.0**:
- ❌ OAuth 2.0 authorization flow and token refresh logic
- ❌ Persistent Express web server
- ❌ Web-based log viewer with WebSockets
- ❌ Encrypted token storage infrastructure
- ❌ OAuth callback handling

**Simplified in v2.0**:
- ✅ Direct API Token or Repository Token authentication
- ✅ File-based logging only (no web viewer)
- ✅ ~40% code reduction (~1,900 lines removed)
- ✅ 7 fewer npm dependencies
- ✅ Faster startup time
- ✅ Easier multi-instance support

### Project Structure

```
bitbucket-mcp/
├── src/
│   ├── tools/              # MCP tool implementations (6 categories)
│   │   ├── base-tool.ts    # Base tool infrastructure
│   │   ├── workspace-tools.ts
│   │   ├── repository-tools.ts
│   │   ├── branch-tools.ts
│   │   ├── pull-request-tools.ts
│   │   ├── commit-tools.ts
│   │   ├── issue-tools.ts
│   │   └── index.ts        # Tool exports and documentation
│   ├── types.ts            # TypeScript types and Zod schemas
│   ├── config.ts           # Configuration management
│   ├── logger.ts           # Structured logging system
│   ├── bitbucket-client.ts # HTTP API client
│   ├── auth-service.ts     # Token authentication service
│   ├── rate-limiter.ts     # API rate limiting
│   ├── error-handler.ts    # Centralized error handling
│   └── index.ts            # Main MCP server
├── dist/                   # Compiled JavaScript
├── docs/                   # Documentation
├── .env.example            # Environment template
└── package.json
```

### Core Components

- **Tool System** - 24 MCP tools organized by domain (Workspace, Repository, Branch, PR, Commit, Issue)
- **Authentication** - Simple token-based auth with dual method support
- **HTTP Client** - Axios-based Bitbucket API client with rate limiting
- **Type Safety** - Full TypeScript with Zod runtime validation
- **Error Handling** - Comprehensive error management and user-friendly messages
- **Logging** - Structured logging with multiple transports (console, file)

## 🔨 Development

### Available Scripts

```bash
npm run build      # Compile TypeScript to dist/
npm run dev        # Watch mode for development
npm run start      # Start the MCP server
npm run lint       # ESLint code checking
npm test           # Run Jest tests (if configured)
```

### Building from Source

```bash
# Clone the repository
git clone https://bitbucket.org/gohcl/bitbucket-mcp.git
cd bitbucket-mcp

# Install dependencies
npm install

# Compile TypeScript
npm run build

# Start the server
npm start
```

### Development Workflow

1. Make changes to TypeScript files in `src/`
2. Run `npm run build` to compile
3. Test with Claude Desktop or standalone
4. Run `npm run lint` before committing
5. Follow existing TypeScript patterns and conventions

## 🔒 Security

### v2.0 Security Model

- **Token-Based Authentication** - Simple, secure API token or repository token authentication
- **No Token Storage** - Tokens provided via environment variables (not stored on disk)
- **Input Validation** - Comprehensive sanitization and Zod schema validation
- **Rate Limiting** - Built-in throttling to respect Bitbucket API limits
- **Audit Logging** - Comprehensive logging with sensitive data redaction
- **Minimal Attack Surface** - No web server, no OAuth callbacks, no persistent storage

### Best Practices

1. **Never commit tokens** - Use `.env` file (excluded from git)
2. **Limit token permissions** - Only grant necessary repository and PR permissions
3. **Rotate tokens regularly** - Generate new tokens periodically
4. **Use workspace-scoped tokens** - Limit API tokens to specific workspaces when possible
5. **Repository tokens for CI/CD** - Use repository tokens for automated workflows (single repo only)
6. **Monitor token usage** - Review Bitbucket audit logs regularly

## 📚 Documentation

- **[API Reference](docs/API-Reference.md)** - Complete tool documentation with examples
- **[Configuration Guide](docs/Configuration.md)** - Advanced configuration options
- **[Architecture Guide](docs/Architecture.md)** - System design and patterns
- **[Getting Started](docs/Getting-Started.md)** - Detailed setup instructions
- **[Logging Guide](docs/Logging.md)** - Logging configuration and best practices

## 🔗 Project Links

### Repository Information

- **Repository**: [bitbucket.org/gohcl/bitbucket-mcp](https://bitbucket.org/gohcl/bitbucket-mcp)
- **Workspace**: `gohcl` (Health Care Logistics)
- **Project**: `SOLN` (Stat Solutions)
- **Type**: Private Repository
- **Language**: TypeScript
- **Version**: 2.0.0

### Related Resources

- **[Bitbucket Cloud API](https://developer.atlassian.com/cloud/bitbucket/rest/intro/)** - Official API documentation
- **[Model Context Protocol](https://modelcontextprotocol.io/)** - MCP specification
- **[Claude Documentation](https://docs.anthropic.com/)** - Claude AI documentation
- **[Bitbucket API Tokens](https://support.atlassian.com/bitbucket-cloud/docs/api-tokens/)** - API token setup guide

## 🔄 Migrating from v1.x

If you're upgrading from v1.x (OAuth-based):

### What Changed

- **Authentication**: OAuth 2.0 removed → Simple token-based auth added
- **Web Server**: Removed (no OAuth callbacks or log viewer)
- **Token Storage**: Removed (tokens now via environment variables only)
- **Tools**: 26 → 24 tools (removed `get_auth_url` and `exchange_code_for_token`)

### Migration Steps

1. **Remove OAuth Environment Variables**:
   ```bash
   # Remove these from .env:
   BITBUCKET_CLIENT_ID
   BITBUCKET_CLIENT_SECRET
   BITBUCKET_REFRESH_TOKEN
   MCP_SERVER_PORT
   TOKEN_ENCRYPTION_KEY
   TOKEN_STORAGE_FILE_PATH
   ```

2. **Add Token Authentication**:
   ```bash
   # Add these to .env:
   BITBUCKET_USERNAME=your_username
   BITBUCKET_API_TOKEN=your_api_token
   ```

3. **Generate API Token** (see Quick Start above)

4. **Update Claude Desktop Config**:
   - Replace OAuth env vars with token env vars
   - Remove any OAuth-related configuration

5. **Test**: Restart Claude Desktop and verify tools work

See **[MIGRATION.md](MIGRATION.md)** for detailed migration guide.

## 💬 Usage Examples

### Repository Workflow

```
User: "List all repositories in my-workspace"
Claude: *uses list_repositories tool*

User: "Create a new private repository called 'api-service' in my-workspace with description 'Backend API service'"
Claude: *uses create_repository tool*

User: "Show me details for my-workspace/api-service"
Claude: *uses get_repository tool*
```

### Branch and Pull Request Workflow

```
User: "Create a feature branch called 'feature/user-auth' from develop in my-workspace/api-service"
Claude: *uses create_branch tool*

User: "Make some changes..."
User: "Create a pull request from feature/user-auth to develop titled 'Add user authentication system'"
Claude: *uses create_pull_request tool*

User: "Add a comment to PR #5: 'Please review the error handling in auth.ts'"
Claude: *uses add_comment tool*

User: "Approve PR #5"
Claude: *uses approve_pull_request tool*

User: "Merge PR #5"
Claude: *uses merge_pull_request tool*
```

### Commit Analysis Workflow

```
User: "Show me the last 10 commits on the main branch of my-workspace/api-service"
Claude: *uses list_commits tool*

User: "Get the diff for commit abc123"
Claude: *uses get_commit_diff tool*

User: "Generate a patch file for commit abc123"
Claude: *uses get_commit_patch tool*
```

### Issue Tracking Workflow

```
User: "Create a bug report in my-workspace/api-service titled 'Login endpoint returns 500 on invalid credentials'"
Claude: *uses create_issue tool*

User: "List all open bugs"
Claude: *uses list_issues tool with filters*

User: "Add a comment to issue #12: 'Fixed in commit abc123'"
Claude: *uses add_comment tool*

User: "Assign issue #12 to john-doe"
Claude: *uses assign_issue tool*
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Make your changes and add documentation
4. Run tests: `npm test`
5. Lint your code: `npm run lint`
6. Commit: `git commit -m 'Add amazing feature'`
7. Push: `git push origin feature/amazing-feature`
8. Submit a pull request to the `develop` branch

### Development Guidelines

- Follow existing TypeScript patterns and conventions
- Add comprehensive JSDoc documentation for all public APIs
- Include input validation and error handling
- Update tests and documentation for all changes
- Follow the established architecture patterns
- Use semantic commit messages

## 📄 License

MIT License - see [LICENSE](LICENSE) file for details.

## 🆘 Support & Troubleshooting

### Common Issues

**Authentication Errors**:
- Verify token is copied correctly (no extra spaces)
- Ensure username matches your Bitbucket username exactly
- Check token permissions include Repository and Pull Request access
- Verify token hasn't expired or been revoked

**Tool Not Working**:
- Verify workspace and repository slugs are correct (case-sensitive)
- Check you have appropriate permissions for the operation
- Review logs for detailed error messages
- Ensure you're using the correct authentication method

**Rate Limiting**:
- Bitbucket has rate limits (default: 1000 requests/hour)
- Server includes built-in rate limiting to prevent quota exhaustion
- Adjust `RATE_LIMIT_*` environment variables if needed

### Getting Help

- **Setup Questions**: See [Getting Started Guide](docs/Getting-Started.md)
- **Configuration Issues**: Check [Configuration Guide](docs/Configuration.md)
- **API Questions**: Reference [API Documentation](docs/API-Reference.md)
- **Architecture Questions**: Review [Architecture Guide](docs/Architecture.md)
- **Bitbucket API**: [Official Bitbucket Cloud API Docs](https://developer.atlassian.com/cloud/bitbucket/rest/intro/)

## ⚡ What's New in v2.0

### Major Changes

- ✅ **Simplified Authentication** - Removed OAuth, added simple token-based auth
- ✅ **No Web Server** - Removed persistent Express server and log viewer
- ✅ **Reduced Dependencies** - 7 fewer npm packages
- ✅ **40% Code Reduction** - ~1,900 lines of code removed
- ✅ **Faster Startup** - No OAuth initialization or web server startup
- ✅ **Easier Configuration** - Simple environment variables only
- ✅ **Better Multi-Instance Support** - No port conflicts or shared state

### Breaking Changes

- 🔴 **OAuth Removed** - Must migrate to API Token or Repository Token
- 🔴 **Web Server Removed** - No log viewer or OAuth callbacks
- 🔴 **Tools Removed** - `get_auth_url` and `exchange_code_for_token` removed
- 🔴 **Configuration Changed** - New environment variables required

See **[MIGRATION.md](MIGRATION.md)** for upgrade instructions.

---

**Ready to supercharge your Bitbucket workflows with Claude?**

Get started in minutes with simple token-based authentication - no OAuth complexity, no web servers, just powerful Bitbucket integration! 🚀

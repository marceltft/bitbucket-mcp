# Bitbucket MCP Server

A Model Context Protocol (MCP) server for Bitbucket API integration, enabling Claude to manage workspaces, repositories, branches, pull requests, reviews, and collaboration workflows.

## Features

- 🏢 **Workspace Management**: List and view workspace details
- 📁 **Repository Management**: List, create, view, and delete repositories
- 🌿 **Branch Management**: List, create, view, and delete branches
- 🔄 **Pull Request Management**: Complete PR lifecycle management
- ✅ **Code Review Workflow**: Approve/unapprove pull requests
- 💬 **Collaboration**: Add and view comments on pull requests
- 🔒 **OAuth 2.0 Authentication**: Secure token-based authentication
- 📝 **Type-Safe**: Full TypeScript implementation with validation
- 🔄 **Auto Token Refresh**: Automatic access token renewal

## Quick Start

### 1. Prerequisites

- Node.js 18+
- Bitbucket Cloud account
- Bitbucket OAuth Consumer (see setup below)

### 2. Installation

```bash
# Clone or download this project
cd bitbucket-mcp

# Install dependencies
npm install

# Build the project
npm run build
```

### 3. Setup Bitbucket OAuth Consumer

1. Go to **Bitbucket Settings** → **OAuth** → **Add consumer**
2. Fill in the details:
   - **Name**: "Claude MCP Server" (or your preferred name)
   - **Callback URL**: `http://localhost:8080/callback`
   - **This is a private consumer**: ✓ (recommended)
3. Select required permissions:
   - **Account**: Read (for workspace access)
   - **Repositories**: Read, Write
   - **Pull requests**: Read, Write
4. Click **Save**
5. Copy the **Key** (Client ID) and **Secret** (Client Secret)

### 4. Configure Environment Variables

Create a `.env` file or set environment variables:

```bash
export BITBUCKET_CLIENT_ID="your-oauth-client-id"
export BITBUCKET_CLIENT_SECRET="your-oauth-client-secret"
# Optional: Set if you already have an access token
export BITBUCKET_ACCESS_TOKEN="your-access-token"
export BITBUCKET_REFRESH_TOKEN="your-refresh-token"
```

### 5. Run the Server and Authenticate

```bash
npm start
```

**First-time OAuth Setup (if no access token is set):**

1. Use Claude to call: `get_auth_url`
2. Visit the provided authorization URL in your browser
3. Authorize the application
4. Copy the `code` parameter from the callback URL
5. Use Claude to call: `exchange_code_for_token` with the code
6. Save the returned access token to your environment variables

## Usage Examples

Once configured with Claude, you can use natural language commands:

### Workspace and Repository Operations

```
"List all my workspaces"
"Show me repositories in my-workspace"
"Create a new repository called 'my-project' in my-workspace"
"List all branches in my-workspace/my-repo"
```

### Pull Request Operations

```
"List all open pull requests in my-workspace/my-awesome-project"
"Show me details for pull request #42 in my-workspace/my-repo"
"Create a pull request from feature/new-auth to main titled 'Add OAuth authentication' in my-workspace/my-repo"
```

### Review and Collaboration

```
"Approve pull request #15 in my-workspace/my-project"
"Add a comment to PR #8: 'Great work! Just one small suggestion...' in my-workspace/my-repo"
"Get all comments for pull request #20 in my-workspace/my-repo"
```

### Branch Operations

```
"Create a new branch called 'feature/auth' from main in my-workspace/my-repo"
"Show me the latest commit on the develop branch in my-workspace/my-repo"
"Delete the old-feature branch in my-workspace/my-repo"
```

### Status Management

```
"Merge pull request #33 in my-workspace/my-repository"
"Decline pull request #7 in my-workspace/my-repo"
```

## Available Tools (23 total)

### OAuth Authentication
| Tool | Description | Required Parameters |
|------|-------------|---------------------|
| `get_auth_url` | Get OAuth authorization URL | `scopes` (optional) |
| `exchange_code_for_token` | Exchange code for access token | `code` |

### Workspace Management
| Tool | Description | Required Parameters |
|------|-------------|---------------------|
| `list_workspaces` | List all workspaces | none |
| `get_workspace` | Get workspace details | `workspaceSlug` |

### Repository Management
| Tool | Description | Required Parameters |
|------|-------------|---------------------|
| `list_repositories` | List repos in workspace | `workspaceSlug` |
| `get_repository` | Get repository details | `workspaceSlug`, `repoSlug` |
| `create_repository` | Create new repository | `workspaceSlug`, `name` |
| `delete_repository` | Delete repository | `workspaceSlug`, `repoSlug` |

### Branch Management
| Tool | Description | Required Parameters |
|------|-------------|---------------------|
| `list_branches` | List branches in repo | `workspaceSlug`, `repoSlug` |
| `get_branch` | Get branch details | `workspaceSlug`, `repoSlug`, `branchName` |
| `create_branch` | Create new branch | `workspaceSlug`, `repoSlug`, `branchName` |
| `delete_branch` | Delete branch | `workspaceSlug`, `repoSlug`, `branchName` |

### Pull Request Management
| Tool | Description | Required Parameters |
|------|-------------|---------------------|
| `list_pull_requests` | List PRs for a repository | `workspaceSlug`, `repoSlug` |
| `get_pull_request` | Get PR details | `workspaceSlug`, `repoSlug`, `pullRequestId` |
| `create_pull_request` | Create new PR | `workspaceSlug`, `repoSlug`, `title`, `sourceBranch` |
| `approve_pull_request` | Approve a PR | `workspaceSlug`, `repoSlug`, `pullRequestId` |
| `unapprove_pull_request` | Remove approval | `workspaceSlug`, `repoSlug`, `pullRequestId` |
| `merge_pull_request` | Merge a PR | `workspaceSlug`, `repoSlug`, `pullRequestId` |
| `decline_pull_request` | Decline a PR | `workspaceSlug`, `repoSlug`, `pullRequestId` |
| `add_comment` | Add PR comment | `workspaceSlug`, `repoSlug`, `pullRequestId`, `content` |
| `get_comments` | Get PR comments | `workspaceSlug`, `repoSlug`, `pullRequestId` |

## Configuration with Claude

Add this server to your Claude configuration:

```json
{
  "mcpServers": {
    "bitbucket": {
      "command": "node",
      "args": ["/path/to/bitbucket-mcp/dist/index.js"],
      "env": {
        "BITBUCKET_CLIENT_ID": "your-oauth-client-id",
        "BITBUCKET_CLIENT_SECRET": "your-oauth-client-secret",
      }
    }
  }
}
```

## Logging Configuration

The Bitbucket MCP Server features a comprehensive multi-transport logging system that can simultaneously output to multiple destinations. This allows for flexible monitoring, debugging, and real-time observation of server operations.

### Available Logging Options

The server supports four different logging transports:

#### 1. Console Logging (Default: Enabled)
- **Purpose**: Human-readable output for development and debugging
- **Format**: Pretty-formatted with colors and timestamps
- **Use Case**: Development, immediate feedback, debugging

```bash
# Enable/disable console logging
ENABLE_CONSOLE_LOGGING=true
```

#### 2. File Logging (Default: Disabled)
- **Purpose**: Persistent structured logs for analysis and auditing
- **Format**: JSON structured logs with full metadata
- **Use Case**: Production monitoring, log analysis, compliance

```bash
# Enable file logging
ENABLE_FILE_LOGGING=true

# Specify log file path (creates directories automatically)
LOG_FILE_PATH=./logs/bitbucket-mcp.log
```

#### 3. Web Log Viewer (Default: Enabled)
- **Purpose**: Real-time web interface for monitoring server activity
- **Format**: Live streaming with filtering and search capabilities
- **Use Case**: Real-time monitoring, debugging, user-friendly log viewing

```bash
# Enable web log viewer
ENABLE_LOG_VIEWER=true

# Maximum log entries kept in memory for web viewer
LOG_VIEWER_MAX_ENTRIES=1000

# Web viewer runs on the same port as MCP_SERVER_PORT (default: 8080)
# Access at: http://localhost:8080
```

#### 4. Structured Logging (Default: Enabled)
- **Purpose**: Enhanced logs with additional metadata and context
- **Format**: Includes operation types, tool names, timing data, and more
- **Use Case**: Detailed debugging, performance analysis, operational insights

```bash
# Enable structured logging with metadata
ENABLE_STRUCTURED_LOGGING=true
```

### Log Levels

Configure the verbosity of logging output:

```bash
# Available levels: error, warn, info, debug
# Default: info
LOG_LEVEL=info
```

**Log Level Hierarchy:**
- `error`: Only critical errors that prevent operation
- `warn`: Important warnings and recoverable errors
- `info`: General operational information (recommended for production)
- `debug`: Detailed debugging information (recommended for development)

### Complete Logging Configuration Example

```bash
# Logging Configuration
LOG_LEVEL=info

# Enable real-time web log viewer
ENABLE_LOG_VIEWER=true

# Enable console output with pretty formatting
ENABLE_CONSOLE_LOGGING=true

# Enable persistent file logging
ENABLE_FILE_LOGGING=true
LOG_FILE_PATH=./logs/bitbucket-mcp.log

# Keep more log entries in memory for web viewer
LOG_VIEWER_MAX_ENTRIES=2000

# Enable structured logging with metadata
ENABLE_STRUCTURED_LOGGING=true
```

### Web Log Viewer Usage

When `ENABLE_LOG_VIEWER=true`, access the web interface at:
```
http://localhost:[MCP_SERVER_PORT]
```

**Web Viewer Features:**
- **Real-time Streaming**: See logs as they happen
- **Filtering**: Filter by log level (error, warn, info, debug)
- **Operation Filtering**: Filter by operation type (tool, api, oauth, rate_limit)
- **Search**: Text search across log messages and metadata
- **Auto-scroll**: Automatically follow new log entries
- **History**: Access recent log history when connecting
- **Mobile-friendly**: Responsive design for various screen sizes

### Structured Logging Benefits

When structured logging is enabled, logs include rich metadata:

```json
{
  "level": "info",
  "timestamp": "2024-01-15T10:30:45.123Z",
  "message": "Tool completed: list_repositories",
  "service": "bitbucket-mcp",
  "operation": "success",
  "tool": "repository_tools",
  "duration": 245,
  "meta": {
    "workspace": "myorg",
    "resultCount": 15
  }
}
```

**Metadata Categories:**
- **Tool Operations**: Tool name, parameters, execution time, results
- **API Calls**: HTTP method, URL, status codes, response times
- **OAuth Flow**: Authentication steps, token refresh events
- **Rate Limiting**: Queue status, limits hit, recovery events
- **Error Context**: Stack traces, error codes, retry information

### Security and Privacy

The logging system automatically redacts sensitive information:

- **OAuth tokens and secrets**: Replaced with `[REDACTED]`
- **API credentials**: Masked in logs and web viewer
- **Personal data**: URLs sanitized to remove sensitive query parameters
- **Encryption keys**: Never logged in plain text

### Production Recommendations

For production deployments:

```bash
# Recommended production logging configuration
LOG_LEVEL=info
ENABLE_CONSOLE_LOGGING=false    # Disable for containerized environments
ENABLE_FILE_LOGGING=true        # Enable for persistence
LOG_FILE_PATH=/var/log/bitbucket-mcp/app.log
ENABLE_LOG_VIEWER=false         # Disable for security (or restrict access)
ENABLE_STRUCTURED_LOGGING=true  # Enable for analysis
```

### Development Recommendations

For development:

```bash
# Recommended development logging configuration
LOG_LEVEL=debug
ENABLE_CONSOLE_LOGGING=true     # Enable for immediate feedback
ENABLE_FILE_LOGGING=false       # Optional
ENABLE_LOG_VIEWER=true          # Enable for real-time monitoring
ENABLE_STRUCTURED_LOGGING=true  # Enable for detailed debugging
LOG_VIEWER_MAX_ENTRIES=2000     # Keep more history
```

### Troubleshooting Logging Issues

**Web Viewer Not Accessible:**
- Check that `ENABLE_LOG_VIEWER=true`
- Verify the server port is available
- Ensure no firewall is blocking the port

**No File Logs Created:**
- Check that `ENABLE_FILE_LOGGING=true`
- Verify the log directory path exists or can be created
- Check file system permissions

**Missing Log Data:**
- Verify `LOG_LEVEL` includes the desired verbosity
- Check that the specific transport is enabled
- Ensure `ENABLE_STRUCTURED_LOGGING=true` for detailed metadata

## Development

### Project Structure

```
bitbucket-mcp/
├── src/
│   ├── tools/               # Modular tool implementations
│   │   ├── base-tool.ts     # Abstract base class for tools
│   │   ├── oauth-tools.ts   # OAuth authentication tools
│   │   ├── workspace-tools.ts # Workspace management tools
│   │   ├── repository-tools.ts # Repository management tools
│   │   ├── branch-tools.ts  # Branch management tools
│   │   ├── pull-request-tools.ts # PR and comment tools
│   │   └── index.ts         # Tool module exports
│   ├── index.ts             # Main MCP server orchestration
│   ├── bitbucket-client.ts  # Clean API client (HTTP only)
│   ├── oauth-service.ts     # OAuth 2.0 service
│   └── types.ts             # TypeScript types & schemas
├── dist/                    # Compiled JavaScript
├── package.json
├── tsconfig.json
├── CLAUDE.md               # Detailed project documentation
└── README.md
```

### Scripts

```bash
npm run build     # Compile TypeScript
npm run dev       # Watch mode for development
npm run lint      # Run ESLint
npm run test      # Run tests (when implemented)
```

### Adding New Features

**For new API endpoints:**
1. Add new methods to `BitbucketClient` class (focus on HTTP operations only)
2. Update types in `types.ts` as needed

**For new tool categories:**
1. Create new tool module in `src/tools/` extending `BaseTool`
2. Implement `getTools()` and `getHandlers()` methods
3. Add module to `src/tools/index.ts` exports
4. Register in `BitbucketMCPServer.initializeToolModules()`

**For tools within existing categories:**
1. Add tool definition to appropriate tool module's `getTools()` method
2. Add handler to the module's `getHandlers()` method
3. Add any needed API methods to `BitbucketClient`

## Troubleshooting

### Common Issues

**Authentication Failed**
- Verify your OAuth client ID and secret are correct
- Ensure you've completed the OAuth flow (get_auth_url → exchange_code_for_token)
- Check that your OAuth consumer has required permissions
- Try refreshing your access token if it has expired

**Tool Not Found**
- Make sure the server is running and connected to Claude
- Verify your Claude configuration includes this server

**API Errors**
- Check that the workspace and repository slugs exist
- Verify you have permissions for the requested operation
- Some operations require specific repository or workspace permissions
- Ensure you're authenticated (use get_auth_url if needed)

### Debug Mode

Set `NODE_ENV=development` to see detailed error messages and API responses.

## Security Notes

- OAuth tokens are scoped and can be revoked independently
- Never commit credentials (client secrets, tokens) to version control
- Use environment variables or secure secret management
- OAuth consumers should have minimal required permissions
- Access tokens automatically refresh when expired
- The callback URL should be properly secured in production

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

MIT License - see LICENSE file for details

## Related Links

- [Bitbucket API Documentation](https://developer.atlassian.com/cloud/bitbucket/rest/intro/)
- [Bitbucket OAuth Documentation](https://support.atlassian.com/bitbucket-cloud/docs/use-oauth-on-bitbucket-cloud/)
- [Model Context Protocol](https://modelcontextprotocol.io/)
- [Claude Documentation](https://docs.anthropic.com/)

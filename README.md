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

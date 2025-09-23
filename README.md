# Bitbucket MCP Server

A comprehensive Model Context Protocol (MCP) server that enables Claude to interact with Bitbucket Cloud repositories through OAuth 2.0 authentication. Provides full repository management, pull request workflows, branch operations, commit analysis, and issue tracking capabilities.

## ✨ Features

- 🔐 **OAuth 2.0 Authentication** - Secure token-based authentication with automatic refresh
- 🏢 **Workspace Management** - Discover and manage organizational workspaces
- 📁 **Repository Operations** - Complete CRUD operations for repositories
- 🌿 **Branch Management** - Git Flow support with branching model integration
- 🔄 **Pull Request Workflows** - Full code review lifecycle with approvals and comments
- 📊 **Commit Analysis** - History tracking, diffs, and patch generation
- 🐛 **Issue Tracking** - Comprehensive issue management with project organization
- 📝 **Type-Safe** - Full TypeScript implementation with Zod validation
- 🚀 **High Performance** - Rate limiting, connection pooling, and retry logic
- 🔍 **Real-time Monitoring** - Web-based log viewer and health monitoring

## 🚀 Quick Start

Get up and running in 5 minutes with our comprehensive setup guide:

**[📖 Getting Started Guide](docs/Getting-Started.md)**

### Prerequisites

- Node.js 18+
- Bitbucket Cloud account
- Claude access (Desktop, Web, or API)

### Installation

```bash
# Clone and install
git clone <repository-url>
cd bitbucket-mcp && npm install && npm run build

# Configure OAuth (see Getting Started guide)
cp .env.sample .env
# Edit .env with your Bitbucket OAuth credentials

# Start server
npm start
```

### First Authentication

1. Use Claude: `"Get the Bitbucket authorization URL"`
2. Visit the URL and authorize the application
3. Use Claude: `"Exchange this code for token: YOUR_CODE"`
4. Start using all Bitbucket tools with Claude!

## 📚 Documentation

| Document | Purpose | Audience |
|----------|---------|----------|
| **[Getting Started](docs/Getting-Started.md)** | Setup and first-time configuration | New users |
| **[API Reference](docs/API-Reference.md)** | Complete tool documentation with examples | Developers |
| **[Configuration](docs/Configuration.md)** | Advanced configuration and environment setup | System administrators |
| **[Architecture](docs/Architecture.md)** | System design and extension patterns | Contributors and architects |

## 🛠️ Available Tools (26 Total)

| Category | Tools | Description |
|----------|-------|-------------|
| **OAuth** | 2 | Authentication and token management |
| **Workspace** | 2 | Organization discovery and management |
| **Repository** | 5 | Repository lifecycle operations |
| **Branch** | 7 | Branch management and Git Flow |
| **Pull Request** | 8 | Code review workflows and collaboration |
| **Commit** | 4 | Commit history and change analysis |
| **Issue** | 21 | Issue tracking and project management |

**For complete tool documentation, see [API Reference](docs/API-Reference.md)**

## 💬 Usage Examples

### Repository Management
```
"List all repositories in my-workspace"
"Create a new private repository called 'awesome-project' in my-workspace"
"Show me details for my-workspace/my-repo"
```

### Pull Request Workflows
```
"List open pull requests in my-workspace/my-repo"
"Create a pull request from feature/auth to main titled 'Add authentication'"
"Approve pull request #42 in my-workspace/my-repo"
"Add a comment to PR #15: 'Great work! Just one suggestion...'"
```

### Branch Operations
```
"Create a new branch called 'feature/user-auth' from develop"
"Show me all branches in my-workspace/my-repo"
"Delete the old-feature branch in my-workspace/my-repo"
```

### Issue Tracking
```
"Create a bug report titled 'Login page crashes on mobile'"
"List all open issues assigned to john-doe"
"Add a comment to issue #123: 'Fixed in latest commit'"
```

## ⚙️ Configuration

### Claude Desktop Integration

Add to your Claude Desktop configuration:

```json
{
  "mcpServers": {
    "bitbucket": {
      "command": "node",
      "args": ["/path/to/bitbucket-mcp/dist/index.js"],
      "env": {
        "BITBUCKET_CLIENT_ID": "your_oauth_client_id",
        "BITBUCKET_CLIENT_SECRET": "your_oauth_client_secret"
      }
    }
  }
}
```

### Environment Variables

Basic configuration:
```bash
# Required
BITBUCKET_CLIENT_ID=your_oauth_client_id
BITBUCKET_CLIENT_SECRET=your_oauth_client_secret

# Optional
MCP_SERVER_PORT=8080
LOG_LEVEL=info
ENABLE_LOG_VIEWER=true
```

**For advanced configuration options, see [Configuration Guide](docs/Configuration.md)**

## 🌐 Web Interface

When running, the server provides a web interface at `http://localhost:8080`:

- **Real-time Log Viewer** - Monitor server activity and API calls
- **Health Monitoring** - Check server status and service health
- **OAuth Callbacks** - Handle authentication redirects

## 🏗️ Development

### Project Structure

```
bitbucket-mcp/
├── docs/                    # Comprehensive documentation
├── src/
│   ├── tools/              # MCP tool implementations
│   ├── clients/            # Domain-specific API clients
│   ├── types/              # TypeScript types and schemas
│   ├── index.ts           # Main server orchestration
│   └── ...                # Core infrastructure
├── dist/                   # Compiled JavaScript
└── package.json
```

### Development Commands

```bash
npm run build      # Compile TypeScript
npm run dev        # Watch mode for development
npm run lint       # ESLint code checking
npm run start      # Start the server
```

### Architecture

The server uses a **modular, domain-driven architecture**:

- **Tool System** - MCP tools organized by domain (OAuth, Repository, PR, etc.)
- **Client Architecture** - Domain-specific HTTP clients with shared base functionality
- **Infrastructure** - Authentication, rate limiting, logging, and error handling
- **Web Interface** - Modular web services for monitoring and OAuth callbacks

**For detailed architecture information, see [Architecture Guide](docs/Architecture.md)**

## 🔒 Security

- **OAuth 2.0** - Industry-standard authentication with automatic token refresh
- **Encrypted Token Storage** - Secure token persistence with AES encryption
- **Input Validation** - Comprehensive sanitization and schema validation
- **Rate Limiting** - Built-in API throttling to respect Bitbucket limits
- **Audit Logging** - Comprehensive logging with sensitive data redaction

## 🚦 Status & Monitoring

### Health Checks

- **Server Health**: `http://localhost:8080/health`
- **Service Status**: `http://localhost:8080/status`
- **Log Viewer**: `http://localhost:8080`

### Logging

The server supports multiple logging outputs:

- **Console Logging** - Pretty-formatted development output
- **File Logging** - Structured JSON logs for production
- **Web Log Viewer** - Real-time browser-based log monitoring
- **Memory Buffer** - In-memory log retention for web interface

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Make your changes and add tests
4. Commit: `git commit -m 'Add amazing feature'`
5. Push: `git push origin feature/amazing-feature`
6. Submit a pull request

### Development Guidelines

- Follow existing TypeScript patterns and conventions
- Add comprehensive JSDoc documentation
- Include input validation and error handling
- Update tests and documentation
- Follow the established architecture patterns

## 📄 License

MIT License - see [LICENSE](LICENSE) file for details.

## 🔗 Related Links

- **[Bitbucket Cloud API](https://developer.atlassian.com/cloud/bitbucket/rest/intro/)** - Official API documentation
- **[Model Context Protocol](https://modelcontextprotocol.io/)** - MCP specification and tools
- **[Claude Documentation](https://docs.anthropic.com/)** - Claude AI assistant documentation
- **[OAuth 2.0 Guide](https://support.atlassian.com/bitbucket-cloud/docs/use-oauth-on-bitbucket-cloud/)** - Bitbucket OAuth setup

## 🆘 Support

- **Setup Issues**: See [Getting Started Guide](docs/Getting-Started.md#troubleshooting)
- **Configuration Problems**: Check [Configuration Guide](docs/Configuration.md#troubleshooting)
- **API Questions**: Reference [API Documentation](docs/API-Reference.md)
- **Architecture Questions**: Review [Architecture Guide](docs/Architecture.md)

---

**Ready to supercharge your Bitbucket workflows with Claude?**

Start with the **[Getting Started Guide](docs/Getting-Started.md)** and you'll be managing repositories, reviewing code, and tracking issues through natural language conversations in minutes! 🚀
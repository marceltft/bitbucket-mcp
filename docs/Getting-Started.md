# Getting Started Guide

This guide will walk you through setting up and using the Bitbucket MCP Server with Claude. You'll be up and running in under 10 minutes!

## Table of Contents

- [Quick Setup (5 Minutes)](#quick-setup-5-minutes)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Bitbucket OAuth Setup](#bitbucket-oauth-setup)
- [Environment Configuration](#environment-configuration)
- [First Run & Authentication](#first-run--authentication)
- [Claude Configuration](#claude-configuration)
- [Your First API Call](#your-first-api-call)
- [Common Workflows](#common-workflows)
- [Troubleshooting](#troubleshooting)
- [Next Steps](#next-steps)

## Quick Setup (5 Minutes)

**TL;DR**: Install → Setup OAuth → Configure → Authenticate → Use with Claude

```bash
# 1. Install
git clone <repository-url> && cd bitbucket-mcp
npm install && npm run build

# 2. Setup OAuth in Bitbucket (see detailed steps below)
# Callback URL: http://localhost:8080/callback

# 3. Configure
cp .env.sample .env
# Edit .env with your OAuth credentials

# 4. Start and authenticate
npm start
# Use Claude: "get_auth_url" → visit URL → "exchange_code_for_token"

# 5. Ready to use!
```

## Prerequisites

Before you begin, ensure you have:

### Required Software
- **Node.js 18+** ([Download here](https://nodejs.org/))
- **npm** (comes with Node.js)
- **Git** (for cloning the repository)

### Required Accounts
- **Bitbucket Cloud account** ([Sign up here](https://bitbucket.org/))
- **Claude access** (Claude for Web, Claude Desktop, or API access)

### System Requirements
- **Operating System**: Windows, macOS, or Linux
- **Memory**: 512MB RAM minimum
- **Disk Space**: 200MB for installation and logs
- **Network**: Internet connection for API calls

## Installation

### Option 1: Clone from Repository (Recommended)

```bash
# Clone the repository
git clone <repository-url>
cd bitbucket-mcp

# Install dependencies
npm install

# Build the TypeScript code
npm run build
```

### Option 2: Download and Setup

1. Download the source code archive
2. Extract to your preferred directory
3. Open a terminal in the extracted directory
4. Run the installation commands:

```bash
npm install
npm run build
```

### Verify Installation

Check that everything installed correctly:

```bash
# Check Node.js version
node --version
# Should show v18.0.0 or higher

# Check if the build was successful
ls dist/
# Should show compiled JavaScript files

# Test the server can start (will fail without OAuth config - that's normal)
npm start
# Press Ctrl+C to stop
```

## Bitbucket OAuth Setup

OAuth provides secure authentication without sharing passwords. Here's how to set it up:

### Step 1: Create OAuth Consumer

1. **Go to Bitbucket Settings**:
   - Visit [Bitbucket.org](https://bitbucket.org/)
   - Click your avatar → **Personal settings**
   - In the left sidebar, click **OAuth** under "Access management"

2. **Add Consumer**:
   - Click **Add consumer**
   - Fill in the form:

| Field | Value |
|-------|-------|
| **Name** | `Claude MCP Server` (or your preferred name) |
| **Description** | `MCP server for Claude integration` (optional) |
| **Callback URL** | `http://localhost:8080/callback` |
| **URL** | `http://localhost:8080` (optional) |

3. **Configure Permissions**:
   Select these permissions (minimum required):
   - ✅ **Account**: Email, Read
   - ✅ **Repositories**: Read, Write
   - ✅ **Pull requests**: Read, Write
   - ✅ **Issues**: Read, Write (if using issue tools)

4. **Save and Copy Credentials**:
   - Click **Save**
   - Copy the **Key** (this is your Client ID)
   - Copy the **Secret** (this is your Client Secret)
   - ⚠️ **Important**: Save these securely - the secret is only shown once!

### Step 2: Test OAuth Consumer (Optional)

You can test that your OAuth consumer works:

1. Visit: `https://bitbucket.org/site/oauth2/authorize?client_id=YOUR_CLIENT_ID&response_type=code`
2. Replace `YOUR_CLIENT_ID` with your actual client ID
3. You should see a Bitbucket authorization page
4. Click "Cancel" for now (we'll do the real authorization later)

## Environment Configuration

The server uses environment variables for configuration. Set these up now:

### Step 1: Create Environment File

```bash
# Copy the sample environment file
cp .env.sample .env
```

### Step 2: Configure OAuth Credentials

Edit the `.env` file with your favorite text editor:

```bash
# Required OAuth Configuration
BITBUCKET_CLIENT_ID=your_oauth_client_id_here
BITBUCKET_CLIENT_SECRET=your_oauth_client_secret_here

# Optional: Pre-obtained tokens (skip OAuth flow)
# BITBUCKET_ACCESS_TOKEN=your_access_token_here
# BITBUCKET_REFRESH_TOKEN=your_refresh_token_here

# Server Configuration
MCP_SERVER_PORT=8080

# Logging Configuration (defaults are fine for getting started)
LOG_LEVEL=info
ENABLE_LOG_VIEWER=true
ENABLE_CONSOLE_LOGGING=true
```

### Step 3: Configure Optional Settings

For enhanced security and functionality, you can also set:

```bash
# Token encryption (recommended for production)
TOKEN_ENCRYPTION_KEY=your-32-character-or-longer-encryption-key

# Rate limiting (defaults are usually fine)
RATE_LIMIT_MAX_CONCURRENT=10
RATE_LIMIT_MIN_TIME=100

# Pull request behavior
AUTO_CLOSE_BRANCH_ON_PR_MERGE=true
```

### Environment File Security

⚠️ **Security Note**: Never commit your `.env` file to version control!

```bash
# Verify .env is in .gitignore
grep "\.env" .gitignore
# Should show: .env
```

## First Run & Authentication

Now let's start the server and set up authentication:

### Step 1: Start the Server

```bash
npm start
```

You should see output like:
```
[INFO] Bitbucket MCP Server initialized successfully
[INFO] Web server started on port 8080
[INFO] MCP server started - waiting for Claude connection
```

The server is now running and waiting for Claude to connect!

### Step 2: Check Web Interface (Optional)

While the server is running, you can visit the web interface:

- **Log Viewer**: [http://localhost:8080](http://localhost:8080)
- **Health Check**: [http://localhost:8080/health](http://localhost:8080/health)

### Step 3: Authentication Flow

Since you don't have access tokens yet, you'll need to authenticate. **Keep the server running** and proceed to configure Claude.

## Claude Configuration

Now configure Claude to connect to your MCP server:

### For Claude Desktop

Add this to your Claude Desktop configuration file:

**macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`
**Windows**: `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "bitbucket": {
      "command": "node",
      "args": ["/absolute/path/to/bitbucket-mcp/dist/index.js"],
      "env": {
        "BITBUCKET_CLIENT_ID": "your_oauth_client_id",
        "BITBUCKET_CLIENT_SECRET": "your_oauth_client_secret"
      }
    }
  }
}
```

**Important**:
- Replace `/absolute/path/to/bitbucket-mcp` with the actual path to your installation
- Replace the OAuth credentials with your actual values
- Use forward slashes (`/`) even on Windows

### For Claude API/Web

If you're using Claude through the API or web interface, the connection method depends on your specific setup. The server uses **stdio transport** for MCP communication.

### Restart Claude

After updating the configuration:
- **Claude Desktop**: Restart the application
- **Claude API**: Restart your client application

## Your First API Call

Let's authenticate and make your first API call!

### Step 1: Get Authorization URL

In Claude, type:
```
Get the Bitbucket authorization URL
```

Claude will call the `get_auth_url` tool and return something like:
```
Visit this URL to authorize: https://bitbucket.org/site/oauth2/authorize?client_id=...&response_type=code&state=...
```

### Step 2: Authorize in Browser

1. **Copy the URL** from Claude's response
2. **Open it in your browser**
3. **Sign in to Bitbucket** if prompted
4. **Review the permissions** and click **Grant access**
5. **Copy the code** from the callback URL

After authorization, you'll be redirected to something like:
```
http://localhost:8080/callback?code=ABC123DEF456&state=...
```

Copy the `code` parameter value (e.g., `ABC123DEF456`).

### Step 3: Exchange Code for Token

Back in Claude, type:
```
Exchange this authorization code for access token: ABC123DEF456
```

Claude will call `exchange_code_for_token` and you should see:
```
✅ Successfully obtained access token!
Token expires in: 2 hours
Refresh token saved for automatic renewal
```

### Step 4: Test API Access

Now test that everything works:
```
List all my Bitbucket workspaces
```

You should see a list of your Bitbucket workspaces! 🎉

## Common Workflows

Here are some common tasks to get you familiar with the system:

### Workspace and Repository Discovery

```
# List workspaces
"Show me all my workspaces"

# List repositories in a workspace
"List repositories in my-workspace"

# Get repository details
"Show me details for my-workspace/my-repo"
```

### Repository Management

```
# Create a new repository
"Create a new private repository called 'test-project' in my-workspace"

# Update repository description
"Update the description of my-workspace/test-project to 'A test repository for learning'"
```

### Branch Operations

```
# List branches
"Show me all branches in my-workspace/my-repo"

# Create a new branch
"Create a new branch called 'feature/new-auth' from main in my-workspace/my-repo"

# Get branch details
"Show me details for the develop branch in my-workspace/my-repo"
```

### Pull Request Workflow

```
# List pull requests
"Show me all open pull requests in my-workspace/my-repo"

# Create a pull request
"Create a pull request from feature/auth to main titled 'Add authentication' in my-workspace/my-repo"

# Review a pull request
"Show me pull request #5 in my-workspace/my-repo"
"Approve pull request #5 in my-workspace/my-repo"

# Add comments
"Add a comment to PR #5: 'Looks good! Just one small suggestion on line 42'"
```

### Commit Analysis

```
# List recent commits
"Show me the last 10 commits in my-workspace/my-repo"

# Get commit details
"Show me details for commit abc123 in my-workspace/my-repo"

# View commit changes
"Show me the diff for commit abc123 in my-workspace/my-repo"
```

## Troubleshooting

### Common Issues and Solutions

#### "Authentication failed" or "401 Unauthorized"

**Problem**: OAuth token is missing or expired.

**Solutions**:
1. **Get new authorization**: Use `get_auth_url` and `exchange_code_for_token`
2. **Check credentials**: Verify `BITBUCKET_CLIENT_ID` and `BITBUCKET_CLIENT_SECRET` in `.env`
3. **Check OAuth consumer**: Ensure it's not disabled in Bitbucket settings

#### "Server not starting" or "Port already in use"

**Problem**: Port 8080 is already in use.

**Solutions**:
1. **Change port**: Set `MCP_SERVER_PORT=8081` in `.env`
2. **Find conflicting process**:
   ```bash
   # On macOS/Linux
   lsof -i :8080

   # On Windows
   netstat -ano | findstr :8080
   ```
3. **Kill conflicting process** or use a different port

#### "Tool not found" or "Server not connected"

**Problem**: Claude can't connect to the MCP server.

**Solutions**:
1. **Check server is running**: Look for "MCP server started" message
2. **Verify Claude config**: Check file path and credentials
3. **Restart Claude**: Restart Claude Desktop after config changes
4. **Check logs**: Look at console output for error messages

#### "OAuth consumer not found" or "Invalid client_id"

**Problem**: OAuth consumer configuration issue.

**Solutions**:
1. **Double-check credentials**: Verify client ID and secret
2. **Check OAuth consumer**: Ensure it's enabled in Bitbucket
3. **Verify callback URL**: Must be exactly `http://localhost:8080/callback`

#### "Permission denied" or "403 Forbidden"

**Problem**: OAuth consumer doesn't have required permissions.

**Solutions**:
1. **Update permissions**: Go to Bitbucket OAuth settings
2. **Add required scopes**: Repositories (Read/Write), Pull requests (Read/Write)
3. **Re-authorize**: Get new authorization URL and exchange for token

#### Web interface not accessible

**Problem**: Can't access `http://localhost:8080`

**Solutions**:
1. **Check server is running**: Look for "Web server started" message
2. **Verify port**: Check `MCP_SERVER_PORT` setting
3. **Check firewall**: Ensure port is not blocked
4. **Try different browser**: Some browsers block localhost connections

### Getting Help

If you're still having issues:

1. **Check the logs**: Enable debug logging with `LOG_LEVEL=debug`
2. **Visit the web viewer**: [http://localhost:8080](http://localhost:8080) for real-time logs
3. **Review configuration**: Compare your `.env` with `.env.sample`
4. **Test OAuth flow**: Try the authorization URL in a browser manually

### Debug Mode

For detailed troubleshooting, enable debug mode:

```bash
# In your .env file
LOG_LEVEL=debug
ENABLE_CONSOLE_LOGGING=true
ENABLE_LOG_VIEWER=true
```

This will show detailed information about:
- API requests and responses
- OAuth token handling
- Rate limiting
- Error details

## Next Steps

Congratulations! You now have a working Bitbucket MCP Server. Here's what to explore next:

### Learn More

- **[API Reference](API-Reference.md)**: Complete tool documentation with examples
- **[Configuration Guide](Configuration.md)**: Advanced configuration options
- **[Architecture Documentation](Architecture.md)**: How the system works internally

### Advanced Setup

- **Production Deployment**: Configure for production use
- **Token Encryption**: Set up secure token storage
- **Rate Limiting**: Optimize for your API usage patterns
- **Logging**: Configure advanced logging and monitoring

### Automation Ideas

- **Repository Management**: Automate repository creation and configuration
- **Code Review**: Streamline pull request workflows
- **Release Management**: Automate branch management and merging
- **Team Collaboration**: Automated notifications and status updates

### Integration Patterns

- **CI/CD Integration**: Use with continuous integration workflows
- **Project Management**: Integrate with issue tracking
- **Code Quality**: Automated code review processes
- **Documentation**: Generate documentation from repository data

### Contributing

- **Report Issues**: Found a bug? Report it on the project repository
- **Feature Requests**: Suggest new tools or functionality
- **Contribute Code**: Submit pull requests for improvements
- **Documentation**: Help improve guides and examples

You're now ready to use Claude with Bitbucket! The system will automatically handle authentication renewal, so you can focus on your workflows. Happy coding! 🚀
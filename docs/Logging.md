# Logging System Documentation

The Bitbucket MCP Server features a comprehensive multi-transport logging system that provides flexible monitoring, debugging, and real-time observation of server operations.

## Overview

The logging system supports simultaneous output to multiple destinations, allowing for:
- Development debugging with console output
- Production monitoring with file logging
- Real-time observation with web viewer
- Detailed analysis with structured metadata

## Logging Transports

### 1. Console Logging

**Purpose**: Human-readable output for development and debugging
**Format**: Pretty-formatted with colors and timestamps
**Default**: Enabled

```bash
# Configuration
ENABLE_CONSOLE_LOGGING=true
```

**Best for**:
- Development environments
- Immediate feedback during debugging
- Local testing and validation

### 2. File Logging

**Purpose**: Persistent structured logs for analysis and auditing
**Format**: JSON structured logs with full metadata
**Default**: Disabled

```bash
# Configuration
ENABLE_FILE_LOGGING=true
LOG_FILE_PATH=./logs/bitbucket-mcp.log
```

**Features**:
- Automatic directory creation
- JSON format for log analysis tools
- Persistent storage for compliance
- Log rotation support (external tools)

**Best for**:
- Production environments
- Log analysis and monitoring
- Compliance and auditing
- Long-term data retention

### 3. Web Log Viewer

**Purpose**: Real-time web interface for monitoring server activity
**Format**: Live streaming with filtering and search capabilities
**Default**: Enabled

```bash
# Configuration
ENABLE_LOG_VIEWER=true
LOG_VIEWER_MAX_ENTRIES=1000
```

**Access**: `http://localhost:[MCP_SERVER_PORT]`

**Features**:
- **Real-time Streaming**: See logs as they happen
- **Filtering**: Filter by log level (error, warn, info, debug)
- **Operation Filtering**: Filter by operation type (tool, api, oauth, rate_limit)
- **Search**: Text search across log messages and metadata
- **Auto-scroll**: Automatically follow new log entries
- **History**: Access recent log history when connecting
- **Mobile-friendly**: Responsive design for various screen sizes

**Best for**:
- Development and debugging
- Real-time monitoring
- User-friendly log viewing
- Quick troubleshooting

### 4. Structured Logging

**Purpose**: Enhanced logs with additional metadata and context
**Format**: Includes operation types, tool names, timing data, and more
**Default**: Enabled

```bash
# Configuration
ENABLE_STRUCTURED_LOGGING=true
```

**Enhanced Metadata**:
- Tool operations with execution time
- API calls with response times
- OAuth flow tracking
- Rate limiting events
- Error context and stack traces

**Best for**:
- Detailed debugging
- Performance analysis
- Operational insights
- System monitoring

## Log Levels

Configure the verbosity of logging output:

```bash
LOG_LEVEL=info  # error, warn, info, debug
```

### Log Level Hierarchy

| Level | Description | Use Case |
|-------|-------------|----------|
| `error` | Critical errors that prevent operation | Production monitoring |
| `warn` | Important warnings and recoverable errors | Important issues |
| `info` | General operational information | Standard production |
| `debug` | Detailed debugging information | Development |

## Configuration Examples

### Development Configuration

```bash
# Recommended for development
LOG_LEVEL=debug
ENABLE_CONSOLE_LOGGING=true
ENABLE_FILE_LOGGING=false
ENABLE_LOG_VIEWER=true
ENABLE_STRUCTURED_LOGGING=true
LOG_VIEWER_MAX_ENTRIES=2000
```

### Production Configuration

```bash
# Recommended for production
LOG_LEVEL=info
ENABLE_CONSOLE_LOGGING=false
ENABLE_FILE_LOGGING=true
LOG_FILE_PATH=/var/log/bitbucket-mcp/app.log
ENABLE_LOG_VIEWER=false
ENABLE_STRUCTURED_LOGGING=true
```

### Complete Configuration

```bash
# Comprehensive logging setup
LOG_LEVEL=info

# Console output with pretty formatting
ENABLE_CONSOLE_LOGGING=true

# Persistent file logging
ENABLE_FILE_LOGGING=true
LOG_FILE_PATH=./logs/bitbucket-mcp.log

# Real-time web log viewer
ENABLE_LOG_VIEWER=true
LOG_VIEWER_MAX_ENTRIES=2000

# Enhanced structured logging
ENABLE_STRUCTURED_LOGGING=true
```

## Structured Log Format

When structured logging is enabled, logs include rich metadata:

```json
{
  "level": "info",
  "timestamp": "2025-09-23T10:30:45.123Z",
  "message": "Tool completed: list_repositories",
  "service": "bitbucket-mcp",
  "operation": "tool_success",
  "tool": "repository_tools",
  "duration": 245,
  "meta": {
    "workspace": "gohcl",
    "resultCount": 15,
    "requestId": "req_abc123"
  }
}
```

### Metadata Categories

#### Tool Operations
- Tool name and category
- Execution parameters
- Execution time and performance metrics
- Result counts and success indicators

#### API Calls
- HTTP method and URL (sanitized)
- Status codes and response times
- Rate limiting information
- Error details and retry attempts

#### OAuth Flow
- Authentication steps and progress
- Token refresh events
- Permission scope information
- Security-related events

#### Rate Limiting
- Queue status and wait times
- API limits hit and recovery
- Throttling decisions
- Performance impact

#### Error Context
- Stack traces (when available)
- Error codes and classifications
- Retry information and strategies
- Recovery actions taken

## Web Log Viewer Interface

### Navigation
- **Live View**: Real-time log streaming
- **Filters**: Level and operation type filtering
- **Search**: Text search with highlighting
- **Controls**: Auto-scroll toggle, clear logs

### Filtering Options

**By Log Level**:
- Error (critical issues only)
- Warn (warnings and above)
- Info (standard operational logs)
- Debug (all log entries)

**By Operation Type**:
- Tool operations
- API calls
- OAuth events
- Rate limiting
- Error events

### Search Features
- Real-time text search
- Metadata field search
- Regular expression support
- Search result highlighting

## Security and Privacy

### Automatic Data Redaction

The logging system automatically protects sensitive information:

```json
{
  "message": "OAuth token refresh completed",
  "token": "[REDACTED]",
  "client_secret": "[REDACTED]",
  "api_url": "https://api.bitbucket.org/2.0/repositories/***"
}
```

**Protected Data**:
- OAuth tokens and refresh tokens
- Client secrets and API keys
- Personal access tokens
- Sensitive URL parameters
- User authentication data

### Security Considerations

**Web Log Viewer Security**:
- No authentication by default (development only)
- Should be disabled in production environments
- Consider firewall restrictions for network access
- Sensitive data is redacted before display

**File Logging Security**:
- Ensure proper file permissions (600 or 640)
- Consider log rotation and retention policies
- Implement access controls for log directories
- Monitor log file sizes and disk usage

## Performance Impact

### Memory Usage
- Web viewer maintains configurable log buffer
- Structured logging adds minimal overhead
- Console and file logging have negligible impact

### CPU Impact
- JSON serialization for structured logs
- Filtering and search operations
- Real-time web streaming

### Optimization Tips
- Reduce `LOG_VIEWER_MAX_ENTRIES` for memory efficiency
- Use appropriate log levels to reduce volume
- Disable unused transports in production
- Consider external log aggregation for high-volume systems

## Troubleshooting

### Common Issues

**Web Viewer Not Accessible**:
- Verify `ENABLE_LOG_VIEWER=true`
- Check server port availability
- Ensure no firewall blocking
- Confirm server is running

**No File Logs Created**:
- Check `ENABLE_FILE_LOGGING=true`
- Verify directory permissions
- Ensure disk space available
- Check `LOG_FILE_PATH` configuration

**Missing Log Data**:
- Verify appropriate `LOG_LEVEL` setting
- Check transport is enabled
- Confirm `ENABLE_STRUCTURED_LOGGING=true` for metadata
- Review filtering settings

**Performance Issues**:
- Reduce `LOG_VIEWER_MAX_ENTRIES`
- Increase `LOG_LEVEL` to reduce volume
- Disable unnecessary transports
- Consider external log aggregation

### Debug Commands

```bash
# Check log configuration
npm start 2>&1 | grep -i "logging"

# Test file logging
tail -f ./logs/bitbucket-mcp.log

# Monitor web viewer
curl http://localhost:8080/health
```

## Integration with External Tools

### Log Aggregation
- **ELK Stack**: Elasticsearch, Logstash, Kibana
- **Splunk**: Enterprise log management
- **Datadog**: Cloud monitoring and analytics
- **Grafana**: Visualization and alerting

### Log Analysis
- **jq**: JSON log parsing and analysis
- **grep**: Text-based log searching
- **awk**: Pattern processing and extraction
- **Custom scripts**: Automated log processing

### Monitoring and Alerting
- **Prometheus**: Metrics collection
- **AlertManager**: Alert routing and management
- **PagerDuty**: Incident response
- **Slack/Teams**: Notification integration

## Best Practices

### Development
1. Use `debug` log level for detailed information
2. Enable console and web viewer for immediate feedback
3. Keep structured logging enabled for context
4. Monitor memory usage with large log buffers

### Testing
1. Use appropriate log levels for test environments
2. Consider file logging for test result analysis
3. Disable web viewer for automated testing
4. Validate log output in integration tests

### Production
1. Use `info` or `warn` log levels
2. Enable file logging with proper rotation
3. Disable web viewer for security
4. Implement external monitoring and alerting
5. Regular log analysis and cleanup

### Security
1. Never log sensitive data explicitly
2. Verify redaction is working correctly
3. Implement proper access controls
4. Regular security reviews of log content
5. Consider encryption for log files

---

**Note**: This logging system is designed to provide comprehensive observability while maintaining security and performance. Configure transports based on your specific environment and requirements.
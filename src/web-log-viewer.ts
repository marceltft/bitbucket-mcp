/**
 * @fileoverview Web-based log viewer service for the Bitbucket MCP server.
 *
 * This module provides a real-time web interface for monitoring server logs
 * as a pluggable web service. It integrates with the main web server to
 * provide log viewing, WebSocket streaming, and log management endpoints.
 *
 * Features:
 * - Real-time log streaming via WebSocket
 * - Filterable log entries by level, operation, tool
 * - Search functionality and log sanitization
 * - Responsive design for desktop and mobile
 * - Security measures to prevent sensitive data exposure
 * - Pluggable architecture for easy integration
 *
 */

import type { Application, Request, Response } from 'express';
import { WebSocketServer } from 'ws';
import type { LogTransportManager } from './log-transport.js';
import type {
  WebServiceModule,
  LogViewerServiceConfig,
  HealthProvider,
  HealthInfo,
  WebLogger,
} from './web-interfaces.js';
import { getLogger } from './logger.js';

/**
 * Web-based log viewer service with real-time streaming capability.
 *
 * This service provides a comprehensive log viewing interface as a pluggable
 * web service module. It can be integrated with any Express application to
 * provide real-time log monitoring capabilities.
 */
export class WebLogViewerService implements WebServiceModule, HealthProvider {
  public readonly name = 'log-viewer';
  public readonly enabled: boolean;

  private wss?: WebSocketServer;
  private config: LogViewerServiceConfig;
  private transportManager?: LogTransportManager;
  private logger: WebLogger;
  private isInitialized = false;
  private connectedClients = new Set<any>();

  constructor(config: LogViewerServiceConfig, transportManager?: LogTransportManager) {
    this.config = config;
    this.enabled = config.enabled;
    this.transportManager = transportManager || config.transportManager;
    this.logger = getLogger();
  }

  /**
   * Initialize the log viewer service.
   *
   * Prepares the log viewer for operation by validating configuration
   * and checking for required dependencies. The service can operate with
   * limited functionality even without a transport manager.
   *
   * @throws {Error} If critical initialization steps fail
   */
  async initialize(): Promise<void> {
    this.logger.info('Initializing log viewer service', {
      operation: 'log_viewer_init',
      enabled: this.enabled,
    });

    if (!this.enabled) {
      this.logger.info('Log viewer service disabled, skipping initialization');
      return;
    }

    // Validate transport manager
    if (!this.transportManager) {
      this.logger.warn('No transport manager provided, log viewer will have limited functionality');
    }

    this.isInitialized = true;
    this.logger.info('Log viewer service initialized successfully', {
      operation: 'log_viewer_init_complete',
      hasTransportManager: !!this.transportManager,
    });
  }

  /**
   * Register log viewer routes with the Express application.
   *
   * Sets up the following endpoints:
   * - GET {basePath}/ - Main log viewer web interface
   * - GET {basePath}/api/logs - REST API for retrieving log entries
   * - GET {basePath}/api/status - Service status and statistics
   * - GET {basePath}/api/health - Health check endpoint
   *
   * The main interface provides a real-time web-based log viewer with
   * filtering, search, and live streaming capabilities via WebSocket.
   *
   * @param app - Express application instance
   * @param basePath - Base path for log viewer routes (e.g., '', '/logs', '/admin')
   * @example
   * ```typescript
   * logViewer.registerRoutes(app, '/admin');
   * // Available at: /admin/, /admin/api/logs, /admin/api/status
   * ```
   */
  registerRoutes(app: Application, basePath: string): void {
    if (!this.enabled) {
      this.logger.debug('Log viewer service disabled, skipping route registration');
      return;
    }

    const viewerPath = this.config.paths?.viewer || '/';
    const apiPath = this.config.paths?.api || '/api';

    this.logger.info('Registering log viewer routes', {
      operation: 'log_viewer_routes_register',
      viewerPath: `${basePath}${viewerPath}`,
      apiPath: `${basePath}${apiPath}`,
    });

    // Main log viewer interface
    app.get(`${basePath}${viewerPath}`, (req: Request, res: Response) => {
      this.serveLogViewerInterface(req, res);
    });

    // API endpoints
    app.get(`${basePath}${apiPath}/logs`, (req: Request, res: Response) => {
      this.handleLogsRequest(req, res);
    });

    app.get(`${basePath}${apiPath}/status`, (req: Request, res: Response) => {
      this.handleStatusRequest(req, res);
    });

    app.get(`${basePath}${apiPath}/health`, (req: Request, res: Response) => {
      const health = this.getHealth();
      res.json(health);
    });

    this.logger.debug('Log viewer routes registered successfully', {
      operation: 'log_viewer_routes_register_complete',
    });
  }

  /**
   * Serve the main log viewer interface.
   *
   * Renders a complete HTML page with embedded JavaScript for real-time
   * log viewing. The interface includes:
   * - Real-time log streaming via WebSocket
   * - Filtering by log level, operation, and search terms
   * - Expandable log entries with metadata details
   * - Dark/light theme toggle
   * - Connection status indicators
   * - Responsive design for mobile and desktop
   *
   * @param req - Express request object
   * @param res - Express response object
   */
  private serveLogViewerInterface(req: Request, res: Response): void {
    try {
      res.setHeader('Content-Type', 'text/html');
      res.send(this.generateLogViewerHTML());
    } catch (error) {
      this.logger.error('Error serving log viewer interface', error);
      res.status(500).send('Internal Server Error');
    }
  }

  /**
   * Handle logs API request.
   *
   * REST endpoint for retrieving recent log entries. Supports query parameters:
   * - limit: Maximum number of log entries to return (default: 100, max: configured limit)
   *
   * Response format:
   * ```json
   * {
   *   "success": true,
   *   "logs": [...],
   *   "total": 150,
   *   "limit": 100
   * }
   * ```
   *
   * All log entries are sanitized to remove sensitive information before
   * being sent to the client.
   *
   * @param req - Express request object with optional query parameters
   * @param res - Express response object
   */
  private handleLogsRequest(req: Request, res: Response): void {
    try {
      const limit = Math.min(parseInt(req.query.limit as string) || 100, this.config.maxLogs || 1000);
      const memoryTransport = this.transportManager?.getMemoryTransport();
      const logs = memoryTransport?.getRecentEntries(limit) || [];

      res.json({
        success: true,
        logs: logs.map(log => this.sanitizeLogEntry(log)),
        total: logs.length,
        limit,
      });
    } catch (error) {
      this.logger.error('Error fetching logs', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch logs',
      });
    }
  }

  /**
   * Handle status API request.
   *
   * Returns comprehensive status information about the log viewer service:
   * - Service name and enabled status
   * - Initialization state
   * - Number of connected WebSocket clients
   * - Total number of stored log entries
   * - Transport manager status
   * - Current timestamp
   *
   * This endpoint is useful for monitoring and debugging the log viewer.
   *
   * @param req - Express request object
   * @param res - Express response object
   */
  private handleStatusRequest(req: Request, res: Response): void {
    try {
      const memoryTransport = this.transportManager?.getMemoryTransport();
      const totalLogs = memoryTransport?.getRecentEntries().length || 0;

      res.json({
        success: true,
        service: this.name,
        enabled: this.enabled,
        initialized: this.isInitialized,
        connectedClients: this.connectedClients.size,
        totalLogs,
        transportStatus: this.transportManager?.getStatus() || {},
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      this.logger.error('Error fetching status', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch status',
      });
    }
  }

  /**
   * Setup WebSocket server for real-time log streaming.
   *
   * Creates a WebSocket server attached to the HTTP server for real-time
   * log streaming to web clients. Features include:
   * - Automatic client connection management
   * - Real-time log broadcasting to all connected clients
   * - Message handling for client commands (ping, history requests)
   * - Graceful handling of client disconnections and errors
   * - Integration with transport manager for log access
   *
   * Client message types supported:
   * - ping: Connection health check (responds with pong)
   * - get_history: Request recent log entries
   *
   * @param server - HTTP server instance to attach WebSocket to
   * @example
   * ```typescript
   * const server = http.createServer(app);
   * logViewer.setupWebSocket(server);
   * ```
   */
  setupWebSocket(server: any): void {
    if (!this.enabled || !this.config.enableWebSocket) {
      this.logger.debug('WebSocket disabled for log viewer');
      return;
    }

    this.wss = new WebSocketServer({ server });
    this.logger.info('WebSocket server setup for log viewer', {
      operation: 'log_viewer_websocket_setup',
    });

    this.wss.on('connection', (ws, req) => {
      this.connectedClients.add(ws);
      this.logger.debug('Log viewer WebSocket client connected', {
        operation: 'log_viewer_websocket_connect',
        remoteAddress: req.socket.remoteAddress,
        userAgent: req.headers['user-agent'],
        totalClients: this.connectedClients.size,
      });

      // Add client to transport manager
      const webSocketTransport = this.transportManager?.getWebSocketTransport();
      if (webSocketTransport) {
        webSocketTransport.addClient(ws);
      }

      // Send recent logs to new client
      const memoryTransport = this.transportManager?.getMemoryTransport();
      if (memoryTransport) {
        const recentLogs = memoryTransport.getRecentEntries(50);
        ws.send(JSON.stringify({
          type: 'history',
          data: recentLogs.map(log => this.sanitizeLogEntry(log)),
        }));
      }

      // Handle client messages (for potential filtering/control)
      ws.on('message', (data) => {
        try {
          const message = JSON.parse(data.toString());
          this.handleWebSocketMessage(ws, message);
        } catch (error) {
          this.logger.warn('Invalid WebSocket message', { error });
        }
      });

      ws.on('close', () => {
        this.connectedClients.delete(ws);
        this.logger.debug('Log viewer WebSocket client disconnected', {
          operation: 'log_viewer_websocket_disconnect',
          totalClients: this.connectedClients.size,
        });
      });

      ws.on('error', (error) => {
        this.connectedClients.delete(ws);
        this.logger.warn('Log viewer WebSocket client error', {
          error,
          operation: 'log_viewer_websocket_error',
        });
      });
    });
  }

  /**
   * Handle WebSocket messages from clients.
   *
   * Processes incoming WebSocket messages and responds appropriately:
   * - 'ping': Responds with 'pong' for connection health checks
   * - 'get_history': Sends recent log entries based on requested count
   * - Unknown types: Logs warning and ignores
   *
   * All responses are sent as JSON with a 'type' field indicating the message type.
   *
   * @param ws - WebSocket connection instance
   * @param message - Parsed JSON message from client
   */
  private handleWebSocketMessage(ws: any, message: any): void {
    switch (message.type) {
      case 'ping':
        ws.send(JSON.stringify({ type: 'pong', timestamp: Date.now() }));
        break;
      case 'get_history':
        const memoryTransport = this.transportManager?.getMemoryTransport();
        if (memoryTransport) {
          const count = Math.min(message.count || 100, this.config.maxLogs || 1000);
          const logs = memoryTransport.getRecentEntries(count);
          ws.send(JSON.stringify({
            type: 'history',
            data: logs.map(log => this.sanitizeLogEntry(log)),
          }));
        }
        break;
      default:
        this.logger.warn('Unknown WebSocket message type', {
          type: message.type,
          operation: 'log_viewer_websocket_unknown_message',
        });
    }
  }

  /**
   * Sanitize log entry to remove sensitive information before sending to client.
   *
   * Removes or redacts sensitive information from log entries to prevent
   * accidental exposure of credentials, tokens, or other confidential data.
   *
   * Sanitization includes:
   * - Redacting known sensitive field names (accessToken, password, etc.)
   * - Pattern-based detection of tokens and secrets
   * - Recursive sanitization of nested objects
   * - Base64 and hex string detection for potential tokens
   *
   * This security measure ensures that even if logs contain sensitive data,
   * it won't be exposed through the web interface.
   *
   * @param entry - Original log entry that may contain sensitive data
   * @returns Sanitized log entry safe for client transmission
   */
  private sanitizeLogEntry(entry: any): any {
    if (!this.config.security?.sanitizeLogs) {
      return entry;
    }

    const sanitized = { ...entry };

    // Remove or redact sensitive fields
    if (sanitized.meta) {
      const sensitiveKeys = [
        'accessToken', 'refreshToken', 'clientSecret', 'password',
        'authorization', 'cookie', 'encryptionKey', 'token'
      ];

      for (const key of sensitiveKeys) {
        if (key in sanitized.meta) {
          sanitized.meta[key] = '[REDACTED]';
        }
      }

      // Recursively sanitize nested objects
      this.sanitizeNestedObject(sanitized.meta);
    }

    return sanitized;
  }

  /**
   * Recursively sanitize nested objects.
   *
   * Traverses object properties recursively to identify and redact
   * sensitive values at any depth. This ensures comprehensive
   * sanitization of complex log structures.
   *
   * @param obj - Object to sanitize (modified in place)
   */
  private sanitizeNestedObject(obj: any): void {
    if (typeof obj !== 'object' || obj === null) return;

    for (const [key, value] of Object.entries(obj)) {
      if (typeof value === 'string' && this.isSensitiveValue(key, value)) {
        obj[key] = '[REDACTED]';
      } else if (typeof value === 'object' && value !== null) {
        this.sanitizeNestedObject(value);
      }
    }
  }

  /**
   * Check if a value appears to be sensitive data.
   *
   * Uses multiple heuristics to identify potentially sensitive values:
   * 1. Field name patterns (token, secret, password, key, auth)
   * 2. Custom patterns from configuration
   * 3. Value pattern analysis (base64-like strings over 20 characters)
   *
   * This multi-layered approach helps catch various forms of sensitive
   * data that might not be caught by field name alone.
   *
   * @param key - Field name to check
   * @param value - Field value to analyze
   * @returns True if the value appears to be sensitive
   */
  private isSensitiveValue(key: string, value: string): boolean {
    const defaultPatterns = [
      /token/i,
      /secret/i,
      /password/i,
      /key/i,
      /auth/i,
    ];

    const customPatterns = this.config.security?.sensitivePatterns || [];
    const allPatterns = [...defaultPatterns, ...customPatterns];

    // Check if key name suggests sensitive data
    if (allPatterns.some(pattern => pattern.test(key))) {
      return true;
    }

    // Check if value looks like a token/secret (base64, hex, etc.)
    if (value.length > 20 && /^[A-Za-z0-9+/=]+$/.test(value)) {
      return true;
    }

    return false;
  }

  /**
   * Cleanup resources when shutting down.
   *
   * Performs graceful shutdown of the log viewer service:
   * 1. Closes all active WebSocket connections
   * 2. Shuts down the WebSocket server
   * 3. Clears client connection tracking
   * 4. Resets initialization state
   *
   * This ensures that all resources are properly released and no
   * connections are left hanging when the service stops.
   */
  async cleanup(): Promise<void> {
    this.logger.info('Cleaning up log viewer service', {
      operation: 'log_viewer_cleanup',
    });

    // Close all WebSocket connections
    if (this.wss) {
      this.connectedClients.forEach(ws => {
        try {
          ws.close();
        } catch (error) {
          // Ignore close errors
        }
      });

      this.wss.close();
      this.wss = undefined;
    }

    this.connectedClients.clear();
    this.isInitialized = false;

    this.logger.info('Log viewer service cleanup complete', {
      operation: 'log_viewer_cleanup_complete',
    });
  }

  /**
   * Get service information.
   *
   * Returns comprehensive information about the log viewer service
   * configuration and current state. Used for service discovery,
   * monitoring, and debugging.
   *
   * Information includes:
   * - Service identification and status
   * - Current connection count
   * - Configuration settings (paths, limits, WebSocket status)
   * - Transport manager availability
   *
   * @returns Service information object
   */
  getInfo(): Record<string, any> {
    return {
      name: this.name,
      enabled: this.enabled,
      initialized: this.isInitialized,
      connectedClients: this.connectedClients.size,
      hasTransportManager: !!this.transportManager,
      paths: this.config.paths,
      maxLogs: this.config.maxLogs,
      enableWebSocket: this.config.enableWebSocket,
    };
  }

  /**
   * Get health status of the log viewer service.
   *
   * Evaluates the service health based on multiple factors:
   * - Service enabled status
   * - Initialization completion
   * - Transport manager availability
   *
   * Health status meanings:
   * - 'healthy': Service fully operational with transport manager
   * - 'degraded': Service running but without transport manager (limited functionality)
   * - 'unhealthy': Service disabled or not initialized
   *
   * @returns Health information with status, message, and diagnostic details
   */
  getHealth(): HealthInfo {
    let status: 'healthy' | 'unhealthy' | 'degraded';
    let message: string;

    if (!this.enabled) {
      status = 'unhealthy';
      message = 'Service disabled';
    } else if (!this.isInitialized) {
      status = 'unhealthy';
      message = 'Service not initialized';
    } else if (!this.transportManager) {
      status = 'degraded';
      message = 'Service running without transport manager';
    } else {
      status = 'healthy';
      message = 'Service running normally';
    }

    return {
      service: this.name,
      status,
      message,
      details: {
        enabled: this.enabled,
        initialized: this.isInitialized,
        connectedClients: this.connectedClients.size,
        hasTransportManager: !!this.transportManager,
        enableWebSocket: this.config.enableWebSocket,
      },
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Get the WebSocket server instance for external management.
   *
   * Provides access to the underlying WebSocket server for advanced
   * management scenarios. Use with caution as direct manipulation
   * could interfere with the log viewer's operation.
   *
   * @returns WebSocket server instance or undefined if not initialized
   */
  getWebSocketServer(): WebSocketServer | undefined {
    return this.wss;
  }

  /**
   * Generate the HTML for the log viewer interface.
   *
   * Creates a complete, self-contained HTML page with embedded CSS and JavaScript
   * for the log viewer interface. Features include:
   *
   * - Responsive design using Tailwind CSS
   * - Dark/light theme support with persistence
   * - Real-time WebSocket connection management
   * - Advanced filtering (level, operation, search)
   * - Expandable log entries with JSON metadata
   * - Auto-scroll detection and manual controls
   * - Connection status indicators
   * - Automatic reconnection with countdown
   * - Modern UI with gradient backgrounds and smooth transitions
   *
   * The interface is fully self-contained and doesn't require external
   * dependencies beyond the Tailwind CSS CDN.
   *
   * @returns Complete HTML document as string
   */
  private generateLogViewerHTML(): string {
    const currentTime = new Date().toISOString();
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Bitbucket MCP Server - Log Viewer</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <script>
        tailwind.config = {
            darkMode: 'class',
            theme: {
                extend: {
                    colors: {
                        primary: '#4a9eff',
                        dark: {
                            bg: '#1a1a1a',
                            surface: '#2d2d2d',
                            border: '#404040'
                        }
                    }
                }
            }
        }
    </script>
    <style>
        .log-container {
            font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
        }

        .status-indicator {
            width: 8px;
            height: 8px;
            border-radius: 50%;
            display: inline-block;
        }
    </style>
</head>
<body class="bg-gray-100 dark:bg-gray-900 text-gray-900 dark:text-gray-100 h-screen overflow-hidden transition-colors duration-200">
    <!-- Header -->
    <div class="bg-gray-200 dark:bg-gray-800 border-b border-gray-300 dark:border-gray-700 p-4">
        <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <!-- Title -->
            <h1 class="text-xl font-semibold text-blue-400 flex items-center gap-2">
                🔍 Bitbucket MCP Server Logs
            </h1>

            <!-- Controls -->
            <div class="flex flex-wrap items-center gap-4">
                <!-- Expand/Collapse Controls -->
                <div class="flex items-center gap-2">
                    <button id="expandAllBtn" class="flex items-center gap-1 px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded-md transition-colors duration-200 text-sm">
                        <span>📖</span>
                        <span>Expand All</span>
                    </button>
                    <button id="collapseAllBtn" class="flex items-center gap-1 px-3 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-md transition-colors duration-200 text-sm">
                        <span>📑</span>
                        <span>Collapse All</span>
                    </button>
                </div>

                <!-- Theme Toggle -->
                <button id="themeToggle" class="flex items-center gap-2 px-3 py-2 bg-gray-300 hover:bg-gray-400 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-900 dark:text-gray-100 rounded-md transition-colors duration-200">
                    <span id="themeIcon">🌙</span>
                    <span id="themeText">Dark</span>
                </button>

                <!-- Reconnect Button -->
                <button id="reconnectBtn" class="flex items-center gap-2 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed">
                    <span id="reconnectIcon">🔄</span>
                    <span>Reconnect</span>
                </button>

                <!-- Filters -->
                <div class="flex items-center gap-2">
                    <label for="levelFilter" class="text-sm text-gray-700 dark:text-gray-300">Level:</label>
                    <select id="levelFilter" class="bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-gray-100 px-3 py-1 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                        <option value="">All</option>
                        <option value="error">Error</option>
                        <option value="warn">Warn</option>
                        <option value="info">Info</option>
                        <option value="debug">Debug</option>
                    </select>
                </div>

                <div class="flex items-center gap-2">
                    <label for="operationFilter" class="text-sm text-gray-700 dark:text-gray-300">Operation:</label>
                    <select id="operationFilter" class="bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-gray-100 px-3 py-1 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                        <option value="">All</option>
                        <option value="tool">Tool</option>
                        <option value="api">API</option>
                        <option value="oauth">OAuth</option>
                        <option value="rate_limit">Rate Limit</option>
                    </select>
                </div>

                <div class="flex items-center gap-2">
                    <label for="searchFilter" class="text-sm text-gray-700 dark:text-gray-300">Search:</label>
                    <input type="text" id="searchFilter" placeholder="Filter logs..." class="bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-gray-100 px-3 py-1 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                </div>

                <button id="clearLogs" class="px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded-md text-sm transition-colors duration-200">
                    Clear
                </button>
            </div>

            <!-- Connection Status -->
            <div class="flex items-center gap-2 text-sm">
                <div class="status-indicator bg-green-500" id="connectionStatus"></div>
                <span id="connectionText">Connecting...</span>
            </div>
        </div>
    </div>

    <!-- Main Content -->
    <div class="h-[calc(100vh-100px)] flex flex-col">
        <div class="flex-1 bg-white dark:bg-gray-900 p-4 overflow-y-auto log-container" id="logContainer">
            <!-- Initial log entry -->
            <div class="log-entry bg-blue-100 dark:bg-blue-900/20 border-l-4 border-blue-500 p-3 mb-2 rounded-r-md">
                <div class="flex items-center gap-4 mb-2 text-sm">
                    <span class="bg-blue-500 text-white px-2 py-1 rounded text-xs font-bold uppercase min-w-[60px] text-center">INFO</span>
                    <span class="text-gray-600 dark:text-gray-400 text-xs">${currentTime}</span>
                </div>
                <div class="text-gray-900 dark:text-gray-100 mb-1">Log viewer initialized. Connecting to WebSocket...</div>
            </div>
        </div>
    </div>

    <!-- Auto-scroll indicator -->
    <div class="fixed bottom-5 right-5 bg-blue-500 text-white px-4 py-2 rounded-full text-sm pointer-events-none transition-opacity duration-300 hidden" id="autoScrollIndicator">
        Auto-scroll enabled
    </div>

    <script>
        class LogViewer {
            constructor() {
                this.ws = null;
                this.logs = [];
                this.autoScroll = true;
                this.isDarkMode = true;
                this.isConnecting = false;
                this.expandedEntries = new Set();
                this.allExpanded = false;
                this.reconnectCountdown = 0;
                this.countdownInterval = null;
                this.filters = {
                    level: '',
                    operation: '',
                    search: ''
                };

                this.initializeElements();
                this.setupEventListeners();
                this.initializeTheme();
                this.connect();
            }

            initializeElements() {
                this.logContainer = document.getElementById('logContainer');
                this.connectionStatus = document.getElementById('connectionStatus');
                this.connectionText = document.getElementById('connectionText');
                this.levelFilter = document.getElementById('levelFilter');
                this.operationFilter = document.getElementById('operationFilter');
                this.searchFilter = document.getElementById('searchFilter');
                this.clearButton = document.getElementById('clearLogs');
                this.autoScrollIndicator = document.getElementById('autoScrollIndicator');
                this.themeToggle = document.getElementById('themeToggle');
                this.themeIcon = document.getElementById('themeIcon');
                this.themeText = document.getElementById('themeText');
                this.reconnectBtn = document.getElementById('reconnectBtn');
                this.reconnectIcon = document.getElementById('reconnectIcon');
                this.expandAllBtn = document.getElementById('expandAllBtn');
                this.collapseAllBtn = document.getElementById('collapseAllBtn');
            }

            initializeTheme() {
                // Check for saved theme preference or default to light
                const savedTheme = localStorage.getItem('logViewerTheme');
                this.isDarkMode = savedTheme === null ? false : savedTheme === 'dark';
                this.updateTheme();
            }

            updateTheme() {
                const html = document.documentElement;
                if (this.isDarkMode) {
                    html.classList.add('dark');
                    this.themeIcon.textContent = '🌙';
                    this.themeText.textContent = 'Dark';
                } else {
                    html.classList.remove('dark');
                    this.themeIcon.textContent = '☀️';
                    this.themeText.textContent = 'Light';
                }
                localStorage.setItem('logViewerTheme', this.isDarkMode ? 'dark' : 'light');
            }

            toggleTheme() {
                this.isDarkMode = !this.isDarkMode;
                this.updateTheme();
            }

            setupEventListeners() {
                // Theme toggle
                this.themeToggle.addEventListener('click', () => {
                    this.toggleTheme();
                });

                // Reconnect button
                this.reconnectBtn.addEventListener('click', () => {
                    this.reconnect();
                });

                // Expand/Collapse buttons
                this.expandAllBtn.addEventListener('click', () => {
                    this.expandAll();
                });

                this.collapseAllBtn.addEventListener('click', () => {
                    this.collapseAll();
                });

                // Filter controls
                this.levelFilter.addEventListener('change', () => {
                    this.filters.level = this.levelFilter.value;
                    this.renderLogs();
                });

                this.operationFilter.addEventListener('change', () => {
                    this.filters.operation = this.operationFilter.value;
                    this.renderLogs();
                });

                this.searchFilter.addEventListener('input', () => {
                    this.filters.search = this.searchFilter.value.toLowerCase();
                    this.renderLogs();
                });

                this.clearButton.addEventListener('click', () => {
                    this.logs = [];
                    this.expandedEntries.clear();
                    this.renderLogs();
                });

                // Auto-scroll detection
                this.logContainer.addEventListener('scroll', () => {
                    const isAtBottom = this.logContainer.scrollTop + this.logContainer.clientHeight >= this.logContainer.scrollHeight - 10;
                    this.autoScroll = isAtBottom;

                    if (this.autoScroll) {
                        this.autoScrollIndicator.classList.add('hidden');
                    } else {
                        this.autoScrollIndicator.classList.remove('hidden');
                    }
                });

                // Log entry click handling
                this.logContainer.addEventListener('click', (event) => {
                    const logEntry = event.target.closest('.log-entry');
                    if (logEntry && !event.target.closest('.log-details')) {
                        const entryId = logEntry.dataset.entryId;
                        this.toggleEntry(entryId);
                    }
                });
            }

            reconnect() {
                if (this.isConnecting) return;

                this.clearCountdown();
                this.isConnecting = true;
                this.reconnectBtn.disabled = true;
                this.reconnectIcon.textContent = '⏳';

                // Close existing connection
                if (this.ws) {
                    this.ws.close();
                }

                this.addLogEntry({
                    level: 'info',
                    timestamp: new Date().toISOString(),
                    message: 'Manual reconnection initiated...',
                    operation: 'websocket'
                });

                // Connect after a brief delay
                setTimeout(() => {
                    this.connect();
                }, 500);
            }

            startReconnectCountdown(seconds) {
                this.reconnectCountdown = seconds;
                this.clearCountdown();

                // Update status to show countdown
                this.updateConnectionStatus();

                this.countdownInterval = setInterval(() => {
                    this.reconnectCountdown--;
                    this.updateConnectionStatus();

                    if (this.reconnectCountdown <= 0) {
                        this.clearCountdown();
                        if (!this.isConnecting && (!this.ws || this.ws.readyState === WebSocket.CLOSED || this.ws.readyState === WebSocket.CLOSING)) {
                            this.addLogEntry({
                                level: 'info',
                                timestamp: new Date().toISOString(),
                                message: 'Attempting automatic reconnection...',
                                operation: 'websocket'
                            });
                            this.connect();
                        }
                    }
                }, 1000);
            }

            clearCountdown() {
                if (this.countdownInterval) {
                    clearInterval(this.countdownInterval);
                    this.countdownInterval = null;
                }
                this.reconnectCountdown = 0;
            }

            updateConnectionStatus() {
                if (this.reconnectCountdown > 0) {
                    this.connectionStatus.className = 'status-indicator bg-yellow-500';
                    this.connectionText.textContent = 'Reconnecting in ' + this.reconnectCountdown + 's';
                } else if (this.ws && this.ws.readyState === WebSocket.OPEN) {
                    this.connectionStatus.className = 'status-indicator bg-green-500';
                    this.connectionText.textContent = 'Connected';
                } else {
                    this.connectionStatus.className = 'status-indicator bg-red-500';
                    this.connectionText.textContent = 'Disconnected';
                }
            }

            connect() {
                const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
                const wsUrl = \`\${protocol}//\${window.location.host}\`;

                this.ws = new WebSocket(wsUrl);

                this.ws.onopen = () => {
                    this.clearCountdown();
                    this.updateConnectionStatus();
                    this.isConnecting = false;
                    this.reconnectBtn.disabled = false;
                    this.reconnectIcon.textContent = '🔄';

                    this.addLogEntry({
                        level: 'info',
                        timestamp: new Date().toISOString(),
                        message: 'Connected to log stream',
                        operation: 'websocket'
                    });
                };

                this.ws.onmessage = (event) => {
                    try {
                        const data = JSON.parse(event.data);
                        this.handleMessage(data);
                    } catch (error) {
                        console.error('Failed to parse WebSocket message:', error);
                    }
                };

                this.ws.onclose = () => {
                    this.updateConnectionStatus();
                    this.isConnecting = false;
                    this.reconnectBtn.disabled = false;
                    this.reconnectIcon.textContent = '🔄';

                    this.addLogEntry({
                        level: 'warn',
                        timestamp: new Date().toISOString(),
                        message: 'Disconnected from log stream. Will attempt to reconnect in 10 seconds...',
                        operation: 'websocket'
                    });

                    // Start countdown and reconnect after 10 seconds
                    if (!this.isConnecting) {
                        this.addLogEntry({
                            level: 'info',
                            timestamp: new Date().toISOString(),
                            message: 'Starting automatic reconnection countdown...',
                            operation: 'websocket'
                        });
                        this.startReconnectCountdown(10);
                    }
                };

                this.ws.onerror = (error) => {
                    console.error('WebSocket error:', error);
                    this.isConnecting = false;
                    this.reconnectBtn.disabled = false;
                    this.reconnectIcon.textContent = '🔄';

                    this.addLogEntry({
                        level: 'error',
                        timestamp: new Date().toISOString(),
                        message: 'WebSocket connection error',
                        operation: 'websocket'
                    });
                };
            }


            handleMessage(data) {
                switch (data.type) {
                    case 'log':
                        this.addLogEntry(data.data);
                        break;
                    case 'history':
                        // Replace current logs with history
                        this.logs = data.data || [];
                        this.renderLogs();
                        break;
                    case 'pong':
                        // Handle ping/pong for connection health
                        break;
                    default:
                        console.warn('Unknown message type:', data.type);
                }
            }

            expandAll() {
                this.allExpanded = true;
                this.logs.forEach((log, index) => {
                    this.expandedEntries.add(index.toString());
                });
                this.renderLogs();
            }

            collapseAll() {
                this.allExpanded = false;
                this.expandedEntries.clear();
                this.renderLogs();
            }

            toggleEntry(entryId) {
                if (this.expandedEntries.has(entryId)) {
                    this.expandedEntries.delete(entryId);
                } else {
                    this.expandedEntries.add(entryId);
                }
                this.renderLogs();
            }

            addLogEntry(entry) {
                this.logs.push(entry);

                // Limit the number of logs to prevent memory issues
                if (this.logs.length > 1000) {
                    this.logs = this.logs.slice(-800); // Keep last 800 logs
                }

                this.renderLogs();
            }

            renderLogs() {
                const filteredLogsWithIndex = this.logs.map((log, originalIndex) => ({ log, originalIndex }))
                    .filter(({ log }) => {
                        // Level filter
                        if (this.filters.level && log.level !== this.filters.level) {
                            return false;
                        }

                        // Operation filter
                        if (this.filters.operation && log.operation !== this.filters.operation) {
                            return false;
                        }

                        // Search filter
                        if (this.filters.search) {
                            const searchText = \`\${log.message} \${log.tool || ''} \${JSON.stringify(log.meta || {})}\`.toLowerCase();
                            if (!searchText.includes(this.filters.search)) {
                                return false;
                            }
                        }

                        return true;
                    });

                const html = filteredLogsWithIndex.map(({ log, originalIndex }) => this.formatLogEntry(log, originalIndex)).join('');
                this.logContainer.innerHTML = html;

                if (this.autoScroll) {
                    this.logContainer.scrollTop = this.logContainer.scrollHeight;
                }
            }

            formatLogEntry(log, index) {
                const timestamp = new Date(log.timestamp).toLocaleTimeString();
                const operation = log.operation ? \`<span class="bg-green-100 dark:bg-green-900/50 text-green-800 dark:text-green-300 px-2 py-1 rounded text-xs">\${log.operation}</span>\` : '';
                const tool = log.tool ? \`<span class="text-orange-600 dark:text-orange-400 text-xs">\${log.tool}</span>\` : '';

                const entryId = index.toString();
                const isExpanded = this.expandedEntries.has(entryId);
                const hasDetails = log.meta && Object.keys(log.meta).length > 0;

                let levelColorClasses = '';
                let levelBgColor = '';
                let expandIcon = '';

                switch(log.level) {
                    case 'error':
                        levelColorClasses = 'bg-red-100 dark:bg-red-900/20 border-red-500';
                        levelBgColor = 'bg-red-500';
                        break;
                    case 'warn':
                        levelColorClasses = 'bg-orange-100 dark:bg-orange-900/20 border-orange-500';
                        levelBgColor = 'bg-orange-500';
                        break;
                    case 'info':
                        levelColorClasses = 'bg-blue-100 dark:bg-blue-900/20 border-blue-500';
                        levelBgColor = 'bg-blue-500';
                        break;
                    case 'debug':
                        levelColorClasses = 'bg-purple-100 dark:bg-purple-900/20 border-purple-500';
                        levelBgColor = 'bg-purple-500';
                        break;
                    default:
                        levelColorClasses = 'bg-gray-100 dark:bg-gray-900/20 border-gray-500';
                        levelBgColor = 'bg-gray-500';
                }

                if (hasDetails) {
                    expandIcon = isExpanded ?
                        \`<span class="text-gray-500 dark:text-gray-400 text-xs transform transition-transform duration-200 rotate-90">▶</span>\` :
                        \`<span class="text-gray-500 dark:text-gray-400 text-xs transform transition-transform duration-200">▶</span>\`;
                }

                const detailsContent = hasDetails && isExpanded ?
                    \`<div class="log-details bg-gray-200 dark:bg-gray-800/50 text-gray-600 dark:text-gray-400 text-xs p-3 rounded mt-3 overflow-x-auto transition-all duration-300 ease-in-out">
                        <div class="font-semibold text-gray-700 dark:text-gray-300 mb-2">Details:</div>
                        <pre class="whitespace-pre-wrap text-xs">\${JSON.stringify(log.meta, null, 2)}</pre>
                    </div>\` : '';

                const cursorStyle = hasDetails ? 'cursor-pointer hover:bg-opacity-80' : '';

                return \`
                    <div class="log-entry \${levelColorClasses} border-l-4 p-3 mb-2 rounded-r-md transition-all duration-200 \${cursorStyle}" data-entry-id="\${entryId}">
                        <div class="flex items-center gap-4 mb-2 text-sm flex-wrap">
                            <div class="flex items-center gap-2">
                                <span class="\${levelBgColor} text-white px-2 py-1 rounded text-xs font-bold uppercase min-w-[60px] text-center">\${log.level.toUpperCase()}</span>
                                \${expandIcon}
                            </div>
                            <span class="text-gray-600 dark:text-gray-400 text-xs">\${timestamp}</span>
                            \${operation}
                            \${tool}
                        </div>
                        <div class="text-gray-900 dark:text-gray-100 mb-1">\${this.escapeHtml(log.message)}</div>
                        \${detailsContent}
                    </div>
                \`;
            }

            escapeHtml(text) {
                const div = document.createElement('div');
                div.textContent = text;
                return div.innerHTML;
            }
        }

        // Initialize the log viewer
        new LogViewer();
    </script>
</body>
</html>`;
  }
}

/**
 * Create and configure a web log viewer service instance.
 *
 * Factory function for creating a new WebLogViewerService with the provided
 * configuration and optional transport manager. This is the recommended way
 * to create log viewer instances for consistency and testing.
 *
 * @param config - Log viewer service configuration
 * @param transportManager - Optional transport manager for log access
 * @returns Configured log viewer service instance
 * @example
 * ```typescript
 * const config = {
 *   enabled: true,
 *   maxLogs: 1000,
 *   enableWebSocket: true,
 *   security: { sanitizeLogs: true }
 * };
 * const logViewer = createWebLogViewerService(config, transportManager);
 * ```
 */
export function createWebLogViewerService(
  config: LogViewerServiceConfig,
  transportManager?: LogTransportManager
): WebLogViewerService {
  return new WebLogViewerService(config, transportManager);
}

// Legacy interface for backward compatibility
interface LegacyWebLogViewerConfig {
  port?: number;
  enabled?: boolean;
  basePath?: string;
}

/**
 * Legacy WebLogViewer class for backward compatibility.
 *
 * This class extends WebLogViewerService to maintain compatibility with
 * existing code that uses the old WebLogViewer interface. New code should
 * use WebLogViewerService directly.
 *
 * @deprecated Use WebLogViewerService instead
 */
export class WebLogViewer extends WebLogViewerService {
  constructor(config: LegacyWebLogViewerConfig, transportManager?: LogTransportManager) {
    const serviceConfig: LogViewerServiceConfig = {
      enabled: config.enabled !== false,
      transportManager,
      maxLogs: 1000,
      enableWebSocket: true,
      paths: {
        viewer: '/',
        api: '/api',
      },
      security: {
        sanitizeLogs: true,
      },
    };
    super(serviceConfig, transportManager);
  }
}

/**
 * Create a legacy WebLogViewer instance.
 *
 * Factory function for backward compatibility. New code should use
 * createWebLogViewerService instead.
 *
 * @param config - Legacy configuration object
 * @param transportManager - Optional transport manager
 * @returns WebLogViewer instance
 * @deprecated Use createWebLogViewerService instead
 */
export function createWebLogViewer(
  config: LegacyWebLogViewerConfig,
  transportManager?: LogTransportManager
): WebLogViewer {
  return new WebLogViewer(config, transportManager);
}
/**
 * @fileoverview Web-based log viewer for the Bitbucket MCP server.
 *
 * This module provides a real-time web interface for monitoring server logs.
 * It creates an Express server that serves a web interface and WebSocket
 * endpoint for live log streaming. The viewer is designed to be secure,
 * performance-oriented, and easy to use.
 *
 * Features:
 * - Real-time log streaming via WebSocket
 * - Filterable log entries by level, operation, tool
 * - Search functionality
 * - Auto-scrolling and manual control
 * - Responsive design for desktop and mobile
 * - Security measures to prevent sensitive data exposure
 *
 * @author Bitbucket MCP Team
 * @version 1.0.0
 */

import express from 'express';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import type { LogTransportManager } from './log-transport.js';
import { getLogger } from './logger.js';

export interface WebLogViewerConfig {
  /** Port for the web server */
  port: number;
  /** Whether the log viewer is enabled */
  enabled: boolean;
  /** Base path for the web interface */
  basePath?: string;
}

/**
 * Web-based log viewer with real-time streaming capability.
 */
export class WebLogViewer {
  private app: express.Application;
  private server?: any;
  private wss?: WebSocketServer;
  private config: WebLogViewerConfig;
  private transportManager?: LogTransportManager;
  private logger = getLogger();

  constructor(config: WebLogViewerConfig, transportManager?: LogTransportManager) {
    this.config = config;
    this.transportManager = transportManager;
    this.app = express();
    this.setupMiddleware();
    this.setupRoutes();
  }

  /**
   * Setup Express middleware.
   */
  private setupMiddleware(): void {
    // Security headers
    this.app.use((req, res, next) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader('X-XSS-Protection', '1; mode=block');
      res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
      next();
    });

    // Parse JSON bodies
    this.app.use(express.json({ limit: '1mb' }));

    // Serve static files (we'll embed the HTML in this file for simplicity)
    this.app.use(express.static('public'));
  }

  /**
   * Setup Express routes.
   */
  private setupRoutes(): void {
    const basePath = this.config.basePath || '';

    // Health check endpoint
    this.app.get(`${basePath}/health`, (req, res) => {
      res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        service: 'bitbucket-mcp-log-viewer',
      });
    });

    // Main log viewer interface
    this.app.get(`${basePath}/`, (req, res) => {
      res.setHeader('Content-Type', 'text/html');
      res.send(this.getLogViewerHTML());
    });

    // API endpoint to get recent logs
    this.app.get(`${basePath}/api/logs`, (req, res) => {
      try {
        const memoryTransport = this.transportManager?.getMemoryTransport();
        const logs = memoryTransport?.getRecentEntries(100) || [];
        
        res.json({
          success: true,
          logs: logs.map(log => this.sanitizeLogEntry(log)),
          total: logs.length,
        });
      } catch (error) {
        this.logger.error('Error fetching logs', error);
        res.status(500).json({
          success: false,
          error: 'Failed to fetch logs',
        });
      }
    });

    // API endpoint to get transport status
    this.app.get(`${basePath}/api/status`, (req, res) => {
      try {
        const status = this.transportManager?.getStatus() || {};
        res.json({
          success: true,
          transports: status,
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        this.logger.error('Error fetching status', error);
        res.status(500).json({
          success: false,
          error: 'Failed to fetch status',
        });
      }
    });

    // Error handler
    this.app.use((error: any, req: any, res: any, next: any) => {
      this.logger.error('Express error', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error',
      });
    });
  }

  /**
   * Setup WebSocket server for real-time log streaming.
   */
  private setupWebSocket(): void {
    if (!this.server) return;

    this.wss = new WebSocketServer({ server: this.server });

    this.wss.on('connection', (ws, req) => {
      this.logger.debug('WebSocket client connected', {
        remoteAddress: req.socket.remoteAddress,
        userAgent: req.headers['user-agent'],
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
        this.logger.debug('WebSocket client disconnected');
      });

      ws.on('error', (error) => {
        this.logger.warn('WebSocket client error', { error });
      });
    });
  }

  /**
   * Handle WebSocket messages from clients.
   */
  private handleWebSocketMessage(ws: any, message: any): void {
    switch (message.type) {
      case 'ping':
        ws.send(JSON.stringify({ type: 'pong', timestamp: Date.now() }));
        break;
      case 'get_history':
        const memoryTransport = this.transportManager?.getMemoryTransport();
        if (memoryTransport) {
          const count = Math.min(message.count || 100, 1000); // Limit to prevent abuse
          const logs = memoryTransport.getRecentEntries(count);
          ws.send(JSON.stringify({
            type: 'history',
            data: logs.map(log => this.sanitizeLogEntry(log)),
          }));
        }
        break;
      default:
        this.logger.warn('Unknown WebSocket message type', { type: message.type });
    }
  }

  /**
   * Sanitize log entry to remove sensitive information before sending to client.
   */
  private sanitizeLogEntry(entry: any): any {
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
   */
  private isSensitiveValue(key: string, value: string): boolean {
    const sensitivePatterns = [
      /token/i,
      /secret/i,
      /password/i,
      /key/i,
      /auth/i,
    ];
    
    // Check if key name suggests sensitive data
    if (sensitivePatterns.some(pattern => pattern.test(key))) {
      return true;
    }
    
    // Check if value looks like a token/secret (base64, hex, etc.)
    if (value.length > 20 && /^[A-Za-z0-9+/=]+$/.test(value)) {
      return true;
    }
    
    return false;
  }

  /**
   * Start the web log viewer server.
   */
  async start(): Promise<void> {
    if (!this.config.enabled) {
      this.logger.info('Web log viewer is disabled');
      return;
    }

    return new Promise((resolve, reject) => {
      try {
        this.server = createServer(this.app);
        
        this.server.listen(this.config.port, () => {
          this.logger.info(`Web log viewer started`, {
            port: this.config.port,
            url: `http://localhost:${this.config.port}`,
          });
          
          // Setup WebSocket after server starts
          this.setupWebSocket();
          
          resolve();
        });
        
        this.server.on('error', (error: any) => {
          if (error.code === 'EADDRINUSE') {
            this.logger.error(`Port ${this.config.port} is already in use`);
          } else {
            this.logger.error('Web log viewer server error', error);
          }
          reject(error);
        });
      } catch (error) {
        this.logger.error('Failed to start web log viewer', error);
        reject(error);
      }
    });
  }

  /**
   * Stop the web log viewer server.
   */
  async stop(): Promise<void> {
    return new Promise((resolve) => {
      if (this.wss) {
        this.wss.close(() => {
          this.logger.debug('WebSocket server closed');
        });
      }
      
      if (this.server) {
        this.server.close(() => {
          this.logger.info('Web log viewer stopped');
          resolve();
        });
      } else {
        resolve();
      }
    });
  }

  /**
   * Get the server instance for testing.
   */
  getServer(): any {
    return this.server;
  }

  /**
   * Get the WebSocket server instance.
   */
  getWebSocketServer(): WebSocketServer | undefined {
    return this.wss;
  }

  /**
   * Generate the HTML for the log viewer interface.
   */
  private getLogViewerHTML(): string {
    const currentTime = new Date().toISOString();
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Bitbucket MCP Server - Log Viewer</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }

        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background-color: #1a1a1a;
            color: #e0e0e0;
            height: 100vh;
            overflow: hidden;
        }

        .header {
            background: #2d2d2d;
            padding: 1rem;
            border-bottom: 1px solid #404040;
            display: flex;
            justify-content: space-between;
            align-items: center;
            flex-wrap: wrap;
            gap: 1rem;
        }

        .header h1 {
            color: #4a9eff;
            font-size: 1.5rem;
            font-weight: 600;
        }

        .controls {
            display: flex;
            gap: 1rem;
            align-items: center;
            flex-wrap: wrap;
        }

        .control-group {
            display: flex;
            align-items: center;
            gap: 0.5rem;
        }

        .control-group label {
            font-size: 0.9rem;
            color: #b0b0b0;
        }

        select, input {
            background: #3a3a3a;
            border: 1px solid #555;
            color: #e0e0e0;
            padding: 0.4rem 0.8rem;
            border-radius: 4px;
            font-size: 0.9rem;
        }

        select:focus, input:focus {
            outline: none;
            border-color: #4a9eff;
        }

        .status {
            display: flex;
            align-items: center;
            gap: 0.5rem;
            font-size: 0.9rem;
        }

        .status-dot {
            width: 8px;
            height: 8px;
            border-radius: 50%;
            background: #4caf50;
        }

        .status-dot.disconnected {
            background: #f44336;
        }

        .main-content {
            height: calc(100vh - 80px);
            display: flex;
            flex-direction: column;
        }

        .log-container {
            flex: 1;
            background: #1e1e1e;
            padding: 1rem;
            overflow-y: auto;
            font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
            line-height: 1.4;
        }

        .log-entry {
            padding: 0.5rem;
            margin-bottom: 0.25rem;
            border-radius: 4px;
            border-left: 3px solid transparent;
            background: rgba(255, 255, 255, 0.02);
        }

        .log-entry.error {
            border-left-color: #f44336;
            background: rgba(244, 67, 54, 0.1);
        }

        .log-entry.warn {
            border-left-color: #ff9800;
            background: rgba(255, 152, 0, 0.1);
        }

        .log-entry.info {
            border-left-color: #4a9eff;
            background: rgba(74, 158, 255, 0.1);
        }

        .log-entry.debug {
            border-left-color: #9c27b0;
            background: rgba(156, 39, 176, 0.1);
        }

        .log-header {
            display: flex;
            align-items: center;
            gap: 1rem;
            margin-bottom: 0.25rem;
            font-size: 0.9rem;
        }

        .log-level {
            padding: 0.2rem 0.5rem;
            border-radius: 3px;
            font-weight: bold;
            text-transform: uppercase;
            font-size: 0.8rem;
            min-width: 60px;
            text-align: center;
        }

        .log-level.error {
            background: #f44336;
            color: white;
        }

        .log-level.warn {
            background: #ff9800;
            color: white;
        }

        .log-level.info {
            background: #4a9eff;
            color: white;
        }

        .log-level.debug {
            background: #9c27b0;
            color: white;
        }

        .log-timestamp {
            color: #888;
            font-size: 0.8rem;
        }

        .log-operation {
            color: #4caf50;
            font-size: 0.8rem;
            background: rgba(76, 175, 80, 0.2);
            padding: 0.1rem 0.4rem;
            border-radius: 3px;
        }

        .log-tool {
            color: #ff9800;
            font-size: 0.8rem;
        }

        .log-message {
            color: #e0e0e0;
            margin-bottom: 0.25rem;
        }

        .log-meta {
            color: #999;
            font-size: 0.8rem;
            background: rgba(255, 255, 255, 0.02);
            padding: 0.25rem;
            border-radius: 3px;
            margin-top: 0.25rem;
            overflow-x: auto;
        }

        .log-meta pre {
            margin: 0;
            white-space: pre-wrap;
        }

        .auto-scroll-indicator {
            position: fixed;
            bottom: 20px;
            right: 20px;
            background: #4a9eff;
            color: white;
            padding: 0.5rem 1rem;
            border-radius: 20px;
            font-size: 0.9rem;
            pointer-events: none;
            transition: opacity 0.3s;
        }

        .hidden {
            display: none;
        }

        .fade-out {
            opacity: 0;
        }

        @media (max-width: 768px) {
            .header {
                flex-direction: column;
                align-items: stretch;
            }

            .controls {
                justify-content: center;
            }

            .main-content {
                height: calc(100vh - 120px);
            }
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>🔍 Bitbucket MCP Server Logs</h1>
        <div class="controls">
            <div class="control-group">
                <label for="levelFilter">Level:</label>
                <select id="levelFilter">
                    <option value="">All</option>
                    <option value="error">Error</option>
                    <option value="warn">Warn</option>
                    <option value="info">Info</option>
                    <option value="debug">Debug</option>
                </select>
            </div>
            <div class="control-group">
                <label for="operationFilter">Operation:</label>
                <select id="operationFilter">
                    <option value="">All</option>
                    <option value="tool">Tool</option>
                    <option value="api">API</option>
                    <option value="oauth">OAuth</option>
                    <option value="rate_limit">Rate Limit</option>
                </select>
            </div>
            <div class="control-group">
                <label for="searchFilter">Search:</label>
                <input type="text" id="searchFilter" placeholder="Filter logs...">
            </div>
            <div class="control-group">
                <button id="clearLogs" style="background: #f44336; border: none; color: white; padding: 0.4rem 0.8rem; border-radius: 4px; cursor: pointer;">Clear</button>
            </div>
        </div>
        <div class="status">
            <div class="status-dot" id="connectionStatus"></div>
            <span id="connectionText">Connecting...</span>
        </div>
    </div>

    <div class="main-content">
        <div class="log-container" id="logContainer">
            <div class="log-entry info">
                <div class="log-header">
                    <span class="log-level info">INFO</span>
                    <span class="log-timestamp">${currentTime}</span>
                </div>
                <div class="log-message">Log viewer initialized. Connecting to WebSocket...</div>
            </div>
        </div>
    </div>

    <div class="auto-scroll-indicator hidden" id="autoScrollIndicator">
        Auto-scroll enabled
    </div>

    <script>
        class LogViewer {
            constructor() {
                this.ws = null;
                this.logs = [];
                this.autoScroll = true;
                this.filters = {
                    level: '',
                    operation: '',
                    search: ''
                };
                
                this.initializeElements();
                this.setupEventListeners();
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
            }

            setupEventListeners() {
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
            }

            connect() {
                const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
                const wsUrl = \`\${protocol}//\${window.location.host}\`;
                
                this.ws = new WebSocket(wsUrl);
                
                this.ws.onopen = () => {
                    this.setConnectionStatus(true);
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
                    this.setConnectionStatus(false);
                    this.addLogEntry({
                        level: 'warn',
                        timestamp: new Date().toISOString(),
                        message: 'Disconnected from log stream. Attempting to reconnect...',
                        operation: 'websocket'
                    });
                    
                    // Attempt to reconnect after 3 seconds
                    setTimeout(() => this.connect(), 3000);
                };
                
                this.ws.onerror = (error) => {
                    console.error('WebSocket error:', error);
                    this.addLogEntry({
                        level: 'error',
                        timestamp: new Date().toISOString(),
                        message: 'WebSocket connection error',
                        operation: 'websocket'
                    });
                };
            }

            setConnectionStatus(connected) {
                if (connected) {
                    this.connectionStatus.classList.remove('disconnected');
                    this.connectionText.textContent = 'Connected';
                } else {
                    this.connectionStatus.classList.add('disconnected');
                    this.connectionText.textContent = 'Disconnected';
                }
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

            addLogEntry(entry) {
                this.logs.push(entry);
                
                // Limit the number of logs to prevent memory issues
                if (this.logs.length > 1000) {
                    this.logs = this.logs.slice(-800); // Keep last 800 logs
                }
                
                this.renderLogs();
            }

            renderLogs() {
                const filteredLogs = this.logs.filter(log => {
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

                const html = filteredLogs.map(log => this.formatLogEntry(log)).join('');
                this.logContainer.innerHTML = html;
                
                if (this.autoScroll) {
                    this.logContainer.scrollTop = this.logContainer.scrollHeight;
                }
            }

            formatLogEntry(log) {
                const timestamp = new Date(log.timestamp).toLocaleTimeString();
                const operation = log.operation ? \`<span class="log-operation">\${log.operation}</span>\` : '';
                const tool = log.tool ? \`<span class="log-tool">\${log.tool}</span>\` : '';
                const meta = log.meta && Object.keys(log.meta).length > 0 ? 
                    \`<div class="log-meta"><pre>\${JSON.stringify(log.meta, null, 2)}</pre></div>\` : '';
                
                return \`
                    <div class="log-entry \${log.level}">
                        <div class="log-header">
                            <span class="log-level \${log.level}">\${log.level.toUpperCase()}</span>
                            <span class="log-timestamp">\${timestamp}</span>
                            \${operation}
                            \${tool}
                        </div>
                        <div class="log-message">\${this.escapeHtml(log.message)}</div>
                        \${meta}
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
 * Create and configure a web log viewer instance.
 */
export function createWebLogViewer(
  config: WebLogViewerConfig,
  transportManager?: LogTransportManager
): WebLogViewer {
  return new WebLogViewer(config, transportManager);
}
/**
 * @fileoverview Unified web server for the Bitbucket MCP server.
 *
 * This module provides a consolidated Express server that handles multiple
 * web-based features including OAuth callbacks, log viewer interface, and
 * health checks. By unifying these services, we avoid port conflicts and
 * simplify the server architecture.
 *
 * Features:
 * - OAuth 2.0 callback endpoint handling
 * - Real-time log viewer with WebSocket support
 * - Health and status endpoints
 * - Configurable base paths and routing
 * - Graceful shutdown handling
 *
 * @author Bitbucket MCP Team
 * @version 1.0.0
 */

import express from 'express';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import type { LogTransportManager } from './log-transport.js';
import { getLogger } from './logger.js';

export interface WebServerConfig {
  /** Port for the web server */
  port: number;
  /** Whether the server is enabled */
  enabled: boolean;
  /** Whether OAuth callback handling is enabled */
  enableOAuthCallback: boolean;
  /** Whether log viewer is enabled */
  enableLogViewer: boolean;
  /** Base path for the web interface */
  basePath?: string;
}

export interface OAuthCallbackHandler {
  (code: string, state: string, error?: string): Promise<void>;
}

/**
 * Unified web server for OAuth callbacks and log viewer.
 *
 * This server consolidates all HTTP endpoints to avoid port conflicts and
 * provide a single point of web-based interaction with the MCP server.
 */
export class WebServer {
  private app: express.Application;
  private server?: any;
  private wss?: WebSocketServer;
  private config: WebServerConfig;
  private transportManager?: LogTransportManager;
  private logger = getLogger();
  private oauthCallbackHandler?: OAuthCallbackHandler;

  constructor(config: WebServerConfig, transportManager?: LogTransportManager) {
    this.config = config;
    this.transportManager = transportManager;
    this.app = express();
    this.setupRoutes();
  }

  /**
   * Set the OAuth callback handler function.
   */
  setOAuthCallbackHandler(handler: OAuthCallbackHandler): void {
    this.oauthCallbackHandler = handler;
  }

  /**
   * Start the web server.
   */
  async start(): Promise<void> {
    if (!this.config.enabled) {
      this.logger.info('Web server disabled, skipping startup');
      return;
    }

    try {
      // Create HTTP server
      this.server = createServer(this.app);

      // Setup WebSocket server if log viewer is enabled
      if (this.config.enableLogViewer && this.transportManager) {
        this.setupWebSocket();
      }

      // Start listening
      await new Promise<void>((resolve, reject) => {
        this.server!.listen(this.config.port, (error: any) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });
      });

      this.logger.info('Web server started', {
        port: this.config.port,
        oauthCallback: this.config.enableOAuthCallback,
        logViewer: this.config.enableLogViewer,
        operation: 'web_server_start',
      });

    } catch (error) {
      this.logger.error('Failed to start web server', error, {
        port: this.config.port,
        operation: 'web_server_start_error',
      });
      throw error;
    }
  }

  /**
   * Stop the web server gracefully.
   */
  async stop(): Promise<void> {
    if (!this.server) {
      return;
    }

    try {
      // Close WebSocket server
      if (this.wss) {
        this.wss.close();
      }

      // Close HTTP server
      await new Promise<void>((resolve, reject) => {
        this.server!.close((error: any) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });
      });

      this.logger.info('Web server stopped gracefully', {
        operation: 'web_server_stop',
      });

    } catch (error) {
      this.logger.error('Error stopping web server', error, {
        operation: 'web_server_stop_error',
      });
      throw error;
    }
  }

  /**
   * Get the callback URL for OAuth.
   */
  getOAuthCallbackUrl(): string {
    const basePath = this.config.basePath || '';
    return `http://localhost:${this.config.port}${basePath}/callback`;
  }

  /**
   * Get the log viewer URL.
   */
  getLogViewerUrl(): string {
    const basePath = this.config.basePath || '';
    return `http://localhost:${this.config.port}${basePath}/`;
  }

  /**
   * Setup Express routes for all endpoints.
   */
  private setupRoutes(): void {
    const basePath = this.config.basePath || '';

    // Middleware
    this.app.use(express.json());
    this.app.use(express.urlencoded({ extended: true }));

    // Health check endpoint
    this.app.get(`${basePath}/health`, (req, res) => {
      res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        services: {
          oauthCallback: this.config.enableOAuthCallback,
          logViewer: this.config.enableLogViewer,
        },
      });
    });

    // OAuth callback endpoint
    if (this.config.enableOAuthCallback) {
      this.app.get(`${basePath}/callback`, async (req, res) => {
        try {
          const { code, state, error } = req.query;

          if (error) {
            this.logger.warn('OAuth callback received error', {
              error: error as string,
              operation: 'oauth_callback_error',
            });

            res.status(400).send(`
              <html>
                <head><title>OAuth Error</title></head>
                <body>
                  <h1>OAuth Authorization Error</h1>
                  <p>Error: ${error}</p>
                  <p>Please try the authorization process again.</p>
                </body>
              </html>
            `);
            return;
          }

          if (!code) {
            res.status(400).send(`
              <html>
                <head><title>OAuth Error</title></head>
                <body>
                  <h1>OAuth Error</h1>
                  <p>No authorization code received.</p>
                  <p>Please try the authorization process again.</p>
                </body>
              </html>
            `);
            return;
          }

          this.logger.info('OAuth callback received', {
            hasCode: !!code,
            state: state as string,
            operation: 'oauth_callback',
          });

          // Call the OAuth callback handler if available
          if (this.oauthCallbackHandler) {
            await this.oauthCallbackHandler(code as string, state as string);
          }

          res.send(`
            <html>
              <head><title>OAuth Success</title></head>
              <body>
                <h1>Authorization Successful</h1>
                <p>You have successfully authorized the Bitbucket MCP server.</p>
                <p>You can now close this window and use the server.</p>
                <script>
                  setTimeout(() => window.close(), 3000);
                </script>
              </body>
            </html>
          `);

        } catch (error) {
          this.logger.error('OAuth callback handling failed', error, {
            operation: 'oauth_callback_error',
          });

          res.status(500).send(`
            <html>
              <head><title>OAuth Error</title></head>
              <body>
                <h1>OAuth Processing Error</h1>
                <p>An error occurred while processing your authorization.</p>
                <p>Please check the server logs and try again.</p>
              </body>
            </html>
          `);
        }
      });
    }

    // Log viewer endpoints
    if (this.config.enableLogViewer) {
      this.setupLogViewerRoutes(basePath);
    }

    // Catch-all for undefined routes
    this.app.use((req, res) => {
      res.status(404).json({
        error: 'Not Found',
        message: 'The requested endpoint was not found',
        availableEndpoints: {
          health: `${basePath}/health`,
          ...(this.config.enableOAuthCallback && { callback: `${basePath}/callback` }),
          ...(this.config.enableLogViewer && {
            logViewer: `${basePath}/`,
            logsApi: `${basePath}/api/logs`,
            statusApi: `${basePath}/api/status`,
          }),
        },
      });
    });
  }

  /**
   * Setup log viewer specific routes.
   */
  private setupLogViewerRoutes(basePath: string): void {
    // Main log viewer interface
    this.app.get(`${basePath}/`, (req, res) => {
      res.send(this.getLogViewerHtml());
    });

    // API endpoint for log data
    this.app.get(`${basePath}/api/logs`, (req, res) => {
      if (!this.transportManager) {
        res.status(503).json({ error: 'Log transport not available' });
        return;
      }

      const memoryTransport = this.transportManager.getMemoryTransport();
      if (!memoryTransport) {
        res.status(503).json({ error: 'Memory transport not available' });
        return;
      }

      const logs = memoryTransport.getRecentEntries();
      res.json({ logs, total: logs.length });
    });

    // API endpoint for server status
    this.app.get(`${basePath}/api/status`, (req, res) => {
      const memoryTransport = this.transportManager?.getMemoryTransport();
      res.json({
        status: 'running',
        timestamp: new Date().toISOString(),
        logTransport: !!this.transportManager,
        totalLogs: memoryTransport?.getRecentEntries().length || 0,
      });
    });
  }

  /**
   * Setup WebSocket server for real-time log streaming.
   */
  private setupWebSocket(): void {
    this.wss = new WebSocketServer({ server: this.server });

    this.wss.on('connection', (ws, req) => {
      this.logger.debug('WebSocket client connected', {
        clientIP: req.socket.remoteAddress,
        operation: 'websocket_connect',
      });

      // Send existing logs to new client
      if (this.transportManager) {
        const memoryTransport = this.transportManager.getMemoryTransport();
        if (memoryTransport) {
          const logs = memoryTransport.getRecentEntries();
          ws.send(JSON.stringify({ type: 'initial', logs }));
        }

        // Add this client to the WebSocket transport for real-time updates
        const webSocketTransport = this.transportManager.getWebSocketTransport();
        if (webSocketTransport) {
          webSocketTransport.addClient(ws);
        }
      }

      // Setup message handler
      ws.on('message', (data) => {
        try {
          const message = JSON.parse(data.toString());
          if (message.type === 'ping') {
            ws.send(JSON.stringify({ type: 'pong' }));
          }
        } catch (error) {
          this.logger.debug('Invalid WebSocket message received', {
            error: error instanceof Error ? error.message : 'Unknown error',
          });
        }
      });

      ws.on('close', () => {
        this.logger.debug('WebSocket client disconnected', {
          operation: 'websocket_disconnect',
        });
      });
    });
  }

  /**
   * Generate HTML for the log viewer interface.
   */
  private getLogViewerHtml(): string {
    const basePath = this.config.basePath || '';

    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Bitbucket MCP Server - Log Viewer</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background: #1e1e1e; color: #ffffff; height: 100vh; display: flex; flex-direction: column;
        }
        .header {
            background: #2d2d30; padding: 1rem; border-bottom: 1px solid #3e3e42;
            display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem;
        }
        .title { font-size: 1.2rem; font-weight: 600; }
        .controls { display: flex; gap: 0.5rem; flex-wrap: wrap; align-items: center; }
        .control-group { display: flex; align-items: center; gap: 0.25rem; }
        select, input, button {
            padding: 0.5rem; border: 1px solid #3e3e42; background: #252526; color: #ffffff;
            border-radius: 4px; font-size: 0.9rem;
        }
        button { cursor: pointer; background: #0e639c; border-color: #0e639c; }
        button:hover { background: #1177bb; }
        button:active { background: #0d5a94; }
        .log-container {
            flex: 1; overflow-y: auto; font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
            font-size: 0.85rem; line-height: 1.4; padding: 0.5rem;
        }
        .log-entry {
            padding: 0.25rem 0; border-bottom: 1px solid #2d2d30; white-space: pre-wrap;
            word-break: break-word; display: flex; flex-wrap: wrap; gap: 0.5rem;
        }
        .log-entry:hover { background-color: #2d2d30; }
        .timestamp { color: #808080; font-weight: 500; min-width: 140px; }
        .level { font-weight: 600; min-width: 60px; text-transform: uppercase; }
        .level-error { color: #f48771; }
        .level-warn { color: #dcdcaa; }
        .level-info { color: #9cdcfe; }
        .level-debug { color: #ce9178; }
        .message { flex: 1; min-width: 200px; }
        .meta { color: #808080; font-size: 0.8rem; opacity: 0.8; }
        .status {
            background: #2d2d30; padding: 0.5rem; border-top: 1px solid #3e3e42;
            font-size: 0.8rem; color: #808080; display: flex; justify-content: between; gap: 1rem;
        }
        .connection-status { display: flex; align-items: center; gap: 0.5rem; }
        .status-indicator {
            width: 8px; height: 8px; border-radius: 50%;
            background: #f48771; transition: background-color 0.3s;
        }
        .status-indicator.connected { background: #4ec9b0; }
        @media (max-width: 768px) {
            .header { flex-direction: column; align-items: stretch; }
            .controls { justify-content: center; }
            .timestamp { min-width: 120px; font-size: 0.8rem; }
        }
    </style>
</head>
<body>
    <div class="header">
        <div class="title">🔧 Bitbucket MCP Server - Live Logs</div>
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
                <label for="searchInput">Search:</label>
                <input type="text" id="searchInput" placeholder="Search logs...">
            </div>
            <button id="clearBtn">Clear</button>
            <button id="scrollBtn">Auto-scroll: ON</button>
        </div>
    </div>
    <div class="log-container" id="logContainer"></div>
    <div class="status">
        <div class="connection-status">
            <div class="status-indicator" id="statusIndicator"></div>
            <span id="connectionStatus">Connecting...</span>
        </div>
        <div>Total logs: <span id="logCount">0</span></div>
    </div>

    <script>
        class LogViewer {
            constructor() {
                this.ws = null;
                this.logs = [];
                this.filteredLogs = [];
                this.autoScroll = true;
                this.reconnectAttempts = 0;
                this.maxReconnectAttempts = 5;

                this.initializeElements();
                this.setupEventListeners();
                this.connect();
            }

            initializeElements() {
                this.logContainer = document.getElementById('logContainer');
                this.statusIndicator = document.getElementById('statusIndicator');
                this.connectionStatus = document.getElementById('connectionStatus');
                this.logCount = document.getElementById('logCount');
                this.levelFilter = document.getElementById('levelFilter');
                this.operationFilter = document.getElementById('operationFilter');
                this.searchInput = document.getElementById('searchInput');
                this.clearBtn = document.getElementById('clearBtn');
                this.scrollBtn = document.getElementById('scrollBtn');
            }

            setupEventListeners() {
                this.levelFilter.addEventListener('change', () => this.applyFilters());
                this.operationFilter.addEventListener('change', () => this.applyFilters());
                this.searchInput.addEventListener('input', () => this.applyFilters());
                this.clearBtn.addEventListener('click', () => this.clearLogs());
                this.scrollBtn.addEventListener('click', () => this.toggleAutoScroll());

                this.logContainer.addEventListener('scroll', () => {
                    const isAtBottom = this.logContainer.scrollTop + this.logContainer.clientHeight >=
                                     this.logContainer.scrollHeight - 5;
                    if (!isAtBottom && this.autoScroll) {
                        this.setAutoScroll(false);
                    }
                });
            }

            connect() {
                const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
                const wsUrl = \`\${protocol}//\${window.location.host}${basePath}\`;

                try {
                    this.ws = new WebSocket(wsUrl);

                    this.ws.onopen = () => {
                        this.updateConnectionStatus(true);
                        this.reconnectAttempts = 0;
                    };

                    this.ws.onmessage = (event) => {
                        const data = JSON.parse(event.data);
                        if (data.type === 'initial' && data.logs) {
                            this.logs = data.logs;
                            this.applyFilters();
                        } else if (data.type === 'log' && data.data) {
                            // Handle format from WebSocketTransport: { type: 'log', data: logEntry }
                            this.addLog(data.data);
                        } else if (data.type === 'newLog' && data.log) {
                            // Handle fallback format: { type: 'newLog', log: logEntry }
                            this.addLog(data.log);
                        }
                    };

                    this.ws.onclose = () => {
                        this.updateConnectionStatus(false);
                        this.scheduleReconnect();
                    };

                    this.ws.onerror = (error) => {
                        console.error('WebSocket error:', error);
                        this.updateConnectionStatus(false);
                    };

                } catch (error) {
                    console.error('Failed to create WebSocket:', error);
                    this.updateConnectionStatus(false);
                    this.scheduleReconnect();
                }
            }

            scheduleReconnect() {
                if (this.reconnectAttempts < this.maxReconnectAttempts) {
                    this.reconnectAttempts++;
                    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);
                    setTimeout(() => this.connect(), delay);
                }
            }

            updateConnectionStatus(connected) {
                this.statusIndicator.classList.toggle('connected', connected);
                this.connectionStatus.textContent = connected ? 'Connected' : 'Disconnected';
            }

            addLog(log) {
                this.logs.push(log);
                if (this.logs.length > 10000) {
                    this.logs = this.logs.slice(-5000);
                }
                this.applyFilters();
            }

            applyFilters() {
                const levelFilter = this.levelFilter.value.toLowerCase();
                const operationFilter = this.operationFilter.value.toLowerCase();
                const searchTerm = this.searchInput.value.toLowerCase();

                this.filteredLogs = this.logs.filter(log => {
                    const matchesLevel = !levelFilter || log.level === levelFilter;
                    const matchesOperation = !operationFilter ||
                        (log.operation && log.operation.includes(operationFilter)) ||
                        (log.tool && operationFilter === 'tool');
                    const matchesSearch = !searchTerm ||
                        log.message.toLowerCase().includes(searchTerm) ||
                        (log.tool && log.tool.toLowerCase().includes(searchTerm)) ||
                        (log.operation && log.operation.toLowerCase().includes(searchTerm));

                    return matchesLevel && matchesOperation && matchesSearch;
                });

                this.renderLogs();
            }

            renderLogs() {
                this.logContainer.innerHTML = '';
                this.logCount.textContent = this.filteredLogs.length;

                this.filteredLogs.forEach(log => {
                    const logElement = this.createLogElement(log);
                    this.logContainer.appendChild(logElement);
                });

                if (this.autoScroll) {
                    this.scrollToBottom();
                }
            }

            createLogElement(log) {
                const element = document.createElement('div');
                element.className = 'log-entry';

                const timestamp = new Date(log.timestamp).toLocaleTimeString();
                const level = log.level.toUpperCase();
                const message = log.message;
                const meta = log.tool ? \`[\${log.tool}\${log.operation ? \`:\${log.operation}\` : ''}]\` : '';

                element.innerHTML = \`
                    <span class="timestamp">\${timestamp}</span>
                    <span class="level level-\${log.level}">\${level}</span>
                    <span class="message">\${message}</span>
                    \${meta ? \`<span class="meta">\${meta}</span>\` : ''}
                \`;

                return element;
            }

            clearLogs() {
                this.logs = [];
                this.applyFilters();
            }

            toggleAutoScroll() {
                this.setAutoScroll(!this.autoScroll);
            }

            setAutoScroll(enabled) {
                this.autoScroll = enabled;
                this.scrollBtn.textContent = \`Auto-scroll: \${enabled ? 'ON' : 'OFF'}\`;
                if (enabled) {
                    this.scrollToBottom();
                }
            }

            scrollToBottom() {
                this.logContainer.scrollTop = this.logContainer.scrollHeight;
            }
        }

        // Initialize the log viewer when the page loads
        window.addEventListener('DOMContentLoaded', () => {
            new LogViewer();
        });
    </script>
</body>
</html>`;
  }
}
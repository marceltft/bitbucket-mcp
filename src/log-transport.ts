/**
 * @fileoverview Multi-transport logging system for the Bitbucket MCP server.
 *
 * This module provides a flexible logging transport layer that can simultaneously
 * output logs to multiple destinations:
 * - Console (with pretty formatting)
 * - File (structured JSON)
 * - WebSocket (for real-time web viewer)
 * - In-memory buffer (for web viewer history)
 *
 * The transport system is designed to be non-blocking and performance-oriented,
 * ensuring that logging operations don't impact the main MCP server performance.
 * All transports are configurable via environment variables and can be enabled
 * or disabled independently.
 *
 * @author Bitbucket MCP Team
 * @version 1.0.0
 */

import { EventEmitter } from 'events';
import { promises as fs } from 'fs';
import { createWriteStream, WriteStream } from 'fs';
import { dirname } from 'path';
import pino from 'pino';
import type { LoggingConfig } from './types.js';

/**
 * Represents a log entry with metadata.
 */
export interface LogEntry {
  /** Log level (error, warn, info, debug) */
  level: string;
  /** Timestamp in ISO format */
  timestamp: string;
  /** Log message */
  message: string;
  /** Additional metadata */
  meta?: Record<string, any>;
  /** Service name */
  service?: string;
  /** Operation type (tool, api, oauth, etc.) */
  operation?: string;
  /** Tool name for tool-related logs */
  tool?: string;
}

/**
 * Interface for log transport implementations.
 */
export interface LogTransport {
  /** Transport name for identification */
  name: string;
  /** Whether the transport is currently enabled */
  enabled: boolean;
  /** Write a log entry to the transport */
  write(entry: LogEntry): Promise<void>;
  /** Close/cleanup the transport */
  close(): Promise<void>;
}

/**
 * Console transport for human-readable log output.
 * Uses Pino pretty formatter for development-friendly logging.
 */
export class ConsoleTransport implements LogTransport {
  public readonly name = 'console';
  public enabled: boolean;
  private prettyLogger: pino.Logger;

  constructor(enabled: boolean = true, level: string = 'info') {
    this.enabled = enabled;
    
    // Create pretty-formatted logger for console output
    this.prettyLogger = pino({
      level,
      transport: {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'HH:MM:ss',
          ignore: 'pid,hostname',
          messageFormat: '{msg}',
          levelFirst: true,
        },
      },
    });
  }

  async write(entry: LogEntry): Promise<void> {
    if (!this.enabled) return;

    try {
      const level = entry.level as pino.Level;
      this.prettyLogger[level]({
        ...entry.meta,
        service: entry.service,
        operation: entry.operation,
        tool: entry.tool,
      }, entry.message);
    } catch (error) {
      // Fallback to console.error if pretty logging fails
      console.error('Console transport error:', error);
      console.error('Original log entry:', entry);
    }
  }

  async close(): Promise<void> {
    // Console transport doesn't require explicit cleanup
  }
}

/**
 * File transport for persistent structured logging.
 * Writes JSON-formatted logs to a file for analysis and debugging.
 */
export class FileTransport implements LogTransport {
  public readonly name = 'file';
  public enabled: boolean;
  private writeStream?: WriteStream;
  private filePath: string;

  constructor(enabled: boolean = false, filePath: string = './logs/bitbucket-mcp.log') {
    this.enabled = enabled;
    this.filePath = filePath;
  }

  private async ensureFileStream(): Promise<void> {
    if (!this.writeStream) {
      // Ensure directory exists
      await fs.mkdir(dirname(this.filePath), { recursive: true });
      
      // Create write stream
      this.writeStream = createWriteStream(this.filePath, {
        flags: 'a', // Append mode
        encoding: 'utf8',
      });

      // Handle stream errors
      this.writeStream.on('error', (error) => {
        console.error('File transport error:', error);
        this.enabled = false; // Disable on error
      });
    }
  }

  async write(entry: LogEntry): Promise<void> {
    if (!this.enabled) return;

    try {
      await this.ensureFileStream();
      
      if (this.writeStream) {
        const logLine = JSON.stringify(entry) + '\n';
        this.writeStream.write(logLine);
      }
    } catch (error) {
      console.error('File transport error:', error);
      this.enabled = false; // Disable on error
    }
  }

  async close(): Promise<void> {
    if (this.writeStream) {
      return new Promise((resolve) => {
        this.writeStream!.end(() => {
          this.writeStream = undefined;
          resolve();
        });
      });
    }
  }
}

/**
 * WebSocket transport for real-time log streaming.
 * Broadcasts log entries to connected web clients for live monitoring.
 */
export class WebSocketTransport extends EventEmitter implements LogTransport {
  public readonly name = 'websocket';
  public enabled: boolean;
  private clients: Set<any> = new Set();

  constructor(enabled: boolean = true) {
    super();
    this.enabled = enabled;
  }

  /**
   * Add a WebSocket client for log streaming.
   */
  addClient(ws: any): void {
    this.clients.add(ws);
    
    // Remove client when connection closes
    ws.on('close', () => {
      this.clients.delete(ws);
    });
    
    ws.on('error', () => {
      this.clients.delete(ws);
    });
  }

  async write(entry: LogEntry): Promise<void> {
    if (!this.enabled || this.clients.size === 0) return;

    try {
      const message = JSON.stringify({
        type: 'log',
        data: entry,
      });

      // Broadcast to all connected clients
      this.clients.forEach((ws) => {
        if (ws.readyState === 1) { // WebSocket.OPEN
          try {
            ws.send(message);
          } catch (error) {
            // Remove failed clients
            this.clients.delete(ws);
          }
        } else {
          // Remove closed clients
          this.clients.delete(ws);
        }
      });
    } catch (error) {
      console.error('WebSocket transport error:', error);
    }
  }

  async close(): Promise<void> {
    // Close all WebSocket connections
    this.clients.forEach((ws) => {
      try {
        ws.close();
      } catch (error) {
        // Ignore close errors
      }
    });
    this.clients.clear();
  }
}

/**
 * Memory transport for storing recent log entries.
 * Keeps a circular buffer of recent logs for web viewer history.
 */
export class MemoryTransport implements LogTransport {
  public readonly name = 'memory';
  public enabled: boolean;
  private entries: LogEntry[] = [];
  private maxEntries: number;

  constructor(enabled: boolean = true, maxEntries: number = 1000) {
    this.enabled = enabled;
    this.maxEntries = maxEntries;
  }

  async write(entry: LogEntry): Promise<void> {
    if (!this.enabled) return;

    try {
      this.entries.push(entry);
      
      // Maintain circular buffer
      if (this.entries.length > this.maxEntries) {
        this.entries = this.entries.slice(-this.maxEntries);
      }
    } catch (error) {
      console.error('Memory transport error:', error);
    }
  }

  /**
   * Get recent log entries for web viewer.
   */
  getRecentEntries(count?: number): LogEntry[] {
    if (count) {
      return this.entries.slice(-count);
    }
    return [...this.entries];
  }

  /**
   * Clear all stored entries.
   */
  clear(): void {
    this.entries = [];
  }

  async close(): Promise<void> {
    this.clear();
  }
}

/**
 * Multi-transport log manager.
 * Coordinates writing to multiple transports simultaneously.
 */
export class LogTransportManager {
  private transports: Map<string, LogTransport> = new Map();
  private consoleTransport?: ConsoleTransport;
  private fileTransport?: FileTransport;
  private webSocketTransport?: WebSocketTransport;
  private memoryTransport?: MemoryTransport;

  constructor(config: LoggingConfig, logLevel: string = 'info') {
    this.initializeTransports(config, logLevel);
  }

  private initializeTransports(config: LoggingConfig, logLevel: string): void {
    // Console transport
    this.consoleTransport = new ConsoleTransport(
      config.enableConsoleLogging,
      logLevel
    );
    this.transports.set('console', this.consoleTransport);

    // File transport
    this.fileTransport = new FileTransport(
      config.enableFileLogging,
      config.logFilePath
    );
    this.transports.set('file', this.fileTransport);

    // WebSocket transport (always create for potential web viewer)
    this.webSocketTransport = new WebSocketTransport(
      config.enableLogViewer
    );
    this.transports.set('websocket', this.webSocketTransport);

    // Memory transport (for web viewer history)
    this.memoryTransport = new MemoryTransport(
      config.enableLogViewer,
      config.logViewerMaxEntries
    );
    this.transports.set('memory', this.memoryTransport);
  }

  /**
   * Write a log entry to all enabled transports.
   */
  async writeLog(entry: LogEntry): Promise<void> {
    const writePromises = Array.from(this.transports.values())
      .filter(transport => transport.enabled)
      .map(transport => transport.write(entry));

    // Write to all transports concurrently, but don't wait for completion
    // to avoid blocking the main application
    Promise.allSettled(writePromises).catch(error => {
      console.error('Transport manager error:', error);
    });
  }

  /**
   * Get the WebSocket transport for client connections.
   */
  getWebSocketTransport(): WebSocketTransport | undefined {
    return this.webSocketTransport;
  }

  /**
   * Get the memory transport for recent log retrieval.
   */
  getMemoryTransport(): MemoryTransport | undefined {
    return this.memoryTransport;
  }

  /**
   * Update transport configuration.
   */
  updateConfig(config: LoggingConfig): void {
    this.transports.forEach(transport => {
      switch (transport.name) {
        case 'console':
          transport.enabled = config.enableConsoleLogging;
          break;
        case 'file':
          transport.enabled = config.enableFileLogging;
          break;
        case 'websocket':
        case 'memory':
          transport.enabled = config.enableLogViewer;
          break;
      }
    });
  }

  /**
   * Get transport status for monitoring.
   */
  getStatus(): Record<string, { enabled: boolean; name: string }> {
    const status: Record<string, { enabled: boolean; name: string }> = {};
    this.transports.forEach((transport, key) => {
      status[key] = {
        enabled: transport.enabled,
        name: transport.name,
      };
    });
    return status;
  }

  /**
   * Close all transports and cleanup resources.
   */
  async close(): Promise<void> {
    const closePromises = Array.from(this.transports.values())
      .map(transport => transport.close());

    await Promise.allSettled(closePromises);
    this.transports.clear();
  }
}

/**
 * Create a log entry from Pino log object.
 */
export function createLogEntry(
  level: string,
  message: string,
  meta?: Record<string, any>
): LogEntry {
  return {
    level,
    timestamp: new Date().toISOString(),
    message,
    meta: meta ? { ...meta } : undefined,
    service: meta?.service,
    operation: meta?.operation,
    tool: meta?.tool,
  };
}

/**
 * Format error objects for logging.
 */
export function formatErrorForLogging(error: Error | unknown): Record<string, any> {
  if (error instanceof Error) {
    return {
      errorName: error.name,
      errorMessage: error.message,
      errorStack: error.stack,
    };
  }
  return {
    error: String(error),
  };
}
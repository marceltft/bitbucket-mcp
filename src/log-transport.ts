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
 */

import { EventEmitter } from 'events';
import { promises as fs } from 'fs';
import { createWriteStream, WriteStream } from 'fs';
import { dirname } from 'path';
import pino from 'pino';
import type { LoggingConfig } from './types.js';

/**
 * Represents a log entry with metadata.
 *
 * Standard structure for log entries throughout the system. This interface
 * ensures consistent log formatting across all transports and provides
 * sufficient metadata for filtering, searching, and analysis.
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
 *
 * Defines the contract that all log transports must implement. Transports
 * are responsible for outputting log entries to specific destinations
 * (console, file, WebSocket, memory, etc.) while handling their own
 * formatting, buffering, and error recovery.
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
 *
 * Provides formatted, colorized console output suitable for development
 * and debugging. Uses Pino's pretty formatter to create readable logs
 * with timestamps, log levels, and structured metadata.
 *
 * Features:
 * - Colorized output for easy level identification
 * - Timestamp formatting for chronological analysis
 * - Clean message formatting with metadata preservation
 * - Graceful error handling with fallback to console.error
 */
export class ConsoleTransport implements LogTransport {
  public readonly name = 'console';
  public enabled: boolean;
  private prettyLogger: pino.Logger;

  /**
   * Create a new console transport.
   *
   * @param enabled - Whether this transport should process log entries
   * @param level - Minimum log level to output (debug, info, warn, error)
   */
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

  /**
   * Write a log entry to the console with pretty formatting.
   *
   * @param entry - Log entry to output
   */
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

  /**
   * Close the console transport (no-op for console).
   */
  async close(): Promise<void> {
    // Console transport doesn't require explicit cleanup
  }
}

/**
 * File transport for persistent structured logging.
 *
 * Writes JSON-formatted log entries to a file for persistent storage
 * and later analysis. Each log entry is written as a single line of
 * JSON, making it easy to parse with log analysis tools.
 *
 * Features:
 * - Append-only file writing for log preservation
 * - Automatic directory creation
 * - JSON formatting for structured log analysis
 * - Error handling with automatic transport disabling
 * - Stream-based writing for performance
 */
export class FileTransport implements LogTransport {
  public readonly name = 'file';
  public enabled: boolean;
  private writeStream?: WriteStream;
  private filePath: string;

  /**
   * Create a new file transport.
   *
   * @param enabled - Whether this transport should write log entries
   * @param filePath - Path to the log file (directories will be created)
   */
  constructor(enabled: boolean = false, filePath: string = './logs/bitbucket-mcp.log') {
    this.enabled = enabled;
    this.filePath = filePath;
  }

  /**
   * Ensure the file write stream is available and ready.
   * Creates directories and initializes the write stream if needed.
   */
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

  /**
   * Write a log entry to the file as a JSON line.
   *
   * @param entry - Log entry to write to file
   */
  async write(entry: LogEntry): Promise<void> {
    if (!this.enabled) return;

    try {
      await this.ensureFileStream;
      
      if (this.writeStream) {
        const logLine = JSON.stringify(entry) + '\n';
        this.writeStream.write(logLine);
      }
    } catch (error) {
      console.error('File transport error:', error);
      this.enabled = false; // Disable on error
    }
  }

  /**
   * Close the file write stream and flush any pending writes.
   */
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
 *
 * Broadcasts log entries in real-time to connected WebSocket clients.
 * This enables live log monitoring through web interfaces and provides
 * immediate feedback for debugging and operational monitoring.
 *
 * Features:
 * - Real-time log broadcasting to multiple clients
 * - Automatic client connection management
 * - Error resilience with automatic client cleanup
 * - JSON message formatting with type indicators
 * - EventEmitter pattern for extensibility
 */
export class WebSocketTransport extends EventEmitter implements LogTransport {
  public readonly name = 'websocket';
  public enabled: boolean;
  private clients: Set<any> = new Set();

  /**
   * Create a new WebSocket transport.
   *
   * @param enabled - Whether this transport should broadcast log entries
   */
  constructor(enabled: boolean = true) {
    super();
    this.enabled = enabled;
  }

  /**
   * Add a WebSocket client for log streaming.
   *
   * Registers a WebSocket connection to receive live log updates.
   * The client will automatically be removed when the connection
   * closes or encounters an error.
   *
   * @param ws - WebSocket connection to add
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

  /**
   * Broadcast a log entry to all connected WebSocket clients.
   *
   * @param entry - Log entry to broadcast
   */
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

  /**
   * Close all WebSocket connections and cleanup.
   */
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
 *
 * Maintains a circular buffer of recent log entries in memory for
 * quick access by web interfaces and debugging tools. The buffer
 * automatically manages its size to prevent memory leaks while
 * preserving recent log history.
 *
 * Features:
 * - Circular buffer with configurable maximum size
 * - Fast in-memory access for recent entries
 * - Automatic size management and cleanup
 * - Support for partial history retrieval
 * - Thread-safe operations
 */
export class MemoryTransport implements LogTransport {
  public readonly name = 'memory';
  public enabled: boolean;
  private entries: LogEntry[] = [];
  private maxEntries: number;

  /**
   * Create a new memory transport.
   *
   * @param enabled - Whether this transport should store log entries
   * @param maxEntries - Maximum number of entries to keep in memory
   */
  constructor(enabled: boolean = true, maxEntries: number = 1000) {
    this.enabled = enabled;
    this.maxEntries = maxEntries;
  }

  /**
   * Store a log entry in the memory buffer.
   *
   * @param entry - Log entry to store in memory
   */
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
   *
   * Retrieves the most recent log entries from the memory buffer.
   * If no count is specified, returns all stored entries.
   *
   * @param count - Maximum number of entries to return (optional)
   * @returns Array of recent log entries (newest last)
   */
  getRecentEntries(count?: number): LogEntry[] {
    if (count) {
      return this.entries.slice(-count);
    }
    return [...this.entries];
  }

  /**
   * Clear all stored entries.
   *
   * Removes all log entries from the memory buffer. Useful for
   * cleanup or when starting fresh log collection.
   */
  clear(): void {
    this.entries = [];
  }

  /**
   * Clear the memory buffer during transport shutdown.
   */
  async close(): Promise<void> {
    this.clear();
  }
}

/**
 * Multi-transport log manager.
 *
 * Coordinates writing log entries to multiple transport destinations
 * simultaneously. This allows logs to be output to console, file,
 * WebSocket clients, and memory buffers concurrently, providing
 * comprehensive logging coverage.
 *
 * Features:
 * - Concurrent writing to multiple transports
 * - Individual transport enable/disable control
 * - Non-blocking operation to avoid application slowdown
 * - Error isolation (transport failures don't affect others)
 * - Dynamic configuration updates
 * - Status monitoring for all transports
 */
export class LogTransportManager {
  private transports: Map<string, LogTransport> = new Map();
  private consoleTransport?: ConsoleTransport;
  private fileTransport?: FileTransport;
  private webSocketTransport?: WebSocketTransport;
  private memoryTransport?: MemoryTransport;

  /**
   * Create a new transport manager with the specified configuration.
   *
   * @param config - Logging configuration for all transports
   * @param logLevel - Default log level for console transport
   */
  constructor(config: LoggingConfig, logLevel: string = 'info') {
    this.initializeTransports(config, logLevel);
  }

  /**
   * Initialize all transport instances based on configuration.
   *
   * @param config - Logging configuration
   * @param logLevel - Log level for console transport
   */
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
   *
   * Distributes the log entry to all enabled transports concurrently.
   * Uses Promise.allSettled to ensure that transport failures don't
   * affect other transports or block the logging operation.
   *
   * @param entry - Log entry to write to all transports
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
   *
   * Provides access to the WebSocket transport for adding clients
   * and managing real-time log streaming.
   *
   * @returns WebSocket transport instance or undefined if not available
   */
  getWebSocketTransport(): WebSocketTransport | undefined {
    return this.webSocketTransport;
  }

  /**
   * Get the memory transport for recent log retrieval.
   *
   * Provides access to the memory transport for retrieving recent
   * log entries for web interfaces and debugging.
   *
   * @returns Memory transport instance or undefined if not available
   */
  getMemoryTransport(): MemoryTransport | undefined {
    return this.memoryTransport;
  }

  /**
   * Update transport configuration.
   *
   * Dynamically updates the enabled status of all transports based
   * on new configuration. This allows runtime configuration changes
   * without restarting the application.
   *
   * @param config - New logging configuration to apply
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
   *
   * Returns the current status of all registered transports,
   * including their enabled state and names. Useful for monitoring
   * and debugging transport configuration.
   *
   * @returns Object mapping transport names to their status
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
   *
   * Gracefully shuts down all transports by calling their close
   * methods and clearing the transport registry. This ensures
   * proper resource cleanup during application shutdown.
   */
  async close(): Promise<void> {
    const closePromises = Array.from(this.transports.values())
      .map(transport => transport.close());

    await Promise.allSettled(closePromises);
    this.transports.clear();
  }
}

/**
 * Create a log entry from log parameters.
 *
 * Utility function for creating standardized log entries with
 * consistent timestamp formatting and metadata structure.
 *
 * @param level - Log level (error, warn, info, debug)
 * @param message - Log message
 * @param meta - Optional metadata object
 * @returns Formatted log entry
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
 *
 * Safely extracts information from Error objects or unknown error values
 * for inclusion in log entries. This ensures that error information is
 * preserved in a structured format suitable for analysis.
 *
 * @param error - Error object or unknown error value
 * @returns Formatted error information object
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
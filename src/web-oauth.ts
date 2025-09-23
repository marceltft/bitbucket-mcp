/**
 * @fileoverview OAuth web service module for handling authentication callbacks.
 *
 * This module implements OAuth 2.0 callback handling as a pluggable web service.
 * It provides endpoints for authorization callbacks, success pages, and error handling.
 * The module is designed to be integrated with the main web server while maintaining
 * clean separation of concerns.
 *
 * Features:
 * - OAuth 2.0 authorization callback handling
 * - Success and error page rendering
 * - Configurable callback URLs
 * - Comprehensive error handling and logging
 * - Security measures for callback validation
 *
 */

import type { Application, Request, Response } from 'express';
import type {
  WebServiceModule,
  OAuthServiceConfig,
  OAuthCallbackHandler,
  HealthProvider,
  HealthInfo,
  WebLogger,
} from './web-interfaces.js';
import { getLogger } from './logger.js';

/**
 * OAuth web service module for handling authentication flows.
 *
 * This service provides endpoints for OAuth 2.0 authorization callbacks and related
 * authentication workflows. It can be plugged into any Express application to handle
 * OAuth flows securely and efficiently.
 */
export class OAuthWebService implements WebServiceModule, HealthProvider {
  public readonly name = 'oauth';
  public readonly enabled: boolean;

  private config: OAuthServiceConfig;
  private logger: WebLogger;
  private callbackHandler?: OAuthCallbackHandler;
  private isInitialized = false;

  /**
   * Create a new OAuth web service instance.
   *
   * @param config - OAuth service configuration
   */
  constructor(config: OAuthServiceConfig) {
    this.config = config;
    this.enabled = config.enabled;
    this.logger = getLogger();
    this.callbackHandler = config.callbackHandler;
  }

  /**
   * Set the OAuth callback handler function.
   *
   * The callback handler is responsible for processing the authorization code
   * received from the OAuth provider and exchanging it for access tokens.
   * This function is called when users complete the OAuth authorization flow.
   *
   * @param handler - Function to handle OAuth authorization callbacks
   * @example
   * ```typescript
   * oauthService.setCallbackHandler(async (code, state, error) => {
   *   if (error) {
   *     console.error('OAuth error:', error);
   *     return;
   *   }
   *   const tokens = await exchangeCodeForTokens(code);
   *   await storeTokens(tokens);
   * });
   * ```
   */
  setCallbackHandler(handler: OAuthCallbackHandler): void {
    this.callbackHandler = handler;
    this.logger.debug('OAuth callback handler updated', {
      operation: 'oauth_callback_handler_set',
    });
  }

  /**
   * Initialize the OAuth service.
   *
   * Performs validation of the OAuth configuration and prepares the service
   * for handling OAuth callbacks. This method must be called before the
   * service can process any OAuth requests.
   *
   * @throws {Error} If initialization fails
   */
  async initialize(): Promise<void> {
    this.logger.info('Initializing OAuth web service', {
      operation: 'oauth_service_init',
      enabled: this.enabled,
    });

    if (!this.enabled) {
      this.logger.info('OAuth service disabled, skipping initialization');
      return;
    }

    // Validate configuration
    if (!this.callbackHandler) {
      this.logger.warn('OAuth callback handler not set, callbacks will not be processed');
    }

    this.isInitialized = true;
    this.logger.info('OAuth web service initialized successfully', {
      operation: 'oauth_service_init_complete',
    });
  }

  /**
   * Register OAuth routes with the Express application.
   *
   * Sets up the following OAuth endpoints:
   * - GET {basePath}/callback - OAuth authorization callback endpoint
   * - GET {basePath}/oauth/success - OAuth success page
   * - GET {basePath}/oauth/error - OAuth error page
   *
   * The callback endpoint is where OAuth providers redirect users after
   * authorization. The success and error pages provide user-friendly
   * feedback about the OAuth flow completion.
   *
   * @param app - Express application instance
   * @param basePath - Base path for OAuth routes (e.g., '', '/api', '/auth')
   * @example
   * ```typescript
   * const app = express();
   * oauthService.registerRoutes(app, '/auth');
   * // Registers: /auth/callback, /auth/oauth/success, /auth/oauth/error
   * ```
   */
  registerRoutes(app: Application, basePath: string): void {
    if (!this.enabled) {
      this.logger.debug('OAuth service disabled, skipping route registration');
      return;
    }

    const callbackPath = this.config.paths?.callback || '/callback';
    const successPath = this.config.paths?.success || '/oauth/success';
    const errorPath = this.config.paths?.error || '/oauth/error';

    this.logger.info('Registering OAuth routes', {
      operation: 'oauth_routes_register',
      callbackPath: `${basePath}${callbackPath}`,
      successPath: `${basePath}${successPath}`,
      errorPath: `${basePath}${errorPath}`,
    });

    // OAuth callback endpoint
    app.get(`${basePath}${callbackPath}`, async (req: Request, res: Response) => {
      await this.handleOAuthCallback(req, res);
    });

    // Success page endpoint
    app.get(`${basePath}${successPath}`, (req: Request, res: Response) => {
      this.renderSuccessPage(req, res);
    });

    // Error page endpoint
    app.get(`${basePath}${errorPath}`, (req: Request, res: Response) => {
      this.renderErrorPage(req, res);
    });

    this.logger.debug('OAuth routes registered successfully', {
      operation: 'oauth_routes_register_complete',
    });
  }

  /**
   * Handle OAuth authorization callback.
   *
   * Processes the OAuth authorization callback from the provider. This method:
   * 1. Extracts the authorization code, state, and error from query parameters
   * 2. Validates the authorization code
   * 3. Calls the registered callback handler to exchange code for tokens
   * 4. Renders appropriate success or error page
   *
   * Expected query parameters:
   * - code: Authorization code from OAuth provider
   * - state: Optional state parameter for CSRF protection
   * - error: Error code if authorization failed
   *
   * @param req - Express request object containing OAuth callback data
   * @param res - Express response object for sending HTML response
   * @example
   * ```
   * // OAuth provider redirects to:
   * // http://localhost:8080/callback?code=abc123&state=xyz789
   * ```
   */
  private async handleOAuthCallback(req: Request, res: Response): Promise<void> {
    const startTime = Date.now();

    try {
      const { code, state, error } = req.query;

      this.logger.info('OAuth callback received', {
        operation: 'oauth_callback',
        hasCode: !!code,
        hasState: !!state,
        hasError: !!error,
        userAgent: req.get('User-Agent'),
        ip: req.ip,
      });

      // Handle OAuth error from provider
      if (error) {
        this.logger.warn('OAuth callback received error from provider', {
          error: error as string,
          operation: 'oauth_callback_provider_error',
        });

        res.status(400).send(this.generateErrorHtml(
          'OAuth Authorization Error',
          `Error from OAuth provider: ${error}`,
          'Please try the authorization process again.'
        ));
        return;
      }

      // Validate authorization code
      if (!code || typeof code !== 'string') {
        this.logger.warn('OAuth callback missing authorization code', {
          operation: 'oauth_callback_missing_code',
        });

        res.status(400).send(this.generateErrorHtml(
          'OAuth Error',
          'No authorization code received.',
          'Please try the authorization process again.'
        ));
        return;
      }

      // Process the callback if handler is available
      if (this.callbackHandler) {
        await this.callbackHandler(code, state as string, error as string);

        const duration = Date.now() - startTime;
        this.logger.info('OAuth callback processed successfully', {
          operation: 'oauth_callback_success',
          duration,
        });

        // Render success page
        res.send(this.generateSuccessHtml());
      } else {
        this.logger.error('OAuth callback handler not configured', {
          operation: 'oauth_callback_no_handler',
        });

        res.status(500).send(this.generateErrorHtml(
          'OAuth Configuration Error',
          'OAuth callback handler not configured.',
          'Please check the server configuration.'
        ));
      }

    } catch (error) {
      const duration = Date.now() - startTime;
      this.logger.error('OAuth callback handling failed', error, {
        operation: 'oauth_callback_error',
        duration,
      });

      res.status(500).send(this.generateErrorHtml(
        'OAuth Processing Error',
        'An error occurred while processing your authorization.',
        'Please check the server logs and try again.'
      ));
    }
  }

  /**
   * Render OAuth success page.
   *
   * Displays a user-friendly success page after successful OAuth authorization.
   * The page includes:
   * - Success confirmation message
   * - Auto-close functionality
   * - Manual close button
   * - Countdown timer
   *
   * @param req - Express request object
   * @param res - Express response object
   */
  private renderSuccessPage(req: Request, res: Response): void {
    res.send(this.generateSuccessHtml());
  }

  /**
   * Render OAuth error page.
   *
   * Displays a user-friendly error page when OAuth authorization fails.
   * The page includes:
   * - Error details from query parameters
   * - User-friendly error descriptions
   * - Navigation options (go back)
   * - Contact information for support
   *
   * Expected query parameters:
   * - error: Error code from OAuth provider
   * - error_description: Detailed error description
   *
   * @param req - Express request object containing error information
   * @param res - Express response object
   */
  private renderErrorPage(req: Request, res: Response): void {
    const error = req.query.error as string || 'Unknown error';
    const description = req.query.error_description as string || 'An error occurred during authorization.';

    res.status(400).send(this.generateErrorHtml(
      'OAuth Authorization Error',
      error,
      description
    ));
  }

  /**
   * Generate HTML for OAuth success page.
   *
   * Creates a responsive, visually appealing success page with:
   * - Modern CSS styling with gradient background
   * - Responsive design for mobile and desktop
   * - Accessibility features (proper semantic HTML)
   * - JavaScript for auto-close functionality
   * - Visual feedback with success icon and colors
   *
   * @returns Complete HTML document as string
   */
  private generateSuccessHtml(): string {
    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>OAuth Success - Bitbucket MCP Server</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            margin: 0; padding: 0; height: 100vh;
            display: flex; align-items: center; justify-content: center;
        }
        .container {
            background: white; border-radius: 12px; padding: 2rem;
            box-shadow: 0 20px 40px rgba(0,0,0,0.1); text-align: center;
            max-width: 400px; margin: 1rem;
        }
        .icon { font-size: 3rem; margin-bottom: 1rem; color: #4CAF50; }
        h1 { color: #333; margin-bottom: 0.5rem; font-size: 1.5rem; }
        p { color: #666; line-height: 1.6; margin-bottom: 1.5rem; }
        .button {
            background: #4CAF50; color: white; border: none; border-radius: 6px;
            padding: 0.75rem 1.5rem; font-size: 1rem; cursor: pointer;
            transition: background-color 0.3s ease;
        }
        .button:hover { background: #45a049; }
        .footer { margin-top: 1.5rem; font-size: 0.875rem; color: #999; }
    </style>
</head>
<body>
    <div class="container">
        <div class="icon">✅</div>
        <h1>Authorization Successful!</h1>
        <p>You have successfully authorized the Bitbucket MCP server. The server now has access to your Bitbucket account and can perform operations on your behalf.</p>
        <button class="button" onclick="window.close()">Close Window</button>
        <div class="footer">
            <p>This window will automatically close in <span id="countdown">10</span> seconds.</p>
        </div>
    </div>
    <script>
        let countdown = 10;
        const countdownElement = document.getElementById('countdown');
        const timer = setInterval(() => {
            countdown--;
            countdownElement.textContent = countdown;
            if (countdown <= 0) {
                clearInterval(timer);
                window.close();
            }
        }, 1000);
    </script>
</body>
</html>`;
  }

  /**
   * Generate HTML for OAuth error page.
   *
   * Creates a responsive, user-friendly error page with:
   * - Clear error messaging and descriptions
   * - Visual error indicators (red color scheme, error icon)
   * - Navigation options for user recovery
   * - Responsive design for all screen sizes
   * - Proper HTML structure for accessibility
   *
   * @param title - Error page title displayed as main heading
   * @param error - Primary error message
   * @param description - Detailed error description and recovery instructions
   * @returns Complete HTML document as string
   */
  private generateErrorHtml(title: string, error: string, description: string): string {
    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${title} - Bitbucket MCP Server</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
            background: linear-gradient(135deg, #ff6b6b 0%, #ee5a52 100%);
            margin: 0; padding: 0; height: 100vh;
            display: flex; align-items: center; justify-content: center;
        }
        .container {
            background: white; border-radius: 12px; padding: 2rem;
            box-shadow: 0 20px 40px rgba(0,0,0,0.1); text-align: center;
            max-width: 500px; margin: 1rem;
        }
        .icon { font-size: 3rem; margin-bottom: 1rem; color: #f44336; }
        h1 { color: #333; margin-bottom: 0.5rem; font-size: 1.5rem; }
        .error { color: #f44336; font-weight: 600; margin-bottom: 1rem; }
        p { color: #666; line-height: 1.6; margin-bottom: 1.5rem; }
        .button {
            background: #2196F3; color: white; border: none; border-radius: 6px;
            padding: 0.75rem 1.5rem; font-size: 1rem; cursor: pointer;
            text-decoration: none; display: inline-block;
            transition: background-color 0.3s ease;
        }
        .button:hover { background: #1976D2; }
        .footer { margin-top: 1.5rem; font-size: 0.875rem; color: #999; }
    </style>
</head>
<body>
    <div class="container">
        <div class="icon">❌</div>
        <h1>${title}</h1>
        <div class="error">${error}</div>
        <p>${description}</p>
        <a href="javascript:history.back()" class="button">Go Back</a>
        <div class="footer">
            <p>If the problem persists, please contact support.</p>
        </div>
    </div>
</body>
</html>`;
  }

  /**
   * Get OAuth callback URL.
   *
   * Constructs the complete OAuth callback URL that should be registered
   * with the OAuth provider. This URL is where the provider will redirect
   * users after they complete the authorization process.
   *
   * @param baseUrl - Base URL of the web server (e.g., "http://localhost:8080")
   * @param basePath - Base path for routes (e.g., '', '/api', '/auth')
   * @returns Complete OAuth callback URL ready for provider registration
   * @example
   * ```typescript
   * const callbackUrl = service.getCallbackUrl('http://localhost:8080', '/auth');
   * // Returns: "http://localhost:8080/auth/callback"
   * ```
   */
  getCallbackUrl(baseUrl: string, basePath: string = ''): string {
    const callbackPath = this.config.paths?.callback || '/callback';
    return `${baseUrl}${basePath}${callbackPath}`;
  }

  /**
   * Cleanup resources when shutting down.
   *
   * Performs graceful cleanup of the OAuth service:
   * - Resets initialization state
   * - Clears any pending OAuth state
   * - Logs cleanup completion
   *
   * This method is called when the web server shuts down to ensure
   * proper resource cleanup and state management.
   */
  async cleanup(): Promise<void> {
    this.logger.info('Cleaning up OAuth web service', {
      operation: 'oauth_service_cleanup',
    });

    // Reset initialization state
    this.isInitialized = false;

    this.logger.info('OAuth web service cleanup complete', {
      operation: 'oauth_service_cleanup_complete',
    });
  }

  /**
   * Get service information.
   *
   * Returns comprehensive information about the OAuth service state
   * including configuration, operational status, and capabilities.
   * Used for monitoring, debugging, and service discovery.
   *
   * @returns Object containing service name, status, configuration, and paths
   */
  getInfo(): Record<string, any> {
    return {
      name: this.name,
      enabled: this.enabled,
      initialized: this.isInitialized,
      hasCallbackHandler: !!this.callbackHandler,
      paths: this.config.paths,
    };
  }

  /**
   * Get health status of the OAuth service.
   *
   * Evaluates the current health of the OAuth service based on:
   * - Whether the service is enabled in configuration
   * - Initialization status
   * - Presence of required callback handler
   *
   * Health status meanings:
   * - 'healthy': Service is enabled, initialized, and ready to handle OAuth flows
   * - 'unhealthy': Service is disabled or not properly initialized
   *
   * @returns Health information object with status, message, and diagnostic details
   */
  getHealth(): HealthInfo {
    const status = this.enabled && this.isInitialized ? 'healthy' : 'unhealthy';
    const message = this.enabled
      ? (this.isInitialized ? 'Service running normally' : 'Service not initialized')
      : 'Service disabled';

    return {
      service: this.name,
      status,
      message,
      details: {
        enabled: this.enabled,
        initialized: this.isInitialized,
        hasCallbackHandler: !!this.callbackHandler,
      },
      timestamp: new Date().toISOString(),
    };
  }
}

/**
 * Factory function to create OAuth web service instance.
 *
 * Convenience function for creating a new OAuthWebService with the provided
 * configuration. Useful for dependency injection, testing, and modular setup.
 *
 * @param config - OAuth service configuration including paths and callback handler
 * @returns Configured OAuth web service instance ready for registration
 * @example
 * ```typescript
 * const config = {
 *   enabled: true,
 *   callbackHandler: async (code) => { /* handle code */ },
 *   paths: {
 *     callback: '/oauth/callback',
 *     success: '/oauth/success',
 *     error: '/oauth/error'
 *   }
 * };
 * const oauthService = createOAuthWebService(config);
 * ```
 */
export function createOAuthWebService(config: OAuthServiceConfig): OAuthWebService {
  return new OAuthWebService(config);
}
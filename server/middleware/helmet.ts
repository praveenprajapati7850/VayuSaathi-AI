import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';

/**
 * Helmet security middleware configured with restrictive headers while remaining
 * compatible with Google AI Studio iframe embedding and Vite dev module scripts.
 */
export function createHelmetMiddleware(isProduction: boolean) {
  const helmetHandler = helmet({
    // AI Studio runs applets inside a sandboxed preview iframe
    frameguard: false,
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'same-origin' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    hsts: isProduction
      ? { maxAge: 31_536_000, includeSubDomains: true }
      : false,
    contentSecurityPolicy: isProduction
      ? {
          directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
            fontSrc: ["'self'", 'https://fonts.gstatic.com'],
            imgSrc: ["'self'", 'data:'],
            connectSrc: ["'self'"],
            objectSrc: ["'none'"],
            baseUri: ["'self'"],
            formAction: ["'self'"],
          },
        }
      : false,
  });

  return (req: Request, res: Response, next: NextFunction): void => {
    res.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=(self)',
    );
    helmetHandler(req, res, next);
  };
}

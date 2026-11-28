import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';

/**
 * Helmet security header middleware configured with strict CSP in production while
 * remaining compatible with AI Studio preview iframe embedding and Vite dev scripts.
 *
 * @param isProduction - Enables HSTS and restrictive Content-Security-Policy directives.
 * @returns Express security headers middleware.
 */
export function createHelmetMiddleware(isProduction: boolean) {
  const helmetHandler = helmet({
    frameguard: false,
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'same-origin' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    hsts: isProduction ? { maxAge: 31_536_000, includeSubDomains: true } : false,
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
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)');
    helmetHandler(req, res, next);
  };
}

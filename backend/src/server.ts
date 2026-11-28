import dotenv from 'dotenv';
import type { Server } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createDefaultApp, loadEnvConfig } from './app';
import { createLogger } from './utils/logger';

dotenv.config();

const currentFilename = fileURLToPath(import.meta.url);
const currentDirname = path.dirname(currentFilename);
const repoRoot = path.resolve(currentDirname, '../..');
const frontendRoot = path.resolve(repoRoot, 'frontend');
const frontendDist = path.resolve(frontendRoot, 'dist');

async function attachFrontend(
  app: express.Express,
  isProduction: boolean,
): Promise<void> {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      root: frontendRoot,
      configFile: path.resolve(frontendRoot, 'vite.config.ts'),
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    return;
  }

  app.use(express.static(frontendDist));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

function registerGracefulShutdown(
  server: Server,
  logger: ReturnType<typeof createLogger>,
): void {
  const shutdown = (signal: string) => {
    logger.info('Shutting down VayuSaathi AI server', { signal });
    server.close(() => {
      process.exit(0);
    });
  };
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}

async function startServer(): Promise<void> {
  const env = loadEnvConfig();
  const { app, logger } = createDefaultApp(env);
  await attachFrontend(app, env.isProduction);

  const server = app.listen(env.port, '0.0.0.0', () => {
    logger.info('VayuSaathi AI server listening', {
      port: env.port,
      prod: env.isProduction,
    });
  });

  registerGracefulShutdown(server, logger);
}

const isDirectRun =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(currentFilename);

if (isDirectRun) {
  startServer().catch((err: unknown) => {
    const bootLogger = createLogger({ minLevel: 'error' });
    bootLogger.error('Failed to start VayuSaathi AI server', {
      error: err instanceof Error ? err.message : 'UnknownError',
    });
    process.exit(1);
  });
}

import { Router } from 'express';
import {
  createHealthController,
  type HealthControllerDeps,
} from '../controllers/health.controller';

/**
 * Creates the `/api/health` router.
 *
 * @param deps - Service instances, clock, and provider status flags.
 * @returns Express `Router` handling health telemetry.
 */
export function createHealthRouter(deps: HealthControllerDeps): Router {
  const router = Router();
  router.get('/health', createHealthController(deps));
  return router;
}

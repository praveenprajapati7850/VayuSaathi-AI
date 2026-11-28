import { RoutineRequestBodySchema } from '@vayu/shared';
import type { NextFunction, Request, Response } from 'express';
import type { AirQualityService } from '../services/airQualityService';
import type { RoutineService } from '../services/routineService';
import { upstreamUnavailableError } from '../utils/httpError';

/**
 * Creates the HTTP controller for `POST /api/routine/generate`.
 * Fetches the live/cached snapshot for the validated location and invokes {@link RoutineService}.
 *
 * @param airQualityService - Injected air-quality snapshot service.
 * @param routineService - Injected routine generation service.
 * @returns Express request handler for routine generation.
 */
export function createRoutineController(
  airQualityService: AirQualityService,
  routineService: RoutineService,
) {
  return async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    const body = RoutineRequestBodySchema.parse(res.locals.validatedBody);
    try {
      const snapshot = await airQualityService.getAirQualityForLocation(body.location);
      const result = await routineService.generateRoutine(snapshot, body.profile);
      res.json(result);
    } catch {
      next(
        upstreamUnavailableError(
          'Unable to prepare a personalized routine because upstream air-quality data could not be loaded. Please try again.',
        ),
      );
    }
  };
}

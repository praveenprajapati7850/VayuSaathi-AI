import {
  CoordinateQuerySchema,
  LocationSearchQuerySchema,
  PRESET_LOCATIONS,
} from '@vayu/shared';
import type { NextFunction, Request, Response } from 'express';
import type { AirQualityService } from '../services/airQualityService';
import { upstreamUnavailableError } from '../utils/httpError';

/**
 * Creates HTTP controllers for `/api/locations/search` and `/api/air-quality`.
 * Responsible strictly for HTTP parameter mapping and response serialization.
 *
 * @param airQualityService - Injected air-quality and geocoding service.
 * @returns Object containing `searchLocations` and `getAirQuality` handlers.
 */
export function createAirQualityController(airQualityService: AirQualityService) {
  return {
    async searchLocations(
      _req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<void> {
      const query = LocationSearchQuerySchema.parse(res.locals.validatedQuery);
      try {
        const results = await airQualityService.searchLocations(query.q);
        res.json({ results, presets: PRESET_LOCATIONS });
      } catch {
        next(
          upstreamUnavailableError(
            'Location search service is temporarily unavailable. Please choose a preset city or try again shortly.',
            { presets: PRESET_LOCATIONS },
          ),
        );
      }
    },

    async getAirQuality(_req: Request, res: Response, next: NextFunction): Promise<void> {
      const query = CoordinateQuerySchema.parse(res.locals.validatedQuery);
      const bypassCache = query.refresh === '1' || query.refresh === 'true';

      try {
        const snapshot = await airQualityService.getAirQualityForLocation(
          {
            id: `coord-${query.lat.toFixed(3)}-${query.lon.toFixed(3)}`,
            name: query.name ?? `${query.lat.toFixed(2)}°, ${query.lon.toFixed(2)}°`,
            region: query.region ?? '',
            country: query.country ?? '',
            lat: query.lat,
            lon: query.lon,
          },
          { bypassCache },
        );
        res.json(snapshot);
      } catch {
        next(
          upstreamUnavailableError(
            'Air-quality forecast data could not be retrieved from upstream providers right now. Please retry shortly.',
          ),
        );
      }
    },
  };
}

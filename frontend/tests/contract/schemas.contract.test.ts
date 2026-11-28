import {
  AirQualitySnapshotSchema,
  LocationSearchResponseSchema,
  PRESET_LOCATIONS,
  RoutineGenerationResponseSchema,
} from '@vayu/shared';
import { describe, expect, it } from 'vitest';
import { buildAirQualitySnapshot, buildRoutineResponse } from '../../src/test/builders';

describe('Shared Zod API Contract Verification (Frontend <-> Backend)', () => {
  it('validates frontend AirQualitySnapshot, LocationSearchResponse, and RoutineGenerationResponse fixtures against @vayu/shared schemas', () => {
    const snapshot = buildAirQualitySnapshot();
    expect(AirQualitySnapshotSchema.safeParse(snapshot).success).toBe(true);

    const searchPayload = {
      results: [PRESET_LOCATIONS[0]],
      presets: [...PRESET_LOCATIONS],
    };
    expect(LocationSearchResponseSchema.safeParse(searchPayload).success).toBe(true);

    const routine = buildRoutineResponse();
    const card0 = routine.plan.whyThisWhyNowCards[0];
    const slot0 = routine.plan.scheduleSlots[0];
    expect(card0).toBeDefined();
    expect(slot0).toBeDefined();
    if (card0) {
      routine.plan.whyThisWhyNowCards.push({
        ...card0,
        id: 'card-2',
        priority: 'Medium',
      });
    }
    if (slot0) {
      routine.plan.scheduleSlots.push(
        { ...slot0, timeWindow: '17:00 – 19:00', indoorOutdoor: 'Transit' },
        { ...slot0, timeWindow: '20:00 – 22:00', indoorOutdoor: 'Indoor' },
      );
    }
    expect(RoutineGenerationResponseSchema.safeParse(routine).success).toBe(true);
  });
});

import type { LocationPoint } from '@vayu/shared';

/** Validated Open-Meteo CAMS air-quality API payload. */
export interface OpenMeteoAirResponse {
  readonly timezone?: string | undefined;
  readonly current?:
    | {
        readonly time: string;
        readonly pm2_5?: number | null | undefined;
        readonly pm10?: number | null | undefined;
        readonly nitrogen_dioxide?: number | null | undefined;
        readonly sulphur_dioxide?: number | null | undefined;
        readonly carbon_monoxide?: number | null | undefined;
        readonly ozone?: number | null | undefined;
      }
    | undefined;
  readonly hourly: {
    readonly time: readonly string[];
    readonly pm2_5?: readonly (number | null)[] | undefined;
    readonly pm10?: readonly (number | null)[] | undefined;
    readonly nitrogen_dioxide?: readonly (number | null)[] | undefined;
    readonly sulphur_dioxide?: readonly (number | null)[] | undefined;
    readonly carbon_monoxide?: readonly (number | null)[] | undefined;
    readonly ozone?: readonly (number | null)[] | undefined;
  };
}

/** Validated Open-Meteo surface meteorology API payload. */
export interface OpenMeteoWeatherResponse {
  readonly current?:
    | {
        readonly temperature_2m?: number | null | undefined;
        readonly relative_humidity_2m?: number | null | undefined;
        readonly apparent_temperature?: number | null | undefined;
        readonly wind_speed_10m?: number | null | undefined;
      }
    | undefined;
  readonly hourly?:
    | {
        readonly time: readonly string[];
        readonly temperature_2m?: readonly (number | null)[] | undefined;
        readonly relative_humidity_2m?: readonly (number | null)[] | undefined;
        readonly wind_speed_10m?: readonly (number | null)[] | undefined;
      }
    | undefined;
}

/** Latest instantaneous snapshot retrieved from a nearby OpenAQ v3 ground sensor. */
export interface OpenAqStationReading {
  readonly stationName: string;
  readonly distanceKm: number | null;
  readonly lastUpdatedIso: string | null;
  readonly isStale: boolean;
  readonly pm25: number | null;
  readonly pm10: number | null;
  readonly no2: number | null;
  readonly so2: number | null;
  readonly o3: number | null;
  readonly coMgM3: number | null;
}

/** Provider interface for regional atmospheric air-quality and meteorology data. */
export interface AirQualityProvider {
  fetchAirAndWeather(
    lat: number,
    lon: number,
  ): Promise<{
    airParsed: OpenMeteoAirResponse;
    weatherParsed: OpenMeteoWeatherResponse | null;
  }>;
}

/** Provider interface for city geocoding lookups. */
export interface GeocodingProvider {
  searchLocations(cleanQuery: string): Promise<LocationPoint[]>;
}

/** Provider interface for optional nearby ground-station sensor snapshots. */
export interface StationProvider {
  readonly isConfigured: boolean;
  tryFetchStation(lat: number, lon: number): Promise<OpenAqStationReading | null>;
}

/** Request parameters passed to a structured routine text generator (e.g., Gemini). */
export interface RoutineGeneratorRequest {
  readonly prompt: string;
  readonly systemInstruction: string;
  readonly abortSignal: AbortSignal;
}

/** Provider interface abstracting LLM routine generation for deterministic fakes. */
export interface RoutineGenerator {
  readonly isConfigured: boolean;
  readonly modelName: string;
  generateStructuredJson(request: RoutineGeneratorRequest): Promise<string | undefined>;
}

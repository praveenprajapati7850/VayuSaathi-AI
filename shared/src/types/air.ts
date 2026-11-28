/** Supported Indian CPCB National Air Quality Index pollutant identifiers. */
export type PollutantKey = 'pm25' | 'pm10' | 'no2' | 'so2' | 'co' | 'o3';

/** Provenance classification of an air-quality observation or snapshot. */
export type DataSourceKind =
  'openaq-station' | 'openmeteo-model' | 'blended-station-model';

/** Explicit regulatory vs. indicative CPCB classification basis. */
export type AqiClassificationBasis =
  'official-cpcb-measured' | 'indicative-modelled-estimate' | 'insufficient-data';

/** Temporal averaging basis of an individual pollutant measurement. */
export type ObservationBasis =
  | '24h-verified-average'
  | '8h-verified-average'
  | '1h-verified-average'
  | 'rolling-model-average'
  | 'hourly-model-point'
  | 'instantaneous-snapshot';

/** Official six-tier Indian CPCB NAQI categories plus Insufficient Data. */
export type CpcbCategory =
  | 'Good'
  | 'Satisfactory'
  | 'Moderate'
  | 'Poor'
  | 'Very Poor'
  | 'Severe'
  | 'Insufficient Data';

/** Geographic coordinates (WGS84 decimal degrees) and display metadata for a city. */
export interface LocationPoint {
  id: string;
  name: string;
  region: string;
  country: string;
  lat: number;
  lon: number;
  timezone?: string | undefined;
}

/** Single pollutant concentration (µg/m³ for PM/NO₂/SO₂/O₃; mg/m³ for CO) with provenance. */
export interface PollutantConcentration {
  key: PollutantKey;
  label: string;
  unit: 'µg/m³' | 'mg/m³';
  value: number | null;
  cpcbRequiredAveragingPeriod: '24h' | '8h' | '1h';
  observationBasis: ObservationBasis;
  observationCount?: number | undefined;
  expectedObservationCount?: number | undefined;
  meetsCoverageRule: boolean;
  isStale?: boolean | undefined;
  source: DataSourceKind;
  stationName?: string | undefined;
  measuredAt?: string | undefined;
}

/** Computed CPCB NAQI sub-index (0–500) for a single pollutant. */
export interface PollutantSubIndex {
  key: PollutantKey;
  label: string;
  concentration: number;
  unit: 'µg/m³' | 'mg/m³';
  subIndex: number;
  category: Exclude<CpcbCategory, 'Insufficient Data'>;
  cpcbRequiredAveragingPeriod: '24h' | '8h' | '1h';
  observationBasis: ObservationBasis;
  meetsCoverageRule: boolean;
  exceedsSevereScaleCeiling: boolean;
  source: DataSourceKind;
}

/** Composite Indian CPCB NAQI evaluation with coverage and methodology disclosures. */
export interface CpcbAqiResult {
  aqi: number | null;
  category: CpcbCategory;
  classificationBasis: AqiClassificationBasis;
  classificationLabel: string;
  dominantPollutant: PollutantKey | null;
  dominantLabel: string | null;
  subIndices: PollutantSubIndex[];
  meetsCpcbMinimumRule: boolean;
  meetsOfficialObservationCoverage: boolean;
  availableCount: number;
  hasParticulateMatter: boolean;
  severeScaleNote: string | null;
  methodologyNote: string;
  healthAdvisory: string;
}

/** Single hourly forecast record with pollutant concentrations (µg/m³) and weather. */
export interface HourlyAirQualityPoint {
  timeIso: string;
  hourLabel: string;
  pm25: number | null;
  pm10: number | null;
  no2: number | null;
  o3: number | null;
  so2: number | null;
  coUgM3: number | null;
  estimatedAqi: number | null;
  dominantPollutant: PollutantKey | null;
  category: CpcbCategory;
  temperatureC: number | null;
  humidityPct: number | null;
  windSpeedKmh: number | null;
}

/** Current surface meteorological context (°C, % RH, km/h wind). */
export interface WeatherContext {
  temperatureC: number | null;
  humidityPct: number | null;
  windSpeedKmh: number | null;
  apparentTempC: number | null;
}

/** Nearby ground station metadata attached when OpenAQ v3 responds. */
export interface StationDetails {
  provider: string;
  stationName: string;
  distanceKm: number | null;
  lastUpdatedIso: string | null;
  isStale: boolean;
}

/** Complete air-quality and weather snapshot returned by `/api/air-quality`. */
export interface AirQualitySnapshot {
  location: LocationPoint;
  fetchedAtIso: string;
  primarySource: DataSourceKind;
  sourceLabel: string;
  sourceLimitations: string[];
  staleDataWarnings: string[];
  stationDetails: StationDetails | null;
  currentPollutants: PollutantConcentration[];
  cpcb: CpcbAqiResult;
  weather: WeatherContext;
  hourlyForecast: HourlyAirQualityPoint[];
  cacheStatus: 'hit' | 'miss';
}

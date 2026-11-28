import type { AtmosphericStagnationAssessment, StagnationRiskLevel } from '../types/activity';
import type { HourlyAirQualityPoint, WeatherContext } from '../types/air';

const STAGNATION_THRESHOLDS = Object.freeze({
  CALM_WIND_KMH: 5,
  LIGHT_WIND_KMH: 9,
  MODERATE_WIND_KMH: 14,
  HIGH_HUMIDITY_PCT: 75,
  ELEVATED_HUMIDITY_PCT: 60,
  COOL_TEMP_C: 18,
  LARGE_DIURNAL_SWING_C: 10,
  PROLONGED_LOW_WIND_HOURS: 10,
  HIGH_RISK_SCORE: 65,
  MODERATE_RISK_SCORE: 35,
  LOW_WIND_FORECAST_KMH: 6,
});

function summarizeForecastMeteorology(hourlyForecast: readonly HourlyAirQualityPoint[]): {
  diurnalTempSwingC: number | null;
  lowWindHoursNext24h: number | null;
} {
  let minTemp = Infinity;
  let maxTemp = -Infinity;
  let tempCount = 0;
  let lowWindCount = 0;
  let windCount = 0;

  for (const point of hourlyForecast.slice(0, 24)) {
    if (point.temperatureC !== null && Number.isFinite(point.temperatureC)) {
      if (point.temperatureC < minTemp) minTemp = point.temperatureC;
      if (point.temperatureC > maxTemp) maxTemp = point.temperatureC;
      tempCount += 1;
    }
    if (point.windSpeedKmh !== null && Number.isFinite(point.windSpeedKmh)) {
      windCount += 1;
      if (point.windSpeedKmh < STAGNATION_THRESHOLDS.LOW_WIND_FORECAST_KMH) {
        lowWindCount += 1;
      }
    }
  }

  return {
    diurnalTempSwingC: tempCount >= 2 ? Math.round((maxTemp - minTemp) * 10) / 10 : null,
    lowWindHoursNext24h: windCount > 0 ? lowWindCount : null,
  };
}

function classifyRiskLevel(score: number): StagnationRiskLevel {
  if (score >= STAGNATION_THRESHOLDS.HIGH_RISK_SCORE) {
    return 'High Stagnation / Inversion Risk';
  }
  if (score >= STAGNATION_THRESHOLDS.MODERATE_RISK_SCORE) {
    return 'Moderate Stagnation';
  }
  return 'Low Dispersion Risk';
}

/**
 * Computes a deterministic atmospheric stagnation and boundary-layer trapping assessment
 * in a single O(n) pass over surface meteorology and the next 24 forecast hours.
 *
 * @param weather - Current surface temperature (°C), humidity (%), and wind speed (km/h).
 * @param hourlyForecast - Next 24 hours of meteorological forecast records.
 * @returns Structured {@link AtmosphericStagnationAssessment}.
 * @complexity Time: O(n) where n ≤ 24 forecast hours, Space: O(1).
 */
export function assessAtmosphericStagnation(
  weather: WeatherContext,
  hourlyForecast: readonly HourlyAirQualityPoint[],
): AtmosphericStagnationAssessment {
  const wind = weather.windSpeedKmh;
  const humidity = weather.humidityPct;
  const temp = weather.temperatureC;
  const { diurnalTempSwingC, lowWindHoursNext24h } =
    summarizeForecastMeteorology(hourlyForecast);

  if (wind === null || !Number.isFinite(wind)) {
    return {
      riskLevel: 'Insufficient Data',
      score: null,
      hasReliableMeteorology: false,
      windSpeedKmh: null,
      humidityPct: humidity,
      temperatureC: temp,
      diurnalTempSwingC,
      lowWindHoursNext24h,
      drivers: [],
      summary:
        'Surface wind speed is unavailable; atmospheric dispersion risk cannot be assessed reliably.',
      methodologyNote:
        'Heuristic surface meteorology indicator (wind speed, relative humidity, diurnal temperature range). Not a radiosonde vertical temperature-lapse measurement.',
    };
  }

  let score = 0;
  const drivers: string[] = [];

  if (wind < STAGNATION_THRESHOLDS.CALM_WIND_KMH) {
    score += 45;
    drivers.push(
      `Very calm winds (${wind} km/h) suppress horizontal pollutant dispersion.`,
    );
  } else if (wind < STAGNATION_THRESHOLDS.LIGHT_WIND_KMH) {
    score += 28;
    drivers.push(`Light surface winds (${wind} km/h) limit vertical & lateral mixing.`);
  } else if (wind < STAGNATION_THRESHOLDS.MODERATE_WIND_KMH) {
    score += 12;
    drivers.push(
      `Moderate winds (${wind} km/h) provide partial atmospheric ventilation.`,
    );
  } else {
    drivers.push(`Breezy conditions (${wind} km/h) support faster pollutant dispersion.`);
  }

  if (humidity !== null && Number.isFinite(humidity)) {
    if (humidity >= STAGNATION_THRESHOLDS.HIGH_HUMIDITY_PCT) {
      score += 20;
      drivers.push(
        `High humidity (${humidity}%) promotes hygroscopic haze growth and slows settling.`,
      );
    } else if (humidity >= STAGNATION_THRESHOLDS.ELEVATED_HUMIDITY_PCT) {
      score += 10;
    }
  }

  if (
    temp !== null &&
    Number.isFinite(temp) &&
    temp <= STAGNATION_THRESHOLDS.COOL_TEMP_C
  ) {
    score += 15;
    drivers.push(
      `Cool surface air (${temp}°C) increases shallow nocturnal inversion likelihood.`,
    );
  }

  if (
    diurnalTempSwingC !== null &&
    diurnalTempSwingC >= STAGNATION_THRESHOLDS.LARGE_DIURNAL_SWING_C
  ) {
    score += 12;
    drivers.push(
      `Wide diurnal temperature swing (${diurnalTempSwingC}°C) favors evening radiative trapping.`,
    );
  }

  if (
    lowWindHoursNext24h !== null &&
    lowWindHoursNext24h >= STAGNATION_THRESHOLDS.PROLONGED_LOW_WIND_HOURS
  ) {
    score += 15;
    drivers.push(
      `${lowWindHoursNext24h} of the next 24 forecast hours have wind < ${STAGNATION_THRESHOLDS.LOW_WIND_FORECAST_KMH} km/h.`,
    );
  }

  const clampedScore = Math.min(100, Math.max(0, score));
  const riskLevel = classifyRiskLevel(clampedScore);

  const summary =
    riskLevel === 'High Stagnation / Inversion Risk'
      ? 'Calm winds and boundary-layer conditions favor pollutant trapping near ground level, especially overnight and early morning.'
      : riskLevel === 'Moderate Stagnation'
        ? 'Partial dispersion conditions; afternoon mixing may improve air quality temporarily before evening buildup.'
        : 'Active surface wind flow supports stronger atmospheric dispersion across the forecast horizon.';

  return {
    riskLevel,
    score: clampedScore,
    hasReliableMeteorology: true,
    windSpeedKmh: wind,
    humidityPct: humidity,
    temperatureC: temp,
    diurnalTempSwingC,
    lowWindHoursNext24h,
    drivers,
    summary,
    methodologyNote:
      'Heuristic surface meteorology indicator (wind speed, relative humidity, diurnal temperature range). Not a radiosonde vertical temperature-lapse measurement.',
  };
}

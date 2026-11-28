import type {
  AtmosphericStagnationAssessment,
  HourlyAirQualityPoint,
  StagnationRiskLevel,
  WeatherContext,
} from '../../types/vayu';

const METHODOLOGY_NOTE =
  'Surface-meteorology stagnation proxy derived strictly from observed/modelled 10 m wind speed, relative humidity, and diurnal temperature swing. Does not measure upper-air vertical temperature lapse rates directly.';

/**
 * Computes a deterministic atmospheric stagnation and surface thermal inversion risk indicator
 * strictly when reliable meteorological inputs (at least wind speed + one thermodynamic variable) exist.
 * Never fabricates weather defaults when inputs are missing.
 */
export function assessAtmosphericStagnation(
  weather: WeatherContext,
  hourlyForecast: HourlyAirQualityPoint[] = [],
): AtmosphericStagnationAssessment {
  const wind =
    weather.windSpeedKmh !== null &&
    Number.isFinite(weather.windSpeedKmh) &&
    weather.windSpeedKmh >= 0
      ? Math.round(weather.windSpeedKmh * 10) / 10
      : null;

  const humidity =
    weather.humidityPct !== null &&
    Number.isFinite(weather.humidityPct) &&
    weather.humidityPct >= 0 &&
    weather.humidityPct <= 100
      ? Math.round(weather.humidityPct * 10) / 10
      : null;

  const temp =
    weather.temperatureC !== null &&
    Number.isFinite(weather.temperatureC) &&
    weather.temperatureC >= -60 &&
    weather.temperatureC <= 65
      ? Math.round(weather.temperatureC * 10) / 10
      : null;

  const validHourlyTemps = hourlyForecast
    .slice(0, 24)
    .map((h) => h.temperatureC)
    .filter((v): v is number => v !== null && Number.isFinite(v));

  const diurnalTempSwingC =
    validHourlyTemps.length >= 6
      ? Math.round((Math.max(...validHourlyTemps) - Math.min(...validHourlyTemps)) * 10) / 10
      : null;

  const validHourlyWinds = hourlyForecast
    .slice(0, 24)
    .map((h) => h.windSpeedKmh)
    .filter((v): v is number => v !== null && Number.isFinite(v) && v >= 0);

  const lowWindHoursNext24h =
    validHourlyWinds.length >= 6
      ? validHourlyWinds.filter((w) => w < 6).length
      : null;

  // Require at least surface wind speed plus either humidity or temperature
  if (wind === null || (humidity === null && temp === null)) {
    return {
      riskLevel: 'Insufficient Data',
      score: null,
      hasReliableMeteorology: false,
      windSpeedKmh: wind,
      humidityPct: humidity,
      temperatureC: temp,
      diurnalTempSwingC,
      lowWindHoursNext24h,
      drivers: [],
      summary:
        'Meteorological wind and thermodynamic inputs are incomplete; atmospheric stagnation risk is omitted rather than estimated.',
      methodologyNote: METHODOLOGY_NOTE,
    };
  }

  let score = 0;
  const drivers: string[] = [];

  // 1. Horizontal ventilation via 10 m wind speed (0–50 pts)
  if (wind < 4) {
    score += 50;
    drivers.push(`Very calm surface wind (${wind} km/h) limits horizontal pollutant dispersion.`);
  } else if (wind < 8) {
    score += 32;
    drivers.push(`Light surface wind (${wind} km/h) slows urban boundary-layer mixing.`);
  } else if (wind < 14) {
    score += 14;
    drivers.push(`Moderate surface breeze (${wind} km/h) supports partial dispersion.`);
  } else {
    drivers.push(`Active wind speed (${wind} km/h) favors horizontal pollutant dispersion.`);
  }

  // 2. High humidity + cool boundary-layer haze / hygroscopic aerosol growth (0–25 pts)
  if (humidity !== null) {
    if (humidity >= 75) {
      score += 25;
      drivers.push(`High relative humidity (${humidity}%) promotes hygroscopic particle growth and haze persistence.`);
    } else if (humidity >= 60) {
      score += 12;
      drivers.push(`Elevated humidity (${humidity}%) can trap fine aerosols near the surface.`);
    }
  }

  // 3. Radiative cooling / nocturnal inversion proxy from wide diurnal swing & cool temperatures (0–15 pts)
  if (diurnalTempSwingC !== null && diurnalTempSwingC >= 10) {
    score += 15;
    drivers.push(`Wide diurnal temperature swing (${diurnalTempSwingC} °C) indicates strong nocturnal radiative cooling conducive to shallow morning inversions.`);
  } else if (temp !== null && temp <= 16 && wind < 8) {
    score += 10;
    drivers.push(`Cool surface air (${temp} °C) under weak winds favors shallow nocturnal inversions.`);
  }

  // 4. Multi-hour low-wind persistence across next 24h (0–10 pts)
  if (lowWindHoursNext24h !== null && lowWindHoursNext24h >= 12) {
    score += 10;
    drivers.push(`Persistent calm conditions forecast for ${lowWindHoursNext24h} of the next 24 hours (< 6 km/h).`);
  }

  const boundedScore = Math.min(100, Math.max(0, score));
  let riskLevel: StagnationRiskLevel;
  let summary: string;

  if (boundedScore >= 65) {
    riskLevel = 'High Stagnation / Inversion Risk';
    summary =
      'Weak horizontal winds and surface conditions strongly favor pollutant accumulation near ground level, especially late evening through early morning.';
  } else if (boundedScore >= 35) {
    riskLevel = 'Moderate Stagnation';
    summary =
      'Partial atmospheric mixing is expected; localized traffic and combustion plumes may linger during peak commute hours.';
  } else {
    riskLevel = 'Low Dispersion Risk';
    summary =
      'Surface winds support active atmospheric dispersion, though local roadside emissions can still elevate curbside exposure.';
  }

  return {
    riskLevel,
    score: boundedScore,
    hasReliableMeteorology: true,
    windSpeedKmh: wind,
    humidityPct: humidity,
    temperatureC: temp,
    diurnalTempSwingC,
    lowWindHoursNext24h,
    drivers,
    summary,
    methodologyNote: METHODOLOGY_NOTE,
  };
}

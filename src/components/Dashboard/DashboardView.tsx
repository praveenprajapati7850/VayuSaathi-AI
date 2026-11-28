import { useCallback, useState } from 'react';
import { ArrowRight, RefreshCw, Wind } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { useAirAnalytics } from '../../hooks/useAirAnalytics';
import type { HourlyAirQualityPoint } from '../../types/vayu';
import {
  formatReadableTimestamp,
  formatSourceShortLabel,
  getCpcbStyle,
} from '../../utils/aqiStyles';
import { ForecastChartSvg } from '../shared/ForecastChartSvg';
import { StatusBanner } from '../shared/StatusBanner';
import { PollutantTable } from './PollutantTable';
import { StagnationCard } from './StagnationCard';

export function DashboardView() {
  const {
    snapshot,
    loading,
    error,
    profile,
    refreshSnapshot,
    setLocationModalOpen,
    setActiveTab,
  } = useAppContext();

  const [selectedHourIndex, setSelectedHourIndex] = useState<number>(0);

  const { windowAnalysis, stagnation, snapshotIsStale } = useAirAnalytics(
    snapshot,
    profile.sensitivityGroups,
    2,
  );

  const handleNavigateIndoor = useCallback(
    () => setActiveTab('indoor'),
    [setActiveTab],
  );
  const handleNavigateCommute = useCallback(
    () => setActiveTab('commute'),
    [setActiveTab],
  );
  const handleNavigatePlanner = useCallback(
    () => setActiveTab('planner'),
    [setActiveTab],
  );

  if (loading && !snapshot) {
    return (
      <div
        className="space-y-6"
        aria-busy="true"
        aria-label="Loading air quality data"
      >
        <div className="h-52 animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white lg:col-span-2" />
          <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
        </div>
      </div>
    );
  }

  if (error && !snapshot) {
    return (
      <section
        className="rounded-xl border border-rose-200 bg-white p-8"
        role="alert"
      >
        <h2 className="text-lg font-semibold text-slate-900">
          Unable to load air-quality forecast
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">{error}</p>
        <p className="mt-2 text-xs text-slate-500">
          VayuSaathi AI never substitutes fabricated live AQI values when upstream data providers are unreachable.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void refreshSnapshot(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap"
          >
            <RefreshCw aria-hidden="true" className="h-4 w-4" />
            Retry Data Fetch
          </button>
          <button
            type="button"
            onClick={() => setLocationModalOpen(true)}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap"
          >
            Switch City
          </button>
        </div>
      </section>
    );
  }

  if (!snapshot) return null;

  const cpcbStyle = getCpcbStyle(snapshot.cpcb.category);
  const hourly = snapshot.hourlyForecast;
  const clampedSelectedIndex = Math.min(
    selectedHourIndex,
    Math.max(0, hourly.length - 1),
  );
  const inspectedHour: HourlyAirQualityPoint | undefined =
    hourly[clampedSelectedIndex];

  return (
    <div className="space-y-8">
      {error && (
        <StatusBanner variant="warning" urgent>
          Refresh could not complete ({error}). Showing last validated snapshot from{' '}
          <span className="font-mono">
            {formatReadableTimestamp(snapshot.fetchedAtIso)}
          </span>
          .
        </StatusBanner>
      )}

      {(snapshotIsStale || snapshot.staleDataWarnings.length > 0) && (
        <StatusBanner variant="warning">
          {snapshotIsStale && (
            <p>
              This snapshot was fetched more than 20 minutes ago. Click Refresh to check for updated atmospheric data.
            </p>
          )}
          {snapshot.staleDataWarnings.map((warn) => (
            <p key={warn} className="mt-1 first:mt-0">
              {warn}
            </p>
          ))}
        </StatusBanner>
      )}

      {/* Primary Focal Anchor: CPCB AQI Overview */}
      <section
        aria-label="CPCB air quality summary"
        className="rounded-xl border border-slate-200 bg-white p-6 lg:p-8"
      >
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <span className="font-medium text-slate-700">
                {snapshot.cpcb.classificationLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span>{snapshot.sourceLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                Updated {formatReadableTimestamp(snapshot.fetchedAtIso)}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {snapshot.location.lat.toFixed(2)}°N, {snapshot.location.lon.toFixed(2)}°E
              </span>
            </div>

            <div className="mt-4 flex flex-wrap items-baseline gap-4">
              <div className="font-mono text-5xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-6xl">
                {snapshot.cpcb.aqi !== null ? snapshot.cpcb.aqi : '—'}
              </div>
              <div>
                <p className={`text-lg font-semibold ${cpcbStyle.textClass}`}>
                  <span aria-hidden="true" className="mr-1.5">
                    {cpcbStyle.symbol}
                  </span>
                  {snapshot.cpcb.category}
                  <span className="ml-2 font-mono text-xs font-normal text-slate-500">
                    CPCB Breakpoints ({cpcbStyle.rangeLabel})
                  </span>
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  {snapshot.cpcb.dominantLabel
                    ? `Dominant pollutant: ${snapshot.cpcb.dominantLabel} · ${snapshot.cpcb.availableCount}/6 pollutants evaluated`
                    : snapshot.cpcb.methodologyNote}
                </p>
              </div>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-slate-700">
              {snapshot.cpcb.healthAdvisory}
            </p>
            {snapshot.cpcb.severeScaleNote && (
              <p className="mt-2 text-xs text-rose-800">
                {snapshot.cpcb.severeScaleNote}
              </p>
            )}
          </div>

          <div className="flex flex-col justify-between gap-5 border-t border-slate-200 pt-5 lg:w-72 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
            <div className="grid grid-cols-3 gap-3 lg:grid-cols-1 lg:gap-2.5">
              <div className="flex flex-col gap-0.5 lg:flex-row lg:items-baseline lg:justify-between">
                <span className="text-xs text-slate-500">Temperature</span>
                <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  {snapshot.weather.temperatureC !== null
                    ? `${snapshot.weather.temperatureC} °C`
                    : '—'}
                </span>
              </div>
              <div className="flex flex-col gap-0.5 lg:flex-row lg:items-baseline lg:justify-between">
                <span className="text-xs text-slate-500">Humidity</span>
                <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  {snapshot.weather.humidityPct !== null
                    ? `${snapshot.weather.humidityPct}%`
                    : '—'}
                </span>
              </div>
              <div className="flex flex-col gap-0.5 lg:flex-row lg:items-baseline lg:justify-between">
                <span className="text-xs text-slate-500">Wind Speed</span>
                <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  {snapshot.weather.windSpeedKmh !== null
                    ? `${snapshot.weather.windSpeedKmh} km/h`
                    : '—'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleNavigatePlanner}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap"
            >
              Build Personalized Routine
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        </div>

        {windowAnalysis && (
          <div className="mt-6 border-t border-slate-200 pt-5">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
              <div className="max-w-3xl space-y-1">
                <p className="text-xs font-medium text-slate-500">
                  Forecast-Driven Activity Window (Next 24 Hours · Threshold AQI ≤{' '}
                  {windowAnalysis.appliedAqiThreshold})
                </p>
                <p className="text-sm text-slate-800">
                  {windowAnalysis.summaryReason}
                </p>
                {windowAnalysis.pollutantConflictNote && (
                  <p className="text-xs text-amber-800">
                    {windowAnalysis.pollutantConflictNote}
                  </p>
                )}
                <p className="text-[11px] text-slate-500">
                  {windowAnalysis.medicalSafetyDisclaimer}
                </p>
              </div>
              {windowAnalysis.bestWindow && (
                <div className="shrink-0 text-left md:text-right">
                  <p className="text-xs text-slate-500">
                    {windowAnalysis.hasLowerExposureOutdoorWindow
                      ? 'Lower-Exposure 2h Block'
                      : 'Outdoor Guidance'}
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {windowAnalysis.hasLowerExposureOutdoorWindow
                      ? `${windowAnalysis.bestWindow.startLabel} – ${windowAnalysis.bestWindow.endLabel} (AQI ${windowAnalysis.bestWindow.avgAqi})`
                      : `Elevated (All > AQI ${windowAnalysis.appliedAqiThreshold})`}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* 24-Hour Hourly Forecast SVG Chart + Pollutant Breakdown Table */}
      <div className="grid grid-cols-1 gap-8 xl:grid-cols-12">
        <section
          aria-labelledby="forecast-heading"
          className="min-w-0 rounded-xl border border-slate-200 bg-white p-6 xl:col-span-7"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <h2
                id="forecast-heading"
                className="text-base font-semibold text-slate-900"
              >
                24-Hour PM2.5 &amp; Indicative CPCB AQI Trajectory
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Select any hour bar or keyboard selector to inspect predicted concentration and weather dispersion.
              </p>
            </div>
            {inspectedHour && (
              <div className="text-right font-mono text-xs text-slate-700 tabular-nums">
                <span className="font-semibold text-slate-900">
                  {inspectedHour.hourLabel}
                </span>{' '}
                · PM2.5 {inspectedHour.pm25 ?? '—'} µg/m³ · AQI{' '}
                {inspectedHour.estimatedAqi ?? '—'} ({inspectedHour.category})
              </div>
            )}
          </div>

          <ForecastChartSvg
            hourly={hourly}
            selectedIndex={clampedSelectedIndex}
            onSelectIndex={setSelectedHourIndex}
          />

          {inspectedHour && (
            <div className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-4">
              <div>
                <p className="text-xs text-slate-500">PM2.5</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  {inspectedHour.pm25 ?? '—'}{' '}
                  <span className="text-xs font-normal text-slate-500">µg/m³</span>
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">PM10</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  {inspectedHour.pm10 ?? '—'}{' '}
                  <span className="text-xs font-normal text-slate-500">µg/m³</span>
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Wind Dispersion</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  {inspectedHour.windSpeedKmh ?? '—'}{' '}
                  <span className="text-xs font-normal text-slate-500">km/h</span>
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">CPCB Category</p>
                <p
                  className={`mt-0.5 text-sm font-semibold ${getCpcbStyle(inspectedHour.category).textClass}`}
                >
                  <span aria-hidden="true">
                    {getCpcbStyle(inspectedHour.category).symbol}{' '}
                  </span>
                  {inspectedHour.category}
                </p>
              </div>
            </div>
          )}
        </section>

        <PollutantTable
          pollutants={snapshot.currentPollutants}
          cpcb={snapshot.cpcb}
          onNavigateIndoor={handleNavigateIndoor}
          onNavigateCommute={handleNavigateCommute}
        />
      </div>

      {/* Atmospheric Stagnation & Inversion Indicator */}
      {stagnation && <StagnationCard stagnation={stagnation} />}

      {/* Data Provenance & Transparency Strip */}
      <section
        aria-labelledby="provenance-heading"
        className="rounded-xl border border-slate-200 bg-white p-6"
      >
        <div className="flex items-start gap-3">
          <Wind
            aria-hidden="true"
            className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
          />
          <div className="space-y-2">
            <h2
              id="provenance-heading"
              className="text-sm font-semibold text-slate-900"
            >
              Data Source &amp; Methodology Transparency
            </h2>
            <p className="text-xs text-slate-600">
              Classification:{' '}
              <span className="font-medium text-slate-800">
                {snapshot.cpcb.classificationLabel}
              </span>{' '}
              · Primary source:{' '}
              <span className="font-medium text-slate-800">
                {formatSourceShortLabel(snapshot.primarySource)}
              </span>
              {snapshot.stationDetails && (
                <>
                  {' '}· Nearest station: {snapshot.stationDetails.stationName}
                  {snapshot.stationDetails.distanceKm !== null
                    ? ` (${snapshot.stationDetails.distanceKm} km away)`
                    : ''}
                  {snapshot.stationDetails.isStale ? ' (stale — excluded)' : ''}
                </>
              )}{' '}
              · Cache status:{' '}
              {snapshot.cacheStatus === 'hit'
                ? 'Served from TTL cache'
                : 'Fresh upstream fetch'}
            </p>
            <p className="text-xs text-slate-600">
              {snapshot.cpcb.methodologyNote}
            </p>
            <ul className="list-disc space-y-1 pl-4 text-xs text-slate-500">
              {snapshot.sourceLimitations.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}

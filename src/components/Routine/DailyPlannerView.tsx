import { useCallback, useMemo, type FormEvent } from 'react';
import { Sparkles } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { useDailyRoutine } from '../../hooks/useDailyRoutine';
import { TRANSPORT_MODE_SPECS } from '../../lib/aqiCompute';
import type {
  CookingFuelType,
  HouseholdProfile,
  SensitivityGroup,
  SupportedLanguage,
  TransportModeId,
} from '../../types/vayu';
import { CopyButton } from '../shared/CopyButton';
import { SectionCard } from '../shared/SectionCard';

const SENSITIVITY_OPTIONS: Array<{ id: SensitivityGroup; label: string }> = [
  { id: 'general-adult', label: 'General Adult' },
  { id: 'children', label: 'Children (< 12 yrs)' },
  { id: 'seniors', label: 'Older Adults (60+)' },
  { id: 'asthma-respiratory', label: 'Asthma / Respiratory Sensitivity' },
  { id: 'outdoor-runner', label: 'Outdoor Runner / Cyclist' },
  { id: 'remote-worker', label: 'Work From Home' },
];

const LANGUAGE_OPTIONS: Array<{ id: SupportedLanguage; label: string }> = [
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी (Hindi)' },
  { id: 'mr', label: 'मराठी (Marathi)' },
  { id: 'ta', label: 'தமிழ் (Tamil)' },
  { id: 'bn', label: 'বাংলা (Bengali)' },
];

export function DailyPlannerView() {
  const { location, snapshot, profile, updateProfile, announceStatus } =
    useAppContext();

  const { result, loading, error, generate } = useDailyRoutine(
    location,
    profile,
    announceStatus,
  );

  const toggleSensitivity = useCallback(
    (group: SensitivityGroup) => {
      const exists = profile.sensitivityGroups.includes(group);
      const next = exists
        ? profile.sensitivityGroups.filter((g) => g !== group)
        : [...profile.sensitivityGroups, group];
      if (next.length === 0) return;
      updateProfile({ ...profile, sensitivityGroups: next });
    },
    [profile, updateProfile],
  );

  const handleSubmit = useCallback(
    (e: FormEvent) => {
      e.preventDefault();
      void generate();
    },
    [generate],
  );

  const copyablePlanText = useMemo(() => {
    if (!result) return '';
    return [
      `VayuSaathi AI Action Plan — ${result.groundedFacts.locationName}`,
      `CPCB AQI: ${result.groundedFacts.aqi ?? 'N/A'} (${result.groundedFacts.category})`,
      `Headline: ${result.plan.headline}`,
      '',
      'WHY THIS, WHY NOW:',
      ...result.plan.whyThisWhyNowCards.map(
        (c, i) =>
          `${i + 1}. ${c.actionTitle}\n   Why this: ${c.whyThis}\n   Why now: ${c.whyNow}\n   Impact: ${c.whatIsImpact}`,
      ),
      '',
      'DAILY SCHEDULE:',
      ...result.plan.scheduleSlots.map(
        (s) => `- ${s.timeWindow} (${s.indoorOutdoor}): ${s.activity} — ${s.guidance}`,
      ),
      '',
      `Note: ${result.plan.cautionNotice}`,
    ].join('\n');
  }, [result]);

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5"
      >
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Household &amp; Lifestyle Profile
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Your routine is grounded strictly in {location.name}&rsquo;s validated 24-hour forecast and deterministic exposure math.
          </p>
        </div>

        <fieldset>
          <legend className="text-xs font-medium text-slate-700">
            Household Sensitivity Groups
          </legend>
          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {SENSITIVITY_OPTIONS.map((opt) => {
              const checked = profile.sensitivityGroups.includes(opt.id);
              return (
                <label
                  key={opt.id}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-xs transition-colors ${
                    checked
                      ? 'border-teal-700 bg-teal-50/60 text-slate-900 font-medium'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleSensitivity(opt.id)}
                    className="h-4 w-4 accent-teal-700 focus-visible:outline-2 focus-visible:outline-teal-700"
                  />
                  <span>{opt.label}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="planner-commute-mode"
              className="block text-xs font-medium text-slate-700"
            >
              Primary Commute Mode
            </label>
            <select
              id="planner-commute-mode"
              value={profile.commuteMode}
              onChange={(e) =>
                updateProfile({
                  ...profile,
                  commuteMode: e.target.value as TransportModeId,
                })
              }
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/30"
            >
              {(Object.keys(TRANSPORT_MODE_SPECS) as TransportModeId[]).map((id) => (
                <option key={id} value={id}>
                  {TRANSPORT_MODE_SPECS[id].label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="planner-commute-dist"
              className="block text-xs font-medium text-slate-700"
            >
              One-Way Distance (km)
            </label>
            <input
              id="planner-commute-dist"
              type="number"
              min={0.5}
              max={120}
              step={0.5}
              value={profile.commuteDistanceKm}
              onChange={(e) => {
                const val = Number(e.target.value);
                if (Number.isFinite(val) && val > 0) {
                  updateProfile({ ...profile, commuteDistanceKm: val });
                }
              }}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/30"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="planner-cooking-fuel"
              className="block text-xs font-medium text-slate-700"
            >
              Primary Cooking Fuel
            </label>
            <select
              id="planner-cooking-fuel"
              value={profile.cookingFuel}
              onChange={(e) =>
                updateProfile({
                  ...profile,
                  cookingFuel: e.target.value as CookingFuelType,
                })
              }
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/30"
            >
              <option value="lpg">LPG / Piped Gas</option>
              <option value="induction">Electric / Induction</option>
              <option value="biomass-kerosene">Biomass / Kerosene</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="planner-language"
              className="block text-xs font-medium text-slate-700"
            >
              Advisory Language
            </label>
            <select
              id="planner-language"
              value={profile.language}
              onChange={(e) =>
                updateProfile({
                  ...profile,
                  language: e.target.value as SupportedLanguage,
                })
              }
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/30"
            >
              {LANGUAGE_OPTIONS.map((lang) => (
                <option key={lang.id} value={lang.id}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="planner-outdoor-pref"
              className="block text-xs font-medium text-slate-700"
            >
              Preferred Outdoor Slot
            </label>
            <select
              id="planner-outdoor-pref"
              value={profile.preferredOutdoorWindow}
              onChange={(e) =>
                updateProfile({
                  ...profile,
                  preferredOutdoorWindow:
                    e.target.value as HouseholdProfile['preferredOutdoorWindow'],
                })
              }
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/30"
            >
              <option value="early-morning">Morning (6–9 AM)</option>
              <option value="midday">Midday (12–4 PM)</option>
              <option value="evening">Evening (5–8 PM)</option>
            </select>
          </div>

          <div className="flex items-end pb-2">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-800">
              <input
                type="checkbox"
                checked={profile.hasPurifier}
                onChange={(e) =>
                  updateProfile({ ...profile, hasPurifier: e.target.checked })
                }
                className="h-4 w-4 accent-teal-700 focus-visible:outline-2 focus-visible:outline-teal-700"
              />
              <span>HEPA air purifier at home</span>
            </label>
          </div>
        </div>

        <div>
          <label
            htmlFor="planner-custom-context"
            className="block text-xs font-medium text-slate-700"
          >
            Optional Routine Context (max 200 chars)
          </label>
          <textarea
            id="planner-custom-context"
            rows={2}
            maxLength={200}
            value={profile.customContext ?? ''}
            onChange={(e) =>
              updateProfile({ ...profile, customContext: e.target.value })
            }
            placeholder="e.g., School drop-off at 7:45 AM, evening walk with grandfather..."
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/30"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap"
        >
          <Sparkles aria-hidden="true" className="h-4 w-4" />
          {loading ? 'Generating Grounded Routine...' : 'Generate Personalized Plan'}
        </button>

        {error && (
          <p className="text-xs text-rose-700" role="alert">
            {error}
          </p>
        )}
      </form>

      <div className="space-y-6 lg:col-span-7">
        {!result ? (
          <SectionCard className="flex h-full flex-col justify-center p-8">
            <h2 className="text-lg font-semibold text-slate-900">
              Evidence-Backed Daily Routine &amp; &ldquo;Why This, Why Now?&rdquo;
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
              Configure your household profile on the left and generate a forecast-grounded schedule for{' '}
              <span className="font-medium text-slate-900">{location.name}</span>
              {snapshot?.cpcb.aqi !== null && snapshot?.cpcb.aqi !== undefined
                ? ` (current CPCB AQI ${snapshot.cpcb.aqi} · ${snapshot.cpcb.category})`
                : ''}
              .
            </p>
            <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-6 sm:grid-cols-3">
              <div>
                <p className="text-xs font-semibold text-slate-900">1. Why This</p>
                <p className="mt-1 text-xs text-slate-500">
                  Cites the exact dominant pollutant and CPCB category affecting your area.
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-900">2. Why Now</p>
                <p className="mt-1 text-xs text-slate-500">
                  Ranks contiguous forecast hours using sensitivity-adjusted thresholds — never treats lower exposure as medical clearance.
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-900">3. Quantified Impact</p>
                <p className="mt-1 text-xs text-slate-500">
                  Reports modelled particulate differences and operational CO₂ deltas — omitting exposure numbers when ambient PM2.5 is missing.
                </p>
              </div>
            </div>
          </SectionCard>
        ) : (
          <div className="space-y-6">
            <SectionCard>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
                    <span>
                      {result.generationMode === 'gemini-structured'
                        ? `Gemini Structured Plan (${result.modelUsed})`
                        : 'Deterministic Rule-Based Plan (Fallback)'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      CPCB AQI {result.groundedFacts.aqi ?? 'N/A'} (
                      {result.groundedFacts.category})
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{result.groundedFacts.classificationLabel}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Data freshness: {result.groundedFacts.dataFreshnessNote}
                  </p>
                  <h2 className="mt-2 text-lg font-semibold text-slate-900">
                    {result.plan.headline}
                  </h2>
                </div>
                <CopyButton
                  text={copyablePlanText}
                  label="Copy Action Plan"
                  copiedLabel="Copied Plan"
                />
              </div>

              {result.fallbackReason && (
                <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-xs text-amber-900">
                  {result.fallbackReason}
                </p>
              )}

              <p className="mt-3 text-xs text-slate-600">
                {result.plan.cautionNotice}
              </p>
            </SectionCard>

            <SectionCard>
              <h3 className="text-base font-semibold text-slate-900">
                Why This, Why Now?
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">
                Each recommendation states its environmental trigger, timing rationale, household fit, estimated impact, assumptions, confidence, and limitations.
              </p>

              <div className="mt-5 divide-y divide-slate-200">
                {result.plan.whyThisWhyNowCards.map((card, index) => (
                  <article
                    key={card.id || index}
                    className="py-5 first:pt-0 last:pb-0"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h4 className="text-sm font-semibold text-slate-900">
                        {String(index + 1).padStart(2, '0')}. {card.actionTitle}
                      </h4>
                      <span className="text-xs font-medium text-slate-600">
                        Priority: {card.priority} · Confidence: {card.confidenceLevel} · {card.evidenceBasis}
                      </span>
                    </div>

                    <dl className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <div>
                        <dt className="text-xs font-medium text-slate-600">
                          Why this?
                        </dt>
                        <dd className="mt-1 text-xs leading-relaxed text-slate-800">
                          {card.whyThis}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium text-slate-600">
                          Why now?
                        </dt>
                        <dd className="mt-1 text-xs leading-relaxed text-slate-800">
                          {card.whyNow}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium text-teal-800">
                          What is the impact?
                        </dt>
                        <dd className="mt-1 text-xs leading-relaxed font-medium text-slate-900">
                          {card.whatIsImpact}
                        </dd>
                      </div>
                    </dl>

                    <dl className="mt-3 grid grid-cols-1 gap-3 rounded-lg border border-slate-100 bg-slate-50/70 p-3 text-[11px] sm:grid-cols-3">
                      <div>
                        <dt className="font-semibold text-slate-700">Household Fit</dt>
                        <dd className="mt-0.5 leading-relaxed text-slate-600">
                          {card.householdFit}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-slate-700">Assumptions</dt>
                        <dd className="mt-0.5 leading-relaxed text-slate-600">
                          {card.assumptions}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-slate-700">
                          Uncertainty &amp; Limitations
                        </dt>
                        <dd className="mt-0.5 leading-relaxed text-slate-600">
                          {card.limitations}
                        </dd>
                      </div>
                    </dl>
                  </article>
                ))}
              </div>
            </SectionCard>

            <SectionCard>
              <h3 className="text-base font-semibold text-slate-900">
                Recommended Daily Schedule
              </h3>
              <div className="mt-4 divide-y divide-slate-100">
                {result.plan.scheduleSlots.map((slot, idx) => (
                  <div
                    key={`${slot.timeWindow}-${idx}`}
                    className="grid grid-cols-1 gap-2 py-4 first:pt-0 last:pb-0 sm:grid-cols-12"
                  >
                    <div className="sm:col-span-4">
                      <p className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        {slot.timeWindow}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {slot.indoorOutdoor}
                      </p>
                    </div>
                    <div className="sm:col-span-8">
                      <p className="text-sm font-medium text-slate-900">
                        {slot.activity}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        {slot.guidance}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-teal-800 tabular-nums">
                        {slot.exposureNote}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </SectionCard>
          </div>
        )}
      </div>
    </div>
  );
}

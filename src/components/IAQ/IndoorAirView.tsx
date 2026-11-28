import { useMemo, useState } from 'react';
import { useAppContext } from '../../context/AppContext';
import { useAirAnalytics } from '../../hooks/useAirAnalytics';
import { useIndoorExposureModel } from '../../hooks/useExposureComparison';
import { INDOOR_MODEL_BOUNDS } from '../../lib/aqiCompute';
import type {
  CookingFuelType,
  RoomInput,
  VentilationHabit,
} from '../../types/vayu';
import { SectionCard } from '../shared/SectionCard';

const ROOM_PRESETS: Array<{
  label: string;
  lengthFt: number;
  widthFt: number;
  heightFt: number;
}> = [
  { label: 'Compact Bedroom (12×10 ft)', lengthFt: 12, widthFt: 10, heightFt: 9.5 },
  { label: 'Master Bedroom (15×12 ft)', lengthFt: 15, widthFt: 12, heightFt: 10 },
  { label: 'Living Room (20×14 ft)', lengthFt: 20, widthFt: 14, heightFt: 10 },
];

export function IndoorAirView() {
  const { snapshot, profile } = useAppContext();
  const { ambientPm25, windowAnalysis } = useAirAnalytics(
    snapshot,
    profile.sensitivityGroups,
    2,
  );

  const [roomName, setRoomName] = useState('Master Bedroom');
  const [lengthFt, setLengthFt] = useState(15);
  const [widthFt, setWidthFt] = useState(12);
  const [heightFt, setHeightFt] = useState(10);
  const [cookingFuel, setCookingFuel] = useState<CookingFuelType>('lpg');
  const [ventilation, setVentilation] = useState<VentilationHabit>('closed-ac');
  const [existingPurifierCadr, setExistingPurifierCadr] = useState(180);

  const rawRoomInput = useMemo<RoomInput>(
    () => ({
      roomName,
      lengthFt,
      widthFt,
      heightFt,
      cookingFuel,
      ventilation,
      existingPurifierCadrM3h: existingPurifierCadr,
      outdoorPm25: ambientPm25,
    }),
    [
      roomName,
      lengthFt,
      widthFt,
      heightFt,
      cookingFuel,
      ventilation,
      existingPurifierCadr,
      ambientPm25,
    ],
  );

  const { cadrResult, interventions } = useIndoorExposureModel(
    rawRoomInput,
    windowAnalysis?.cleanestHourLabel ?? null,
  );

  const { sizing, concentrationScenario, scenarioUnavailableReason } = cadrResult;

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <SectionCard className="space-y-5 lg:col-span-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Room Dimensions &amp; Sources
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Enter room geometry to calculate deterministic HEPA CADR requirements (4–5 ACH), kept separate from modelled concentration scenarios.
            </p>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-600">Quick Room Presets</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {ROOM_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setRoomName(preset.label.split(' (')[0]);
                    setLengthFt(preset.lengthFt);
                    setWidthFt(preset.widthFt);
                    setHeightFt(preset.heightFt);
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-700 hover:text-teal-800 focus-visible:outline-2 focus-visible:outline-teal-700 whitespace-nowrap"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="indoor-room-name"
              className="block text-xs font-medium text-slate-700"
            >
              Room Label
            </label>
            <input
              id="indoor-room-name"
              type="text"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/30"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="indoor-length"
                className="block text-xs font-medium text-slate-700"
              >
                Length (ft)
              </label>
              <input
                id="indoor-length"
                type="number"
                min={INDOOR_MODEL_BOUNDS.minHorizontalFt}
                max={INDOOR_MODEL_BOUNDS.maxHorizontalFt}
                step={0.5}
                value={lengthFt}
                onChange={(e) =>
                  setLengthFt(
                    Number(e.target.value) || INDOOR_MODEL_BOUNDS.minHorizontalFt,
                  )
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/30"
              />
            </div>
            <div>
              <label
                htmlFor="indoor-width"
                className="block text-xs font-medium text-slate-700"
              >
                Width (ft)
              </label>
              <input
                id="indoor-width"
                type="number"
                min={INDOOR_MODEL_BOUNDS.minHorizontalFt}
                max={INDOOR_MODEL_BOUNDS.maxHorizontalFt}
                step={0.5}
                value={widthFt}
                onChange={(e) =>
                  setWidthFt(
                    Number(e.target.value) || INDOOR_MODEL_BOUNDS.minHorizontalFt,
                  )
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/30"
              />
            </div>
            <div>
              <label
                htmlFor="indoor-height"
                className="block text-xs font-medium text-slate-700"
              >
                Ceiling (ft)
              </label>
              <input
                id="indoor-height"
                type="number"
                min={INDOOR_MODEL_BOUNDS.minHeightFt}
                max={INDOOR_MODEL_BOUNDS.maxHeightFt}
                step={0.5}
                value={heightFt}
                onChange={(e) =>
                  setHeightFt(
                    Number(e.target.value) || INDOOR_MODEL_BOUNDS.minHeightFt,
                  )
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/30"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="indoor-cooking"
                className="block text-xs font-medium text-slate-700"
              >
                Household Cooking Source
              </label>
              <select
                id="indoor-cooking"
                value={cookingFuel}
                onChange={(e) => setCookingFuel(e.target.value as CookingFuelType)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/30"
              >
                <option value="induction">Induction / Electric</option>
                <option value="lpg">LPG / Piped Gas</option>
                <option value="biomass-kerosene">Biomass / Kerosene</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="indoor-vent"
                className="block text-xs font-medium text-slate-700"
              >
                Typical Ventilation Habit
              </label>
              <select
                id="indoor-vent"
                value={ventilation}
                onChange={(e) => setVentilation(e.target.value as VentilationHabit)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/30"
              >
                <option value="closed-ac">Closed Windows / AC</option>
                <option value="exhaust-only">Exhaust Fan + Cracked Window</option>
                <option value="cross-ventilation">Open Cross-Ventilation</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="indoor-cadr"
              className="block text-xs font-medium text-slate-700"
            >
              Existing Purifier Rated CADR (m³/h — enter 0 if none)
            </label>
            <input
              id="indoor-cadr"
              type="number"
              min={0}
              max={INDOOR_MODEL_BOUNDS.maxPurifierCadrM3h}
              step={10}
              value={existingPurifierCadr}
              onChange={(e) =>
                setExistingPurifierCadr(Math.max(0, Number(e.target.value) || 0))
              }
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/30"
            />
          </div>
        </SectionCard>

        <SectionCard className="space-y-6 lg:col-span-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="text-xs text-slate-500">
                Deterministic CADR Sizing · Outdoor PM2.5 reference:{' '}
                <span className="font-mono tabular-nums">
                  {ambientPm25 !== null ? `${ambientPm25} µg/m³` : 'Unavailable'}
                </span>
              </p>
              <h2 className="mt-1 text-lg font-semibold text-slate-900">
                {roomName} — CADR Requirements
              </h2>
            </div>
            <span
              className={`text-xs font-semibold ${
                sizing.purifierAdequacy === 'Adequate'
                  ? 'text-emerald-700'
                  : sizing.purifierAdequacy === 'Undersized'
                    ? 'text-amber-700'
                    : 'text-slate-600'
              }`}
            >
              Current Purifier: {sizing.purifierAdequacy} ({sizing.currentAch} ACH)
            </span>
          </div>

          <div className="grid grid-cols-3 gap-4 border-y border-slate-200 py-5">
            <div>
              <p className="text-xs text-slate-500">Room Volume</p>
              <p className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
                {sizing.volumeM3}{' '}
                <span className="text-xs font-normal text-slate-500">m³</span>
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-slate-400 tabular-nums">
                {sizing.areaSqFt} sq ft ({sizing.volumeFt3} ft³)
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Baseline CADR (4 ACH)</p>
              <p className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
                {sizing.requiredCadrBaselineM3h}{' '}
                <span className="text-xs font-normal text-slate-500">m³/h</span>
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">Everyday sizing</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">High-AQI CADR (5 ACH)</p>
              <p className="mt-1 font-mono text-xl font-bold text-teal-800 tabular-nums">
                {sizing.requiredCadrHighPollutionM3h}{' '}
                <span className="text-xs font-normal text-slate-500">m³/h</span>
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">Poor / Severe days</p>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Modelled Indoor PM2.5 Scenario (Not a Sensor Reading)
            </h3>
            {concentrationScenario ? (
              <div className="mt-3 space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-slate-500">
                      Illustrative Scenario (Current Purifier)
                    </p>
                    <p className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
                      {concentrationScenario.estimatedIndoorPm25}{' '}
                      <span className="text-xs font-normal text-slate-500">µg/m³</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">
                      Illustrative Scenario (At 5 ACH Target)
                    </p>
                    <p className="mt-1 font-mono text-xl font-bold text-emerald-700 tabular-nums">
                      {concentrationScenario.estimatedWithRecommendedPurifierPm25}{' '}
                      <span className="text-xs font-normal text-slate-500">µg/m³</span>
                    </p>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-slate-600">
                  {concentrationScenario.disclaimer}
                </p>
              </div>
            ) : (
              <p className="mt-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                {scenarioUnavailableReason}
              </p>
            )}
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Documented Model Assumptions
            </h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-600">
              {cadrResult.assumptions.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </SectionCard>
      </div>

      <SectionCard>
        <h2 className="text-base font-semibold text-slate-900">
          Affordable Indoor Air Improvements
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Practical zero-cost and low-cost source control steps tailored to your cooking fuel and local forecast.
        </p>

        <div className="mt-5 divide-y divide-slate-200">
          {interventions.map((tip) => (
            <div
              key={tip.id}
              className="grid grid-cols-1 gap-3 py-4 first:pt-0 last:pb-0 md:grid-cols-12"
            >
              <div className="md:col-span-4">
                <p className="text-sm font-semibold text-slate-900">{tip.title}</p>
                <p className="mt-1 text-xs font-medium text-teal-800">
                  {tip.costTier} · {tip.timingNote}
                </p>
              </div>
              <div className="md:col-span-4">
                <p className="text-xs font-medium text-slate-500">
                  Mechanism &amp; Benefit
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-800">
                  {tip.expectedImpact}
                </p>
              </div>
              <div className="md:col-span-4">
                <p className="text-xs font-medium text-slate-500">Why It Works</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {tip.whyItWorks}
                </p>
              </div>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}

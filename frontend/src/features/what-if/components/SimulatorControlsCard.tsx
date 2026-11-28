import { memo } from 'react';
import type { TransportModeId } from '@vayu/shared';
import { SectionCard } from '../../../components/SectionCard';
import {
  getTransportModeOptions,
  parseTransportModeId,
} from '../../../utils/formParsers';

const MODE_OPTIONS = getTransportModeOptions();

interface SimulatorControlsCardProps {
  simBaseline: TransportModeId;
  simTarget: TransportModeId;
  simDistanceKm: number;
  simTripsPerWeek: number;
  onChangeBaseline: (mode: TransportModeId) => void;
  onChangeTarget: (mode: TransportModeId) => void;
  onChangeDistanceKm: (km: number) => void;
  onChangeTripsPerWeek: (trips: number) => void;
}

/**
 * Baseline vs. target commute scenario controls with quick presets and 44px touch targets.
 *
 * @param props - Scenario input values and change handlers.
 * @returns Controlled scenario selector `<SectionCard>`.
 * @complexity O(1)
 */
export const SimulatorControlsCard = memo(function SimulatorControlsCard({
  simBaseline,
  simTarget,
  simDistanceKm,
  simTripsPerWeek,
  onChangeBaseline,
  onChangeTarget,
  onChangeDistanceKm,
  onChangeTripsPerWeek,
}: SimulatorControlsCardProps) {
  return (
    <SectionCard className="space-y-5 lg:col-span-5">
      <div>
        <h2 className="text-base font-semibold text-slate-900">
          What-If Lifestyle Shift Scenario
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Quantify operational CO₂ deltas, modelled particulate exposure trade-offs, and
          travel time impact when switching transport modes.
        </p>
      </div>

      <div>
        <label
          htmlFor="sim-baseline-mode"
          className="block text-xs font-medium text-slate-800"
        >
          Current (Baseline) Mode
        </label>
        <select
          id="sim-baseline-mode"
          value={simBaseline}
          onChange={(e) =>
            onChangeBaseline(parseTransportModeId(e.target.value, simBaseline))
          }
          className="mt-1.5 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700"
        >
          {MODE_OPTIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          htmlFor="sim-target-mode"
          className="block text-xs font-medium text-slate-800"
        >
          Alternative (Target) Mode
        </label>
        <select
          id="sim-target-mode"
          value={simTarget}
          onChange={(e) =>
            onChangeTarget(parseTransportModeId(e.target.value, simTarget))
          }
          className="mt-1.5 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700"
        >
          {MODE_OPTIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="sim-distance"
            className="block text-xs font-medium text-slate-800"
          >
            One-Way Distance (km)
          </label>
          <input
            id="sim-distance"
            type="number"
            inputMode="decimal"
            min={0.5}
            max={120}
            step={0.5}
            value={simDistanceKm}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v) && v > 0) onChangeDistanceKm(v);
            }}
            className="mt-1.5 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-teal-700"
          />
        </div>

        <div>
          <label htmlFor="sim-trips" className="block text-xs font-medium text-slate-800">
            One-Way Trips / Week
          </label>
          <input
            id="sim-trips"
            type="number"
            inputMode="numeric"
            min={1}
            max={28}
            step={1}
            value={simTripsPerWeek}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v) && v >= 1) onChangeTripsPerWeek(Math.round(v));
            }}
            className="mt-1.5 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-teal-700"
          />
        </div>
      </div>

      <div className="border-t border-slate-100 pt-4">
        <p className="text-xs font-medium text-slate-700">Quick Scenarios</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              onChangeBaseline('solo-petrol-car');
              onChangeTarget('metro-rail');
              onChangeTripsPerWeek(10);
            }}
            className="min-h-11 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:border-teal-700 hover:text-teal-800 whitespace-nowrap"
          >
            Solo Car → Metro (5 days)
          </button>
          <button
            type="button"
            onClick={() => {
              onChangeBaseline('solo-petrol-car');
              onChangeTarget('carpool-3');
              onChangeTripsPerWeek(10);
            }}
            className="min-h-11 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:border-teal-700 hover:text-teal-800 whitespace-nowrap"
          >
            Solo Car → Carpool (3 riders)
          </button>
        </div>
      </div>
    </SectionCard>
  );
});

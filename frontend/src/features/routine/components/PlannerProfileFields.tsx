import { memo } from 'react';
import type { HouseholdProfile } from '@vayu/shared';
import {
  getTransportModeOptions,
  parseCookingFuel,
  parseOutdoorWindow,
  parseSupportedLanguage,
  parseTransportModeId,
} from '../../../utils/formParsers';
import { LANGUAGE_OPTIONS } from './SensitivitySelector';

interface PlannerProfileFieldsProps {
  profile: HouseholdProfile;
  onUpdateProfile: (next: HouseholdProfile) => void;
}

const MODE_OPTIONS = getTransportModeOptions();

/**
 * Household commute, cooking fuel, language, outdoor slot, and HEPA purifier controls.
 *
 * @param props - Active household profile and update callback.
 * @returns Grouped accessible form controls.
 * @complexity O(1)
 */
export const PlannerProfileFields = memo(function PlannerProfileFields({
  profile,
  onUpdateProfile,
}: PlannerProfileFieldsProps) {
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="planner-commute-mode"
            className="block text-xs font-medium text-slate-800"
          >
            Primary Commute Mode
          </label>
          <select
            id="planner-commute-mode"
            value={profile.commuteMode}
            onChange={(e) =>
              onUpdateProfile({
                ...profile,
                commuteMode: parseTransportModeId(e.target.value, profile.commuteMode),
              })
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
            htmlFor="planner-commute-dist"
            className="block text-xs font-medium text-slate-800"
          >
            One-Way Distance (km)
          </label>
          <input
            id="planner-commute-dist"
            type="number"
            inputMode="decimal"
            min={0.5}
            max={120}
            step={0.5}
            aria-describedby="planner-commute-dist-hint"
            value={profile.commuteDistanceKm}
            onChange={(e) => {
              const val = Number(e.target.value);
              if (Number.isFinite(val) && val > 0) {
                onUpdateProfile({ ...profile, commuteDistanceKm: val });
              }
            }}
            className="mt-1.5 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-teal-700"
          />
          <p id="planner-commute-dist-hint" className="mt-1 text-xs text-slate-600">
            0.5 to 120 km one-way
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="planner-cooking-fuel"
            className="block text-xs font-medium text-slate-800"
          >
            Primary Cooking Fuel
          </label>
          <select
            id="planner-cooking-fuel"
            value={profile.cookingFuel}
            onChange={(e) =>
              onUpdateProfile({
                ...profile,
                cookingFuel: parseCookingFuel(e.target.value, profile.cookingFuel),
              })
            }
            className="mt-1.5 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700"
          >
            <option value="lpg">LPG / Piped Gas</option>
            <option value="induction">Electric / Induction</option>
            <option value="biomass-kerosene">Biomass / Kerosene</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="planner-language"
            className="block text-xs font-medium text-slate-800"
          >
            Advisory Language
          </label>
          <select
            id="planner-language"
            value={profile.language}
            onChange={(e) =>
              onUpdateProfile({
                ...profile,
                language: parseSupportedLanguage(e.target.value, profile.language),
              })
            }
            className="mt-1.5 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700"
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
            className="block text-xs font-medium text-slate-800"
          >
            Preferred Outdoor Slot
          </label>
          <select
            id="planner-outdoor-pref"
            value={profile.preferredOutdoorWindow}
            onChange={(e) =>
              onUpdateProfile({
                ...profile,
                preferredOutdoorWindow: parseOutdoorWindow(
                  e.target.value,
                  profile.preferredOutdoorWindow,
                ),
              })
            }
            className="mt-1.5 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700"
          >
            <option value="early-morning">Morning (6–9 AM)</option>
            <option value="midday">Midday (12–4 PM)</option>
            <option value="evening">Evening (5–8 PM)</option>
          </select>
        </div>

        <div className="flex items-end pb-1">
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-slate-800">
            <input
              type="checkbox"
              checked={profile.hasPurifier}
              onChange={(e) =>
                onUpdateProfile({ ...profile, hasPurifier: e.target.checked })
              }
              className="h-4 w-4 accent-teal-700"
            />
            <span>HEPA air purifier at home</span>
          </label>
        </div>
      </div>
    </>
  );
});

import { memo } from 'react';
import {
  INDOOR_MODEL_CONSTANTS,
  type CookingFuelType,
  type VentilationHabit,
} from '@vayu/shared';
import { SectionCard } from '../../../components/SectionCard';
import { parseCookingFuel, parseVentilationHabit } from '../../../utils/formParsers';
import { RoomDimensionsFields } from './RoomDimensionsFields';

const ROOM_PRESETS: ReadonlyArray<{
  label: string;
  lengthFt: number;
  widthFt: number;
  heightFt: number;
}> = Object.freeze([
  { label: 'Compact Bedroom (12×10 ft)', lengthFt: 12, widthFt: 10, heightFt: 9.5 },
  { label: 'Master Bedroom (15×12 ft)', lengthFt: 15, widthFt: 12, heightFt: 10 },
  { label: 'Living Room (20×14 ft)', lengthFt: 20, widthFt: 14, heightFt: 10 },
]);

interface RoomInputsCardProps {
  roomName: string;
  lengthFt: number;
  widthFt: number;
  heightFt: number;
  cookingFuel: CookingFuelType;
  ventilation: VentilationHabit;
  existingPurifierCadr: number;
  onChangeRoomName: (v: string) => void;
  onChangeLengthFt: (v: number) => void;
  onChangeWidthFt: (v: number) => void;
  onChangeHeightFt: (v: number) => void;
  onChangeCookingFuel: (v: CookingFuelType) => void;
  onChangeVentilation: (v: VentilationHabit) => void;
  onChangeExistingPurifierCadr: (v: number) => void;
}

/**
 * Room dimensions, cooking source, ventilation habit, and purifier CADR input panel
 * with programmatic labels, numeric `inputMode`, and 44px touch targets.
 *
 * @param props - Controlled room parameters and update handlers.
 * @returns Styled input panel `<SectionCard>`.
 * @complexity O(1)
 */
export const RoomInputsCard = memo(function RoomInputsCard({
  roomName,
  lengthFt,
  widthFt,
  heightFt,
  cookingFuel,
  ventilation,
  existingPurifierCadr,
  onChangeRoomName,
  onChangeLengthFt,
  onChangeWidthFt,
  onChangeHeightFt,
  onChangeCookingFuel,
  onChangeVentilation,
  onChangeExistingPurifierCadr,
}: RoomInputsCardProps) {
  return (
    <SectionCard className="space-y-5 lg:col-span-5">
      <div>
        <h2 className="text-base font-semibold text-slate-900">
          Room Dimensions &amp; Sources
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Enter room geometry to calculate deterministic HEPA CADR requirements (4–5 ACH),
          kept separate from modelled concentration scenarios.
        </p>
      </div>

      <div>
        <p className="text-xs font-medium text-slate-700">Quick Room Presets</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {ROOM_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                const baseName = preset.label.split(' (')[0] ?? preset.label;
                onChangeRoomName(baseName);
                onChangeLengthFt(preset.lengthFt);
                onChangeWidthFt(preset.widthFt);
                onChangeHeightFt(preset.heightFt);
              }}
              className="min-h-11 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:border-teal-700 hover:text-teal-800 whitespace-nowrap"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label
          htmlFor="indoor-room-name"
          className="block text-xs font-medium text-slate-800"
        >
          Room Label
        </label>
        <input
          id="indoor-room-name"
          type="text"
          value={roomName}
          onChange={(e) => onChangeRoomName(e.target.value)}
          className="mt-1.5 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700"
        />
      </div>

      <RoomDimensionsFields
        lengthFt={lengthFt}
        widthFt={widthFt}
        heightFt={heightFt}
        onChangeLengthFt={onChangeLengthFt}
        onChangeWidthFt={onChangeWidthFt}
        onChangeHeightFt={onChangeHeightFt}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="indoor-cooking"
            className="block text-xs font-medium text-slate-800"
          >
            Household Cooking Source
          </label>
          <select
            id="indoor-cooking"
            value={cookingFuel}
            onChange={(e) =>
              onChangeCookingFuel(parseCookingFuel(e.target.value, cookingFuel))
            }
            className="mt-1.5 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700"
          >
            <option value="induction">Induction / Electric</option>
            <option value="lpg">LPG / Piped Gas</option>
            <option value="biomass-kerosene">Biomass / Kerosene</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="indoor-vent"
            className="block text-xs font-medium text-slate-800"
          >
            Typical Ventilation Habit
          </label>
          <select
            id="indoor-vent"
            value={ventilation}
            onChange={(e) =>
              onChangeVentilation(parseVentilationHabit(e.target.value, ventilation))
            }
            className="mt-1.5 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700"
          >
            <option value="closed-ac">Closed Windows / AC</option>
            <option value="exhaust-only">Exhaust Fan + Cracked Window</option>
            <option value="cross-ventilation">Open Cross-Ventilation</option>
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="indoor-cadr" className="block text-xs font-medium text-slate-800">
          Existing Purifier Rated CADR (m³/h)
        </label>
        <input
          id="indoor-cadr"
          type="number"
          inputMode="numeric"
          min={INDOOR_MODEL_CONSTANTS.MIN_CADR_M3H}
          max={INDOOR_MODEL_CONSTANTS.MAX_CADR_M3H}
          step={10}
          aria-describedby="indoor-cadr-hint"
          value={existingPurifierCadr}
          onChange={(e) =>
            onChangeExistingPurifierCadr(Math.max(0, Number(e.target.value) || 0))
          }
          className="mt-1.5 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-teal-700"
        />
        <p id="indoor-cadr-hint" className="mt-1 text-xs text-slate-600">
          Enter 0 if no HEPA purifier is currently installed.
        </p>
      </div>
    </SectionCard>
  );
});

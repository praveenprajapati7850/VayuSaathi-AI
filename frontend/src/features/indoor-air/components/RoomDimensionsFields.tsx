import { memo } from 'react';
import { INDOOR_MODEL_CONSTANTS } from '@vayu/shared';

interface RoomDimensionsFieldsProps {
  lengthFt: number;
  widthFt: number;
  heightFt: number;
  onChangeLengthFt: (v: number) => void;
  onChangeWidthFt: (v: number) => void;
  onChangeHeightFt: (v: number) => void;
}

/**
 * Three-column numeric room geometry inputs (length, width, ceiling height in feet).
 *
 * @param props - Current room dimensions and numeric change callbacks.
 * @returns Three labeled numeric inputs with decimal keypad hints.
 * @complexity O(1)
 */
export const RoomDimensionsFields = memo(function RoomDimensionsFields({
  lengthFt,
  widthFt,
  heightFt,
  onChangeLengthFt,
  onChangeWidthFt,
  onChangeHeightFt,
}: RoomDimensionsFieldsProps) {
  return (
    <div className="grid grid-cols-3 gap-3">
      <div>
        <label
          htmlFor="indoor-length"
          className="block text-xs font-medium text-slate-800"
        >
          Length (ft)
        </label>
        <input
          id="indoor-length"
          type="number"
          inputMode="decimal"
          min={INDOOR_MODEL_CONSTANTS.MIN_DIMENSION_FT}
          max={INDOOR_MODEL_CONSTANTS.MAX_DIMENSION_FT}
          step={0.5}
          value={lengthFt}
          onChange={(e) =>
            onChangeLengthFt(
              Number(e.target.value) || INDOOR_MODEL_CONSTANTS.MIN_DIMENSION_FT,
            )
          }
          className="mt-1.5 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-teal-700"
        />
      </div>
      <div>
        <label
          htmlFor="indoor-width"
          className="block text-xs font-medium text-slate-800"
        >
          Width (ft)
        </label>
        <input
          id="indoor-width"
          type="number"
          inputMode="decimal"
          min={INDOOR_MODEL_CONSTANTS.MIN_DIMENSION_FT}
          max={INDOOR_MODEL_CONSTANTS.MAX_DIMENSION_FT}
          step={0.5}
          value={widthFt}
          onChange={(e) =>
            onChangeWidthFt(
              Number(e.target.value) || INDOOR_MODEL_CONSTANTS.MIN_DIMENSION_FT,
            )
          }
          className="mt-1.5 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-teal-700"
        />
      </div>
      <div>
        <label
          htmlFor="indoor-height"
          className="block text-xs font-medium text-slate-800"
        >
          Ceiling (ft)
        </label>
        <input
          id="indoor-height"
          type="number"
          inputMode="decimal"
          min={INDOOR_MODEL_CONSTANTS.MIN_HEIGHT_FT}
          max={INDOOR_MODEL_CONSTANTS.MAX_HEIGHT_FT}
          step={0.5}
          value={heightFt}
          onChange={(e) =>
            onChangeHeightFt(
              Number(e.target.value) || INDOOR_MODEL_CONSTANTS.MIN_HEIGHT_FT,
            )
          }
          className="mt-1.5 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-teal-700"
        />
      </div>
    </div>
  );
});

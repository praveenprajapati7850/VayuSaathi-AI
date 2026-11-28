import { useMemo, useState } from 'react';
import type { CookingFuelType, RoomInput, VentilationHabit } from '@vayu/shared';
import { SectionCard } from '../../../components/SectionCard';
import { useAppState } from '../../../context/AppContext';
import { useExposureModel } from '../hooks/useExposureModel';
import { useAirAnalytics } from '../../dashboard/hooks/useAirAnalytics';
import { CadrResultsCard } from './CadrResultsCard';
import { RoomInputsCard } from './RoomInputsCard';

const DEFAULT_ROOM_DIMENSIONS = {
  NAME: 'Master Bedroom',
  LENGTH_FT: 15,
  WIDTH_FT: 12,
  HEIGHT_FT: 10,
  EXISTING_CADR_M3H: 180,
} as const;

/**
 * Indoor Air module combining room geometry & source controls, deterministic HEPA CADR
 * sizing (4–5 ACH), steady-state modelled scenarios, and affordable indoor interventions.
 *
 * @returns Indoor Air view JSX element.
 * @complexity O(1)
 */
export function IndoorAirView() {
  const { snapshot, profile } = useAppState();
  const { ambientPm25, windowAnalysis } = useAirAnalytics(
    snapshot,
    profile.sensitivityGroups,
    2,
  );

  const [roomName, setRoomName] = useState<string>(DEFAULT_ROOM_DIMENSIONS.NAME);
  const [lengthFt, setLengthFt] = useState<number>(DEFAULT_ROOM_DIMENSIONS.LENGTH_FT);
  const [widthFt, setWidthFt] = useState<number>(DEFAULT_ROOM_DIMENSIONS.WIDTH_FT);
  const [heightFt, setHeightFt] = useState<number>(DEFAULT_ROOM_DIMENSIONS.HEIGHT_FT);
  const [cookingFuel, setCookingFuel] = useState<CookingFuelType>('lpg');
  const [ventilation, setVentilation] = useState<VentilationHabit>('closed-ac');
  const [existingPurifierCadr, setExistingPurifierCadr] = useState<number>(
    DEFAULT_ROOM_DIMENSIONS.EXISTING_CADR_M3H,
  );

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

  const { cadrResult, interventions } = useExposureModel(
    rawRoomInput,
    windowAnalysis?.cleanestHourLabel ?? null,
  );

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <RoomInputsCard
          roomName={roomName}
          lengthFt={lengthFt}
          widthFt={widthFt}
          heightFt={heightFt}
          cookingFuel={cookingFuel}
          ventilation={ventilation}
          existingPurifierCadr={existingPurifierCadr}
          onChangeRoomName={setRoomName}
          onChangeLengthFt={setLengthFt}
          onChangeWidthFt={setWidthFt}
          onChangeHeightFt={setHeightFt}
          onChangeCookingFuel={setCookingFuel}
          onChangeVentilation={setVentilation}
          onChangeExistingPurifierCadr={setExistingPurifierCadr}
        />

        <CadrResultsCard
          roomName={roomName}
          ambientPm25={ambientPm25}
          cadrResult={cadrResult}
        />
      </div>

      <SectionCard>
        <h2 className="text-base font-semibold text-slate-900">
          Affordable Indoor Air Improvements
        </h2>
        <p className="mt-0.5 text-xs text-slate-600">
          Practical zero-cost and low-cost source control steps tailored to your cooking
          fuel and local forecast.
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
                <p className="text-xs font-medium text-slate-600">
                  Mechanism &amp; Benefit
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-800">
                  {tip.expectedImpact}
                </p>
              </div>
              <div className="md:col-span-4">
                <p className="text-xs font-medium text-slate-600">Why It Works</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-700">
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

export default IndoorAirView;

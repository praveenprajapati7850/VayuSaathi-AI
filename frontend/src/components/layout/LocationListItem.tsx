import { memo } from 'react';
import { MapPin } from 'lucide-react';
import type { LocationPoint } from '@vayu/shared';

interface LocationListItemProps {
  location: LocationPoint;
  isActive: boolean;
  onChoose: (loc: LocationPoint) => void;
}

/**
 * Single selectable city row inside the location picker modal.
 *
 * @param props - City entry, active indicator, and selection callback.
 * @returns Accessible list item button.
 * @complexity O(1)
 */
export const LocationListItem = memo(function LocationListItem({
  location,
  isActive,
  onChoose,
}: LocationListItemProps) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onChoose(location)}
        className={`flex min-h-11 w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-slate-50 focus-visible:bg-slate-50 ${
          isActive ? 'bg-teal-50/50' : ''
        }`}
      >
        <div className="min-w-0 pr-3">
          <div className="flex items-center gap-2">
            <MapPin aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-teal-700" />
            <span className="truncate text-sm font-medium text-slate-900">
              {location.name}
            </span>
            {isActive && (
              <span className="text-xs font-medium text-teal-800">· Active</span>
            )}
          </div>
          <p className="mt-0.5 truncate pl-5 text-xs text-slate-600">
            {[location.region, location.country].filter(Boolean).join(', ')}
          </p>
        </div>
        <span className="shrink-0 font-mono text-xs text-slate-500 tabular-nums">
          {location.lat.toFixed(2)}°, {location.lon.toFixed(2)}°
        </span>
      </button>
    </li>
  );
});

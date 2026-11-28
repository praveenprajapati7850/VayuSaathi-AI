import { memo, useCallback, type FormEvent } from 'react';
import { Sparkles } from 'lucide-react';
import type { HouseholdProfile, SensitivityGroup } from '@vayu/shared';
import { PlannerProfileFields } from './PlannerProfileFields';
import { SensitivitySelector } from './SensitivitySelector';

interface PlannerProfileFormProps {
  locationName: string;
  profile: HouseholdProfile;
  loading: boolean;
  error: string | null;
  onUpdateProfile: (next: HouseholdProfile) => void;
  onSubmit: (e: FormEvent) => void;
}

/**
 * Accessible household and commute profile form for daily routine generation.
 *
 * @param props - Location label, household profile, submission state, and handlers.
 * @returns `<form>` element submitting to `/api/routine/generate`.
 * @complexity O(1)
 */
export const PlannerProfileForm = memo(function PlannerProfileForm({
  locationName,
  profile,
  loading,
  error,
  onUpdateProfile,
  onSubmit,
}: PlannerProfileFormProps) {
  const toggleSensitivity = useCallback(
    (group: SensitivityGroup) => {
      const next = profile.sensitivityGroups.includes(group)
        ? profile.sensitivityGroups.filter((g) => g !== group)
        : [...profile.sensitivityGroups, group];
      if (next.length > 0) onUpdateProfile({ ...profile, sensitivityGroups: next });
    },
    [profile, onUpdateProfile],
  );

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5"
    >
      <div>
        <h2 className="text-base font-semibold text-slate-900">
          Household &amp; Lifestyle Profile
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Your routine is grounded strictly in {locationName}&rsquo;s validated 24-hour
          forecast and deterministic exposure math.
        </p>
      </div>

      <SensitivitySelector
        selected={profile.sensitivityGroups}
        onToggle={toggleSensitivity}
      />

      <PlannerProfileFields profile={profile} onUpdateProfile={onUpdateProfile} />

      <div>
        <label
          htmlFor="planner-custom-context"
          className="block text-xs font-medium text-slate-800"
        >
          Optional Routine Context (max 200 chars)
        </label>
        <textarea
          id="planner-custom-context"
          rows={2}
          maxLength={200}
          aria-describedby="planner-context-hint"
          value={profile.customContext ?? ''}
          onChange={(e) => onUpdateProfile({ ...profile, customContext: e.target.value })}
          placeholder="e.g., School drop-off at 7:45 AM, evening walk with grandfather..."
          className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-teal-700"
        />
        <p id="planner-context-hint" className="mt-1 text-xs text-slate-600">
          {(profile.customContext ?? '').length}/200 characters
        </p>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap"
      >
        <Sparkles aria-hidden="true" className="h-4 w-4" />
        {loading ? 'Generating Grounded Routine...' : 'Generate Personalized Plan'}
      </button>

      {error && (
        <p className="text-xs text-rose-800" role="alert">
          {error}
        </p>
      )}
    </form>
  );
});

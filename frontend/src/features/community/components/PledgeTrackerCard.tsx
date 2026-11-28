import { memo, useCallback, useMemo, useState, type FormEvent } from 'react';
import type { HouseholdPledge } from '@vayu/shared';
import { SectionCard } from '../../../components/SectionCard';
import { parsePledgeCategory } from '../../../utils/formParsers';

const MIN_PLEDGE_TITLE_LENGTH = 5;

interface PledgeTrackerCardProps {
  pledges: readonly HouseholdPledge[];
  onTogglePledge: (id: string) => void;
  onAddPledge: (title: string, category: HouseholdPledge['category']) => void;
}

/**
 * Browser-persisted household low-emission pledge checklist with validated custom pledge creation.
 *
 * @param props - Active household pledges and mutation callbacks.
 * @returns Interactive pledge tracker `<SectionCard>`.
 * @complexity O(p) where p is pledge count
 */
export const PledgeTrackerCard = memo(function PledgeTrackerCard({
  pledges,
  onTogglePledge,
  onAddPledge,
}: PledgeTrackerCardProps) {
  const [newPledgeTitle, setNewPledgeTitle] = useState('');
  const [newPledgeCategory, setNewPledgeCategory] =
    useState<HouseholdPledge['category']>('Commute');
  const [pledgeError, setPledgeError] = useState<string | null>(null);

  const completedCount = useMemo(
    () => pledges.filter((p) => p.completed).length,
    [pledges],
  );

  const handleAddPledge = useCallback(
    (e: FormEvent) => {
      e.preventDefault();
      const clean = newPledgeTitle.trim();
      if (clean.length < MIN_PLEDGE_TITLE_LENGTH) {
        setPledgeError(
          `Please enter at least ${MIN_PLEDGE_TITLE_LENGTH} characters for your household pledge.`,
        );
        return;
      }
      setPledgeError(null);
      onAddPledge(clean, newPledgeCategory);
      setNewPledgeTitle('');
    },
    [onAddPledge, newPledgeCategory, newPledgeTitle],
  );

  return (
    <SectionCard>
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Household Low-Emission Pledges
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Saved directly in your browser. Only your verified household progress is
            counted — no fabricated global community counters.
          </p>
        </div>
        <div className="font-mono text-sm font-semibold text-teal-800 tabular-nums">
          {completedCount} / {pledges.length} active
        </div>
      </div>

      <ul className="mt-5 divide-y divide-slate-100">
        {pledges.map((pledge) => {
          const checkboxId = `pledge-${pledge.id}`;
          return (
            <li key={pledge.id} className="py-3.5 first:pt-0">
              <div className="flex items-start gap-3">
                <input
                  id={checkboxId}
                  type="checkbox"
                  checked={pledge.completed}
                  onChange={() => onTogglePledge(pledge.id)}
                  className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-teal-700"
                />
                <label
                  htmlFor={checkboxId}
                  className="min-h-11 min-w-0 flex-1 cursor-pointer"
                >
                  <p
                    className={`text-sm ${
                      pledge.completed ? 'font-medium text-teal-900' : 'text-slate-900'
                    }`}
                  >
                    {pledge.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {pledge.category} · {pledge.estimatedCo2Impact}
                  </p>
                </label>
              </div>
            </li>
          );
        })}
      </ul>

      <form
        onSubmit={handleAddPledge}
        className="mt-5 border-t border-slate-200 pt-5"
        noValidate
      >
        <div className="flex flex-col gap-3 sm:flex-row">
          <label htmlFor="new-pledge-input" className="sr-only">
            Add custom household pledge
          </label>
          <input
            id="new-pledge-input"
            type="text"
            maxLength={140}
            value={newPledgeTitle}
            onChange={(e) => {
              setNewPledgeTitle(e.target.value);
              if (pledgeError) setPledgeError(null);
            }}
            aria-invalid={pledgeError !== null}
            aria-describedby={pledgeError ? 'new-pledge-error' : undefined}
            placeholder="Add a custom household clean-air commitment..."
            className="min-h-11 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-teal-700"
          />
          <label htmlFor="new-pledge-category" className="sr-only">
            Pledge category
          </label>
          <select
            id="new-pledge-category"
            value={newPledgeCategory}
            onChange={(e) =>
              setNewPledgeCategory(parsePledgeCategory(e.target.value, newPledgeCategory))
            }
            className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700"
          >
            <option value="Commute">Commute</option>
            <option value="Indoor Air">Indoor Air</option>
            <option value="Household Energy">Household Energy</option>
            <option value="Community">Community</option>
          </select>
          <button
            type="submit"
            className="min-h-11 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 whitespace-nowrap"
          >
            Add Pledge
          </button>
        </div>
        {pledgeError && (
          <p id="new-pledge-error" role="alert" className="mt-2 text-xs text-rose-800">
            {pledgeError}
          </p>
        )}
      </form>
    </SectionCard>
  );
});

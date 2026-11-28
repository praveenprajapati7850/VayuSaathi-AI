import { useCallback, useMemo, useState, type FormEvent } from 'react';
import { useAppContext } from '../../context/AppContext';
import type { HouseholdPledge } from '../../types/vayu';
import { formatReadableTimestamp } from '../../utils/aqiStyles';
import { CopyButton } from '../shared/CopyButton';
import { SectionCard } from '../shared/SectionCard';

export function CommunityHubView() {
  const { snapshot, pledges, togglePledge, addPledge } = useAppContext();

  const [newPledgeTitle, setNewPledgeTitle] = useState('');
  const [newPledgeCategory, setNewPledgeCategory] =
    useState<HouseholdPledge['category']>('Commute');
  const [pledgeError, setPledgeError] = useState<string | null>(null);

  const [incidentType, setIncidentType] = useState('Open garbage / leaf burning');
  const [locality, setLocality] = useState(snapshot?.location.name ?? '');
  const [incidentDetails, setIncidentDetails] = useState('');

  const completedCount = useMemo(
    () => pledges.filter((p) => p.completed).length,
    [pledges],
  );

  const handleAddPledge = useCallback(
    (e: FormEvent) => {
      e.preventDefault();
      const clean = newPledgeTitle.trim();
      if (clean.length < 5) {
        setPledgeError('Please enter at least 5 characters for your household pledge.');
        return;
      }
      setPledgeError(null);
      addPledge(clean, newPledgeCategory);
      setNewPledgeTitle('');
    },
    [addPledge, newPledgeCategory, newPledgeTitle],
  );

  const reportDraft = useMemo(
    () =>
      [
        `POLLUTION INCIDENT REPORT — CPCB SAMEER / MUNICIPAL HELPLINE TEMPLATE`,
        `Date & Time: ${snapshot?.fetchedAtIso ? formatReadableTimestamp(snapshot.fetchedAtIso) : 'Current local date/time'}`,
        `City / Locality: ${locality || snapshot?.location.name || 'Specify locality'}`,
        `Coordinates: ${snapshot ? `${snapshot.location.lat.toFixed(4)}°N, ${snapshot.location.lon.toFixed(4)}°E` : 'Add GPS coordinates'}`,
        `Incident Category: ${incidentType}`,
        `Ambient Context: CPCB AQI ${snapshot?.cpcb.aqi ?? 'N/A'} (${snapshot?.cpcb.category ?? 'Unknown'}) — ${snapshot?.sourceLabel ?? 'Reference forecast'}`,
        `Observed Details: ${incidentDetails.trim() || 'Describe smoke source, landmark, and duration.'}`,
        `Requested Action: On-site inspection and abatement under applicable municipal / GRAP guidelines.`,
      ].join('\n'),
    [incidentDetails, incidentType, locality, snapshot],
  );

  const familyAdvisoryText = useMemo(
    () =>
      snapshot
        ? [
            `VayuSaathi Air Advisory — ${snapshot.location.name}`,
            `CPCB AQI: ${snapshot.cpcb.aqi ?? 'N/A'} (${snapshot.cpcb.category}) · Dominant: ${snapshot.cpcb.dominantLabel ?? 'N/A'}`,
            `Source: ${snapshot.sourceLabel}`,
            `Guidance: ${snapshot.cpcb.healthAdvisory}`,
            `Timestamp: ${formatReadableTimestamp(snapshot.fetchedAtIso)}`,
          ].join('\n')
        : 'Load a location snapshot to generate a shareable family advisory.',
    [snapshot],
  );

  return (
    <div className="space-y-8">
      <SectionCard>
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Household Low-Emission Pledges
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Saved directly in your browser. Only your verified household progress is counted — no fabricated global community counters.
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
                    onChange={() => togglePledge(pledge.id)}
                    className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-teal-700 focus-visible:outline-2 focus-visible:outline-teal-700"
                  />
                  <label
                    htmlFor={checkboxId}
                    className="min-w-0 flex-1 cursor-pointer"
                  >
                    <p
                      className={`text-sm ${
                        pledge.completed
                          ? 'font-medium text-teal-900'
                          : 'text-slate-900'
                      }`}
                    >
                      {pledge.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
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
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/30"
            />
            <label htmlFor="new-pledge-category" className="sr-only">
              Pledge category
            </label>
            <select
              id="new-pledge-category"
              value={newPledgeCategory}
              onChange={(e) =>
                setNewPledgeCategory(
                  e.target.value as HouseholdPledge['category'],
                )
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/30"
            >
              <option value="Commute">Commute</option>
              <option value="Indoor Air">Indoor Air</option>
              <option value="Household Energy">Household Energy</option>
              <option value="Community">Community</option>
            </select>
            <button
              type="submit"
              className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap"
            >
              Add Pledge
            </button>
          </div>
          {pledgeError && (
            <p
              id="new-pledge-error"
              role="alert"
              className="mt-2 text-xs text-rose-700"
            >
              {pledgeError}
            </p>
          )}
        </form>
      </SectionCard>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <SectionCard className="space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Neighbourhood Pollution Report Template
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Prepare a structured incident summary ready to paste into the CPCB Sameer app, state PCB portal, or municipal helpline.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="incident-type"
                className="block text-xs font-medium text-slate-700"
              >
                Incident Type
              </label>
              <select
                id="incident-type"
                value={incidentType}
                onChange={(e) => setIncidentType(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/30"
              >
                <option>Open garbage / leaf burning</option>
                <option>Uncovered construction dust</option>
                <option>Unregulated diesel generator smoke</option>
                <option>Road dust / unpaved debris</option>
                <option>Industrial stack emission</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="incident-locality"
                className="block text-xs font-medium text-slate-700"
              >
                Locality / Landmark
              </label>
              <input
                id="incident-locality"
                type="text"
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                placeholder="Ward / sector / street"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/30"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="incident-details"
              className="block text-xs font-medium text-slate-700"
            >
              Observation Details
            </label>
            <textarea
              id="incident-details"
              rows={2}
              value={incidentDetails}
              onChange={(e) => setIncidentDetails(e.target.value)}
              placeholder="e.g., Burning dry leaves near Sector 14 park gate since 6:30 PM..."
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/30"
            />
          </div>

          <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-slate-700">
            {reportDraft}
          </pre>

          <CopyButton
            text={reportDraft}
            label="Copy Report Template"
            copiedLabel="Copied Report Template"
          />
        </SectionCard>

        <SectionCard className="flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Shareable Family &amp; RWA Air Advisory
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Quick text card grounded in the active location&rsquo;s CPCB AQI, source label, and health advisory for WhatsApp or family groups.
              </p>
            </div>

            <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-slate-800">
              {familyAdvisoryText}
            </pre>

            <div className="text-xs leading-relaxed text-slate-500">
              <p className="font-medium text-slate-700">
                Civic Escalation Channels (India):
              </p>
              <p className="mt-1">
                CPCB Sameer Portal &amp; App · State Pollution Control Board (SPCB) Grievances · Municipal 311 / Green Delhi / Swachhata Helplines.
              </p>
            </div>
          </div>

          <div>
            <CopyButton
              text={familyAdvisoryText}
              label="Copy Family Advisory"
              copiedLabel="Copied Family Advisory"
              variant="primary"
            />
          </div>
        </SectionCard>
      </div>
    </div>
  );
}

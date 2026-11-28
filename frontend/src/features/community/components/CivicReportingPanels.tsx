import { memo, useMemo, useState } from 'react';
import type { AirQualitySnapshot } from '@vayu/shared';
import { CopyButton } from '../../../components/CopyButton';
import { SectionCard } from '../../../components/SectionCard';
import { formatReadableTimestamp } from '../../../utils/aqiStyles';

interface CivicReportingPanelsProps {
  snapshot: AirQualitySnapshot | null;
}

function buildReportDraft(
  snapshot: AirQualitySnapshot | null,
  incidentType: string,
  locality: string,
  incidentDetails: string,
): string {
  return [
    `POLLUTION INCIDENT REPORT — CPCB SAMEER / MUNICIPAL HELPLINE TEMPLATE`,
    `Date & Time: ${snapshot?.fetchedAtIso ? formatReadableTimestamp(snapshot.fetchedAtIso) : 'Current local date/time'}`,
    `City / Locality: ${locality || snapshot?.location.name || 'Specify locality'}`,
    `Coordinates: ${snapshot ? `${snapshot.location.lat.toFixed(4)}°N, ${snapshot.location.lon.toFixed(4)}°E` : 'Add GPS coordinates'}`,
    `Incident Category: ${incidentType}`,
    `Ambient Context: CPCB AQI ${snapshot?.cpcb.aqi ?? 'N/A'} (${snapshot?.cpcb.category ?? 'Unknown'}) — ${snapshot?.sourceLabel ?? 'Reference forecast'}`,
    `Observed Details: ${incidentDetails.trim() || 'Describe smoke source, landmark, and duration.'}`,
    `Requested Action: On-site inspection and abatement under applicable municipal / GRAP guidelines.`,
  ].join('\n');
}

function buildFamilyAdvisory(snapshot: AirQualitySnapshot | null): string {
  if (!snapshot) {
    return 'Load a location snapshot to generate a shareable family advisory.';
  }
  return [
    `VayuSaathi Air Advisory — ${snapshot.location.name}`,
    `CPCB AQI: ${snapshot.cpcb.aqi ?? 'N/A'} (${snapshot.cpcb.category}) · Dominant: ${snapshot.cpcb.dominantLabel ?? 'N/A'}`,
    `Source: ${snapshot.sourceLabel}`,
    `Guidance: ${snapshot.cpcb.healthAdvisory}`,
    `Timestamp: ${formatReadableTimestamp(snapshot.fetchedAtIso)}`,
  ].join('\n');
}

/**
 * Civic pollution incident report template builder (CPCB Sameer / SPCB / municipal)
 * paired with a shareable family & RWA air-quality advisory card.
 *
 * @param props - Active air-quality snapshot or null.
 * @returns Two-column civic reporting and advisory templates.
 * @complexity O(1)
 */
export const CivicReportingPanels = memo(function CivicReportingPanels({
  snapshot,
}: CivicReportingPanelsProps) {
  const [incidentType, setIncidentType] = useState('Open garbage / leaf burning');
  const [locality, setLocality] = useState(snapshot?.location.name ?? '');
  const [incidentDetails, setIncidentDetails] = useState('');

  const reportDraft = useMemo(
    () => buildReportDraft(snapshot, incidentType, locality, incidentDetails),
    [incidentDetails, incidentType, locality, snapshot],
  );
  const familyAdvisoryText = useMemo(() => buildFamilyAdvisory(snapshot), [snapshot]);

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
      <SectionCard className="space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Neighbourhood Pollution Report Template
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Prepare a structured incident summary ready to paste into the CPCB Sameer app,
            state PCB portal, or municipal helpline.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="incident-type"
              className="block text-xs font-medium text-slate-800"
            >
              Incident Type
            </label>
            <select
              id="incident-type"
              value={incidentType}
              onChange={(e) => setIncidentType(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700"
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
              className="block text-xs font-medium text-slate-800"
            >
              Locality / Landmark
            </label>
            <input
              id="incident-locality"
              type="text"
              autoComplete="address-level2"
              value={locality}
              onChange={(e) => setLocality(e.target.value)}
              placeholder="Ward / sector / street"
              className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-teal-700"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="incident-details"
            className="block text-xs font-medium text-slate-800"
          >
            Observation Details
          </label>
          <textarea
            id="incident-details"
            rows={2}
            value={incidentDetails}
            onChange={(e) => setIncidentDetails(e.target.value)}
            placeholder="e.g., Burning dry leaves near Sector 14 park gate since 6:30 PM..."
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-teal-700"
          />
        </div>

        <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap text-slate-800">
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
            <p className="mt-0.5 text-xs text-slate-600">
              Quick text card grounded in the active location&rsquo;s CPCB AQI, source
              label, and health advisory for WhatsApp or family groups.
            </p>
          </div>

          <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-slate-800">
            {familyAdvisoryText}
          </pre>

          <div className="text-xs leading-relaxed text-slate-600">
            <p className="font-medium text-slate-800">
              Civic Escalation Channels (India):
            </p>
            <p className="mt-1">
              CPCB Sameer Portal &amp; App · State Pollution Control Board (SPCB)
              Grievances · Municipal 311 / Green Delhi / Swachhata Helplines.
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
  );
});

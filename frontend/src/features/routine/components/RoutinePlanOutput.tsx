import { memo, useMemo } from 'react';
import type { RoutineGenerationResponse } from '@vayu/shared';
import { CopyButton } from '../../../components/CopyButton';
import { SectionCard } from '../../../components/SectionCard';

interface RoutinePlanOutputProps {
  result: RoutineGenerationResponse;
}

function buildCopyablePlanText(result: RoutineGenerationResponse): string {
  return [
    `VayuSaathi AI Action Plan — ${result.groundedFacts.locationName}`,
    `CPCB AQI: ${result.groundedFacts.aqi ?? 'N/A'} (${result.groundedFacts.category})`,
    `Headline: ${result.plan.headline}`,
    '',
    'WHY THIS, WHY NOW:',
    ...result.plan.whyThisWhyNowCards.map(
      (c, i) =>
        `${i + 1}. ${c.actionTitle}\n   Why this: ${c.whyThis}\n   Why now: ${c.whyNow}\n   Impact: ${c.whatIsImpact}`,
    ),
    '',
    'DAILY SCHEDULE:',
    ...result.plan.scheduleSlots.map(
      (s) => `- ${s.timeWindow} (${s.indoorOutdoor}): ${s.activity} — ${s.guidance}`,
    ),
    '',
    `Note: ${result.plan.cautionNotice}`,
  ].join('\n');
}

/**
 * Renders the generated personalized daily routine with explicit `lang` attributes
 * for multilingual content (WCAG 3.1.2 Language of Parts), "Why This, Why Now?" cards,
 * and recommended time-boxed schedule slots.
 *
 * @param props - Verified routine generation API response.
 * @returns Stacked routine summary, decision cards, and daily schedule.
 * @complexity O(k + s) where k is card count and s is schedule slot count
 */
export const RoutinePlanOutput = memo(function RoutinePlanOutput({
  result,
}: RoutinePlanOutputProps) {
  const copyablePlanText = useMemo(() => buildCopyablePlanText(result), [result]);
  const planLang = result.plan.language;

  return (
    <div className="space-y-6">
      <SectionCard>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
              <span>
                {result.generationMode === 'gemini-structured'
                  ? `Gemini Structured Plan (${result.modelUsed})`
                  : 'Deterministic Rule-Based Plan (Fallback)'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                CPCB AQI {result.groundedFacts.aqi ?? 'N/A'} (
                {result.groundedFacts.category})
              </span>
              <span aria-hidden="true">·</span>
              <span>{result.groundedFacts.classificationLabel}</span>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Data freshness: {result.groundedFacts.dataFreshnessNote}
            </p>
            <h2 lang={planLang} className="mt-2 text-lg font-semibold text-slate-900">
              {result.plan.headline}
            </h2>
          </div>
          <CopyButton
            text={copyablePlanText}
            label="Copy Action Plan"
            copiedLabel="Copied Plan"
          />
        </div>

        {result.fallbackReason && (
          <p className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
            {result.fallbackReason}
          </p>
        )}

        <p lang={planLang} className="mt-3 text-xs text-slate-700">
          {result.plan.cautionNotice}
        </p>
      </SectionCard>

      <SectionCard>
        <h3 className="text-base font-semibold text-slate-900">Why This, Why Now?</h3>
        <p className="mt-0.5 text-xs text-slate-600">
          Each recommendation states its environmental trigger, timing rationale,
          household fit, estimated impact, assumptions, confidence, and limitations.
        </p>

        <div lang={planLang} className="mt-5 divide-y divide-slate-200">
          {result.plan.whyThisWhyNowCards.map((card, index) => (
            <article
              key={card.id || card.actionTitle}
              className="py-5 first:pt-0 last:pb-0"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="text-sm font-semibold text-slate-900">
                  {String(index + 1).padStart(2, '0')}. {card.actionTitle}
                </h4>
                <span className="text-xs font-medium text-slate-700">
                  Priority: {card.priority} · Confidence: {card.confidenceLevel} ·{' '}
                  {card.evidenceBasis}
                </span>
              </div>

              <dl className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <dt className="text-xs font-medium text-slate-700">Why this?</dt>
                  <dd className="mt-1 text-xs leading-relaxed text-slate-800">
                    {card.whyThis}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-700">Why now?</dt>
                  <dd className="mt-1 text-xs leading-relaxed text-slate-800">
                    {card.whyNow}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-teal-800">
                    What is the impact?
                  </dt>
                  <dd className="mt-1 text-xs leading-relaxed font-medium text-slate-900">
                    {card.whatIsImpact}
                  </dd>
                </div>
              </dl>

              <dl className="mt-3 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs sm:grid-cols-3">
                <div>
                  <dt className="font-semibold text-slate-800">Household Fit</dt>
                  <dd className="mt-0.5 leading-relaxed text-slate-700">
                    {card.householdFit}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-slate-800">Assumptions</dt>
                  <dd className="mt-0.5 leading-relaxed text-slate-700">
                    {card.assumptions}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-slate-800">
                    Uncertainty &amp; Limitations
                  </dt>
                  <dd className="mt-0.5 leading-relaxed text-slate-700">
                    {card.limitations}
                  </dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      </SectionCard>

      <SectionCard>
        <h3 className="text-base font-semibold text-slate-900">
          Recommended Daily Schedule
        </h3>
        <div lang={planLang} className="mt-4 divide-y divide-slate-100">
          {result.plan.scheduleSlots.map((slot) => (
            <div
              key={`${slot.timeWindow}-${slot.indoorOutdoor}-${slot.activity}`}
              className="grid grid-cols-1 gap-2 py-4 first:pt-0 last:pb-0 sm:grid-cols-12"
            >
              <div className="sm:col-span-4">
                <p className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                  {slot.timeWindow}
                </p>
                <p className="mt-0.5 text-xs text-slate-600">{slot.indoorOutdoor}</p>
              </div>
              <div className="sm:col-span-8">
                <p className="text-sm font-medium text-slate-900">{slot.activity}</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-700">
                  {slot.guidance}
                </p>
                <p className="mt-1 font-mono text-xs text-teal-800 tabular-nums">
                  {slot.exposureNote}
                </p>
              </div>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
});

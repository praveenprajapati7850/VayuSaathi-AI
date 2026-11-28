import { useAppActions, useAppState } from '../../../context/AppContext';
import { CivicReportingPanels } from './CivicReportingPanels';
import { PledgeTrackerCard } from './PledgeTrackerCard';

/**
 * Community Hub view uniting locally tracked household clean-air pledges,
 * CPCB Sameer / municipal incident reporting templates, and shareable family advisories.
 *
 * @returns Community Hub view JSX element.
 * @complexity O(1)
 */
export function CommunityHubView() {
  const { snapshot, pledges } = useAppState();
  const { togglePledge, addPledge } = useAppActions();

  return (
    <div className="space-y-8">
      <PledgeTrackerCard
        pledges={pledges}
        onTogglePledge={togglePledge}
        onAddPledge={addPledge}
      />
      <CivicReportingPanels snapshot={snapshot} />
    </div>
  );
}

export default CommunityHubView;

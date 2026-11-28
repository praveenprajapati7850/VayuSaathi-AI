import {
  Activity,
  CalendarClock,
  Home,
  SlidersHorizontal,
  TrainFront,
  Users,
} from 'lucide-react';
import type { NavTabId } from '@vayu/shared';

/** Navigation tab metadata rendered in the sidebar, mobile drawer, and page header. */
export interface NavItem {
  readonly id: NavTabId;
  readonly label: string;
  readonly subtitle: string;
  readonly icon: typeof Activity;
}

/** Ordered list of the six primary VayuSaathi AI feature views. */
export const NAV_ITEMS: readonly NavItem[] = Object.freeze([
  {
    id: 'dashboard',
    label: 'Air Quality',
    subtitle: 'CPCB AQI & 24h forecast',
    icon: Activity,
  },
  {
    id: 'planner',
    label: 'Daily Planner',
    subtitle: 'Why This, Why Now? AI plan',
    icon: CalendarClock,
  },
  {
    id: 'indoor',
    label: 'Indoor Air',
    subtitle: 'CADR sizing & low-cost fixes',
    icon: Home,
  },
  {
    id: 'commute',
    label: 'Commute',
    subtitle: 'CO₂ vs inhaled PM2.5',
    icon: TrainFront,
  },
  {
    id: 'simulator',
    label: 'What-If Simulator',
    subtitle: 'Quantified shift trade-offs',
    icon: SlidersHorizontal,
  },
  {
    id: 'community',
    label: 'Community Hub',
    subtitle: 'Pledges & reporting templates',
    icon: Users,
  },
]);

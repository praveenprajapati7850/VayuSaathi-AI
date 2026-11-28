import { memo } from 'react';
import type { NavTabId } from '@vayu/shared';
import { NAV_ITEMS } from '../../app/navConfig';

interface SidebarNavProps {
  activeTab: NavTabId;
  onSelectTab: (tab: NavTabId) => void;
}

/**
 * Desktop persistent sidebar navigation listing all six VayuSaathi AI modules.
 *
 * @param props - Active section id and tab selection callback.
 * @returns `<aside>` landmark with semantic `<nav>`.
 * @complexity O(1)
 */
export const SidebarNav = memo(function SidebarNav({
  activeTab,
  onSelectTab,
}: SidebarNavProps) {
  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
      <div className="flex h-16 items-center border-b border-slate-200 px-6">
        <a
          href="#main"
          onClick={(e) => {
            e.preventDefault();
            onSelectTab('dashboard');
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          VayuSaathi AI
        </a>
      </div>

      <nav aria-label="Primary sections" className="flex-1 space-y-1 p-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.id === activeTab;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-left transition-colors ${
                isActive
                  ? 'bg-teal-50 font-semibold text-teal-900'
                  : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Icon
                aria-hidden="true"
                className={`h-4 w-4 shrink-0 ${
                  isActive ? 'text-teal-700' : 'text-slate-500'
                }`}
              />
              <div className="min-w-0">
                <p className="truncate text-sm whitespace-nowrap">{item.label}</p>
                <p className="truncate text-xs font-normal text-slate-600">
                  {item.subtitle}
                </p>
              </div>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-4">
        <p className="text-xs leading-relaxed text-slate-600">
          Indian CPCB NAQI methodology · Open-Meteo CAMS forecasts · Deterministic
          exposure &amp; CADR models.
        </p>
      </div>
    </aside>
  );
});

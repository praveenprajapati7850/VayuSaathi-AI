import { memo, useRef } from 'react';
import { X } from 'lucide-react';
import type { NavTabId } from '@vayu/shared';
import { NAV_ITEMS } from '../../app/navConfig';
import { useAccessibleDialog } from '../../hooks/useAccessibleDialog';

interface MobileNavDrawerProps {
  isOpen: boolean;
  activeTab: NavTabId;
  onSelectTab: (tab: NavTabId) => void;
  onClose: () => void;
}

/**
 * Accessible native `<dialog>` slide-over navigation drawer for viewports below `lg`.
 *
 * @param props - Drawer visibility flag, active tab, tab selection handler, and close callback.
 * @returns Modal `<dialog>` with focus management and Escape dismissal.
 * @complexity O(1)
 */
export const MobileNavDrawer = memo(function MobileNavDrawer({
  isOpen,
  activeTab,
  onSelectTab,
  onClose,
}: MobileNavDrawerProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const { dialogRef } = useAccessibleDialog({
    isOpen,
    onClose,
    initialFocusRef: closeButtonRef,
  });

  return (
    <dialog
      ref={dialogRef}
      aria-modal="true"
      aria-labelledby="mobile-nav-title"
      aria-describedby="mobile-nav-desc"
      className="fixed inset-y-0 left-0 z-50 m-0 h-full max-h-none w-72 max-w-[85vw] border-0 bg-white p-0 shadow-xl backdrop:bg-slate-900/45 lg:hidden"
    >
      <div className="flex h-full flex-col bg-white">
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <div>
            <h2
              id="mobile-nav-title"
              className="font-display text-lg font-bold tracking-tight text-slate-900"
            >
              VayuSaathi AI
            </h2>
            <p id="mobile-nav-desc" className="sr-only">
              Navigate between the six air quality and lifestyle sections.
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>
        <nav aria-label="Mobile sections" className="flex-1 space-y-1 p-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === activeTab;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  onClose();
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3.5 py-3 text-left text-sm ${
                  isActive
                    ? 'bg-teal-50 font-semibold text-teal-900'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Icon
                  aria-hidden="true"
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-teal-700' : 'text-slate-600'
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </dialog>
  );
});

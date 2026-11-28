import { useEffect, useRef, type RefObject } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true',
  );
}

/** Options passed to {@link useAccessibleDialog}. */
export interface UseAccessibleDialogOptions {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly initialFocusRef?: RefObject<HTMLElement | null>;
}

/**
 * Manages a native HTML `<dialog>` modal with `showModal()`/`close()`, focus capture and
 * restoration, `Tab`/`Shift+Tab` focus trapping, `Escape` dismissal, and backdrop clicks.
 *
 * @param options - Dialog open state, close callback, and optional initial focus ref.
 * @returns Object exposing `dialogRef` to attach to the `<dialog>` element.
 */
export function useAccessibleDialog({
  isOpen,
  onClose,
  initialFocusRef,
}: UseAccessibleDialogOptions) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const triggerElementRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      triggerElementRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;

      if (!dialog.open) {
        if (typeof dialog.showModal === 'function') {
          dialog.showModal();
        } else {
          dialog.setAttribute('open', '');
        }
      }

      const target =
        initialFocusRef?.current ?? getFocusableElements(dialog)[0] ?? dialog;
      target.focus();
    } else if (!isOpen && wasOpenRef.current) {
      wasOpenRef.current = false;
      if (dialog.open) {
        if (typeof dialog.close === 'function') {
          dialog.close();
        } else {
          dialog.removeAttribute('open');
        }
      }
      const prev = triggerElementRef.current;
      triggerElementRef.current = null;
      if (prev?.isConnected) {
        prev.focus();
      }
    }
  }, [isOpen, initialFocusRef]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !isOpen) return;

    const handleCancel = (event: Event): void => {
      event.preventDefault();
      onClose();
    };

    const handleKeyDown = (event: globalThis.KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;

      const focusables = getFocusableElements(dialog);
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (!first || !last) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !dialog.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !dialog.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };

    const handleBackdropClick = (event: globalThis.MouseEvent): void => {
      if (event.target === dialog) {
        onClose();
      }
    };

    dialog.addEventListener('cancel', handleCancel);
    dialog.addEventListener('keydown', handleKeyDown);
    dialog.addEventListener('click', handleBackdropClick);

    return () => {
      dialog.removeEventListener('cancel', handleCancel);
      dialog.removeEventListener('keydown', handleKeyDown);
      dialog.removeEventListener('click', handleBackdropClick);
    };
  }, [isOpen, onClose]);

  return { dialogRef };
}

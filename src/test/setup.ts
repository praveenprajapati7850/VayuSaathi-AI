import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

afterEach(() => {
  cleanup();
});

if (typeof navigator !== 'undefined' && !navigator.clipboard) {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: vi.fn().mockResolvedValue(undefined),
    },
  });
}

// JSDOM does not natively implement HTMLDialogElement.prototype.showModal / close.
// Provide a spec-aligned shim so tests exercise the real showModal() / close() lifecycle.
if (typeof HTMLDialogElement !== 'undefined') {
  if (typeof HTMLDialogElement.prototype.showModal !== 'function') {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      if (this.hasAttribute('open')) {
        throw new DOMException('Dialog is already open', 'InvalidStateError');
      }
      this.setAttribute('open', '');
      this.dataset.modalActive = 'true';
    };
  }
  if (typeof HTMLDialogElement.prototype.close !== 'function') {
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open');
      delete this.dataset.modalActive;
      this.dispatchEvent(new Event('close'));
    };
  }
}

import { useLayoutEffect, useRef } from 'react';

// The native top layer makes the rest of the document inert. Closing the dialog
// before React removes it lets the browser restore focus to its opener.
export function useModalDialog(open = true) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    dialog.showModal();
    // WebKit can skip every button on Tab and move focus to browser chrome.
    // Keep both directions within the active dialog, including dynamic pickers.
    const cycle = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const targets = Array.from(dialog.querySelectorAll<HTMLElement>(
        'a[href], button, input, select, textarea, [tabindex], [contenteditable="true"]',
      )).filter((node) => node.tabIndex >= 0 && !node.matches(':disabled') &&
        !node.closest('[inert], [aria-hidden="true"]') && node.getClientRects().length &&
        getComputedStyle(node).visibility !== 'hidden');
      if (!targets.length) return;
      const index = targets.indexOf(document.activeElement as HTMLElement);
      const next = index < 0 ? (event.shiftKey ? targets.length - 1 : 0)
        : (index + (event.shiftKey ? -1 : 1) + targets.length) % targets.length;
      event.preventDefault();
      targets[next].focus();
    };
    dialog.addEventListener('keydown', cycle);
    return () => {
      dialog.removeEventListener('keydown', cycle);
      dialog.close();
    };
  }, [open]);
  return ref;
}

import { useLayoutEffect, useRef } from 'react';

// The native top layer makes the rest of the document inert. Closing the dialog
// before React removes it lets the browser restore focus to its opener.
export function useModalDialog(open = true) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [open]);
  return ref;
}

import { useLayoutEffect } from 'react';
import { useBlocker } from 'react-router-dom';

// Settings tabs and logout can unmount the editor without a router navigation.
let canLeave: ((action?: 'logout') => boolean) | undefined;

export function confirmAlbumExit(action?: 'logout') {
  return canLeave?.(action) ?? true;
}

export function useAlbumExit(dirty: boolean, working: boolean) {
  useLayoutEffect(() => {
    if (!dirty && !working) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener('beforeunload', warn);
    canLeave = (action) => {
      if (working) {
        window.alert('Please wait for the album operation to finish.');
        return false;
      }
      const confirmed = window.confirm('Discard unsaved album and photo edits? Uploaded files will stay in your library.');
      if (confirmed && action === 'logout') window.removeEventListener('beforeunload', warn);
      return confirmed;
    };
    return () => {
      window.removeEventListener('beforeunload', warn);
      canLeave = undefined;
    };
  }, [dirty, working]);

  // Changing view/edit mode keeps the same draft mounted.
  useBlocker(({ currentLocation, nextLocation }) =>
    currentLocation.pathname !== nextLocation.pathname && !confirmAlbumExit());
}

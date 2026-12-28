import { useEffect } from 'react';

/** Stops the page behind a full-screen panel from scrolling while the panel is open. */
export function useScrollLock() {
  useEffect(() => {
    // Put back rather than cleared, so that closing one dialog over another keeps the lock.
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);
}

import { X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { useScrollLock } from '@/hooks/useScrollLock';
import { t } from '@/i18n/language';
import { cn } from '@/lib/cn';

/**
 * Dialog with a title bar: centred on wide screens, at the bottom of the screen on phones.
 * Escape and the close button both call onClose.
 */
export default function Modal({ title, onClose, className, children }) {
  const titleId = useId();
  const dialog = useRef(null);

  useScrollLock();

  // Keyboard focus moves into the dialog, and back to where it was afterwards.
  useEffect(() => {
    const opener = document.activeElement;
    if (!dialog.current.contains(opener)) dialog.current.focus();
    return () => opener?.focus?.();
  }, []);

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key !== 'Escape') return;
      // Only the dialog on top closes when one is opened over another.
      const [...open] = document.querySelectorAll('[role="dialog"]');
      if (open.at(-1) === dialog.current) onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-sage-900/50 dark:bg-black/60 sm:items-center sm:p-4">
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          'flex max-h-[92dvh] w-full flex-col rounded-t-2xl bg-white shadow-xl focus:outline-none sm:max-h-[90vh] sm:max-w-md sm:rounded-2xl',
          className,
        )}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 px-5 pb-3 pt-5 sm:px-7 sm:pt-6">
          <h2 id={titleId} className="text-[1.75rem] font-semibold leading-tight">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Close')}
            className="focus-ring -mr-2.5 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-stone-600 hover:bg-sage-100 hover:text-sage-900"
          >
            <X className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 pb-6 sm:px-7 sm:pb-7">{children}</div>
      </div>
    </div>
  );
}

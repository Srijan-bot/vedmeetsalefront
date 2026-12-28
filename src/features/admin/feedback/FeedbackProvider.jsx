import { X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Button from '@/components/Button';
import Modal from '@/components/Modal';
import { cn } from '@/lib/cn';
import { FeedbackContext } from './feedbackContext';

const MESSAGE_MS = 4500;
/** Errors stay long enough to read and act on. */
const ERROR_MS = 12000;

export default function FeedbackProvider({ children }) {
  const [message, setMessage] = useState(null);
  const [question, setQuestion] = useState(null);

  const notify = useCallback((text) => setMessage({ text, isError: false, key: Date.now() }), []);
  const notifyError = useCallback((text) => setMessage({ text, isError: true, key: Date.now() }), []);
  const ask = useCallback((options) => new Promise((resolve) => setQuestion({ ...options, resolve })), []);

  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => setMessage(null), message.isError ? ERROR_MS : MESSAGE_MS);
    return () => clearTimeout(timer);
  }, [message]);

  const answer = useCallback(
    (value) => {
      question?.resolve(value);
      setQuestion(null);
    },
    [question],
  );
  const decline = useCallback(() => answer(false), [answer]);

  const value = useMemo(() => ({ notify, notifyError, ask }), [notify, notifyError, ask]);

  return (
    <FeedbackContext.Provider value={value}>
      {children}

      {question && (
        <Modal title={question.title} onClose={decline}>
          {question.text && <p className="text-base leading-relaxed text-stone-700">{question.text}</p>}
          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={decline}>{question.cancelLabel ?? 'Cancel'}</Button>
            <Button
              type="button"
              autoFocus
              onClick={() => answer(true)}
              className={cn(question.danger && 'bg-red-700 hover:bg-red-800')}
            >
              {question.confirmLabel ?? 'Yes'}
            </Button>
          </div>
        </Modal>
      )}

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-[110] flex justify-center px-4 md:bottom-6 print:hidden">
        {message && (
          <div
            key={message.key}
            role={message.isError ? 'alert' : 'status'}
            className={cn(
              'pointer-events-auto flex max-w-lg items-start gap-3 rounded-xl px-4 py-3 text-base text-white shadow-lg shadow-sage-900/20',
              message.isError ? 'bg-red-800' : 'bg-sage-900',
            )}
          >
            <span className="py-0.5">{message.text}</span>
            <button
              type="button"
              onClick={() => setMessage(null)}
              aria-label="Close message"
              className="-mr-1.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md hover:bg-white/15"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </FeedbackContext.Provider>
  );
}

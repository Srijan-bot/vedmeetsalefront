import { useState } from 'react';
import Button from '@/components/Button';
import { CARD, CARD_TITLE, ERROR_BOX } from '@/features/admin/components/formStyles';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { cn } from '@/lib/cn';
import { countOf } from '@/lib/format';
import { askServer } from '@/services/whatsapp';

const STATES = {
  approved: 'Approved',
  pending: 'Meta is checking it',
  rejected: 'Rejected',
  missing: 'Not sent for approval',
  paused: 'Paused by Meta',
  disabled: 'Switched off by Meta',
};

/** Meta's approval of the texts, which WhatsApp wants once a customer has been silent for 24 hours. */
export default function TemplatesCard() {
  const { notify } = useFeedback();
  const [templates, setTemplates] = useState(null);
  const [problems, setProblems] = useState([]);
  const [busy, setBusy] = useState(null);
  const missing = templates?.filter(({ status }) => status === 'missing').length ?? 0;

  async function ask(action) {
    setBusy(action);
    setProblems([]);
    try {
      const answer = await askServer(action);
      setTemplates(answer.templates);
      setProblems(answer.problems ?? []);
      if (action === 'submitTemplates' && !answer.problems?.length) notify('Sent to Meta. The answer can take a day.');
    } catch (error) {
      console.error('Error with the WhatsApp templates:', error);
      setProblems([error.message]);
    }
    setBusy(null);
  }

  return (
    <section className={cn(CARD, 'p-5 sm:p-7')}>
      <h2 className={CARD_TITLE}>Approval by Meta</h2>
      <p className="mt-1 text-base leading-relaxed text-stone-600">
        Within 24 hours after a customer wrote, your messages go out as they are. After that WhatsApp only delivers texts that Meta has approved.
      </p>
      {templates && (
        <ul className="mt-5 divide-y divide-sage-200 border-y border-sage-200 text-base">
          {templates.map(({ key, label, status, reason }) => (
            <li key={key} className="flex flex-wrap justify-between gap-x-4 py-2.5">
              <span className="text-sage-900">{label}</span>
              <span className={status === 'approved' ? 'text-sage-700' : 'text-stone-600'}>{[STATES[status] ?? status, reason].filter(Boolean).join(': ')}</span>
            </li>
          ))}
        </ul>
      )}
      {problems.length > 0 && <div role="alert" className={cn(ERROR_BOX, 'mt-4 space-y-1')}>{problems.map((problem) => <p key={problem}>{problem}</p>)}</div>}
      <div className="mt-5 flex flex-wrap gap-3">
        <Button type="button" variant="outline" disabled={busy !== null} onClick={() => ask('templates')}>{busy === 'templates' ? 'Asking Meta…' : 'See what is approved'}</Button>
        {missing > 0 && (
          <Button type="button" disabled={busy !== null} onClick={() => ask('submitTemplates')}>
            {busy === 'submitTemplates' ? 'Sending…' : `Send ${countOf(missing, 'text')} for approval`}
          </Button>
        )}
      </div>
    </section>
  );
}

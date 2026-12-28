import { useState } from 'react';
import { useAccess } from '@/features/admin/access/accessContext';
import { CARD, CARD_TITLE } from '@/features/admin/components/formStyles';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { cn } from '@/lib/cn';
import { formatDate, formatMoney } from '@/lib/format';
import { describeReturn, getReturnPath } from '@/lib/returns';
import { removeReturn } from '@/services/returnInvoices';

const TEXT_BUTTON = 'focus-ring min-h-9 rounded text-[15px] font-medium text-stone-700 underline underline-offset-4 hover:text-sage-900 disabled:opacity-50';

/** What came back from an order, each time with its own return invoice. */
export default function ReturnsCard({ order, onChanged }) {
  const { isAdmin } = useAccess();
  const { notify, notifyError, ask } = useFeedback();
  const [saving, setSaving] = useState(false);

  async function handleRemove(row) {
    const isSure = await ask({
      title: `Remove return invoice ${row.number}?`,
      text: 'Only for a return written down by mistake. The products count as sold again. Money you gave back stays under Payment: remove it there.',
      confirmLabel: 'Remove it',
      danger: true,
    });
    if (!isSure) return;
    setSaving(true);
    try {
      await removeReturn(order, row);
      notify(`${row.number} is removed.`);
    } catch (error) {
      console.error('Error removing a return:', error);
      notifyError(`It was not removed completely. ${error.message}`);
    }
    await onChanged();
    setSaving(false);
  }

  return (
    <section className={cn(CARD, 'p-5 sm:p-7')}>
      <h2 className={CARD_TITLE}>Returned</h2>
      <ul className="mt-2 divide-y divide-sage-200">
        {order.returns.map((row) => (
          <li key={row.id} className="py-3.5">
            <div className="flex items-start justify-between gap-4">
              <p className="min-w-0 text-base font-medium text-sage-900">{describeReturn(row)}</p>
              <p className="shrink-0 text-base font-semibold tabular-nums text-sage-900">{formatMoney(row.value)}</p>
            </div>
            <p className="text-[15px] text-stone-600">{[formatDate(row.date), row.reason, row.note].filter(Boolean).join(', ')}</p>
            <div className="mt-1 flex flex-wrap gap-x-5">
              <a href={getReturnPath(row)} target="_blank" rel="noopener noreferrer" className={cn(TEXT_BUTTON, 'inline-flex items-center')}>
                Return invoice {row.number}
              </a>
              {isAdmin && <button type="button" disabled={saving} onClick={() => handleRemove(row)} className={TEXT_BUTTON}>Remove</button>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

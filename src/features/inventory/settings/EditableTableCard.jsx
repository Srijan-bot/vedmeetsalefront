import { useCallback, useState } from 'react';
import Button from '@/components/Button';
import DeleteButton from '@/features/admin/components/DeleteButton';
import { CARD, CARD_TITLE, TABLE_HEAD } from '@/features/admin/components/formStyles';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import { getSetting, saveSetting } from '@/services/settings';

const CELL = 'px-3 py-2.5';

/**
 * A setting that is a list of rows, edited as a table. Edits go to a draft:
 * Save stores it, Cancel drops it. With `createRow`, rows can be added and deleted.
 * A column's `getValue(row, index)` overrides what is shown for its `key`.
 */
export default function EditableTableCard({ settingKey, title, defaultRows, columns, addLabel, createRow }) {
  const loadRows = useCallback(async () => (await getSetting(settingKey)) ?? defaultRows, [settingKey, defaultRows]);
  const { data: savedRows, setData: setSavedRows } = useAsyncData(loadRows, []);
  const { notify, notifyError } = useFeedback();
  const [draft, setDraft] = useState(null);
  const isEditing = draft !== null;
  const rows = draft ?? savedRows;

  const changeCell = (rowIndex, key, value) =>
    setDraft(draft.map((row, index) => (index === rowIndex ? { ...row, [key]: value } : row)));

  async function handleSave() {
    try {
      await saveSetting(settingKey, draft);
      setSavedRows(draft);
      setDraft(null);
      notify(`${title} saved.`);
    } catch (error) {
      console.error(`Error saving ${settingKey}:`, error);
      notifyError('This was not saved. Check your internet connection and try again.');
    }
  }

  return (
    <section className={cn(CARD, 'p-5 sm:p-7')}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className={CARD_TITLE}>{title}</h2>
        <div className="flex flex-wrap gap-2">
          {isEditing ? (
            <>
              {createRow && <Button type="button" variant="outline" onClick={() => setDraft([...draft, createRow(draft.length)])}>{addLabel}</Button>}
              <Button type="button" variant="outline" onClick={() => setDraft(null)}>Cancel</Button>
              <Button type="button" onClick={handleSave}>Save</Button>
            </>
          ) : (
            <Button type="button" variant="outline" onClick={() => setDraft(savedRows)}>Change</Button>
          )}
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-[15px]">
          <thead>
            <tr className={TABLE_HEAD}>
              {columns.map(({ key, label, type }) => (
                <th key={key} className={cn(CELL, 'whitespace-nowrap', type === 'number' && 'text-right')}>{label}</th>
              ))}
              {isEditing && createRow && <th className={CELL}><span className="sr-only">Delete</span></th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-sage-200 text-stone-700">
            {rows.map((row, rowIndex) => (
              // Rows have no stable id: every cell can be edited.
              <tr key={rowIndex}>
                {columns.map(({ key, label, type = 'text', prefix, getValue = (item) => item[key] }) => (
                  <td key={key} className={cn(CELL, 'whitespace-nowrap', type === 'number' && 'text-right tabular-nums')}>
                    {isEditing ? (
                      <input
                        type={type}
                        aria-label={`${label}, row ${rowIndex + 1}`}
                        value={getValue(row, rowIndex) ?? ''}
                        onChange={(event) => changeCell(rowIndex, key, event.target.value)}
                        className={cn('field min-w-24 px-2.5', type === 'number' && 'text-right')}
                      />
                    ) : (
                      <>{prefix}{getValue(row, rowIndex)}</>
                    )}
                  </td>
                ))}
                {isEditing && createRow && (
                  <td className={CELL}>
                    <DeleteButton label={`Delete row ${rowIndex + 1}`} onClick={() => setDraft(draft.filter((_, index) => index !== rowIndex))} />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

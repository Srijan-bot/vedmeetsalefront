import { useState } from 'react';
import Button from '@/components/Button';
import Modal from '@/components/Modal';
import { ERROR_BOX } from '@/features/admin/components/formStyles';

/**
 * Dialog around a form. `save` runs on submit: when it works, onSaved and onClose
 * follow; when it throws, the dialog stays open and shows `failure` with the reason.
 * `save` can return false to stay open without an error.
 */
export default function FormModal({ title, subtitle, submitLabel = 'Save', failure, save, onSaved, onClose, className, children }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      if ((await save()) === false) {
        setSaving(false);
        return;
      }
    } catch (saveError) {
      console.error(failure, saveError);
      setError(`${failure} ${saveError.message}`);
      setSaving(false);
      return;
    }
    onSaved();
    onClose();
  }

  return (
    <Modal title={title} onClose={onClose} className={className}>
      {subtitle && <p className="-mt-1 mb-5 text-base text-stone-600">{subtitle}</p>}
      <form onSubmit={handleSubmit} className="space-y-5">
        {children}
        {error && <p role="alert" className={ERROR_BOX}>{error}</p>}
        <Button type="submit" size="lg" className="w-full" disabled={saving}>{saving ? 'Saving…' : submitLabel}</Button>
      </form>
    </Modal>
  );
}

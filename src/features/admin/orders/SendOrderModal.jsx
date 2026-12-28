import { useState } from 'react';
import Button from '@/components/Button';
import Modal from '@/components/Modal';

/** Asked when an order is sent. The tracking number is optional: many parcels go by hand or local courier. */
export default function SendOrderModal({ saving, onClose, onSubmit }) {
  const [code, setCode] = useState('');

  function handleSubmit(event) {
    event.preventDefault();
    onSubmit(code.trim());
  }

  return (
    <Modal title="Mark as sent" onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <label htmlFor="tracking-code" className="field-label">Tracking number, if there is one</label>
        <input id="tracking-code" type="text" autoComplete="off" autoFocus value={code} onChange={(event) => setCode(event.target.value)} className="field" />
        <p className="mt-1.5 text-[15px] text-stone-600">It is added to the WhatsApp message for the customer.</p>
        <Button type="submit" size="lg" disabled={saving} className="mt-5 w-full">{saving ? 'Saving…' : 'Mark as sent'}</Button>
      </form>
    </Modal>
  );
}


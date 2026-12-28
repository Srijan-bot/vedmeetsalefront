import { Phone } from 'lucide-react';
import { useState } from 'react';
import Button from '@/components/Button';
import { buttonClass } from '@/components/buttonStyles';
import Modal from '@/components/Modal';
import { CARD, CARD_TITLE, ERROR_BOX } from '@/features/admin/components/formStyles';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { useForm } from '@/hooks/useForm';
import { cn } from '@/lib/cn';
import { getMapsUrl } from '@/lib/coordinates';
import { getBuyer, isGstNumber, STATE_NAMES } from '@/lib/gst';
import { getCustomerName, splitName } from '@/lib/orders';
import { updateOrder } from '@/services/orders';

/** The address as written on a parcel. */
function getAddressLines({ address, city, zip }) {
  return [address?.trim(), [city, zip].filter((part) => part?.trim()).join(' ')].filter(Boolean);
}

export default function CustomerCard({ order, onChanged }) {
  const { notify, notifyError } = useFeedback();
  const [isEditing, setIsEditing] = useState(false);
  const address = getAddressLines(order);
  const mapsUrl = getMapsUrl(order.coordinates);
  const buyer = getBuyer(order);

  async function copyLabel() {
    try {
      await navigator.clipboard.writeText([getCustomerName(order), ...address, order.phone].filter(Boolean).join('\n'));
      notify('Name, address and phone copied.');
    } catch {
      notifyError('This browser did not allow copying. Select the address and copy it by hand.');
    }
  }

  return (
    <section className={cn(CARD, 'p-5 sm:p-7')}>
      <div className="flex items-start justify-between gap-4">
        <h2 className={CARD_TITLE}>Customer</h2>
        <button type="button" onClick={() => setIsEditing(true)} className="focus-ring min-h-9 rounded text-[15px] font-medium text-sage-700 underline underline-offset-4 hover:text-sage-900">
          Change
        </button>
      </div>

      <div className="mt-3 text-base leading-relaxed text-stone-700">
        <p className="font-semibold text-sage-900">{getCustomerName(order)}</p>
        {address.length > 0 ? address.map((line) => <p key={line}>{line}</p>) : <p className="text-stone-600">No address yet</p>}
        {order.phone && <p className="mt-2 tabular-nums">{order.phone}</p>}
        {order.email && <p className="break-words">{order.email}</p>}
        {(buyer.businessName || buyer.gstin) && <p className="mt-2">Bill for {[buyer.businessName, buyer.gstin].filter(Boolean).join(', ')}</p>}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {order.phone && (
          <a href={`tel:${order.phone.replace(/[^\d+]/g, '')}`} className={buttonClass({ variant: 'outline' })}>
            <Phone className="h-[18px] w-[18px]" aria-hidden="true" /> Call
          </a>
        )}
        {address.length > 0 && <Button type="button" variant="outline" onClick={copyLabel}>Copy address</Button>}
        {mapsUrl && <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: 'outline' })}>Map</a>}
      </div>

      {order.notes && (
        <div className="mt-5 border-t border-sage-200 pt-4">
          <p className="text-[15px] text-stone-600">Note</p>
          <p className="mt-0.5 whitespace-pre-wrap text-base text-stone-700">{order.notes}</p>
        </div>
      )}
      {isEditing && <EditCustomerModal order={order} onClose={() => setIsEditing(false)} onChanged={onChanged} />}
    </section>
  );
}

function EditCustomerModal({ order, onClose, onChanged }) {
  const { notify } = useFeedback();
  const { values, field } = useForm({
    ...getBuyer(order),
    name: [order.first_name, order.last_name].filter(Boolean).join(' '),
    phone: order.phone,
    address: order.address,
    city: order.city,
    zip: order.zip,
    notes: order.notes,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    const { name, businessName, state, ...details } = values;
    const gstin = details.gstin.trim().toUpperCase();
    delete details.gstin;
    if (gstin && !isGstNumber(gstin)) {
      setError('Check the GST number: it has 15 letters and digits, like 09ABCDE1234F1Z5.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const cleaned = Object.fromEntries(Object.entries(details).map(([key, value]) => [key, value?.trim() || null]));
      const before = getBuyer(order);
      const isBuyerChanged = businessName.trim() !== before.businessName || gstin !== before.gstin || state !== before.state;
      const forBill = { ...order.shipping_address, business_name: businessName.trim(), gstin, state };
      await updateOrder(order.id, { ...splitName(name), ...cleaned, ...(isBuyerChanged && { shipping_address: forBill }) });
      notify('Customer details saved.');
      onClose();
      await onChanged();
    } catch (saveError) {
      console.error('Error saving the customer:', saveError);
      setError('These details could not be saved. Check your internet connection and try again.');
      setSaving(false);
    }
  }

  const name = field('name');
  const phone = field('phone');
  const address = field('address');
  const city = field('city');
  const zip = field('zip');
  const notes = field('notes');
  const state = field('state');
  const businessName = field('businessName');
  const gstin = field('gstin');
  return (
    <Modal title="Customer details" onClose={onClose} className="sm:max-w-lg">
      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {error && <p role="alert" className={cn(ERROR_BOX, 'sm:col-span-2')}>{error}</p>}
        <div>
          <label htmlFor={name.id} className="field-label">Name</label>
          <input type="text" required className="field" {...name} />
        </div>
        <div>
          <label htmlFor={phone.id} className="field-label">Phone number</label>
          <input type="tel" className="field" {...phone} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor={address.id} className="field-label">Address</label>
          <textarea rows={2} className="field py-3" {...address} />
        </div>
        <div>
          <label htmlFor={city.id} className="field-label">City</label>
          <input type="text" className="field" {...city} />
        </div>
        <div>
          <label htmlFor={zip.id} className="field-label">PIN code</label>
          <input type="text" inputMode="numeric" className="field" {...zip} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor={state.id} className="field-label">State</label>
          <select className="field" {...state}>
            <option value="">Found from the PIN code</option>
            {STATE_NAMES.map((name) => <option key={name}>{name}</option>)}
          </select>
          <p className="mt-1.5 text-[15px] text-stone-600">It decides which GST the bill shows: CGST and SGST in your own state, IGST in others.</p>
        </div>
        <div>
          <label htmlFor={businessName.id} className="field-label">Business name, if any</label>
          <input type="text" className="field" {...businessName} />
        </div>
        <div>
          <label htmlFor={gstin.id} className="field-label">The customer&apos;s GST number</label>
          <input type="text" autoCapitalize="characters" className="field uppercase" {...gstin} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor={notes.id} className="field-label">Note for the team</label>
          <textarea rows={2} className="field py-3" {...notes} />
        </div>
        <Button type="submit" size="lg" disabled={saving} className="mt-1 sm:col-span-2">{saving ? 'Saving…' : 'Save'}</Button>
      </form>
    </Modal>
  );
}

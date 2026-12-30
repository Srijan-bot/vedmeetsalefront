import { useState } from 'react';
import Button from '@/components/Button';
import { t } from '@/i18n/language';
import { cn } from '@/lib/cn';

const LABELS = ['Home', 'Work', 'Other'];

/** The one-line address couriers read. */
function buildFullAddress({ house, landmark, street, city, state, zip_code: pincode }) {
  return [house, street, landmark && `Near ${landmark}`, city, `${state} - ${pincode}`].filter(Boolean).join(', ');
}

/** Confirms the place picked on the map and adds what a map cannot know. */
export default function AddressForm({ place, onSave, onBack, onCancel }) {
  const [form, setForm] = useState({
    house: '',
    landmark: '',
    label: LABELS[0],
    street: place.street,
    city: place.city,
    state: place.state,
    zip_code: place.zip_code,
  });
  const [saving, setSaving] = useState(false);

  const field = (name) => ({
    id: `address-${name}`,
    type: 'text',
    value: form[name],
    onChange: (event) => setForm({ ...form, [name]: event.target.value }),
    className: 'field',
  });

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    await onSave({
      full_address: buildFullAddress(form),
      street: form.street,
      city: form.city,
      state: form.state,
      country: place.country,
      zip_code: form.zip_code,
      // Postgres "point" text: (longitude,latitude)
      coordinates: place.coordinates ? `(${place.coordinates.join(',')})` : null,
      label: form.label,
    });
    setSaving(false);
  }

  return (
    <div className="max-w-2xl rounded-2xl border border-sage-200 bg-white p-5 sm:p-8">
      <div className="mb-6 flex items-center justify-between gap-4">
        <h2 className="text-[1.75rem] font-semibold leading-tight">{t('Confirm the address')}</h2>
        <Button variant="ghost" onClick={onBack}>{t('Back to map')}</Button>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="md:col-span-2">
          <span className="field-label">{t('Place picked on the map')}</span>
          <p className="rounded-lg bg-sage-50 p-4 text-[15px] leading-relaxed text-stone-700">{place.full_address}</p>
        </div>
        <div className="md:col-span-2">
          <label htmlFor="address-house" className="field-label">
            {t('Flat, house number or building')}
          </label>
          <input {...field('house')} required placeholder={t('e.g. Flat 402, Sunshine Apartments')} />
        </div>
        <div className="md:col-span-2">
          <label htmlFor="address-landmark" className="field-label">{t('Landmark (optional)')}</label>
          <input {...field('landmark')} placeholder={t('e.g. Near City Hospital')} />
        </div>
        <div>
          <label htmlFor="address-street" className="field-label">{t('Street or area')}</label>
          <input {...field('street')} required />
        </div>
        <div>
          <label htmlFor="address-city" className="field-label">{t('City')}</label>
          <input {...field('city')} required />
        </div>
        <div>
          <label htmlFor="address-state" className="field-label">{t('State')}</label>
          <input {...field('state')} required />
        </div>
        <div>
          <label htmlFor="address-zip_code" className="field-label">{t('Pincode')}</label>
          <input {...field('zip_code')} required />
        </div>

        <div className="md:col-span-2">
          <span className="field-label">{t('Save as')}</span>
          <div className="flex gap-3">
            {LABELS.map((label) => (
              <button
                key={label}
                type="button"
                onClick={() => setForm({ ...form, label })}
                aria-pressed={form.label === label}
                className={cn(
                  'focus-ring min-h-[44px] rounded-lg border px-5 text-[15px] font-medium transition-colors',
                  form.label === label
                    ? 'border-sage-800 bg-sage-800 text-white'
                    : 'border-sage-300 bg-white text-sage-900 hover:border-sage-600',
                )}
              >
                {t(label)}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-2 flex justify-end gap-3 md:col-span-2">
          <Button type="button" variant="ghost" onClick={onCancel}>{t('Cancel')}</Button>
          <Button type="submit" disabled={saving}>{saving ? t('Saving…') : t('Save address')}</Button>
        </div>
      </form>
    </div>
  );
}

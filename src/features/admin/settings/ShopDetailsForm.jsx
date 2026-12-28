import { useState } from 'react';
import Button from '@/components/Button';
import { getPhoneLabel } from '@/config/contact';
import { InputField, TextAreaField } from '@/features/admin/components/fields';
import { CARD, CARD_TITLE, INPUT, LABEL } from '@/features/admin/components/formStyles';
import { useFeedback } from '@/features/admin/feedback/feedbackContext';
import { useForm } from '@/hooks/useForm';
import { cn } from '@/lib/cn';
import { isGstNumber } from '@/lib/gst';
import { updateSiteSettings } from '@/services/settings';

const FIELDS = [
  'hero_title',
  'hero_subtitle',
  'company_name',
  'company_address_line1',
  'company_address_line2',
  'company_gstin',
  'company_contact',
  'company_upi_id',
  'company_bank',
  'invoice_terms',
];

/** Like shop@bank. */
const UPI_ID = /^[\w.-]{2,}@[a-z][a-z\d.-]+$/i;

/** Texts of the front page, and the company details in the website's footer and on invoices. */
export default function ShopDetailsForm({ settings }) {
  const { notify, notifyError } = useFeedback();
  const [saved, setSaved] = useState(settings);
  const [saving, setSaving] = useState(false);
  const { values, field } = useForm(Object.fromEntries(FIELDS.map((key) => [key, settings[key] ?? ''])));
  const subtitle = field('hero_subtitle');

  const changes = Object.fromEntries(
    FIELDS.filter((key) => values[key].trim() !== (saved[key] ?? '')).map((key) => [key, values[key].trim()]),
  );
  const hasChanges = Object.keys(changes).length > 0;

  async function handleSubmit(event) {
    event.preventDefault();
    if (changes.company_gstin && !isGstNumber(changes.company_gstin)) {
      notifyError('Check the GST number: it has 15 letters and digits, like 09ABCDE1234F1Z5.');
      return;
    }
    if (changes.company_upi_id && !UPI_ID.test(changes.company_upi_id)) {
      notifyError('Check the UPI ID: it looks like shop@bank.');
      return;
    }
    setSaving(true);
    try {
      await updateSiteSettings(changes);
      setSaved((current) => ({ ...current, ...changes }));
      notify('Settings saved. The website shows them within a minute.');
    } catch (error) {
      console.error('Error saving settings:', error);
      notifyError(`The settings were not saved. ${error.message}`);
    }
    setSaving(false);
  }

  return (
    <form onSubmit={handleSubmit} className={cn(CARD, 'space-y-8 p-5 sm:p-7')}>
      <section className="space-y-5">
        <h2 className={CARD_TITLE}>Front page</h2>
        <InputField {...field('hero_title')} label="Headline" placeholder="Pure Ayurveda, Delivered." />
        <div>
          <label htmlFor={subtitle.id} className={LABEL}>Sentence below the headline</label>
          <textarea rows="2" {...subtitle} className={INPUT} />
        </div>
      </section>

      <section className="space-y-5 border-t border-sage-200 pt-7">
        <div>
          <h2 className={CARD_TITLE}>Company details</h2>
          <p className="mt-1 text-base text-stone-600">Shown at the bottom of the website and on invoices.</p>
        </div>
        <InputField {...field('company_name')} label="Company name" />
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <InputField {...field('company_address_line1')} label="Address, first line" />
          <InputField {...field('company_address_line2')} label="Address, second line" hint="City, state and PIN code" />
          <InputField {...field('company_gstin')} label="GST number" hint="Invoices leave it out while this is empty." />
          <InputField
            {...field('company_contact')}
            label="Contact line on invoices"
            hint="The email address in it is also shown on the website."
          />
        </div>
        <p className="text-[15px] leading-relaxed text-stone-600">
          Orders by WhatsApp and phone go to {getPhoneLabel()}. That number is part of the website itself and cannot be changed here.
        </p>
      </section>

      <section className="space-y-5 border-t border-sage-200 pt-7">
        <div>
          <h2 className={CARD_TITLE}>Payment details on bills</h2>
          <p className="mt-1 text-base text-stone-600">Everyone who gets a bill can see these.</p>
        </div>
        <InputField {...field('company_upi_id')} label="UPI ID" placeholder="shop@bank" hint="Bills then show a code to scan, with the amount filled in." />
        <TextAreaField {...field('company_bank')} rows="3" label="Bank details" hint="For customers who pay by bank transfer. Leave it empty if you do not want that." />
        <TextAreaField {...field('invoice_terms')} rows="3" label="Terms and conditions on invoices" hint="The usual two lines are used while this is empty." />
      </section>

      <Button type="submit" size="lg" disabled={saving || !hasChanges}>{saving ? 'Saving…' : 'Save'}</Button>
    </form>
  );
}
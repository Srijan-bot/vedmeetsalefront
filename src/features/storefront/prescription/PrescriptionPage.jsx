import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '@/components/Button';
import { getPrescriptionMessage } from '@/config/contact';
import DeliveryForm from '@/features/storefront/cart/DeliveryForm';
import { useWhatsAppOrder } from '@/features/storefront/cart/useWhatsAppOrder';
import WhatsAppIcon from '@/features/storefront/WhatsAppIcon';
import { t } from '@/i18n/language';

const STEPS = [
  'WhatsApp opens with your details typed. Press send.',
  'In the same chat, tap the paper clip or the + button and add a photo of your prescription.',
  'We read it, tell you the price and confirm the delivery with you.',
];

/**
 * For shoppers who order from a doctor's prescription. A website cannot attach a photo to a WhatsApp chat,
 * so the shopper adds it there. What they type about their medicines is not kept anywhere.
 */
export default function PrescriptionPage() {
  const noteId = useId();
  const [note, setNote] = useState('');
  const { form, problems, isOpened, handleSubmit } = useWhatsAppOrder((details) => getPrescriptionMessage({ note, details }));

  return (
    <div className="page-width py-8 sm:py-12">
      <h1 className="text-[2.75rem] font-semibold leading-none sm:text-5xl sm:leading-none">{t('Send your prescription')}</h1>
      <p className="mt-4 max-w-2xl text-lg leading-relaxed text-stone-700">
        {t('Order the medicines your doctor wrote down without searching for them. If you know what you need, you can also')}{' '}
        <Link to="/shop" className="font-semibold text-sage-900 underline decoration-sage-400 underline-offset-4 hover:decoration-sage-900">
          {t('choose it in the shop.')}
        </Link>
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-9 grid gap-10 lg:grid-cols-12 lg:gap-16">
        <div className="space-y-10 lg:col-span-7">
          <section aria-labelledby="medicines-needed">
            <h2 id="medicines-needed" className="text-[1.75rem] font-semibold leading-tight">{t('Your medicines')}</h2>
            <label htmlFor={noteId} className="field-label mt-5">{t('Which ones, and for how long? (optional)')}</label>
            <textarea
              id={noteId}
              rows="2"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder={t('e.g. All of them, for 30 days')}
              className="field"
            />
          </section>
          <DeliveryForm form={form} problems={problems} />
        </div>

        <div className="lg:col-span-5">
          <section aria-labelledby="prescription-steps" className="rounded-2xl bg-sage-100/60 p-5 sm:p-7 lg:sticky lg:top-28">
            <h2 id="prescription-steps" className="text-[1.75rem] font-semibold leading-tight">{t('How it works')}</h2>
            <ol className="mt-4 space-y-3">
              {STEPS.map((text, index) => (
                <li key={text} className="flex gap-4 text-base leading-relaxed text-stone-700">
                  <span aria-hidden="true" className="w-4 shrink-0 font-serif text-2xl font-medium leading-none text-saffron-700">{index + 1}</span>
                  {t(text)}
                </li>
              ))}
            </ol>
            <Button type="submit" variant="whatsapp" size="lg" className="mt-6 w-full">
              <WhatsAppIcon className="h-5 w-5" /> {isOpened ? t('Open WhatsApp again') : t('Continue on WhatsApp')}
            </Button>
            <div role="status">
              {isOpened && (
                <div className="mt-4 rounded-xl bg-white p-4">
                  <p className="text-base font-semibold text-sage-900">{t('Now press send, then add the photo')}</p>
                  <p className="mt-1 text-[15px] leading-relaxed text-stone-700">
                    {t("We can only prepare your order once the photo is in the chat. Show the whole page, with the doctor's name and the date.")}
                  </p>
                </div>
              )}
            </div>
          </section>
        </div>
      </form>
    </div>
  );
}

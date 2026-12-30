import { MessageCircle, ShieldCheck, Truck } from 'lucide-react';
import { getQuestionUrl } from '@/config/contact';
import { t } from '@/i18n/language';

/** The three things people ask before ordering medicine from a new shop. */
export default function TrustStrip() {
  return (
    <section aria-label={t('Why order from us')} className="border-b border-sage-200">
      <ul className="page-width flex flex-col gap-x-8 gap-y-3 py-5 text-[15px] text-stone-700 md:flex-row md:justify-between md:py-6">
        <Fact icon={ShieldCheck}>{t('100% authentic, sourced directly from brands')}</Fact>
        <Fact icon={Truck}>{t('Fast delivery across India')}</Fact>
        <Fact icon={MessageCircle}>
          {t('Have a question?')}{' '}
          <a
            href={getQuestionUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-sage-900 underline decoration-sage-400 underline-offset-4 hover:decoration-sage-900"
          >
            {t('Ask on WhatsApp')}
          </a>
        </Fact>
      </ul>
    </section>
  );
}

function Fact({ icon: Icon, children }) {
  return (
    <li className="flex items-center gap-3">
      <Icon className="h-5 w-5 shrink-0 text-sage-600" strokeWidth={1.75} aria-hidden="true" />
      <span>{children}</span>
    </li>
  );
}

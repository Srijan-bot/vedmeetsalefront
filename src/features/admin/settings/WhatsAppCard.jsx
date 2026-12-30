import { Link } from 'react-router-dom';
import { buttonClass } from '@/components/buttonStyles';
import { CARD, CARD_TITLE } from '@/features/admin/components/formStyles';
import { cn } from '@/lib/cn';

export default function WhatsAppCard() {
  return (
    <section className={cn(CARD, 'p-5 sm:p-7')}>
      <h2 className={CARD_TITLE}>Orders on WhatsApp</h2>
      <p className="mt-1 text-base leading-relaxed text-stone-600">
        Connect your WhatsApp number, choose what customers are asked when they order there, and what they are told about their order.
      </p>
      <Link to="/admin/settings/whatsapp" className={buttonClass({ variant: 'outline', className: 'mt-5' })}>Open WhatsApp settings</Link>
    </section>
  );
}

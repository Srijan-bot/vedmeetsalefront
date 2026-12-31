import { buttonClass } from '@/components/buttonStyles';
import { getAvailabilityUrl } from '@/config/contact';
import WhatsAppIcon from '@/features/storefront/WhatsAppIcon';
import { t } from '@/i18n/language';

/** In place of the cart buttons, for a hidden product that somebody opens from an old link. */
export default function AskAvailability({ product }) {
  return (
    <a
      href={getAvailabilityUrl(product)}
      target="_blank"
      rel="noopener noreferrer"
      className={buttonClass({ variant: 'whatsapp', size: 'lg', className: 'w-full' })}
    >
      <WhatsAppIcon className="h-5 w-5 shrink-0" /> {t('Ask if it is available')}
    </a>
  );
}

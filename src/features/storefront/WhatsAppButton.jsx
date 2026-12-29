import { buttonClass } from '@/components/buttonStyles';
import { getWhatsAppOrderUrl } from '@/config/contact';
import WhatsAppIcon from './WhatsAppIcon';

/**
 * "Order on WhatsApp" for one product. The only way to buy in this shop.
 * Quiet and outlined on cards, where many sit side by side; solid green with size="lg".
 */
export default function WhatsAppButton({ product, variant, variantName, quantity = 1, size = 'sm' }) {
  const name = variantName ? `${product.name} - ${variantName}` : product.name;
  const isLarge = size === 'lg';

  return (
    <a
      href={getWhatsAppOrderUrl({ product, variant, variantName, quantity })}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Order ${name} on WhatsApp`}
      className={buttonClass(
        isLarge
          ? { variant: 'whatsapp', size: 'lg', className: 'w-full' }
          : {
              variant: 'outline',
              className: 'group/order w-full px-2 hover:border-green-800 hover:bg-green-800 hover:text-white',
            },
      )}
    >
      <WhatsAppIcon className={isLarge ? 'h-5 w-5 shrink-0' : 'h-[18px] w-[18px] shrink-0 text-green-700 transition-colors group-hover/order:text-white'} />
      {isLarge ? (
        'Order on WhatsApp'
      ) : (
        <>
          <span className="sm:hidden">Order</span>
          <span className="hidden sm:inline">Order on WhatsApp</span>
        </>
      )}
    </a>
  );
}

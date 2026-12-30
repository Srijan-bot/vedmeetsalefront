import { buttonClass } from '@/components/buttonStyles';
import { getWhatsAppUrl } from '@/config/contact';
import { t } from '@/i18n/language';
import { cn } from '@/lib/cn';
import ProductCard from './ProductCard';
import WhatsAppIcon from './WhatsAppIcon';

const ASK_MESSAGE = "Hi, I'm looking for a medicine I can't find on your website:";

/** Products, then a tile for people who did not find theirs. `columns` holds the grid-cols classes. */
export default function ProductGrid({ products, columns = 'md:grid-cols-3 lg:grid-cols-4' }) {
  return (
    <ul className={cn('grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 sm:gap-y-12', columns)}>
      {products.map((product) => (
        <li key={product.id} className="min-w-0">
          <ProductCard product={product} />
        </li>
      ))}
      <li className="min-w-0">
        <AskTile />
      </li>
    </ul>
  );
}

function AskTile() {
  return (
    <div className="flex h-full min-h-[260px] flex-col rounded-2xl bg-sage-900 p-5 sm:p-6">
      <h3 className="text-2xl font-semibold leading-tight text-white sm:text-[1.75rem]">{t("Can't find your medicine?")}</h3>
      <p className="mt-3 text-[15px] leading-relaxed text-sage-200">
        {t("Send us its name or a photo of the pack and we'll check for you.")}
      </p>
      <a
        href={getWhatsAppUrl(t(ASK_MESSAGE))}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonClass({ variant: 'outline', className: 'mt-auto w-full border-transparent px-2' })}
      >
        <WhatsAppIcon className="h-[18px] w-[18px] shrink-0 text-green-700" />
        {t('Ask us')}
      </a>
    </div>
  );
}

export function ProductGridSkeleton({ count = 8, columns = 'md:grid-cols-3 lg:grid-cols-4' }) {
  return (
    <div role="status" aria-label={t('Loading products')} className={cn('grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 sm:gap-y-12', columns)}>
      {Array.from({ length: count }, (_, key) => (
        <div key={key} className="animate-pulse">
          <div className="aspect-[4/5] rounded-2xl bg-sage-100/70" />
          <div className="mt-4 h-4 w-2/5 rounded bg-sage-100" />
          <div className="mt-2 h-4 w-4/5 rounded bg-sage-100" />
          <div className="mt-3 h-5 w-1/4 rounded bg-sage-100" />
          <div className="mt-4 h-11 rounded-lg bg-sage-100/70" />
        </div>
      ))}
    </div>
  );
}

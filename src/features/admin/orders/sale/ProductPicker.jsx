import { Plus } from 'lucide-react';
import { useState } from 'react';
import SearchBox from '@/components/SearchBox';
import Thumbnail from '@/components/Thumbnail';
import { countOf, formatMoney } from '@/lib/format';
import { getSizeName, getStock } from '@/lib/inventory';
import { getPackSize } from '@/lib/products';
import { getShopPrice } from './saleDraft';

const SHOWN = 8;

function findMatches(variants, search) {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return variants.filter(({ name, sku, products }) => {
    const text = [products?.name, products?.brand, name, sku].join(' ').toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

/** A list of products, one row per size. Tapping one picks it. `getPrice` can return null to show none. */
export default function ProductPicker({ variants, onPick, getPrice = getShopPrice, emptyText = 'No product on sale has that name.' }) {
  const [search, setSearch] = useState('');
  const matches = findMatches(variants, search);

  function pick(variant) {
    onPick(variant);
    setSearch('');
  }

  return (
    <div>
      {variants.length > SHOWN && (
        <SearchBox value={search} onChange={setSearch} label="Search products" placeholder="Search products" className="mb-3" />
      )}
      <ul className="divide-y divide-sage-200 overflow-hidden rounded-xl border border-sage-200">
        {matches.slice(0, SHOWN).map((variant) => {
          const stock = getStock(variant);
          const size = getSizeName(variant) || getPackSize(variant.products ?? {});
          const price = getPrice(variant);
          return (
            <li key={variant.id}>
              <button
                type="button"
                onClick={() => pick(variant)}
                className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-sage-50 focus-visible:bg-sage-100 focus-visible:outline-none sm:px-4"
              >
                <Thumbnail src={variant.products?.image} className="h-12 w-10" />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-base leading-snug font-medium text-sage-900">{variant.products?.name?.trim()}</span>
                  <span className="block text-[15px] text-stone-600">
                    {[size, stock > 0 ? `${countOf(stock, 'unit')} left` : 'none counted'].filter(Boolean).join(', ')}
                  </span>
                </span>
                {price != null && <span className="text-base font-medium tabular-nums text-sage-900">{formatMoney(price)}</span>}
                <Plus className="h-5 w-5 shrink-0 text-sage-700" aria-hidden="true" />
              </button>
            </li>
          );
        })}
        {matches.length === 0 && (
          <li className="px-4 py-6 text-center text-[15px] text-stone-600">
            {search ? emptyText : 'There are no products yet.'}
          </li>
        )}
      </ul>
      {matches.length > SHOWN && (
        <p className="mt-2 text-[15px] text-stone-600">{matches.length - SHOWN} more. Type a name to find them.</p>
      )}
    </div>
  );
}

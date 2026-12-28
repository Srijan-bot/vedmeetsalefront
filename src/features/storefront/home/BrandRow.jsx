import { Link } from 'react-router-dom';
import BrandLogo from '@/features/storefront/BrandLogo';
import SectionHeader from '@/features/storefront/SectionHeader';

/** The makers of the products on sale. */
export default function BrandRow({ brands }) {
  return (
    <section aria-labelledby="brands">
      <SectionHeader id="brands" title="Brands we carry" />
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {brands.map(({ id, name, logo }) => (
          <li key={id}>
            <Link
              to={`/shop?brand=${encodeURIComponent(id)}`}
              className="focus-ring flex h-full flex-col rounded-2xl border border-sage-200 bg-white px-4 pb-5 pt-4 text-center transition-colors hover:border-sage-500"
            >
              <span className="flex h-24 items-center justify-center" aria-hidden="true">
                <BrandLogo
                  logo={logo}
                  className="h-24 w-full object-contain"
                  fallback={<span className="font-serif text-2xl font-semibold leading-none text-sage-800">{name}</span>}
                />
              </span>
              <span className="mt-2 text-[15px] text-stone-700">{name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { cn } from '@/lib/cn';

const MAX_CATEGORIES = 6;
const LINK =
  'relative flex h-12 items-center text-[15px] font-medium transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:transition-colors focus-visible:outline-none focus-visible:underline underline-offset-4';

/** Desktop: the row of links under the header. It scrolls away with the page. */
export default function CategoryNav({ categories }) {
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const inShop = pathname === '/shop';
  const categoryId = searchParams.get('category');

  // The fullest categories, in alphabetical order.
  const shown = [...categories]
    .sort((a, b) => b.count - a.count)
    .slice(0, MAX_CATEGORIES)
    .sort((a, b) => a.name.localeCompare(b.name));

  const links = [
    { label: 'All medicines', to: '/shop', active: inShop && !categoryId },
    ...shown.map(({ id, name }) => ({
      label: name,
      to: `/shop?category=${encodeURIComponent(id)}`,
      active: inShop && categoryId === String(id),
    })),
  ];
  const pages = [
    { label: 'About', to: '/about', active: pathname === '/about' },
    { label: 'Contact', to: '/contact', active: pathname === '/contact' },
  ];

  return (
    <nav aria-label="Shop" className="hidden border-b border-sage-200 bg-cream md:block">
      <div className="page-width no-scrollbar flex gap-6 overflow-x-auto whitespace-nowrap lg:gap-8">
        {links.map((link) => (
          <NavLink key={link.to} {...link} />
        ))}
        <div className="ml-auto flex gap-6 lg:gap-8">
          {pages.map((link) => (
            <NavLink key={link.to} {...link} />
          ))}
        </div>
      </div>
    </nav>
  );
}

function NavLink({ label, to, active }) {
  return (
    <Link
      to={to}
      aria-current={active ? 'page' : undefined}
      className={cn(LINK, active ? 'text-sage-900 after:bg-saffron-500' : 'text-stone-700 after:bg-transparent hover:text-sage-900 hover:after:bg-sage-300')}
    >
      {label}
    </Link>
  );
}

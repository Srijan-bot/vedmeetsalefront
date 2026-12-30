import { Menu, Search } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import logo from '@/assets/logo-full.svg';
import ThemeToggle from '@/components/ThemeToggle';
import CartLink from '@/features/storefront/cart/CartLink';
import { useCatalog } from '@/features/storefront/catalog';
import LanguageButton from '@/features/storefront/language/LanguageButton';
import { t } from '@/i18n/language';
import AccountMenu from './AccountMenu';
import CategoryNav from './CategoryNav';
import DesktopSearch from './DesktopSearch';
import MobileMenu from './MobileMenu';
import MobileSearch from './MobileSearch';

const ICON_BUTTON =
  'focus-ring inline-flex h-11 w-11 items-center justify-center rounded-lg text-sage-900 transition-colors hover:bg-sage-100 touch-manipulation';

export default function Navbar() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const { data: catalog } = useCatalog();
  const { categories } = catalog;

  function closeSearch() {
    setQuery('');
    setSearchOpen(false);
  }

  function submitSearch(event) {
    event.preventDefault();
    if (!query.trim()) return;
    navigate(`/shop?search=${encodeURIComponent(query.trim())}`);
    closeSearch();
  }

  const search = { query, onQueryChange: setQuery, onSubmit: submitSearch, onClose: closeSearch };

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-sage-200 bg-cream dark:bg-cream/85 dark:backdrop-blur-lg">
        <div className="page-width flex h-14 items-center gap-3 md:h-20 md:gap-6">
          <button type="button" onClick={() => setMenuOpen(true)} aria-label={t('Open menu')} className={`${ICON_BUTTON} -ml-2.5 md:hidden`}>
            <Menu className="h-6 w-6" aria-hidden="true" />
          </button>
          <Link to="/" aria-label={t('Vedmeet home')} className="focus-ring shrink-0 rounded">
            <img src={logo} alt="Vedmeet" width="173" height="40" className="logo h-[30px] w-auto md:h-10" />
          </Link>

          <DesktopSearch {...search} />

          <div className="ml-auto flex items-center gap-1 md:gap-3 lg:gap-5">
            <div className="flex items-center gap-1">
              <LanguageButton />
              {/* The narrowest phones have it in the menu only. */}
              <ThemeToggle toDark={t('Use dark colours')} toLight={t('Use light colours')} className="max-[359px]:hidden" />
            </div>
            <AccountMenu />
            <CartLink />
          </div>
        </div>

        {/* Phones: looks like the search field and opens the full-screen search */}
        <div className="page-width pb-3 md:hidden">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="focus-ring flex h-11 w-full items-center gap-2.5 rounded-lg border border-sage-300 bg-white px-3.5 text-left text-[15px] text-stone-600"
          >
            <Search className="h-[18px] w-[18px] shrink-0 text-sage-700" aria-hidden="true" />
            {t('Search medicines or brands')}
          </button>
        </div>
      </header>

      <CategoryNav categories={categories} />

      {menuOpen && <MobileMenu categories={categories} onClose={() => setMenuOpen(false)} />}
      {searchOpen && <MobileSearch {...search} categories={categories} />}
    </>
  );
}

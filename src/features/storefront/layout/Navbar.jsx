import { Menu, Phone, Search } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import logo from '@/assets/logo-full.svg';
import { buttonClass } from '@/components/buttonStyles';
import { getCallOrderUrl, getGeneralOrderUrl, getPhoneLabel } from '@/config/contact';
import { useCatalog } from '@/features/storefront/catalog';
import WhatsAppIcon from '@/features/storefront/WhatsAppIcon';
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
      <header className="sticky top-0 z-50 border-b border-sage-200 bg-cream">
        <div className="page-width flex h-14 items-center gap-3 md:h-20 md:gap-6">
          <button type="button" onClick={() => setMenuOpen(true)} aria-label="Open menu" className={`${ICON_BUTTON} -ml-2.5 md:hidden`}>
            <Menu className="h-6 w-6" aria-hidden="true" />
          </button>
          <Link to="/" aria-label="Vedmeet home" className="focus-ring shrink-0 rounded">
            <img src={logo} alt="Vedmeet" width="173" height="40" className="h-[30px] w-auto md:h-10" />
          </Link>

          <DesktopSearch {...search} />

          <div className="ml-auto flex items-center gap-1 md:gap-3 lg:gap-5">
            <a
              href={getCallOrderUrl()}
              aria-label={`Call to order, ${getPhoneLabel()}`}
              className="focus-ring inline-flex h-11 min-w-[44px] items-center justify-center gap-2 rounded-lg text-[15px] font-medium text-sage-900 hover:text-sage-600"
            >
              <Phone className="h-5 w-5" aria-hidden="true" />
              <span className="hidden lg:inline">{getPhoneLabel()}</span>
            </a>
            <AccountMenu />
            <a
              href={getGeneralOrderUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClass({ variant: 'whatsapp', className: 'hidden md:inline-flex' })}
            >
              <WhatsAppIcon className="h-[18px] w-[18px]" />
              <span className="lg:hidden">Order</span>
              <span className="hidden lg:inline">Order on WhatsApp</span>
            </a>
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
            Search medicines or brands
          </button>
        </div>
      </header>

      <CategoryNav categories={categories} />

      {menuOpen && <MobileMenu categories={categories} onClose={() => setMenuOpen(false)} />}
      {searchOpen && <MobileSearch {...search} categories={categories} />}
    </>
  );
}

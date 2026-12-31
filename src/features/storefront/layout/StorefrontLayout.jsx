import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { PageSkeleton } from '@/components/Skeleton';
import LanguageChoice from '@/features/storefront/language/LanguageChoice';
import { t } from '@/i18n/language';
import Footer from './Footer';
import Navbar from './Navbar';

export default function StorefrontLayout() {
  const { pathname } = useLocation();

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:rounded-lg focus:bg-sage-900 focus:px-4 focus:py-3 focus:text-white"
      >
        {t('Skip to content')}
      </a>
      <Navbar />
      <main id="content" className="flex-grow">
        {/* The key shows the skeleton at once for a page that is not downloaded yet, in place of the old page. */}
        <Suspense key={pathname} fallback={<PageSkeleton label={t('Loading…')} />}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
      <LanguageChoice />
    </div>
  );
}

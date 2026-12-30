import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useLanguage } from '@/i18n/language';
import { isStaffPath } from '@/lib/staffPath';

/** Tells browsers and screen readers which language the page is in. index.css sets Hindi headings by it. */
export default function PageLanguage() {
  const { pathname } = useLocation();
  const language = useLanguage();

  useEffect(() => {
    document.documentElement.lang = isStaffPath(pathname) ? 'en' : language;
  }, [pathname, language]);

  return null;
}

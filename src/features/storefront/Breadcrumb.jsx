import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { t } from '@/i18n/language';

/** items: [{ label, to }]. The last one is the current page and has no link. */
export default function Breadcrumb({ items }) {
  return (
    <nav aria-label={t('Breadcrumb')} className="flex min-w-0 items-center gap-2 text-[15px] text-stone-600">
      {items.map(({ label, to }, index) => (
        <Fragment key={label}>
          {index > 0 && <span aria-hidden="true" className="text-stone-400">/</span>}
          {to ? (
            <Link to={to} className="focus-ring shrink-0 rounded underline-offset-4 hover:text-sage-900 hover:underline">{label}</Link>
          ) : (
            <span aria-current="page" className="truncate text-sage-900">{label}</span>
          )}
        </Fragment>
      ))}
    </nav>
  );
}

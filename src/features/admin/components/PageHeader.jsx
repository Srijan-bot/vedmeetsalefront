import { ChevronLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

/** Title of an admin screen. `back` is { to, label, onClick }; the buttons on the right go in as children. */
export default function PageHeader({ title, text, back, badge, children }) {
  return (
    <div className="mb-6 sm:mb-8 print:hidden">
      {back && (
        <Link
          to={back.to}
          onClick={back.onClick}
          className="focus-ring -ml-1 mb-3 inline-flex min-h-9 items-center gap-1 rounded text-[15px] font-medium text-sage-700 underline-offset-4 hover:underline"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <h1 className="text-[2.5rem] font-semibold leading-none sm:text-5xl sm:leading-none">{title}</h1>
            {badge}
          </div>
          {text && <p className="mt-2 max-w-2xl text-base leading-relaxed text-stone-600">{text}</p>}
        </div>
        {children && <div className="flex flex-wrap items-center gap-3">{children}</div>}
      </div>
    </div>
  );
}

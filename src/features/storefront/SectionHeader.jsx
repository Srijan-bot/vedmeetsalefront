import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

/** Heading of a page section with an optional link on the right. `children` go after the link. */
export default function SectionHeader({ id, title, text, linkTo, linkLabel, children }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-6 sm:mb-8">
      <div className="min-w-0">
        <h2 id={id} className="section-title">{title}</h2>
        {text && <p className="mt-2 max-w-xl text-base text-stone-600">{text}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-3">
        {linkTo && (
          <Link
            to={linkTo}
            className="focus-ring group inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded text-[15px] font-semibold text-sage-800 underline-offset-4 hover:underline"
          >
            {linkLabel}
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        )}
        {children}
      </div>
    </div>
  );
}

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';

const MAX_BUTTONS = 5;
const BUTTON =
  'focus-ring flex h-10 min-w-10 items-center justify-center rounded-lg px-2 text-[15px] font-medium tabular-nums transition-colors disabled:opacity-40';
const IDLE = 'text-sage-900 enabled:hover:bg-sage-100';

/** Up to five page numbers, with the current page in the middle where possible. */
function getPageNumbers(page, pageCount) {
  const length = Math.min(MAX_BUTTONS, pageCount);
  const first = Math.max(1, Math.min(page - 2, pageCount - length + 1));
  return Array.from({ length }, (_, index) => first + index);
}

/** Footer of a long list; nothing when it fits on one page. `pages` is the result of usePagination. */
export default function Pagination({ pages, noun }) {
  const { page, pageCount, start, total, visible, setPage } = pages;
  if (pageCount <= 1) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sage-200 px-4 py-3 text-[15px] text-stone-600 sm:px-6">
      <span>
        {start + 1} to {start + visible.length} of {total} {noun}
      </span>
      <nav aria-label="Pages" className="flex gap-1">
        <button type="button" onClick={() => setPage(page - 1)} disabled={page <= 1} aria-label="Previous page" className={cn(BUTTON, IDLE)}>
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        {getPageNumbers(page, pageCount).map((number) => (
          <button
            key={number}
            type="button"
            onClick={() => setPage(number)}
            aria-label={`Page ${number}`}
            aria-current={number === page ? 'page' : undefined}
            className={cn(BUTTON, number === page ? 'bg-sage-800 text-white' : IDLE)}
          >
            {number}
          </button>
        ))}
        <button type="button" onClick={() => setPage(page + 1)} disabled={page >= pageCount} aria-label="Next page" className={cn(BUTTON, IDLE)}>
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </nav>
    </div>
  );
}

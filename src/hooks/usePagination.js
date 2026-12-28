import { useState } from 'react';

/**
 * Splits a list into pages. Goes back to page 1 when `filter` (the search text or
 * filter object behind the list) changes, or when the list gets too short.
 */
export function usePagination(items, pageSize, filter) {
  const [selected, setSelected] = useState({ page: 1, filter });
  const pageCount = Math.ceil(items.length / pageSize);
  const page = selected.filter === filter && selected.page <= pageCount ? selected.page : 1;
  const start = (page - 1) * pageSize;

  return {
    page,
    pageCount,
    start,
    total: items.length,
    visible: items.slice(start, start + pageSize),
    setPage: (next) => setSelected({ page: next, filter }),
  };
}

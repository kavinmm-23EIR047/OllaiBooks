'use client';

import * as React from 'react';

export function useListPage(count: number, resetKey: string, pageSize = 50) {
  const [selection, setSelection] = React.useState({ key: resetKey, page: 0 });
  React.useEffect(() => {
    setSelection(current => current.key === resetKey ? current : { key: resetKey, page: 0 });
  }, [resetKey]);
  const pageCount = Math.max(1, Math.ceil(count / pageSize));
  const page = selection.key === resetKey ? Math.min(selection.page, pageCount - 1) : 0;
  const setPage = (next: number) => setSelection({
    key: resetKey,
    page: Math.max(0, Math.min(next, pageCount - 1)),
  });
  return { page, pageCount, setPage, start: page * pageSize, end: (page + 1) * pageSize };
}

export function ListPagination({ page, pageCount, count, setPage }: {
  page: number;
  pageCount: number;
  count: number;
  setPage: (page: number) => void;
}) {
  if (pageCount <= 1) return null;
  return (
    <nav aria-label="List pagination" className="my-3 flex flex-wrap items-center justify-between gap-2 text-sm">
      <span className="text-slate-600">Page {page + 1} of {pageCount} · {count} results</span>
      <span className="flex gap-2">
        <button type="button" className="pos-secondary-action disabled:opacity-50" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
        <button type="button" className="pos-secondary-action disabled:opacity-50" disabled={page + 1 >= pageCount} onClick={() => setPage(page + 1)}>Next</button>
      </span>
    </nav>
  );
}

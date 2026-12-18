import { useEffect, useState } from 'react';
import type { SortingState, Updater } from '@tanstack/react-table';

export interface ServerSort {
  sorting: SortingState;
  onSortingChange: (updater: Updater<SortingState>) => void;
  /** True when the API has more pages than the one that is loaded */
  enabled: boolean;
}

interface UseServerSortOptions {
  columns: readonly { id?: string; meta?: { sortKey?: string } }[];
  currentPage: number;
  totalPages: number;
  setCurrentPage: (page: number) => void;
}

/**
 * Sorts a paginated table. With one page every row is here, so the table sorts
 * them itself. With more pages the API sorts the whole list: send `sort` with
 * the request and fetch again when it changes.
 */
export const useServerSort = ({
  columns,
  currentPage,
  totalPages,
  setCurrentPage
}: UseServerSortOptions) => {
  const [sorting, setSorting] = useState<SortingState>([]);
  const enabled = totalPages > 1;

  // A search or filter can leave fewer pages than the one that is open
  const isPastTheEnd = currentPage > Math.max(totalPages, 1);
  useEffect(() => {
    if (isPastTheEnd) setCurrentPage(1);
  }, [isPastTheEnd, setCurrentPage]);

  const [active] = sorting;
  const sortKey = active
    ? columns.find((column) => column.id === active.id)?.meta?.sortKey
    : undefined;
  const sort =
    enabled && sortKey
      ? sortKey
          .split(',')
          .map((field) => (active.desc ? `-${field}` : field))
          .join(',')
      : undefined;

  const serverSort: ServerSort = {
    sorting,
    enabled,
    onSortingChange: (updater) => {
      setSorting(updater);
      if (enabled) setCurrentPage(1);
    }
  };

  return { sort, serverSort };
};

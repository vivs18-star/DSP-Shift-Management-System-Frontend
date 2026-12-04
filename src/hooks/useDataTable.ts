// hooks/useDataTable.js
import { useState, useMemo } from 'react';

import { useDebounce } from '@hooks/useDebounce';

import { NewShiftSchemaType } from '@/types';

type UseDataTableOptions = {
  defaultPageSize?: number;
  /** When true, preserves caller-provided order (no internal re-sort). */
  disableInternalSort?: boolean;
};

export const useDataTable = (
  data: NewShiftSchemaType[],
  options: UseDataTableOptions = {}
) => {
  const { defaultPageSize = 10, disableInternalSort = false } = options;

  // States
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<{
    field: string | null;
    direction: 'asc' | 'desc';
  }>(
    disableInternalSort
      ? { field: null, direction: 'desc' }
      : { field: 'submittedAt', direction: 'desc' }
  );
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [currentPage, setCurrentPage] = useState(1);

  const debouncedSearch = useDebounce(search, 300);

  // Filter data
  const filteredData = useMemo(() => {
    let result = data;

    // Search filter
    if (debouncedSearch) {
      result = result.filter((item) =>
        JSON.stringify(item)
          .toLowerCase()
          .includes(debouncedSearch.toLowerCase())
      );
    }

    return result;
  }, [data, debouncedSearch]);

  // Sort data
  const sortedData = useMemo(() => {
    const sortField = sortBy.field as keyof NewShiftSchemaType | null;
    if (sortField == null) return filteredData;

    return [...filteredData].sort((a, b) => {
      let aVal: unknown = a[sortField];
      let bVal: unknown = b[sortField];

      // If values are ISO date strings → convert to timestamps
      if (typeof aVal === 'string' && typeof bVal === 'string') {
        const aDate = Date.parse(aVal);
        const bDate = Date.parse(bVal);

        if (!isNaN(aDate) && !isNaN(bDate)) {
          aVal = aDate;
          bVal = bDate;
        }
      }

      // Row values are heterogeneous; compare with JS relational semantics.
      const left = aVal as string | number;
      const right = bVal as string | number;

      return sortBy.direction === 'asc'
        ? left > right
          ? 1
          : -1
        : left < right
          ? 1
          : -1;
    });
  }, [filteredData, sortBy]);

  // Pagination
  const totalPages = Math.ceil(sortedData.length / pageSize);
  const paginatedData = useMemo(
    () =>
      sortedData.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [sortedData, currentPage, pageSize]
  );

  return {
    data: paginatedData,
    totalCount: sortedData.length,
    totalPages,
    currentPage,
    setCurrentPage,
    search,
    setSearch,
    sortBy,
    setSortBy,
    setPageSize,
    pageSize,
    hasNext: currentPage < totalPages,
    hasPrev: currentPage > 1
  };
};

import { useState, useMemo, useEffect } from 'react';

import type { UseQueryResult } from '@tanstack/react-query';
import type { Row, SortingState } from '@tanstack/react-table';

/**
 * `TQueryResult` is inferred whole from the caller's list hook, so `apiData`
 * keeps that hook's exact result type. Paginated endpoints in this app disagree
 * on their envelope (`data` vs `rows`), and this hook only needs `total`.
 */
interface GeneralTableHookProps<QueryParams, TQueryResult> {
  apiCall: (
    queryParams: QueryParams,
    id: string | number | undefined
  ) => TQueryResult;
  isDashboard?: boolean;
  initialQueryParams: QueryParams;
  defaultPage?: number;
  defaultPageSize?: number;
  id?: string | number | undefined;
  debounceDelay?: number;
  /** Initial search text (e.g. restored from the URL). */
  defaultSearchQuery?: string;
}

export const useTableManagement = <
  Data,
  QueryParams,
  TQueryResult extends { data?: unknown } = UseQueryResult<unknown, Error>
>({
  apiCall,
  initialQueryParams,
  id,
  isDashboard = false,
  defaultPage = 1,
  defaultPageSize = 10,
  debounceDelay = 500,
  defaultSearchQuery = ''
}: GeneralTableHookProps<QueryParams, TQueryResult>) => {
  const [currentPage, setCurrentPage] = useState(defaultPage);
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [searchQuery, setSearchQuery] = useState(defaultSearchQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(defaultSearchQuery);
  const [selectedRow, setSelectedRow] = useState<Row<Data>[]>();
  const [sorting, setSorting] = useState<SortingState>([]);
  const onSortingChange = (sortingData: { id: string; desc: boolean }[]) => {
    setSorting(sortingData);
    setCurrentPage(1);
  };

  const handlePageSizeChange = (size: number) => {
    setPageSize(size);
    setCurrentPage(1);
  };

  // Debounce search query
  useEffect(() => {
    const debounceTimeout = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, debounceDelay);

    return () => clearTimeout(debounceTimeout);
  }, [searchQuery, debounceDelay]);

  const queryParams = useMemo(
    () => ({
      ...initialQueryParams,
      page: currentPage,
      limit: isDashboard ? 5 : pageSize,
      ...(sorting &&
        sorting.length > 0 && {
          sortColumn: sorting[0].id,
          sortOrder: sorting[0].desc ? 'desc' : 'asc'
        }),
      ...(debouncedQuery ? { search: debouncedQuery } : {})
    }),
    [
      initialQueryParams,
      currentPage,
      pageSize,
      isDashboard,
      sorting,
      debouncedQuery
    ]
  );

  // API call with current state - now properly memoized
  const apiData = apiCall(queryParams, id);

  useEffect(() => {
    const payload = apiData?.data as
      | { total?: number; data?: { total?: number } }
      | undefined;
    const total =
      typeof payload?.total === 'number'
        ? payload.total
        : typeof payload?.data?.total === 'number'
          ? payload.data.total
          : undefined;
    if (typeof total === 'number') {
      const totalPages = Math.ceil(total / pageSize);
      if (currentPage > totalPages && totalPages > 0) {
        setCurrentPage(1);
      }
    }
  }, [apiData?.data, currentPage, pageSize]);

  // const data = apiData.data?.data || [];
  // const total = apiData.data?.total || 0;

  // if (data.length === 0 && total > 0) {
  //   setCurrentPage(1);
  // }

  return {
    apiData,
    currentPage,
    pageSize,
    setCurrentPage,
    setPageSize: handlePageSizeChange,
    selectedRow,
    setSelectedRow,
    searchQuery,
    setSearchQuery,
    debouncedQuery,
    sorting,
    setSorting,
    onSortingChange
  };
};

export default useTableManagement;

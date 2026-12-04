import { useState } from 'react';

import DataNotFound from '@lib/Common/ErrorBoundary/DataNotFound';
import {
  type ColumnDef,
  type ColumnFiltersState,
  type SortingState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable
} from '@tanstack/react-table';
import clsx from 'clsx';

import Icon from '../Icon';
import { ServerListPagination } from '../ServerListPagination';
import Skeleton from '../Skeleton';

interface TableProps<TData> {
  id?: string;
  data: TData[];
  columns: ColumnDef<TData>[];
  // searchPlaceholder?: string;
  searchableColumns?: string[];
  parentClassName?: string;
  className?: string;
  tableClassName?: string;
  theadClassName?: string;
  thClassName?: string;
  tdClassName?: string;
  /** When set, replaces default zebra/hover/border row classes for body data rows. */
  tbodyRowClassName?: string;
  /** Per-row body class; takes precedence over `tbodyRowClassName` when returned. */
  getRowClassName?: (row: TData) => string | undefined;
  activeRowClassName?: string;
  pagination?: boolean;
  totalCount: number;
  pageIndex: number;
  pageSize: number;
  sorting: SortingState;
  setSorting: React.Dispatch<React.SetStateAction<SortingState>>;
  onPageChange?: (pageIndex: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  onSortingChange?: (sorting: SortingState) => void;
  onRowClick?: (rowData: TData) => void;
  selectedRowId?: string | number;
  rowIdAccessor?: keyof TData;
  isLoading?: boolean;
  skeletonCount?: number;
  /** Applied to the empty-state cell so list height can match skeleton rows. */
  emptyCellClassName?: string;
  emptyStateClassName?: string;
}

export const Table = <TData,>({
  id = 'root-table',
  data,
  columns,
  // searchPlaceholder = 'Search...',
  parentClassName,
  className,
  tableClassName,
  theadClassName,
  thClassName,
  tdClassName,
  tbodyRowClassName,
  getRowClassName,
  activeRowClassName,
  pagination = true,
  totalCount,
  pageIndex,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onSortingChange,
  onRowClick,
  selectedRowId,
  sorting,
  setSorting,
  skeletonCount = 10,
  isLoading,
  emptyCellClassName,
  emptyStateClassName,
  rowIdAccessor = 'id' as keyof TData
}: TableProps<TData>) => {
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);

  const handleSortingChange = (
    newSorting: SortingState | ((old: SortingState) => SortingState)
  ) => {
    if (totalCount === 0) return;
    const resolvedSorting =
      typeof newSorting === 'function' ? newSorting(sorting) : newSorting;
    setSorting(resolvedSorting);
    onSortingChange?.(resolvedSorting);
  };

  const serverSorted = Boolean(onSortingChange);

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    ...(serverSorted ? {} : { getSortedRowModel: getSortedRowModel() }),
    getFilteredRowModel: getFilteredRowModel(),
    onSortingChange: handleSortingChange,
    onColumnFiltersChange: setColumnFilters,
    // onGlobalFilterChange: setGlobalFilter,
    state: {
      sorting,
      columnFilters,
      // globalFilter,
      pagination: {
        pageIndex,
        pageSize
      }
    },
    manualPagination: true,
    manualSorting: Boolean(onSortingChange),
    pageCount: Math.ceil(totalCount / pageSize)
  });

  const handleRowClick = (rowData: TData) => {
    if (onRowClick) {
      onRowClick(rowData);
    }
  };

  return (
    <div className={clsx('w-full', parentClassName)} id={id}>
      <div
        className={clsx(
          'w-full max-w-full bg-card border border-border rounded-10px overflow-x-auto overscroll-x-contain touch-pan-x',
          'max-md:[scrollbar-width:thin] max-md:shadow-[inset_-16px_0_12px_-12px_rgba(0,0,0,0.12)]',
          className
        )}
      >
        <table className={clsx('w-full min-w-max', tableClassName)}>
          <thead
            className={clsx(
              'rounded-t-10px bg-muted border-b border-solid border-border',
              theadClassName
            )}
          >
            {table?.getHeaderGroups()?.map((headerGroup) => (
              <tr key={headerGroup.id} className="">
                {headerGroup.headers.map((header) => (
                  <th
                    key={header.id}
                    className={clsx(
                      'px-3 sm:px-5 py-4 text-sm font-semibold leading-18px text-muted-foreground cursor-pointer whitespace-nowrap first:rounded-tl-10px last:rounded-tr-10px text-left',
                      thClassName,
                      header.column.columnDef.meta?.headerClassName || ''
                    )}
                    onClick={header.column.getToggleSortingHandler()}
                  >
                    {header.column.getCanSort() ? (
                      <div
                        className={clsx(
                          'flex items-center gap-2 group',
                          header.column.columnDef.meta?.sortingThClassName || ''
                        )}
                      >
                        {flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                        {header.column.getCanSort()
                          ? {
                              asc: (
                                <Icon
                                  name="ascsorting"
                                  className="text-primary w-3.5 h-3.5 shrink-0 transition-colors"
                                />
                              ),
                              desc: (
                                <Icon
                                  name="descsorting"
                                  className="text-primary w-3.5 h-3.5 shrink-0 transition-colors"
                                />
                              ),
                              default: (
                                <Icon
                                  name="sorting"
                                  className="text-muted-foreground/45 w-3.5 h-3.5 shrink-0 transition-colors group-hover:text-muted-foreground/80"
                                />
                              )
                            }[header.column.getIsSorted() || 'default'] || null
                          : null}
                      </div>
                    ) : (
                      flexRender(
                        header.column.columnDef.header,
                        header.getContext()
                      )
                    )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {isLoading ? (
              // 🔹 Show skeleton rows while loading
              Array.from({ length: skeletonCount }).map((_, rowIndex) => (
                <tr key={`skeleton-${rowIndex}`}>
                  {columns.map((_, colIndex) => (
                    <td
                      key={`skeleton-cell-${rowIndex}-${colIndex}`}
                      className={clsx('px-3 sm:px-5 py-5', tdClassName)}
                    >
                      <Skeleton count={1} className="h-7 w-full " />
                    </td>
                  ))}
                </tr>
              ))
            ) : totalCount === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className={clsx(
                    'text-center align-middle',
                    emptyCellClassName
                  )}
                >
                  <DataNotFound parentClassName={emptyStateClassName} />
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => {
                const isSelected =
                  selectedRowId !== undefined &&
                  row.original[rowIdAccessor] === selectedRowId;

                const customRowClass = getRowClassName?.(row.original);
                const rowSurfaceClass =
                  customRowClass ??
                  tbodyRowClassName ??
                  'even:bg-muted/30 hover:bg-muted border-b border-border last:border-b-0 transition-colors';

                return (
                  <tr
                    key={row.id}
                    className={clsx(
                      rowSurfaceClass,
                      onRowClick && 'cursor-pointer',
                      isSelected && activeRowClassName
                    )}
                    onClick={() => handleRowClick(row.original)}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td
                        key={cell.id}
                        className={clsx(
                          'px-3 sm:px-5 py-3.5 text-sm font-normal leading-18px text-foreground whitespace-nowrap',
                          tdClassName,
                          cell.column.columnDef.meta?.cellClassName || ''
                        )}
                      >
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <ServerListPagination
        enabled={pagination}
        isLoading={isLoading}
        totalCount={totalCount}
        pageIndex={pageIndex}
        pageSize={pageSize}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
      />
    </div>
  );
};

export default Table;
export * from './hook';

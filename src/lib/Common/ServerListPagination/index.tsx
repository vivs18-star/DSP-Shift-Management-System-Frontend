import { BackendPagination } from '@lib/Common/BackendPagination';
import clsx from 'clsx';

export type ServerListPaginationProps = {
  /** When false, nothing is rendered (e.g. dashboard compact mode). */
  enabled?: boolean;
  isLoading?: boolean;
  totalCount: number;
  pageIndex: number;
  pageSize: number;
  onPageChange?: (pageIndex: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  className?: string;
  pageSizeOptions?: number[];
};

/**
 * Shared footer for server-paginated list and grid views — same controls as {@link Table} pagination
 * (total, page navigation, rows per page, go to page).
 */
export const ServerListPagination = ({
  enabled = true,
  isLoading = false,
  totalCount,
  pageIndex,
  pageSize,
  onPageChange,
  onPageSizeChange,
  className,
  pageSizeOptions
}: ServerListPaginationProps) => {
  if (!enabled || (!isLoading && totalCount <= 0)) return null;

  return (
    <div className={clsx('mt-[14px] mb-[10px] w-full min-w-0 lg:mb-0', className)}>
      <BackendPagination
        pageIndex={pageIndex}
        pageSize={pageSize}
        totalCount={totalCount}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
        pageSizeOptions={pageSizeOptions}
      />
    </div>
  );
};

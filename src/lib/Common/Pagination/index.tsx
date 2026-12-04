import Button from '@lib/Common/Button';
import clsx from 'clsx';

export interface PaginationProps {
  page: number;
  total: number;
  limit: number;
  hasMore?: boolean;
  onPageChange: (page: number) => void;
  isLoading?: boolean;
  className?: string;
}

const Pagination = ({
  page,
  total,
  limit,
  hasMore,
  onPageChange,
  isLoading = false,
  className
}: PaginationProps) => {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const start = total === 0 ? 0 : (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);

  const canGoPrev = page > 1;
  const canGoNext = hasMore !== undefined ? hasMore : page < totalPages;

  return (
    <div
      className={clsx(
        'flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border border-border rounded-lg bg-card',
        className
      )}
    >
      <span className="text-sm text-muted-foreground">
        {total === 0
          ? 'No items'
          : `Showing ${start}\u2013${end} of ${total} items`}
      </span>

      <div className="flex items-center gap-2">
        <Button
          variant="none"
          isDisabled={!canGoPrev || isLoading}
          onClick={() => onPageChange(page - 1)}
          className={clsx(
            'px-3! py-1.5! text-sm! font-medium rounded-md! border transition-colors',
            canGoPrev && !isLoading
              ? 'border-border text-foreground hover:bg-muted cursor-pointer'
              : 'border-border/50 text-muted-foreground/50 cursor-not-allowed'
          )}
        >
          Previous
        </Button>

        <span className="px-3 py-1.5 text-sm text-foreground font-medium">
          Page {page} of {totalPages}
        </span>

        <Button
          variant="none"
          isDisabled={!canGoNext || isLoading}
          onClick={() => onPageChange(page + 1)}
          className={clsx(
            'px-3! py-1.5! text-sm! font-medium rounded-md! border transition-colors',
            canGoNext && !isLoading
              ? 'border-border text-foreground hover:bg-muted cursor-pointer'
              : 'border-border/50 text-muted-foreground/50 cursor-not-allowed'
          )}
        >
          Next
        </Button>
      </div>
    </div>
  );
};

export default Pagination;

import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

interface ActionCenterPaginationProps {
  pageIndex: number;
  pageSize: number;
  totalCount: number;
  onPageChange: (page: number) => void;
  isLoading?: boolean;
}

function buildPageNumbers(current: number, totalPages: number): number[] {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = new Set<number>([1, totalPages, current]);
  if (current > 1) pages.add(current - 1);
  if (current < totalPages) pages.add(current + 1);
  return Array.from(pages).sort((a, b) => a - b);
}

const ActionCenterPagination = ({
  pageIndex,
  pageSize,
  totalCount,
  onPageChange,
  isLoading
}: ActionCenterPaginationProps) => {
  const { t } = useTranslation('actionCenter');
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const currentPage = Math.min(pageIndex, totalPages);
  const start = totalCount === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const end = Math.min(currentPage * pageSize, totalCount);
  const pages = buildPageNumbers(currentPage, totalPages);

  if (isLoading && totalCount === 0) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 py-3 text-[10px]">
      <p className="text-[12px] font-medium text-grey500">
        {t('pagination.showing', { start, end, total: totalCount })}
      </p>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          disabled={currentPage <= 1}
          className="inline-flex items-center justify-center size-[24px] p-0.75 border border-mediumDarkBorder rounded-[5px] bg-white disabled:cursor-not-allowed dark:bg-transparent dark:border-transparent"
          aria-label={t('pagination.previousPageAria')}
        >
          <Icon
            name="chevronDown"
            strokeWidth="2"
            className={`size-full stroke-grey500 rotate-90 ${currentPage <= 1 && 'opacity-50 pointer-events-none'} dark:stroke-[#ffffff]`}
          />
        </button>
        {pages.map((pageNumber, index) => {
          const prev = pages[index - 1];
          const showEllipsis = prev != null && pageNumber - prev > 1;
          return (
            <span key={pageNumber} className="flex items-center gap-1.5">
              {showEllipsis ? (
                <span className="text-muted-foreground">…</span>
              ) : null}
              <button
                type="button"
                onClick={() => onPageChange(pageNumber)}
                className={clsx(
                  'size-[24px] text-[10px] font-medium rounded-[5px]',
                  currentPage === pageNumber
                    ? 'border border-primary bg-primary text-[#ffffff]'
                    : 'border border-mediumDarkBorder text-grey500 hover:bg-grey100'
                )}
              >
                {pageNumber}
              </button>
            </span>
          );
        })}
        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          disabled={currentPage >= totalPages}
          className="inline-flex items-center justify-center size-[24px] p-0.75 border border-mediumDarkBorder rounded-[5px] bg-white disabled:cursor-not-allowed dark:bg-transparent dark:border-transparent"
          aria-label={t('pagination.nextPageAria')}
        >
          <Icon
            name="chevronDown"
            strokeWidth="2"
            className={`size-full stroke-grey500 -rotate-90 ${currentPage >= totalPages && 'opacity-50 pointer-events-none'} dark:stroke-[#ffffff]`}
          />
        </button>
      </div>
    </div>
  );
};

export default ActionCenterPagination;

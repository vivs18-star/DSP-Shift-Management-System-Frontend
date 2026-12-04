import { useState } from 'react';

import { useResponsiveLayout } from '@hooks/useResponsiveLayout';
import clsx from 'clsx';

import Button from '../Button';
import Icon from '../Icon';
import InputField from '../Input';
import Select from '../Select';

interface PaginationProps {
  pageIndex: number;
  pageSize: number;
  totalCount: number;
  onPageChange?: (pageIndex: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  className?: string;
  pageSizeOptions?: number[];
}

const DEFAULT_PAGE_SIZE_OPTIONS = [10, 20, 30, 40, 50];

function getPaginationRange(
  current: number,
  total: number
): (number | 'dots')[] {
  const siblingCount = 2;
  const totalPageNumbers = siblingCount * 2 + 5;

  if (total <= totalPageNumbers) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  const leftSibling = Math.max(current - siblingCount, 2);
  const rightSibling = Math.min(current + siblingCount, total - 1);

  const shouldShowLeftDots = leftSibling > 2;
  const shouldShowRightDots = rightSibling < total - 1;

  const range: (number | 'dots')[] = [1];

  if (shouldShowLeftDots) range.push('dots');
  for (let i = leftSibling; i <= rightSibling; i++) {
    range.push(i);
  }
  if (shouldShowRightDots) range.push('dots');

  if (total > 1) range.push(total);
  return range;
}

const navButtonClass =
  'flex items-center justify-center min-w-8 min-h-8 p-0! py-0! px-0! border border-border bg-card text-foreground hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-card';

export const BackendPagination = ({
  pageIndex,
  pageSize,
  totalCount,
  onPageChange,
  onPageSizeChange,
  className = '',
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS
}: PaginationProps) => {
  const [goToValue, setGoToValue] = useState('');

  const totalPages = Math.ceil(totalCount / pageSize);
  const currentPage = pageIndex;
  const pageRange = getPaginationRange(currentPage, totalPages);

  const handleGoToSubmit = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      const value = Number(goToValue);
      if (!isNaN(value) && value >= 1 && value <= totalPages) {
        onPageChange?.(value);
        setGoToValue('');
      }
    }
  };

  const handlePageSizeChange = (newPageSize: number) => {
    onPageSizeChange?.(newPageSize);
    onPageChange?.(1);
  };

  const { isMobileLayout } = useResponsiveLayout();

  if (totalCount <= 0) {
    return null;
  }

  const showPageControls = totalPages > 1;

  return (
    <div
      className={clsx(
        'flex w-full min-w-0 max-w-full flex-wrap items-center justify-start gap-x-3 gap-y-2',
        className
      )}
    >
      <span className="shrink-0 text-[12px] font-medium text-grey500">
        Total {totalCount} items
      </span>

      {showPageControls && (
        <div className="flex items-center gap-0">
          <Button
            type="button"
            icon={
              <Icon
                name="previousarrow"
                className="icon-wrapper h-4 w-4 stroke-current text-foreground"
              />
            }
            isIconFirst
            variant="none"
            aria-label="Previous page"
            onClick={() => onPageChange?.(currentPage - 1)}
            isDisabled={currentPage === 1}
            className={clsx(navButtonClass, 'rounded-l-md rounded-r-none!')}
          />

          {isMobileLayout ? (
            <Button
              type="button"
              variant="filled"
              title={String(currentPage)}
              className="min-h-8 min-w-8 rounded-none! border-x-0 py-0! px-1!"
            />
          ) : (
            pageRange.map((page, i) =>
              page === 'dots' ? (
                <div
                  key={`dots-${i}`}
                  className="flex min-h-8 min-w-8 items-center justify-center border-t border-b border-r border-border text-sm text-muted-foreground"
                >
                  •••
                </div>
              ) : (
                <Button
                  type="button"
                  title={page.toString()}
                  variant="none"
                  key={page}
                  aria-label={`Page ${page}`}
                  aria-current={currentPage === page ? 'page' : undefined}
                  onClick={() => onPageChange?.(page)}
                  className={clsx(
                    'flex min-h-8 min-w-8 items-center justify-center rounded-none! border-t border-b border-r border-border px-1! py-0! text-base font-semibold! transition-colors',
                    currentPage === page
                      ? 'border-primary bg-primarybtn text-white'
                      : 'bg-card text-muted-foreground hover:bg-muted'
                  )}
                />
              )
            )
          )}

          <Button
            type="button"
            icon={
              <Icon
                name="nextarrow"
                className="icon-wrapper h-4 w-4 stroke-current text-foreground"
              />
            }
            isIconFirst
            variant="none"
            aria-label="Next page"
            onClick={() => onPageChange?.(currentPage + 1)}
            isDisabled={currentPage >= totalPages}
            className={clsx(
              navButtonClass,
              'rounded-r-md rounded-l-none! border-l-0'
            )}
          />
        </div>
      )}

      <div className="flex shrink-0 items-center gap-3">
        <Select
          isSearchable={false}
          value={{ value: pageSize, label: `${pageSize} / Page` }}
          options={pageSizeOptions.map((d) => ({
            value: d,
            label: `${d} / Page`
          }))}
          onChange={(value) => {
            const selectedValue = Array.isArray(value) ? value[0] : value;
            handlePageSizeChange(selectedValue?.value);
          }}
          StylesConfig={{
            control: () => ({
              borderRadius: '6px',
              minHeight: '32px',
              minWidth: '110px',
              '& > div': {
                minHeight: '32px',
                paddingRight: '0px'
              }
            }),
            singleValue: () => ({
              fontSize: '14px'
            }),
            menu: () => ({
              borderRadius: '6px'
            }),
            option: () => ({
              fontSize: '14px',
              padding: '8px 12px'
            }),
            dropdownIndicator: () => ({
              paddingRight: '8px'
            })
          }}
        />

        {showPageControls && (
          <div className="flex items-center gap-2">
            <span className="text-sm font-normal leading-5 text-muted-foreground whitespace-nowrap">
              Go to
            </span>
            <InputField
              type="text"
              inputMode="numeric"
              value={goToValue}
              onChange={(e) => setGoToValue(e.target.value)}
              onKeyDown={handleGoToSubmit}
              aria-label="Go to page"
              inputClassName="w-12! min-h-8! px-2! py-1! rounded-md! border border-border text-center text-sm!"
            />
          </div>
        )}
      </div>
    </div>
  );
};

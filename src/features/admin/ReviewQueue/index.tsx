import { useEffect, useMemo, useState } from 'react';

import { useReviewQueue, useReviewQueueAssignees } from '@api/reviewQueue';
import { REVIEW_QUEUE_STATUSES } from '@api/types/reviewQueue.dto';
import {
  REVIEW_QUEUE_DEFAULT_PAGE_SIZE,
  toReviewQueueListParams
} from '@api/utils/reviewQueueParams';
import { ROUTES } from '@constant/routesPath';
import { formatDateTime12Hour } from '@helper/dateUtils';
import { useDebounce } from '@hooks/useDebounce';
import { BackendPagination } from '@lib/Common/BackendPagination';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { ReviewStatusBadge } from './components/ReviewStatusBadge';
import { humanizeItemType, reviewerName } from './utils';

const ALL = 'all';

export const ReviewQueue = () => {
  const { t } = useTranslation('reviewQueue');
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<string>(ALL);
  const [assigneeId, setAssigneeId] = useState<string>(ALL);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(REVIEW_QUEUE_DEFAULT_PAGE_SIZE);

  const debouncedSearch = useDebounce(search, 400);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, status, assigneeId, dateFrom, dateTo]);

  const params = useMemo(
    () =>
      toReviewQueueListParams({
        page,
        limit,
        status,
        assigneeId,
        search: debouncedSearch,
        dateFrom,
        dateTo
      }),
    [page, limit, status, assigneeId, debouncedSearch, dateFrom, dateTo]
  );

  const { data, isLoading, isError, refetch, isFetching } =
    useReviewQueue(params);
  const { data: assignees = [] } = useReviewQueueAssignees();

  const statusOptions = useMemo<OptionTypeGlobal[]>(
    () => [
      { label: t('filters.allStatuses'), value: ALL },
      ...REVIEW_QUEUE_STATUSES.map((value) => ({
        label: t(`status.${value}`),
        value
      }))
    ],
    [t]
  );

  const assigneeOptions = useMemo<OptionTypeGlobal[]>(
    () => [
      { label: t('filters.allAssignees'), value: ALL },
      ...assignees.map((user) => ({
        label: reviewerName(user) ?? user.id,
        value: user.id
      }))
    ],
    [assignees, t]
  );

  const hasFilters =
    Boolean(search) ||
    status !== ALL ||
    assigneeId !== ALL ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  const clearFilters = () => {
    setSearch('');
    setStatus(ALL);
    setAssigneeId(ALL);
    setDateFrom('');
    setDateTo('');
  };

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const openItem = (id: string) =>
    navigate(ROUTES.REVIEW_QUEUE_DETAIL.navigatePath!(id));

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 className="font-outfit text-xl font-bold text-foreground">
          {t('title')}
        </h2>
        <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
      </div>

      <div className="relative z-20 rounded-lg border border-border bg-card p-4">
        <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end">
          <InputField
            type="search"
            placeholder={t('filters.search')}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            icon="search"
            iconFirst
            parentClassName="w-full min-w-0 md:min-w-[220px] md:flex-1"
            inputClassName="min-h-0! rounded-md! py-2!"
            aria-label={t('filters.search')}
          />
          <Select
            name="status"
            value={statusOptions.find((option) => option.value === status)}
            onChange={(value) =>
              setStatus((value as OptionTypeGlobal | null)?.value ?? ALL)
            }
            options={statusOptions}
            placeholder={t('filters.statusPlaceholder')}
            parentClassName="w-full md:w-auto md:min-w-[170px]"
            portalRootId
          />
          <Select
            name="assignee"
            value={assigneeOptions.find((option) => option.value === assigneeId)}
            onChange={(value) =>
              setAssigneeId((value as OptionTypeGlobal | null)?.value ?? ALL)
            }
            options={assigneeOptions}
            placeholder={t('filters.assigneePlaceholder')}
            parentClassName="w-full md:w-auto md:min-w-[190px]"
            portalRootId
          />
          <InputField
            type="date"
            label={t('filters.dateFrom')}
            value={dateFrom}
            max={dateTo || undefined}
            onChange={(event) => setDateFrom(event.target.value)}
            parentClassName="w-full md:w-auto"
            inputClassName="min-h-0! rounded-md! py-2!"
          />
          <InputField
            type="date"
            label={t('filters.dateTo')}
            value={dateTo}
            min={dateFrom || undefined}
            onChange={(event) => setDateTo(event.target.value)}
            parentClassName="w-full md:w-auto"
            inputClassName="min-h-0! rounded-md! py-2!"
          />
          {hasFilters && (
            <Button
              variant="outline"
              onClick={clearFilters}
              title={t('filters.clear')}
              className="py-2!"
            />
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        {isLoading ? (
          <div className="flex h-48 items-center justify-center">
            <Icon name="logo" className="h-10 w-10 animate-spin opacity-20" />
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center gap-3 p-10 text-center">
            <p className="text-sm text-red-500">{t('loadError')}</p>
            <Button
              variant="outline"
              onClick={() => void refetch()}
              isLoading={isFetching}
              title={t('retry')}
            />
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted-foreground">
            {t('empty')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-semibold">
                    {t('columns.item')}
                  </th>
                  <th className="px-4 py-3 font-semibold">
                    {t('columns.type')}
                  </th>
                  <th className="px-4 py-3 font-semibold">
                    {t('columns.status')}
                  </th>
                  <th className="px-4 py-3 font-semibold">
                    {t('columns.assignee')}
                  </th>
                  <th className="px-4 py-3 font-semibold">
                    {t('columns.created')}
                  </th>
                  <th className="px-4 py-3 text-right font-semibold">
                    {t('columns.actions')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr
                    key={item.id}
                    className="cursor-pointer border-b border-border last:border-0 hover:bg-muted/30"
                    onClick={() => openItem(item.id)}
                  >
                    <td className="max-w-[320px] px-4 py-3">
                      <p className="truncate font-medium text-foreground">
                        {item.title || t('untitled')}
                      </p>
                      {item.summary && (
                        <p className="truncate text-xs text-muted-foreground">
                          {item.summary}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-foreground">
                      {humanizeItemType(item.itemType)}
                    </td>
                    <td className="px-4 py-3">
                      <ReviewStatusBadge status={item.status} />
                    </td>
                    <td className="px-4 py-3 text-foreground">
                      {reviewerName(item.assignee) ?? (
                        <span className="text-muted-foreground">
                          {t('unassigned')}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                      {formatDateTime12Hour(item.createdAt) || '-'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="outline"
                        className="px-3! py-1.5!"
                        title={t('view')}
                        onClick={(event) => {
                          event.stopPropagation();
                          openItem(item.id);
                        }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <BackendPagination
        pageIndex={page}
        pageSize={limit}
        totalCount={total}
        onPageChange={setPage}
        onPageSizeChange={setLimit}
      />
    </div>
  );
};

export default ReviewQueue;

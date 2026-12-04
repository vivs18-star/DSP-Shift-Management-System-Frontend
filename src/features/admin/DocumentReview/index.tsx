import { useMemo, useState } from 'react';

import { useGetDocumentValidationFindings } from '@api/documentValidation';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import SectionLoader from '@lib/Common/Loader/Spinner';
import { useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';

import ReviewFindingModal from './components/ReviewFindingModal';
import {
  DOCUMENT_REVIEW_PAGE_SIZE,
  REVIEW_STATUS_LABELS,
  STATUS_FILTER_OPTIONS,
  VERDICT_LABELS,
  buildFindingsQuery,
  findingSourceLabel,
  formatConfidence,
  formatDateTime,
  isFindingReviewable,
  totalPagesFor,
  type FindingStatusFilter
} from './lib/findings';

import type {
  DocumentValidationFindingDTO,
  DocumentValidationReviewStatus
} from '@api/types/documentValidation.dto';

const STATUS_PILL_CLASSES: Record<DocumentValidationReviewStatus, string> = {
  PENDING_REVIEW:
    'bg-amber-500/10 text-amber-700 ring-amber-500/20 dark:text-amber-400',
  CONFIRMED_MISMATCH:
    'bg-red-500/10 text-red-700 ring-red-500/20 dark:text-red-400',
  DISMISSED:
    'bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:text-emerald-400',
  NOT_REQUIRED: 'bg-muted text-muted-foreground ring-aa-card-border'
};

const COLUMNS = [
  'Document',
  'Uploaded as',
  'Suggested',
  'Bot verdict',
  'AI verdict',
  'Source',
  'Checked',
  'Status',
  ''
];

const pagerButtonClass =
  'rounded-lg border border-aa-card-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-primary/50 hover:bg-primary/5 disabled:cursor-not-allowed disabled:opacity-50';

const StatusPill = ({ status }: { status: DocumentValidationReviewStatus }) => (
  <span
    className={clsx(
      'inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset',
      STATUS_PILL_CLASSES[status] ??
        'bg-muted text-muted-foreground ring-aa-card-border'
    )}
  >
    {REVIEW_STATUS_LABELS[status] ?? status}
  </span>
);

export function DocumentReviewQueue() {
  const [status, setStatus] = useState<FindingStatusFilter>('PENDING_REVIEW');
  const [page, setPage] = useState(1);
  const [selected, setSelected] =
    useState<DocumentValidationFindingDTO | null>(null);
  const { canEdit } = usePermission('FILES');
  const queryClient = useQueryClient();

  const params = useMemo(() => buildFindingsQuery(status, page), [status, page]);
  const { data, isPending, isError, isFetching, refetch } =
    useGetDocumentValidationFindings(params);

  const rows = data?.rows ?? [];
  const total = data?.total ?? 0;
  const limit = data?.limit ?? DOCUMENT_REVIEW_PAGE_SIZE;
  const totalPages = totalPagesFor(total, limit);
  const firstShown = total === 0 ? 0 : (page - 1) * limit + 1;
  const lastShown = Math.min(page * limit, total);

  const handleStatusChange = (next: FindingStatusFilter) => {
    setStatus(next);
    setPage(1);
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-1 flex-col gap-4 overflow-y-auto p-3 sm:p-4 lg:p-5 [&>*]:shrink-0">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-foreground">
            Document Review Queue
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Uploads the weekly bot or the monthly AI audit think may be in the
            wrong category. Confirm the mismatch or dismiss the finding.
          </p>
        </div>
        <Button
          variant="outline"
          title="Refresh"
          onClick={() =>
            void queryClient.invalidateQueries({
              queryKey: ['document-validation']
            })
          }
          isDisabled={isFetching}
        />
      </header>

      <div
        role="tablist"
        aria-label="Filter findings by status"
        className="flex flex-wrap gap-2"
      >
        {STATUS_FILTER_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={status === option.value}
            onClick={() => handleStatusChange(option.value)}
            className={clsx(
              'rounded-full border px-3 py-1.5 text-xs font-semibold transition',
              status === option.value
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-aa-card-border bg-background text-foreground hover:border-primary/50'
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      {isPending ? (
        <div className="relative min-h-[30vh]">
          <SectionLoader className="relative min-h-[30vh]" />
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-aa-card-border bg-aa-card px-5 py-10 text-center shadow-[var(--aa-card-shadow)]">
          <p className="text-sm text-muted-foreground">
            Unable to load document findings. Please try again.
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-4 inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
          >
            Retry
          </button>
        </div>
      ) : (
        <section className="overflow-hidden rounded-xl border border-aa-card-border bg-aa-card shadow-[var(--aa-card-shadow)]">
          <div className="flex items-center justify-between gap-2 px-4 py-3">
            <h2 className="text-sm font-semibold text-foreground">
              Findings ({total})
            </h2>
            {isFetching ? (
              <span className="text-xs text-muted-foreground">Loading…</span>
            ) : null}
          </div>
          {rows.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
              No findings for this filter.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y border-aa-card-border bg-aa-table-head">
                    {COLUMNS.map((label, i) => (
                      <th
                        key={`${label}-${i}`}
                        className="whitespace-nowrap px-4 py-3 text-left text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground"
                      >
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((finding) => (
                    <tr
                      key={finding.id}
                      className="border-b border-aa-card-border align-top"
                    >
                      <td className="max-w-[240px] px-4 py-3">
                        <div
                          className="truncate font-medium text-foreground"
                          title={finding.originalFilename}
                        >
                          {finding.originalFilename}
                        </div>
                        {finding.mimeType ? (
                          <div className="truncate text-xs text-muted-foreground">
                            {finding.mimeType}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-foreground">
                        {finding.category}
                      </td>
                      <td className="px-4 py-3 text-foreground">
                        {finding.suggestedCategory ?? '—'}
                      </td>
                      <td className="max-w-[260px] px-4 py-3">
                        <div className="font-medium text-foreground">
                          {VERDICT_LABELS[finding.botVerdict] ??
                            finding.botVerdict}{' '}
                          <span className="text-xs text-muted-foreground">
                            ({formatConfidence(finding.botConfidence)})
                          </span>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {finding.botReason}
                        </div>
                      </td>
                      <td className="max-w-[260px] px-4 py-3">
                        {finding.aiVerdict ? (
                          <>
                            <div className="font-medium text-foreground">
                              {VERDICT_LABELS[finding.aiVerdict] ??
                                finding.aiVerdict}
                            </div>
                            {finding.aiReason ? (
                              <div className="text-xs text-muted-foreground">
                                {finding.aiReason}
                              </div>
                            ) : null}
                          </>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            {finding.aiError ? 'AI check failed' : '—'}
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-foreground">
                        {findingSourceLabel(finding)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                        {formatDateTime(finding.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusPill status={finding.reviewStatus} />
                        {finding.reviewNotes ? (
                          <div
                            className="mt-1 max-w-[200px] truncate text-xs text-muted-foreground"
                            title={finding.reviewNotes}
                          >
                            {finding.reviewNotes}
                          </div>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        {canEdit && isFindingReviewable(finding) ? (
                          <Button
                            variant="filled"
                            title="Review"
                            className="px-3! py-1.5!"
                            onClick={() => setSelected(finding)}
                          />
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-aa-card-border px-4 py-3">
            <span className="text-xs text-muted-foreground">
              Showing {firstShown}–{lastShown} of {total}
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={page <= 1 || isFetching}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className={pagerButtonClass}
              >
                Previous
              </button>
              <span className="text-xs font-medium text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages || isFetching}
                onClick={() => setPage((p) => p + 1)}
                className={pagerButtonClass}
              >
                Next
              </button>
            </div>
          </div>
        </section>
      )}

      <ReviewFindingModal
        key={selected?.id ?? 'none'}
        finding={selected}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}

export default DocumentReviewQueue;

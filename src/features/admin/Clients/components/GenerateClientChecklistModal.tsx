import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  isClientChecklistJobActive,
  useClientChecklistJob,
  useGenerateClientChecklist,
  useLatestClientChecklistJob,
  useMarkClientChecklistJobReviewed
} from '@api/aiAssist';
import { aiAssistQueryKeyMap } from '@api/common/aiAssist.queryKey';
import { filesRepository } from '@api/repositories/files';
import { ROUTES } from '@constant/routesPath';
import { getRelativeTime } from '@helper/dateUtils';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import { useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import {
  checklistJobProgressPercent,
  checklistJobStatusKey
} from '../utils/clientChecklistJobStatus';
import {
  buildChecklistEvidenceDocumentLink,
  createClientChecklistSuggestionDrafts,
  getChecklistGenerateErrorDetails,
  HIGH_CONFIDENCE_THRESHOLD,
  isReviewableChecklistSourcePdf,
  listChecklistSourceDocuments,
  resolveClientFileCategory,
  type ClientChecklistSuggestionDraft
} from '../utils/clientChecklistSuggestionUtils';
import { findEvidenceAnchorsInPdf } from '../utils/pdfEvidenceAnchor';

import { ChecklistEvidenceReviewModal } from './ChecklistEvidenceReviewModal';

import type {
  CarePlanDocumentAnchor,
  CarePlanDocumentLink
} from '@api/types/carePlanDocumentLink.dto';
import type {
  ClientChecklistSuggestionCategory,
  ClientChecklistSuggestionDTO
} from '@api/types/clientChecklistSuggestion.dto';
import type { FileListRowDTO } from '@api/types/file.dto';
import type { CarePlanFrequencyKind } from '@api/types/shiftCarePlan.dto';

type Props = {
  isOpen: boolean;
  clientId: string;
  files: FileListRowDTO[];
  originalCategoryByTypeId: ReadonlyMap<string, string>;
  displayCategoryByTypeId: ReadonlyMap<string, string>;
  /** Opens a specific job (tray / notification deep link). */
  initialJobId?: string | null;
  onClose: () => void;
  onApply: (drafts: ClientChecklistSuggestionDraft[]) => void;
};

const FREQUENCIES: CarePlanFrequencyKind[] = [
  'ONCE_PER_SHIFT',
  'DAILY',
  'WEEKLY',
  'EVERY_N_HOURS',
  'N_TIMES_PER_DAY'
];

const CATEGORIES: ClientChecklistSuggestionCategory[] = [
  'SUPPORT_NEEDS_ADL_IADL',
  'DESIRED_OUTCOMES_GOALS',
  'CHECKLIST'
];

const inputClassName =
  'w-full rounded-lg border border-border bg-input-background px-3 py-2 text-sm text-foreground focus:outline-1 focus:outline-primary';

const confidencePercent = (confidence: number): number =>
  Math.round(Math.max(0, Math.min(1, confidence)) * 100);

const asPdfBlob = (blob: Blob): Blob =>
  blob.type === 'application/pdf'
    ? blob
    : new Blob([blob], { type: 'application/pdf' });

export function GenerateClientChecklistModal({
  isOpen,
  clientId,
  files,
  originalCategoryByTypeId,
  displayCategoryByTypeId,
  initialJobId = null,
  onClose,
  onApply
}: Props) {
  const { t } = useTranslation('clients');
  const queryClient = useQueryClient();
  const [drafts, setDrafts] = useState<ClientChecklistSuggestionDraft[]>([]);
  const [selectedFileId, setSelectedFileId] = useState('');
  const [jobId, setJobId] = useState<string | null>(null);
  const draftsJobIdRef = useRef<string | null>(null);
  const latestHandledFileRef = useRef<string | null>(null);
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [detectedAnchors, setDetectedAnchors] = useState<
    Record<string, CarePlanDocumentAnchor>
  >({});
  const [autoLinkStatus, setAutoLinkStatus] = useState<
    'idle' | 'linking' | 'done' | 'error'
  >('idle');
  const pdfObjectUrlRef = useRef<string | null>(null);
  const {
    mutate,
    isPending,
    isError,
    error: generateError,
    reset
  } = useGenerateClientChecklist();
  const { mutate: markReviewed } = useMarkClientChecklistJobReviewed();
  const { data: job } = useClientChecklistJob(isOpen ? jobId : null);
  const { data: latestJob } = useLatestClientChecklistJob(
    clientId,
    selectedFileId,
    isOpen && !jobId && !isPending
  );
  const result = job?.status === 'completed' ? job.result : undefined;
  const jobRunning = isClientChecklistJobActive(job);
  const documentOptions = useMemo(
    () =>
      listChecklistSourceDocuments(
        files,
        originalCategoryByTypeId,
        displayCategoryByTypeId
      ),
    [displayCategoryByTypeId, files, originalCategoryByTypeId]
  );
  const fileById = useMemo(
    () => new Map(files.map((file) => [file.id, file])),
    [files]
  );

  const sourceFileId = job?.fileId ?? selectedFileId;
  const selectedSourceFile = fileById.get(sourceFileId);
  const selectedSourceCategory = resolveClientFileCategory(
    selectedSourceFile,
    originalCategoryByTypeId
  );
  const canLinkEvidence = isReviewableChecklistSourcePdf(selectedSourceFile);

  const releasePdfPreview = useCallback(() => {
    if (pdfObjectUrlRef.current) {
      URL.revokeObjectURL(pdfObjectUrlRef.current);
      pdfObjectUrlRef.current = null;
    }
    setPdfUrl(null);
    setDetectedAnchors({});
    setAutoLinkStatus('idle');
  }, []);

  const clearResults = useCallback(() => {
    setDrafts([]);
    setReviewId(null);
    setJobId(null);
    draftsJobIdRef.current = null;
    releasePdfPreview();
    reset();
  }, [releasePdfPreview, reset]);

  const generate = useCallback(() => {
    const fileId = job?.fileId ?? selectedFileId;
    if (!fileId) return;
    latestHandledFileRef.current = fileId;
    clearResults();
    mutate(
      { clientId, fileId },
      { onSuccess: (response) => setJobId(response.data.job.id) }
    );
  }, [clearResults, clientId, job?.fileId, mutate, selectedFileId]);

  const continueInBackground = useCallback(() => {
    void queryClient.invalidateQueries({
      queryKey: aiAssistQueryKeyMap.checklistJobsActive()
    });
    onClose();
  }, [onClose, queryClient]);

  const applySelected = () => {
    if (job) markReviewed(job.id);
    onApply(drafts);
  };

  useEffect(() => {
    if (!isOpen) {
      setSelectedFileId('');
      latestHandledFileRef.current = null;
      clearResults();
      return;
    }
    setSelectedFileId((current) => {
      if (current && documentOptions.some((option) => option.id === current)) {
        return current;
      }
      return documentOptions.length === 1 ? documentOptions[0].id : '';
    });
  }, [clearResults, documentOptions, initialJobId, isOpen]);

  useEffect(() => {
    if (!isOpen || !initialJobId) return;
    latestHandledFileRef.current = null;
    setJobId(initialJobId);
  }, [initialJobId, isOpen]);

  // Selecting a document resumes its latest job once (running or finished).
  useEffect(() => {
    if (!latestJob || jobId) return;
    if (latestJob.fileId !== selectedFileId) return;
    if (latestHandledFileRef.current === selectedFileId) return;
    latestHandledFileRef.current = selectedFileId;
    queryClient.setQueryData(
      aiAssistQueryKeyMap.checklistJob(latestJob.id),
      latestJob
    );
    setJobId(latestJob.id);
  }, [jobId, latestJob, queryClient, selectedFileId]);

  useEffect(() => {
    if (!job?.fileId) return;
    if (documentOptions.some((option) => option.id === job.fileId)) {
      setSelectedFileId(job.fileId);
    }
  }, [documentOptions, job?.fileId]);

  useEffect(
    () => () => {
      if (pdfObjectUrlRef.current) {
        URL.revokeObjectURL(pdfObjectUrlRef.current);
        pdfObjectUrlRef.current = null;
      }
    },
    []
  );

  // Suggestions arrive with no link; the detected section is saved for the
  // reviewer up front so nothing has to be confirmed item by item.
  useEffect(() => {
    const suggestions = result?.suggestions;
    if (!job || !suggestions) return;
    if (draftsJobIdRef.current === job.id) return;
    draftsJobIdRef.current = job.id;

    const nextDrafts = createClientChecklistSuggestionDrafts(suggestions);
    setDrafts(nextDrafts);
    if (!canLinkEvidence || nextDrafts.length === 0) return;

    const sourceFileId = job.fileId;
    const sourceFile = fileById.get(sourceFileId);
    const sourceFilename = sourceFile?.originalFilename ?? '';
    const sourceCategory = resolveClientFileCategory(
      sourceFile,
      originalCategoryByTypeId
    );
    let cancelled = false;
    setAutoLinkStatus('linking');

    void (async () => {
      try {
        const { blob } = await filesRepository.downloadToBlob(sourceFileId);
        if (cancelled) return;
        const url = URL.createObjectURL(asPdfBlob(blob));
        if (pdfObjectUrlRef.current) {
          URL.revokeObjectURL(pdfObjectUrlRef.current);
        }
        pdfObjectUrlRef.current = url;
        setPdfUrl(url);

        const anchors = await findEvidenceAnchorsInPdf(
          url,
          nextDrafts.map((draft) => draft.evidenceExcerpt)
        );
        if (cancelled) return;

        const detected: Record<string, CarePlanDocumentAnchor> = {};
        nextDrafts.forEach((draft, index) => {
          const anchor = anchors[index];
          if (anchor) detected[draft.reviewId] = anchor;
        });

        setDetectedAnchors(detected);
        setDrafts((current) =>
          current.map((draft) => {
            const anchor = detected[draft.reviewId];
            if (!anchor || draft.documentLink) return draft;
            return {
              ...draft,
              documentLink: buildChecklistEvidenceDocumentLink(
                sourceFileId,
                sourceFilename || draft.sourceFilename,
                sourceCategory || draft.sourceCategory,
                anchor
              )
            };
          })
        );
        setAutoLinkStatus('done');
      } catch {
        if (!cancelled) setAutoLinkStatus('error');
      }
    })();

    return () => {
      cancelled = true;
      // Re-run linking (and drafts) if inputs change before linking finished.
      if (draftsJobIdRef.current === job.id) draftsJobIdRef.current = null;
    };
  }, [canLinkEvidence, fileById, job, originalCategoryByTypeId, result]);

  const updateDraft = (
    id: string,
    patch: Partial<ClientChecklistSuggestionDTO> & {
      selected?: boolean;
      documentLink?: CarePlanDocumentLink | null;
    }
  ) => {
    setDrafts((current) =>
      current.map((draft) =>
        draft.reviewId === id ? { ...draft, ...patch } : draft
      )
    );
  };

  const reviewDraft = drafts.find((draft) => draft.reviewId === reviewId);
  const selectedCount = drafts.filter((draft) => draft.selected).length;
  const noDocuments = documentOptions.length === 0;
  const selectedDocumentUnusable =
    result != null &&
    !result.documentsUsed.some((document) => document.status === 'used');
  const noSuggestions =
    result != null &&
    !selectedDocumentUnusable &&
    result.suggestions.length === 0;
  const jobFailed = job?.status === 'failed';
  const busy = isPending || jobRunning;
  const progressPercent = job ? checklistJobProgressPercent(job) : null;
  const generateErrorDetails = isError
    ? getChecklistGenerateErrorDetails(
        generateError,
        t('checklistGenerator.error')
      )
    : null;
  const auditLogPath =
    generateErrorDetails?.auditLogId &&
    ROUTES.ADMIN_AUDIT_LOG_DETAILS.navigatePath
      ? ROUTES.ADMIN_AUDIT_LOG_DETAILS.navigatePath(
          generateErrorDetails.auditLogId
        )
      : null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('checklistGenerator.title')}
      width="lg"
      parentClassName="z-[120]"
      contentClassName="max-h-[70vh] overflow-y-auto"
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            title={t('checklistGenerator.cancel')}
            onClick={onClose}
          />
          <Button
            type="button"
            variant="filled"
            title={t('checklistGenerator.applySelected', {
              count: selectedCount
            })}
            isDisabled={selectedCount === 0 || busy}
            onClick={applySelected}
          />
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">
            {t('checklistGenerator.description')}
          </p>
          <div className="flex items-end gap-3">
            <label className="min-w-0 flex-1">
              <span className="mb-1 block text-xs font-medium text-muted-foreground">
                {t('checklistGenerator.document')}
              </span>
              <select
                className={inputClassName}
                value={selectedFileId}
                disabled={busy || noDocuments}
                onChange={(event) => {
                  latestHandledFileRef.current = null;
                  clearResults();
                  setSelectedFileId(event.target.value);
                }}
              >
                <option value="">
                  {t('checklistGenerator.selectDocument')}
                </option>
                {documentOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <Button
              type="button"
              variant="outline"
              title={
                result
                  ? t('checklistGenerator.regenerate')
                  : t('checklistGenerator.generate')
              }
              isLoading={busy}
              isDisabled={!selectedFileId || busy}
              onClick={generate}
              className="shrink-0 px-3! py-2!"
            />
          </div>
          {noDocuments ? (
            <p className="text-xs text-red">
              {t('checklistGenerator.noDocuments')}
            </p>
          ) : null}
        </div>

        {isPending ? (
          <div className="rounded-lg border border-border bg-muted p-6 text-center text-sm text-muted-foreground">
            {t('checklistGenerator.loading')}
          </div>
        ) : null}

        {!isPending && job && jobRunning ? (
          <div className="rounded-lg border border-border bg-muted p-5 text-sm">
            <p className="font-semibold text-foreground">
              {t(checklistJobStatusKey(job), {
                processed: job.processedPages,
                total: job.totalPages
              })}
            </p>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-border">
              <div
                className={clsx(
                  'h-full rounded-full bg-primary transition-all',
                  progressPercent === null && 'w-1/3 animate-pulse'
                )}
                style={
                  progressPercent === null
                    ? undefined
                    : { width: `${Math.max(progressPercent, 5)}%` }
                }
              />
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              {t('checklistGenerator.backgroundHint')}
            </p>
            <Button
              type="button"
              variant="outline"
              title={t('checklistGenerator.continueInBackground')}
              onClick={continueInBackground}
              className="mt-3 px-3! py-2!"
            />
          </div>
        ) : null}

        {job?.status === 'completed' && job.completedAt ? (
          <p className="text-xs text-muted-foreground">
            {t('checklistGenerator.generatedAt', {
              time: getRelativeTime(job.completedAt)
            })}
          </p>
        ) : null}

        {jobFailed ? (
          <div className="rounded-lg border border-red/30 bg-red/5 p-4">
            <p className="text-sm text-red">
              {job.errorMessage || t('checklistGenerator.error')}
            </p>
            <Button
              type="button"
              variant="outline"
              title={t('checklistGenerator.retry')}
              onClick={generate}
              className="mt-3 px-3! py-2!"
            />
          </div>
        ) : null}

        {isError && generateErrorDetails ? (
          <div className="rounded-lg border border-red/30 bg-red/5 p-4">
            <p className="text-sm text-red">{generateErrorDetails.message}</p>
            {generateErrorDetails.code ? (
              <p className="mt-2 font-mono text-xs text-red">
                {t('checklistGenerator.errorCode', {
                  code: generateErrorDetails.code
                })}
              </p>
            ) : null}
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="outline"
                title={t('checklistGenerator.retry')}
                onClick={generate}
                isDisabled={!selectedFileId}
                className="px-3! py-2!"
              />
              {auditLogPath ? (
                <a
                  href={auditLogPath}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm font-semibold text-primary underline underline-offset-2 hover:opacity-80"
                >
                  {t('checklistGenerator.viewInAuditLogs')}
                </a>
              ) : null}
            </div>
          </div>
        ) : null}

        {selectedDocumentUnusable ? (
          <div className="rounded-lg border border-border bg-muted p-6 text-center text-sm text-muted-foreground">
            {t('checklistGenerator.selectedDocumentUnusable')}
          </div>
        ) : null}

        {noSuggestions ? (
          <div className="rounded-lg border border-border bg-muted p-6 text-center text-sm text-muted-foreground">
            {t('checklistGenerator.noSuggestions')}
          </div>
        ) : null}

        {drafts.map((draft) => {
          const isLowConfidence = draft.confidence < HIGH_CONFIDENCE_THRESHOLD;
          return (
            <article
              key={draft.reviewId}
              className={clsx(
                'rounded-xl border p-4',
                isLowConfidence
                  ? 'border-amber-400 bg-amber-50/50 dark:bg-amber-950/10'
                  : 'border-border bg-card'
              )}
            >
              <div className="mb-3 flex items-center justify-between gap-3">
                <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-foreground">
                  <input
                    type="checkbox"
                    className="checkbox_icon size-4 cursor-pointer appearance-none rounded border-2 border-border bg-input-background checked:border-primary checked:bg-primary"
                    checked={draft.selected}
                    onChange={(event) =>
                      updateDraft(draft.reviewId, {
                        selected: event.target.checked
                      })
                    }
                  />
                  {t('checklistGenerator.selectSuggestion')}
                </label>
                {draft.documentLink ? (
                  <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-10px font-semibold uppercase tracking-wide text-primary">
                    <Icon name="link" className="icon-wrapper h-3 w-3" />
                    {t('checklistGenerator.reviewLinked')}
                  </span>
                ) : null}
                <span
                  className={clsx(
                    'rounded-full px-2.5 py-1 text-xs font-semibold',
                    isLowConfidence
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-emerald-100 text-emerald-800'
                  )}
                >
                  {isLowConfidence
                    ? t('checklistGenerator.lowConfidence', {
                        confidence: confidencePercent(draft.confidence)
                      })
                    : t('checklistGenerator.confidence', {
                        confidence: confidencePercent(draft.confidence)
                      })}
                </span>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                <label className="md:col-span-3">
                  <span className="mb-1 block text-xs font-medium text-muted-foreground">
                    {t('checklistGenerator.label')}
                  </span>
                  <input
                    className={inputClassName}
                    value={draft.label}
                    onChange={(event) =>
                      updateDraft(draft.reviewId, {
                        label: event.target.value
                      })
                    }
                  />
                </label>
                <label>
                  <span className="mb-1 block text-xs font-medium text-muted-foreground">
                    {t('checklistGenerator.category')}
                  </span>
                  <select
                    className={inputClassName}
                    value={draft.category}
                    onChange={(event) =>
                      updateDraft(draft.reviewId, {
                        category: event.target
                          .value as ClientChecklistSuggestionCategory
                      })
                    }
                  >
                    {CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {t(`checklistGenerator.categories.${category}`)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="mb-1 block text-xs font-medium text-muted-foreground">
                    {t('checklistGenerator.frequency')}
                  </span>
                  <select
                    className={inputClassName}
                    value={draft.frequencyKind}
                    onChange={(event) =>
                      updateDraft(draft.reviewId, {
                        frequencyKind: event.target
                          .value as CarePlanFrequencyKind
                      })
                    }
                  >
                    {FREQUENCIES.map((frequency) => (
                      <option key={frequency} value={frequency}>
                        {t(`checklistGenerator.frequencies.${frequency}`)}
                      </option>
                    ))}
                  </select>
                </label>
                {draft.frequencyKind === 'EVERY_N_HOURS' ? (
                  <label>
                    <span className="mb-1 block text-xs font-medium text-muted-foreground">
                      {t('checklistGenerator.intervalHours')}
                    </span>
                    <input
                      type="number"
                      min={1}
                      className={inputClassName}
                      value={draft.intervalHours ?? ''}
                      onChange={(event) =>
                        updateDraft(draft.reviewId, {
                          intervalHours: event.target.value
                            ? Number(event.target.value)
                            : null
                        })
                      }
                    />
                  </label>
                ) : null}
                {draft.frequencyKind === 'N_TIMES_PER_DAY' ? (
                  <label>
                    <span className="mb-1 block text-xs font-medium text-muted-foreground">
                      {t('checklistGenerator.timesPerDay')}
                    </span>
                    <input
                      type="number"
                      min={1}
                      className={inputClassName}
                      value={draft.timesPerDay ?? ''}
                      onChange={(event) =>
                        updateDraft(draft.reviewId, {
                          timesPerDay: event.target.value
                            ? Number(event.target.value)
                            : null
                        })
                      }
                    />
                  </label>
                ) : null}
              </div>

              <dl className="mt-4 grid gap-2 rounded-lg bg-muted p-3 text-xs">
                <div>
                  <dt className="font-semibold text-foreground">
                    {t('checklistGenerator.source')}
                  </dt>
                  <dd className="text-muted-foreground">
                    {draft.sourceFilename} · {draft.sourceCategory}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-foreground">
                    {t('checklistGenerator.evidence')}
                  </dt>
                  <dd className="whitespace-pre-wrap text-muted-foreground">
                    {draft.evidenceExcerpt}
                  </dd>
                  <dd className="mt-1.5">
                    {!canLinkEvidence ? (
                      <span className="text-muted-foreground">
                        {t('checklistGenerator.reviewUnavailable')}
                      </span>
                    ) : autoLinkStatus === 'linking' ? (
                      <span className="text-muted-foreground">
                        {t('checklistGenerator.reviewAutoLinking')}
                      </span>
                    ) : autoLinkStatus === 'error' || !pdfUrl ? (
                      <span className="text-muted-foreground">
                        {t('checklistGenerator.reviewAutoLinkError')}
                      </span>
                    ) : (
                      <span className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          className="cursor-pointer font-semibold text-primary underline underline-offset-2 hover:opacity-80"
                          onClick={() => setReviewId(draft.reviewId)}
                        >
                          {t('checklistGenerator.reviewEvidenceLink')}
                        </button>
                        {!draft.documentLink ? (
                          <span className="text-amber-800">
                            {t('checklistGenerator.reviewNotDetected')}
                          </span>
                        ) : null}
                      </span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-foreground">
                    {t('checklistGenerator.rationale')}
                  </dt>
                  <dd className="text-muted-foreground">{draft.rationale}</dd>
                </div>
              </dl>
            </article>
          );
        })}
      </div>

      {reviewDraft ? (
        <ChecklistEvidenceReviewModal
          key={reviewDraft.reviewId}
          isOpen
          itemLabel={reviewDraft.label}
          fileId={reviewDraft.sourceFileId}
          filename={reviewDraft.sourceFilename}
          sourceCategory={selectedSourceCategory || reviewDraft.sourceCategory}
          evidenceExcerpt={reviewDraft.evidenceExcerpt}
          pdfUrl={pdfUrl}
          existingLink={reviewDraft.documentLink}
          detectedAnchor={detectedAnchors[reviewDraft.reviewId] ?? null}
          onClose={() => setReviewId(null)}
          onSave={(link) => {
            updateDraft(reviewDraft.reviewId, { documentLink: link });
            setReviewId(null);
          }}
          onRemove={() => {
            updateDraft(reviewDraft.reviewId, { documentLink: null });
            setReviewId(null);
          }}
        />
      ) : null}
    </Modal>
  );
}

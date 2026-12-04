import { useEffect, useMemo, useRef, useState } from 'react';

import {
  downloadPatientCarePlanDocument,
  fetchPatientCarePlanDocumentBlob,
  useGetPatientCarePlanDocuments
} from '@api/patient';
import { useGetSystemConfigLookup } from '@api/systemConfig';
import { SystemConfigLookupItem } from '@api/types/systemConfig.dto';
import StaleDataIndicator from '@components/StaleDataIndicator';
import { SYSTEM_CONFIG_CATEGORY } from '@constant/index';
import FormRenderer from '@features/admin/FormBuilder/PreviewPage/components/FormRenderer';
import {
  pickNewestCarePlanDocument,
  resolveActiveCarePlanKind
} from '@features/admin/FormBuilder/utils/carePlanSubmissionUtils';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import { DocumentPreviewSkeleton } from '@lib/Common/Skeleton';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { formatFileSize, showToast } from '@/helper';

import type { PatientCarePlanDocumentFileDTO } from '@api/types/patientCarePlanDocument.dto';
import type { ShiftCarePlanItemDTO } from '@api/types/shiftCarePlan.dto';
import type { FormSubmissionDTO } from '@features/admin/FormBuilder/api/types';

type Props = {
  isOpen: boolean;
  onClose: () => void;
  /** Returns to the previous popup (Review Care Supports choice) without closing the flow. */
  onBack?: () => void;
  clientId?: string | null;
  submission: FormSubmissionDTO | null;
  mode?: 'summary' | 'full';
  /** Optional shift checklist items used for a concise Summary view. */
  shiftItems?: ShiftCarePlanItemDTO[];
};

function humanizeCategoryKey(key: string): string {
  return key
    .toLowerCase()
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function summarizeSubmissionData(
  data: Record<string, unknown> | null | undefined,
  limit = 12
): Array<{ label: string; value: string }> {
  if (!data || typeof data !== 'object') return [];
  const rows: Array<{ label: string; value: string }> = [];
  for (const [key, raw] of Object.entries(data)) {
    if (rows.length >= limit) break;
    if (raw == null || raw === '') continue;
    if (typeof raw === 'object') continue;
    const value = String(raw).trim();
    if (!value) continue;
    rows.push({
      label: key
        .replace(/([A-Z])/g, ' $1')
        .replace(/[_-]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
      value: value.length > 160 ? `${value.slice(0, 157)}...` : value
    });
  }
  return rows;
}

function normalizeCarePlanDocumentFiles(
  data: unknown
): PatientCarePlanDocumentFileDTO[] {
  if (!data || typeof data !== 'object') return [];
  const record = data as Record<string, unknown>;
  if (Array.isArray(record.files)) {
    return record.files as PatientCarePlanDocumentFileDTO[];
  }
  if (record.data && typeof record.data === 'object') {
    return normalizeCarePlanDocumentFiles(record.data);
  }
  return [];
}

function resolvePreviewMime(
  mimeType: string | null | undefined,
  filename: string
): string {
  const trimmed = (mimeType ?? '').trim().toLowerCase();
  if (trimmed && trimmed !== 'application/octet-stream') return trimmed;
  const ext = filename.split('.').pop()?.toLowerCase() ?? '';
  const byExt: Record<string, string> = {
    pdf: 'application/pdf',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    webp: 'image/webp'
  };
  return byExt[ext] ?? trimmed;
}

export function ViewFullCarePlanModal({
  isOpen,
  onClose,
  onBack,
  clientId,
  submission,
  mode = 'full',
  shiftItems = []
}: Props) {
  const { t } = useTranslation(['dsp', 'common']);
  const schema = submission?.templateVersion?.schema;
  const isSummary = mode === 'summary';
  const { data: categoryConfigs } = useGetSystemConfigLookup(
    SYSTEM_CONFIG_CATEGORY.CARE_PLAN_CATEGORY
  );

  const [selectedFile, setSelectedFile] =
    useState<PatientCarePlanDocumentFileDTO | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const previewObjectUrlRef = useRef<string | null>(null);

  const {
    data: carePlanDocsData,
    isFetching: isDocsFetching,
    isError: isDocsError,
    dataUpdatedAt: docsUpdatedAt,
    refetch: refetchDocs
  } = useGetPatientCarePlanDocuments(clientId, isOpen && Boolean(clientId));

  const carePlanFiles = normalizeCarePlanDocumentFiles(carePlanDocsData);
  const newestCarePlanDocument = useMemo(
    () => pickNewestCarePlanDocument(carePlanFiles),
    [carePlanFiles]
  );
  const activeKind = resolveActiveCarePlanKind({
    hasForm: Boolean(schema),
    hasDocument: Boolean(newestCarePlanDocument),
    formCreatedAt: submission?.createdAt,
    formSubmittedAt: submission?.submittedAt,
    documentUpdatedAt: newestCarePlanDocument?.updatedAt,
    documentCreatedAt: newestCarePlanDocument?.createdAt
  });
  const isDocumentActive = activeKind === 'document';
  const isFormActive = activeKind === 'form';

  useEffect(() => {
    if (!isOpen) {
      setSelectedFile(null);
      setPreviewError(false);
      setPreviewLoading(false);
      if (previewObjectUrlRef.current) {
        URL.revokeObjectURL(previewObjectUrlRef.current);
        previewObjectUrlRef.current = null;
      }
      setPreviewUrl(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !isDocumentActive) {
      setSelectedFile(null);
      return;
    }
    setSelectedFile(newestCarePlanDocument);
  }, [isOpen, isDocumentActive, newestCarePlanDocument]);

  const revokePreview = () => {
    if (previewObjectUrlRef.current) {
      URL.revokeObjectURL(previewObjectUrlRef.current);
      previewObjectUrlRef.current = null;
    }
    setPreviewUrl(null);
  };

  useEffect(() => {
    if (
      !isOpen ||
      isSummary ||
      !isDocumentActive ||
      !clientId ||
      !selectedFile
    ) {
      revokePreview();
      setPreviewLoading(false);
      setPreviewError(false);
      return;
    }

    const mime = resolvePreviewMime(
      selectedFile.mimeType,
      selectedFile.originalFilename
    );
    const shouldPreview =
      mime.startsWith('image/') || mime === 'application/pdf';

    if (!shouldPreview) {
      revokePreview();
      setPreviewLoading(false);
      setPreviewError(false);
      return;
    }

    let cancelled = false;
    setPreviewLoading(true);
    setPreviewError(false);
    revokePreview();

    fetchPatientCarePlanDocumentBlob(clientId, selectedFile.id)
      .then(({ blob }) => {
        if (cancelled) return;
        const typed =
          mime === 'application/pdf' && blob.type !== 'application/pdf'
            ? new Blob([blob], { type: 'application/pdf' })
            : blob;
        const url = URL.createObjectURL(typed);
        previewObjectUrlRef.current = url;
        setPreviewUrl(url);
        setPreviewLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setPreviewError(true);
        setPreviewLoading(false);
      });

    return () => {
      cancelled = true;
      revokePreview();
    };
  }, [
    isOpen,
    isSummary,
    isDocumentActive,
    clientId,
    selectedFile?.id,
    selectedFile?.mimeType
  ]);

  const handleDownload = async () => {
    if (!clientId || !selectedFile) return;
    setIsDownloading(true);
    try {
      await downloadPatientCarePlanDocument(
        clientId,
        selectedFile.id,
        selectedFile.originalFilename
      );
    } catch {
      showToast(
        t('newShift.carePlan.documentDownloadFailed', {
          defaultValue: 'Could not download care supports document.'
        }),
        'ERROR'
      );
    } finally {
      setIsDownloading(false);
    }
  };

  const categoryLabelByKey = useMemo(() => {
    // Retired keys stay listed so older snapshots still render a readable label.
    const map = new Map<string, string>([
      ['CHECKLIST', 'Checklist'],
      ['SUPPORT_NEEDS_ADL_IADL', 'Support Needs (ADL/IADL)'],
      ['IDENTIFIED_RISKS', 'Identified Risks'],
      ['DESIRED_OUTCOMES_GOALS', 'Desired Outcomes/Goals'],
      ['GOALS', 'Goals'],
      ['SUPPORT_NEEDS', 'Support Needs'],
      ['OTHER', 'Other']
    ]);
    for (const row of (categoryConfigs as
      | SystemConfigLookupItem[]
      | undefined) ?? []) {
      const key = String(row.metadata?.key || '')
        .trim()
        .toUpperCase();
      if (key) map.set(key, row.label);
    }
    return map;
  }, [categoryConfigs]);

  const groupedItems = useMemo(() => {
    const map = new Map<string, ShiftCarePlanItemDTO[]>();
    for (const item of shiftItems) {
      const key = (item.category || 'CHECKLIST').toUpperCase();
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    return [...map.entries()];
  }, [shiftItems]);

  const summaryFields = useMemo(
    () =>
      summarizeSubmissionData(
        (submission?.data as Record<string, unknown> | undefined) ?? null
      ),
    [submission?.data]
  );

  const previewMime = selectedFile
    ? resolvePreviewMime(selectedFile.mimeType, selectedFile.originalFilename)
    : '';
  const isImageMime = previewMime.startsWith('image/');
  const isPdfMime = previewMime === 'application/pdf';
  const shouldShowInlinePreview = isImageMime || isPdfMime;
  const showDocumentFullView = !isSummary && isDocumentActive;
  const showFormFullView = !isSummary && isFormActive;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        isSummary
          ? t('newShift.carePlan.summaryTitle', {
              defaultValue: 'Care Supports Summary'
            })
          : t('newShift.carePlan.referenceTitle')
      }
      onBack={onBack}
      backAriaLabel={t('newShift.back')}
      width={showDocumentFullView && isPdfMime ? 'xl' : 'lg'}
      parentClassName="z-[60]"
      footer={
        showDocumentFullView && selectedFile ? (
          <div className="flex w-full justify-end">
            <Button
              variant="filled"
              title={t('newShift.carePlan.downloadDocument', {
                defaultValue: 'Download'
              })}
              isLoading={isDownloading}
              isDisabled={isDownloading}
              onClick={() => void handleDownload()}
              icon={<Icon name="download" className="icon-wrapper h-4 w-4" />}
              isIconFirst
              className="w-full rounded-10px font-semibold! sm:w-auto"
            />
          </div>
        ) : undefined
      }
    >
      <p className="mb-4 text-xs text-muted-foreground">
        {isSummary
          ? t('newShift.carePlan.summaryNote', {
              defaultValue:
                'Condensed care supports overview for this client and shift.'
            })
          : t('newShift.carePlan.viewOnlyNote')}
      </p>

      {clientId ? (
        <StaleDataIndicator
          dataUpdatedAt={docsUpdatedAt}
          isFetching={isDocsFetching}
          isError={isDocsError}
          onRefresh={() => refetchDocs()}
          className="mb-4"
        />
      ) : null}

      {isSummary ? (
        <div className="flex max-h-[65vh] flex-col gap-4 overflow-y-auto">
          {isDocsFetching && isDocumentActive ? (
            <DocumentPreviewSkeleton />
          ) : null}
          {!isDocsFetching && isDocumentActive && selectedFile ? (
            <div className="rounded-xl border border-border bg-muted/30 p-3">
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-foreground">
                {t('newShift.carePlan.uploadedDocuments', {
                  defaultValue: 'Uploaded documents'
                })}
              </h4>
              <p className="break-all text-sm font-medium text-foreground">
                {selectedFile.originalFilename}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {formatFileSize(selectedFile.byteSize)}
                {selectedFile.versionLabel
                  ? ` · ${selectedFile.versionLabel}`
                  : ''}
                {selectedFile.createdAt
                  ? ` · ${new Date(selectedFile.createdAt).toLocaleDateString()}`
                  : ''}
              </p>
            </div>
          ) : null}

          {groupedItems.length > 0 ? (
            groupedItems.map(([category, items]) => (
              <div
                key={category}
                className="rounded-xl border border-border bg-muted/30 p-3"
              >
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-foreground">
                  {categoryLabelByKey.get(category) ||
                    humanizeCategoryKey(category)}
                </h4>
                <ul className="flex flex-col gap-1.5">
                  {items.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-start justify-between gap-3 text-sm"
                    >
                      <span className="min-w-0 text-foreground">
                        {item.label}
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {item.status}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          ) : isFormActive && summaryFields.length > 0 ? (
            <ul className="flex flex-col gap-2 rounded-xl border border-border bg-muted/30 p-3">
              {summaryFields.map((row) => (
                <li key={row.label} className="text-sm">
                  <span className="font-medium text-foreground">
                    {row.label}:{' '}
                  </span>
                  <span className="text-muted-foreground">{row.value}</span>
                </li>
              ))}
            </ul>
          ) : !isDocumentActive && !isFormActive && !isDocsFetching ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {t('newShift.carePlan.noCarePlanDocument')}
            </p>
          ) : null}
        </div>
      ) : showDocumentFullView ? (
        <div className="flex flex-col gap-4">
          {isDocsFetching ? (
            <DocumentPreviewSkeleton />
          ) : selectedFile ? (
            <>
              <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm">
                <p className="break-all font-medium text-foreground">
                  {selectedFile.originalFilename}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatFileSize(selectedFile.byteSize)}
                  {selectedFile.versionLabel
                    ? ` · ${selectedFile.versionLabel}`
                    : ''}
                </p>
              </div>
              <div
                className={clsx(
                  'overflow-hidden rounded-lg border-2 border-dashed border-border bg-muted',
                  !shouldShowInlinePreview ||
                    previewLoading ||
                    previewError ||
                    !previewUrl
                    ? 'px-6 py-10 text-center'
                    : 'p-3 sm:p-4'
                )}
              >
                {!shouldShowInlinePreview && selectedFile && (
                  <>
                    <Icon
                      name="doc"
                      className="icon-wrapper mx-auto mb-2 h-14 w-14 text-muted-foreground opacity-60"
                    />
                    <p className="text-sm text-muted-foreground">
                      {t('newShift.carePlan.previewUnavailable', {
                        defaultValue:
                          'Preview not available for this file type.'
                      })}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {t('newShift.carePlan.useDownload', {
                        defaultValue: 'Use Download to open the file.'
                      })}
                    </p>
                  </>
                )}
                {shouldShowInlinePreview && previewLoading && (
                  <DocumentPreviewSkeleton />
                )}
                {shouldShowInlinePreview && previewError && (
                  <>
                    <Icon
                      name="doc"
                      className="icon-wrapper mx-auto mb-2 h-14 w-14 text-muted-foreground opacity-60"
                    />
                    <p className="text-sm text-muted-foreground">
                      {t('newShift.carePlan.previewLoadFailed', {
                        defaultValue: 'Could not load document preview.'
                      })}
                    </p>
                  </>
                )}
                {shouldShowInlinePreview &&
                  !previewLoading &&
                  !previewError &&
                  previewUrl &&
                  isImageMime && (
                    <div className="max-h-[min(75vh,820px)] overflow-y-auto">
                      <img
                        src={previewUrl}
                        alt={
                          selectedFile?.originalFilename ??
                          t('newShift.carePlan.documentAlt', {
                            defaultValue: 'Care supports document'
                          })
                        }
                        className="mx-auto w-full rounded-md object-contain"
                      />
                    </div>
                  )}
                {shouldShowInlinePreview &&
                  !previewLoading &&
                  !previewError &&
                  previewUrl &&
                  isPdfMime && (
                    <div className="h-[min(75vh,820px)] w-full overflow-hidden rounded-md bg-muted/20">
                      <iframe
                        title={`Care supports: ${selectedFile?.originalFilename ?? ''}`}
                        src={previewUrl}
                        className="h-full w-full border-0 bg-card"
                      />
                    </div>
                  )}
              </div>
            </>
          ) : null}
        </div>
      ) : showFormFullView ? (
        <div className="max-h-[65vh] overflow-y-auto rounded-lg border border-border bg-muted/30 p-3">
          <FormRenderer
            schema={schema!}
            mode="preview"
            initialValues={submission?.data}
          />
        </div>
      ) : (
        <p className="py-8 text-center text-sm text-muted-foreground">
          {t('newShift.carePlan.noCarePlanDocument')}
        </p>
      )}
    </Modal>
  );
}

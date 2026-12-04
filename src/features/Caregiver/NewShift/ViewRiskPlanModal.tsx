import { useEffect, useRef, useState } from 'react';

import {
  downloadPatientRiskPlan,
  fetchPatientRiskPlanBlob,
  useGetPatientRiskPlans
} from '@api/patient';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import { DocumentPreviewSkeleton } from '@lib/Common/Skeleton';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { formatFileSize, showToast } from '@/helper';

import type { PatientRiskPlanFileDTO } from '@api/types/patientRiskPlan.dto';

type ViewRiskPlanModalProps = {
  isOpen: boolean;
  onClose: () => void;
  /** Returns to the previous popup (Review Risk Plan choice) without closing the flow. */
  onBack?: () => void;
  clientId: string | null | undefined;
  /** When set, skip the inner menu and open Summary or Full directly. */
  initialMode?: 'summary' | 'full' | null;
};

type ModalStep = 'menu' | 'summary' | 'full';

function normalizeRiskPlanFiles(data: unknown): PatientRiskPlanFileDTO[] {
  if (!data || typeof data !== 'object') return [];
  const record = data as Record<string, unknown>;
  if (Array.isArray(record.files)) {
    return record.files as PatientRiskPlanFileDTO[];
  }
  if (record.data && typeof record.data === 'object') {
    return normalizeRiskPlanFiles(record.data);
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

const ViewRiskPlanModal = ({
  isOpen,
  onClose,
  onBack,
  clientId,
  initialMode = null
}: ViewRiskPlanModalProps) => {
  const { t } = useTranslation(['dsp', 'common']);
  const [step, setStep] = useState<ModalStep>('menu');
  const [stepHistory, setStepHistory] = useState<ModalStep[]>([]);
  const [selectedFile, setSelectedFile] =
    useState<PatientRiskPlanFileDTO | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const previewObjectUrlRef = useRef<string | null>(null);

  const { data: riskPlansData, isFetching } = useGetPatientRiskPlans(
    clientId,
    isOpen && (step === 'full' || step === 'summary') && Boolean(clientId)
  );

  const riskPlanFiles = normalizeRiskPlanFiles(riskPlansData);

  useEffect(() => {
    if (!isOpen) {
      setStep('menu');
      setStepHistory([]);
      setSelectedFile(null);
      setPreviewError(false);
      setPreviewLoading(false);
      if (previewObjectUrlRef.current) {
        URL.revokeObjectURL(previewObjectUrlRef.current);
        previewObjectUrlRef.current = null;
      }
      setPreviewUrl(null);
      return;
    }
    setStepHistory([]);
    if (initialMode === 'summary' || initialMode === 'full') {
      setStep(initialMode);
    } else {
      setStep('menu');
    }
  }, [isOpen, initialMode]);

  useEffect(() => {
    if ((step !== 'full' && step !== 'summary') || !clientId || isFetching)
      return;
    if (riskPlanFiles.length === 0) {
      setSelectedFile(null);
      return;
    }
    setSelectedFile((prev) => {
      if (prev && riskPlanFiles.some((f) => f.id === prev.id)) return prev;
      return riskPlanFiles[0];
    });
  }, [step, clientId, riskPlansData, isFetching]);

  const revokePreview = () => {
    if (previewObjectUrlRef.current) {
      URL.revokeObjectURL(previewObjectUrlRef.current);
      previewObjectUrlRef.current = null;
    }
    setPreviewUrl(null);
  };

  useEffect(() => {
    if (!isOpen || step !== 'full' || !clientId || !selectedFile) {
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

    fetchPatientRiskPlanBlob(clientId, selectedFile.id)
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
  }, [isOpen, step, clientId, selectedFile?.id, selectedFile?.mimeType]);

  const handleDownload = async () => {
    if (!clientId || !selectedFile) return;
    setIsDownloading(true);
    try {
      await downloadPatientRiskPlan(
        clientId,
        selectedFile.id,
        selectedFile.originalFilename
      );
    } catch {
      showToast(t('newShift.riskPlan.downloadFailed'), 'ERROR');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleClose = () => {
    onClose();
  };

  const goToStep = (next: ModalStep) => {
    setStepHistory((history) => [...history, step]);
    setStep(next);
  };

  const handleBack = () => {
    if (stepHistory.length > 0) {
      const previousStep = stepHistory[stepHistory.length - 1];
      setStepHistory((history) => history.slice(0, -1));
      setStep(previousStep);
      return;
    }
    if (onBack) {
      onBack();
      return;
    }
    if (step !== 'menu') {
      setStep('menu');
      return;
    }
    handleClose();
  };

  const previewMime = selectedFile
    ? resolvePreviewMime(selectedFile.mimeType, selectedFile.originalFilename)
    : '';
  const isImageMime = previewMime.startsWith('image/');
  const isPdfMime = previewMime === 'application/pdf';
  const shouldShowInlinePreview = isImageMime || isPdfMime;

  const menuContent = (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        {t('newShift.riskPlan.chooseView')}
      </p>
      <button
        type="button"
        onClick={() => goToStep('summary')}
        className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left transition-colors hover:bg-muted/40"
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/15">
            <Icon name="info" className="icon-wrapper h-5 w-5 text-primary" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">
              {t('newShift.riskPlan.riskPlanSummary')}
            </p>
            <p className="text-xs text-muted-foreground">
              {t('newShift.riskPlan.summaryDescription', {
                defaultValue: 'Quick list of risk plan documents on file'
              })}
            </p>
          </div>
        </div>
        <Icon
          name="nextarrow"
          className="icon-wrapper h-4 w-4 shrink-0 text-muted-foreground"
        />
      </button>
      <button
        type="button"
        onClick={() => goToStep('full')}
        className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left transition-colors hover:bg-muted/40"
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/15">
            <Icon name="doc" className="icon-wrapper h-5 w-5 text-primary" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">
              {t('newShift.riskPlan.fullRiskPlan')}
            </p>
            <p className="text-xs text-muted-foreground">
              {t('newShift.riskPlan.viewUploadedDocument')}
            </p>
          </div>
        </div>
        <Icon
          name="nextarrow"
          className="icon-wrapper h-4 w-4 shrink-0 text-muted-foreground"
        />
      </button>
    </div>
  );

  const summaryContent = (
    <div className="flex flex-col gap-4">
      {isFetching ? (
        <DocumentPreviewSkeleton />
      ) : riskPlanFiles.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <Icon
            name="doc"
            className="icon-wrapper h-12 w-12 text-muted-foreground opacity-60"
          />
          <p className="text-sm font-medium text-foreground">
            {t('newShift.riskPlan.noRiskPlanOnFile')}
          </p>
          <p className="max-w-sm text-xs text-muted-foreground">
            {t('newShift.riskPlan.noRiskPlanDescription')}
          </p>
        </div>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {t('newShift.riskPlan.summaryIntro', {
              count: riskPlanFiles.length,
              defaultValue: `${riskPlanFiles.length} risk plan document(s) on file.`
            })}
          </p>
          <ul className="flex flex-col gap-2">
            {riskPlanFiles.map((file) => (
              <li
                key={file.id}
                className="rounded-xl border border-border bg-muted/30 px-4 py-3"
              >
                <p className="break-all text-sm font-medium text-foreground">
                  {file.originalFilename}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatFileSize(file.byteSize)}
                  {file.versionLabel ? ` · ${file.versionLabel}` : ''}
                  {file.createdAt
                    ? ` · ${new Date(file.createdAt).toLocaleDateString()}`
                    : ''}
                </p>
              </li>
            ))}
          </ul>
          <Button
            type="button"
            variant="outline"
            title={t('newShift.riskPlan.openFull', {
              defaultValue: 'Open full document'
            })}
            onClick={() => goToStep('full')}
            className="w-full sm:w-auto"
          />
        </>
      )}
    </div>
  );

  const fullContent = (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      {isFetching ? (
        <div className="min-h-0 flex-1">
          <DocumentPreviewSkeleton />
        </div>
      ) : riskPlanFiles.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 py-10 text-center">
          <Icon
            name="doc"
            className="icon-wrapper h-12 w-12 text-muted-foreground opacity-60"
          />
          <p className="text-sm font-medium text-foreground">
            {t('newShift.riskPlan.noRiskPlanOnFile')}
          </p>
          <p className="max-w-sm text-xs text-muted-foreground">
            {t('newShift.riskPlan.noRiskPlanDescription')}
          </p>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-4 md:flex-row md:items-stretch md:gap-5">
          <aside className="flex w-full shrink-0 flex-col gap-3 rounded-lg border border-border bg-muted/20 p-3 md:w-72 lg:w-80 md:self-stretch">
            {riskPlanFiles.length > 1 && (
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  {t('newShift.riskPlan.selectFile')}
                </span>
                <select
                  className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
                  value={selectedFile?.id ?? ''}
                  onChange={(e) => {
                    const file = riskPlanFiles.find(
                      (f) => f.id === e.target.value
                    );
                    setSelectedFile(file ?? null);
                  }}
                >
                  {riskPlanFiles.map((file) => (
                    <option key={file.id} value={file.id}>
                      {file.originalFilename}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {selectedFile && (
              <div className="rounded-lg border border-border bg-card p-3 text-sm">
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
            )}
          </aside>

          <div
            className={clsx(
              'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-lg border-2 border-dashed border-border bg-muted',
              !shouldShowInlinePreview ||
                previewLoading ||
                previewError ||
                !previewUrl
                ? 'items-center justify-center px-6 py-10 text-center'
                : 'p-2 sm:p-3'
            )}
          >
            {!shouldShowInlinePreview && selectedFile && (
              <>
                <Icon
                  name="doc"
                  className="icon-wrapper mx-auto mb-2 h-14 w-14 text-muted-foreground opacity-60"
                />
                <p className="text-sm text-muted-foreground">
                  {t('newShift.riskPlan.previewUnavailable')}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t('newShift.riskPlan.useDownload')}
                </p>
              </>
            )}
            {shouldShowInlinePreview && previewLoading && (
              <div className="min-h-0 w-full flex-1">
                <DocumentPreviewSkeleton />
              </div>
            )}
            {shouldShowInlinePreview && previewError && (
              <>
                <Icon
                  name="doc"
                  className="icon-wrapper mx-auto mb-2 h-14 w-14 text-muted-foreground opacity-60"
                />
                <p className="text-sm text-muted-foreground">
                  {t('newShift.riskPlan.previewLoadFailed')}
                </p>
              </>
            )}
            {shouldShowInlinePreview &&
              !previewLoading &&
              !previewError &&
              previewUrl &&
              isImageMime && (
                <div className="min-h-0 w-full flex-1 overflow-y-auto">
                  <img
                    src={previewUrl}
                    alt={
                      selectedFile?.originalFilename ??
                      t('newShift.riskPlan.riskPlanAlt')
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
                <div className="min-h-0 w-full flex-1 overflow-hidden rounded-md bg-muted/20">
                  <iframe
                    title={`Risk plan: ${selectedFile?.originalFilename ?? ''}`}
                    src={previewUrl}
                    className="h-full w-full border-0 bg-card"
                  />
                </div>
              )}
          </div>
        </div>
      )}
    </div>
  );

  const title =
    step === 'summary'
      ? t('newShift.riskPlan.riskPlanSummary')
      : step === 'full'
        ? t('newShift.riskPlan.fullTitle')
        : t('newShift.viewRiskPlan');

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={title}
      onBack={step === 'full' || step === 'summary' ? handleBack : undefined}
      backAriaLabel={t('newShift.back')}
      width={step === 'full' ? 'custom' : 'lg'}
      className={
        step === 'full'
          ? 'w-full! max-w-[min(96vw,90rem)]! h-[min(92dvh,920px)]!'
          : undefined
      }
      contentClassName={
        step === 'full'
          ? 'flex min-h-0 flex-1 flex-col !overflow-hidden'
          : undefined
      }
      modalBodyRGClassName={
        step === 'full' ? 'flex min-h-0 flex-1 flex-col' : undefined
      }
      footer={
        step === 'full' && selectedFile && riskPlanFiles.length > 0 ? (
          <div className="flex w-full justify-end">
            <Button
              variant="filled"
              title={t('newShift.riskPlan.download')}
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
      {step === 'menu'
        ? menuContent
        : step === 'summary'
          ? summaryContent
          : fullContent}
    </Modal>
  );
};

export default ViewRiskPlanModal;

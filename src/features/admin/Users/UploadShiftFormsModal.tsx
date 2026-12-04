import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useFetchAllVisits } from '@api/newShift';
import { useGetClientById, useGetPatientList } from '@api/patient';
import {
  useCreateVisitFromShiftForm,
  useExtractShiftForm
} from '@api/shiftForm';
import { useGetDSPClients } from '@api/user';
import { SHIFT_STATUS } from '@constant/index';
import { formatFileSize, handleAxiosError, showToast } from '@helper/index';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import Select from '@lib/Common/Select';
import {
  FILE_MAGIC_PROFILE,
  validateFileMagicBytes
} from '@lib/fileValidation';
import { useTranslation } from 'react-i18next';

import {
  getPreferredTimezone,
  guessBrowserTimezone
} from '@/helper/preferredTimezone';

import { getShiftFormFieldLabel } from './shiftFormExtractionLabels';
import ShiftFormExtractionReview from './ShiftFormExtractionReview';
import {
  type ExistingShiftForValidation,
  getFirstShiftFormValidationError,
  normalizeExtractionDateFields,
  normalizeExtractionIntervalFields,
  validateShiftFormExtraction
} from './shiftFormExtractionUtils';

import type { ShiftFormExtractionDTO } from '@api/types/shiftForm.dto';

type UploadShiftFormsModalProps = {
  isOpen: boolean;
  onClose: () => void;
  dspId: string;
  canExtract?: boolean;
  canCreateShift?: boolean;
  onUploaded?: () => void;
};

type ModalStep = 'upload' | 'review';

const MAX_SHIFT_FORM_FILE_BYTES = 50 * 1024 * 1024;
const MAX_SHIFT_FORM_FILE_LABEL = formatFileSize(MAX_SHIFT_FORM_FILE_BYTES);

const ACCEPTED_SHIFT_FORM_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp'
]);

const ACCEPTED_SHIFT_FORM_EXTENSION = /\.(pdf|png|jpe?g|webp)$/i;

const isAcceptedShiftFormFile = (file: File): boolean => {
  if (file.type && ACCEPTED_SHIFT_FORM_MIME_TYPES.has(file.type)) {
    return true;
  }
  return ACCEPTED_SHIFT_FORM_EXTENSION.test(file.name);
};

const UploadShiftFormsModal = ({
  isOpen,
  onClose,
  dspId,
  canExtract = true,
  canCreateShift = true,
  onUploaded
}: UploadShiftFormsModalProps) => {
  const { t } = useTranslation('users');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [stagedFile, setStagedFile] = useState<File | null>(null);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [step, setStep] = useState<ModalStep>('upload');
  const [extraction, setExtraction] = useState<ShiftFormExtractionDTO | null>(
    null
  );
  const [clientError, setClientError] = useState('');
  const [filesError, setFilesError] = useState('');
  const [reviewFieldErrors, setReviewFieldErrors] = useState<
    Record<string, string>
  >({});
  const [showReviewValidation, setShowReviewValidation] = useState(false);

  const { mutateAsync: extractShiftForm, isPending: isExtracting } =
    useExtractShiftForm();
  const { mutateAsync: createVisitFromShiftForm, isPending: isCreatingVisit } =
    useCreateVisitFromShiftForm();

  const { data: patients } = useGetPatientList({ optionsOnly: true });
  const { data: dspClients } = useGetDSPClients(dspId, isOpen);
  const { data: selectedClientPayload } = useGetClientById(
    selectedClientId,
    Boolean(isOpen && selectedClientId)
  );

  const clientOptions = useMemo(() => {
    const assignedIds = new Set(dspClients?.clientIds ?? []);
    return (patients ?? [])
      .filter((patient) => patient?.id && assignedIds.has(String(patient.id)))
      .map((patient) => ({
        value: String(patient?.id ?? ''),
        label: `${patient?.firstName ?? ''} ${patient?.lastName ?? ''}`.trim()
      }));
  }, [dspClients?.clientIds, patients]);

  const selectedClientName = clientOptions.find(
    (option) => option.value === selectedClientId
  )?.label;

  const fieldLabelMap = useMemo(() => {
    const client =
      (
        selectedClientPayload as {
          data?: { carePlanLabels?: Array<{ id?: string; label: string }> };
        }
      )?.data ?? selectedClientPayload;
    const labels =
      (client as { carePlanLabels?: Array<{ id?: string; label: string }> })
        ?.carePlanLabels ?? [];
    return Object.fromEntries(
      labels
        .filter((label) => label.id && label.label)
        .map((label) => [String(label.id), label.label])
    );
  }, [selectedClientPayload]);

  const extractionTimezone =
    getPreferredTimezone() || guessBrowserTimezone() || 'UTC';

  const { data: clientShiftsPayload } = useFetchAllVisits(
    Boolean(isOpen && step === 'review' && selectedClientId),
    {
      'clientId[]': [selectedClientId],
      'dspId[]': [dspId],
      'status[]': [
        SHIFT_STATUS.RUNNING,
        SHIFT_STATUS.COMPLETED,
        SHIFT_STATUS.APPROVED,
        SHIFT_STATUS.REJECTED,
        SHIFT_STATUS.PENDING_CLOCKIN,
        SHIFT_STATUS.SCHEDULED
      ],
      includeFormSubmissions: true,
      limit: 100,
      page: 1,
      columns: ['startedAt', 'endedAt', 'status', 'dateOfService']
    }
  );

  const existingClientShifts = useMemo(
    () => clientShiftsPayload?.rows ?? [],
    [clientShiftsPayload?.rows]
  );

  const isBusy = isExtracting || isCreatingVisit;
  const singlePdfSelected =
    stagedFile !== null &&
    (stagedFile.type === 'application/pdf' ||
      stagedFile.name.toLowerCase().endsWith('.pdf'));

  useEffect(() => {
    if (!isOpen) {
      setStagedFile(null);
      setSelectedClientId('');
      setStep('upload');
      setExtraction(null);
      setClientError('');
      setFilesError('');
      setReviewFieldErrors({});
      setShowReviewValidation(false);
    }
  }, [isOpen]);

  const handleUploadClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const validatePickedFile = async (file: File): Promise<File | null> => {
    if (!isAcceptedShiftFormFile(file)) {
      showToast(
        `${file.name}: ${t('modals.completedShifts.uploadShiftFormsFileFormat')}`,
        'ERROR'
      );
      return null;
    }

    if (file.size > MAX_SHIFT_FORM_FILE_BYTES) {
      showToast(
        `${file.name}: ${t('modals.completedShifts.uploadShiftFormsFileSize', {
          maxSize: MAX_SHIFT_FORM_FILE_LABEL
        })}`,
        'ERROR'
      );
      return null;
    }

    const result = await validateFileMagicBytes(
      file,
      FILE_MAGIC_PROFILE.documentsAndImages
    );
    if (!result.ok) {
      showToast(`${file.name}: ${result.message}`, 'ERROR');
      return null;
    }

    return file;
  };

  const handleFileInputChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const accepted = await validatePickedFile(file);

    if (accepted) {
      setStagedFile(accepted);
      setFilesError('');
      setStep('upload');
      setExtraction(null);
    }

    e.target.value = '';
  };

  const clearStagedFile = () => {
    setStagedFile(null);
    setStep('upload');
    setExtraction(null);
  };

  const validateForm = () => {
    let isValid = true;
    const nextClientError = selectedClientId
      ? ''
      : t('modals.completedShifts.uploadShiftFormsClientRequired');
    const nextFilesError = stagedFile
      ? ''
      : t('modals.completedShifts.uploadShiftFormsFileRequired');

    if (nextClientError) {
      setClientError(nextClientError);
      isValid = false;
    } else {
      setClientError('');
    }

    if (nextFilesError) {
      setFilesError(nextFilesError);
      isValid = false;
    } else {
      setFilesError('');
    }

    if (stagedFile && stagedFile.size > MAX_SHIFT_FORM_FILE_BYTES) {
      setFilesError(
        t('modals.completedShifts.uploadShiftFormsFileSize', {
          maxSize: MAX_SHIFT_FORM_FILE_LABEL
        })
      );
      isValid = false;
    }

    if (stagedFile && !isAcceptedShiftFormFile(stagedFile)) {
      setFilesError(t('modals.completedShifts.uploadShiftFormsFileFormat'));
      isValid = false;
    }

    return isValid;
  };

  const handleExtract = async () => {
    if (!validateForm()) return;
    if (!singlePdfSelected || !stagedFile) {
      setFilesError(t('modals.completedShifts.uploadShiftFormsFileFormat'));
      return;
    }

    try {
      const response = await extractShiftForm({
        dspId,
        clientId: selectedClientId,
        file: stagedFile,
        timezone: extractionTimezone
      });
      setExtraction(
        normalizeExtractionDateFields(
          normalizeExtractionIntervalFields(response.data.extraction)
        )
      );
      setStep('review');
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const buildReviewValidationMessages = useCallback(
    () => ({
      required: (key: string) =>
        t('modals.completedShifts.extractFieldRequiredFor', {
          field: fieldLabelMap[key] ?? getShiftFormFieldLabel(key)
        }),
      intervalOutsideShift: t(
        'modals.completedShifts.extractIntervalOutsideShift'
      ),
      intervalTimeRangeFormat: t(
        'modals.completedShifts.extractIntervalTimeRangeFormat'
      ),
      endTimeBeforeStart: t('modals.completedShifts.extractEndTimeBeforeStart'),
      shiftDuplicate: t('modals.completedShifts.extractShiftDuplicate'),
      shiftOverlap: t('modals.completedShifts.extractShiftOverlap')
    }),
    [fieldLabelMap, t]
  );

  const runReviewValidation = useCallback(
    (
      nextExtraction: ShiftFormExtractionDTO,
      existingShifts: ExistingShiftForValidation[] = existingClientShifts
    ) =>
      validateShiftFormExtraction(
        nextExtraction,
        buildReviewValidationMessages(),
        {
          timezone: extractionTimezone,
          existingShifts
        }
      ),
    [buildReviewValidationMessages, existingClientShifts, extractionTimezone]
  );

  useEffect(() => {
    if (!showReviewValidation || step !== 'review' || !extraction) return;
    setReviewFieldErrors(runReviewValidation(extraction));
  }, [
    existingClientShifts,
    extraction,
    runReviewValidation,
    showReviewValidation,
    step
  ]);

  const handleCreateVisit = async (confirmReviewRequired = false) => {
    if (!extraction || !selectedClientId || isCreatingVisit) return;

    setShowReviewValidation(true);

    const normalizedExtraction = normalizeExtractionDateFields(
      normalizeExtractionIntervalFields(extraction)
    );
    if (normalizedExtraction !== extraction) {
      setExtraction(normalizedExtraction);
    }

    const fieldErrors = runReviewValidation(normalizedExtraction);
    setReviewFieldErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0) {
      showToast(
        getFirstShiftFormValidationError(fieldErrors) ??
          t('modals.completedShifts.extractValidationSummary'),
        'ERROR'
      );
      return;
    }

    try {
      const response = await createVisitFromShiftForm({
        dspId,
        payload: {
          clientId: selectedClientId,
          extraction: normalizedExtraction,
          timezone: extractionTimezone,
          confirmReviewRequired
        }
      });
      showToast(
        t('modals.completedShifts.createVisitSuccess', {
          visitId: response.data.visitId
        }),
        'SUCCESS'
      );
      setStagedFile(null);
      setExtraction(null);
      setReviewFieldErrors({});
      setStep('upload');
      onUploaded?.();
      onClose();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const footer =
    step === 'review' ? (
      <div className="flex justify-end gap-3">
        <Button
          title={t('modals.completedShifts.extractBack')}
          variant="outline"
          onClick={() => setStep('upload')}
          isDisabled={isBusy}
        />
        {canCreateShift ? (
          <Button
            title={
              extraction?.summary.review_required
                ? t('modals.completedShifts.createVisitConfirm')
                : t('modals.completedShifts.createVisit')
            }
            variant="filled"
            onClick={() =>
              void handleCreateVisit(
                Boolean(extraction?.summary.review_required)
              )
            }
            isDisabled={!extraction || isBusy}
            isLoading={isCreatingVisit}
          />
        ) : null}
      </div>
    ) : (
      <div className="flex justify-end gap-3">
        <Button
          title={t('modals.completedShifts.uploadShiftFormsCancel')}
          variant="outline"
          onClick={onClose}
          isDisabled={isBusy}
        />
        {canExtract ? (
          <Button
            title={t('modals.completedShifts.extractAndReview')}
            variant="filled"
            onClick={() => void handleExtract()}
            isDisabled={isBusy || !singlePdfSelected}
            isLoading={isExtracting}
          />
        ) : null}
      </div>
    );

  return (
    <Modal
      isOpen={isOpen}
      onClose={isBusy ? () => undefined : onClose}
      title={
        step === 'review'
          ? t('modals.completedShifts.extractReviewTitle')
          : t('modals.completedShifts.uploadShiftFormsTitle')
      }
      width={step === 'review' ? 'lg' : 'md'}
      footer={footer}
    >
      {step === 'review' && extraction ? (
        <ShiftFormExtractionReview
          extraction={extraction}
          clientName={selectedClientName}
          fieldLabelMap={fieldLabelMap}
          fieldErrors={reviewFieldErrors}
          timezone={extractionTimezone}
          onExtractionChange={(nextExtraction) => {
            setExtraction(nextExtraction);
            if (showReviewValidation) {
              setReviewFieldErrors(runReviewValidation(nextExtraction));
            }
          }}
        />
      ) : (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            {t('modals.completedShifts.uploadShiftFormsDescription')}
          </p>

          <Select
            label={t('modals.completedShifts.extractSelectClient')}
            placeholder={t(
              'modals.completedShifts.extractSelectClientPlaceholder'
            )}
            options={clientOptions}
            value={
              clientOptions.find(
                (option) => option.value === selectedClientId
              ) ?? null
            }
            onChange={(option) => {
              const selected = Array.isArray(option) ? option[0] : option;
              const nextId = selected?.value ?? '';
              setSelectedClientId(nextId);
              if (nextId) {
                setClientError('');
              }
              setStep('upload');
              setExtraction(null);
            }}
            isDisabled={isBusy || clientOptions.length === 0}
            error={clientError}
          />

          {clientOptions.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border px-4 py-3 text-sm text-muted-foreground">
              {t('modals.completedShifts.extractNoClients')}
            </p>
          ) : null}

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp"
            className="hidden"
            onChange={handleFileInputChange}
            aria-label={t('modals.completedShifts.uploadShiftFormsSelectAria')}
          />

          <Button
            type="button"
            variant="outline"
            title={t('modals.completedShifts.uploadShiftFormsSelect')}
            onClick={handleUploadClick}
            isDisabled={isBusy}
            parentClassName="self-start"
          />

          <div className="flex flex-col gap-1.5">
            {stagedFile ? (
              <div
                className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 text-sm bg-card ${
                  filesError ? 'border-destructive' : 'border-border'
                }`}
              >
                <Icon
                  name="doc"
                  className="icon-wrapper w-4 h-4 shrink-0 text-muted-foreground"
                />
                <span className="min-w-0 flex-1 truncate text-foreground">
                  {stagedFile.name}
                </span>
                <button
                  type="button"
                  onClick={clearStagedFile}
                  disabled={isBusy}
                  className="p-1 rounded-md hover:bg-muted/80 transition-colors"
                  aria-label={t(
                    'modals.completedShifts.uploadShiftFormsRemove'
                  )}
                >
                  <Icon
                    name="close"
                    className="icon-wrapper w-3.5 h-3.5 text-muted-foreground"
                  />
                </button>
              </div>
            ) : (
              <p
                className={`rounded-lg border border-dashed px-4 py-6 text-center text-sm ${
                  filesError
                    ? 'border-destructive text-destructive'
                    : 'border-border text-muted-foreground'
                }`}
              >
                {t('modals.completedShifts.uploadShiftFormsEmpty')}
              </p>
            )}
            {filesError ? (
              <p className="text-xs text-destructive">{filesError}</p>
            ) : null}
          </div>

          {singlePdfSelected && selectedClientId ? (
            <p className="text-xs text-muted-foreground">
              {t('modals.completedShifts.extractHint')}
            </p>
          ) : null}
        </div>
      )}
    </Modal>
  );
};

export default UploadShiftFormsModal;

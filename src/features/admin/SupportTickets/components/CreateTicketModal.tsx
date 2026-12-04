import { useEffect, useMemo, useRef, useState } from 'react';

import { useFetchAllVisits } from '@api/newShift';
import { useGetPatientList } from '@api/patient';
import {
  useCreateSupportTicket,
  useUploadSupportTicketAttachments
} from '@api/supportTickets';
import { USER_ROLE, type UserDTO } from '@api/types/user.dto';
import { useGetUserList } from '@api/user';
import { formatDateTime12Hour } from '@helper/dateUtils';
import { combineName } from '@helper/index';
import Button from '@lib/Common/Button';
import { Icon } from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import { showCustomToast } from '@lib/Common/Toast';
import { useTranslation } from 'react-i18next';

import { useSupportTicketFileDrop } from '../hooks/useSupportTicketFileDrop';
import {
  CATEGORY_LABELS,
  DRAFT_STORAGE_KEY,
  PRIORITY_LABELS
} from '../utils/display';
import {
  supportTicketAttachmentRowClass,
  supportTicketAttachmentTileClass,
  supportTicketDropZoneClass,
  supportTicketIconButtonClass,
  supportTicketLink,
  supportTicketOutlineButtonClass,
  supportTicketSectionLabel,
  supportTicketText,
  supportTicketTextareaClass,
  supportTicketTextMuted
} from '../utils/ui';

import type { PaginatedData } from '@api/types';
import type { IPatient } from '@api/types/patient.dto';
import type {
  SupportTicketCategory,
  SupportTicketPriority
} from '@api/types/supportTickets.dto';
import type { AllVisitsResponse } from '@api/types/visits.dto';

type CreateTicketDraft = {
  subject: string;
  description: string;
  issueCategory: SupportTicketCategory | '';
  priority: SupportTicketPriority;
  requesterUserId: string;
  dspUserId: string;
  patientId: string;
  visitId: string;
};

type CreateTicketModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: (ticketId: string) => void;
};

const EMPTY_DRAFT: CreateTicketDraft = {
  subject: '',
  description: '',
  issueCategory: '',
  priority: 'MEDIUM',
  requesterUserId: '',
  dspUserId: '',
  patientId: '',
  visitId: ''
};

const loadDraft = (): CreateTicketDraft => {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return EMPTY_DRAFT;
    return { ...EMPTY_DRAFT, ...JSON.parse(raw) };
  } catch {
    return EMPTY_DRAFT;
  }
};

/** `optionsOnly=true` returns a bare array; the paginated list returns `{ rows }`. */
const toUserRows = (data: unknown): Array<Partial<UserDTO>> => {
  if (Array.isArray(data)) {
    return data as Array<Partial<UserDTO>>;
  }
  return (data as PaginatedData<UserDTO> | undefined)?.rows ?? [];
};

const toUserOptions = (
  users: Array<Partial<UserDTO>> | undefined
): OptionTypeGlobal[] =>
  (users ?? [])
    .filter((user): user is Partial<UserDTO> & { id: string } =>
      Boolean(user.id)
    )
    .map((user) => ({
      label: combineName({ names: [user.firstName, user.lastName] }),
      value: user.id
    }));

export const CreateTicketModal = ({
  isOpen,
  onClose,
  onCreated
}: CreateTicketModalProps) => {
  const { t } = useTranslation(['supportTickets', 'common']);
  const createMutation = useCreateSupportTicket();
  const uploadAttachmentsMutation = useUploadSupportTicketAttachments();
  const [draft, setDraft] = useState<CreateTicketDraft>(EMPTY_DRAFT);
  const [attachmentFiles, setAttachmentFiles] = useState<File[]>([]);
  const [createdTicketId, setCreatedTicketId] = useState<string | null>(null);
  const [requesterSearch, setRequesterSearch] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraft(loadDraft());
      setRequesterSearch('');
      setCreatedTicketId(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  }, [draft, isOpen]);

  const { data: requesterData, isLoading: isLoadingRequesters } =
    useGetUserList<UserDTO>({
      page: 1,
      limit: 50,
      status: 'ACTIVE',
      search: requesterSearch.trim() || undefined
    });

  const { data: dspData, isLoading: isLoadingDsps } = useGetUserList<UserDTO>({
    userType: USER_ROLE.DSP,
    optionsOnly: 'true',
    status: 'ACTIVE',
    limit: 500,
    page: 1
  });

  const { data: patientsData, isLoading: isLoadingPatients } =
    useGetPatientList({
      limit: 500,
      page: 1,
      optionsOnly: true,
      ...(draft.dspUserId ? { caregiverId: draft.dspUserId } : {})
    });

  const shouldLoadVisits = Boolean(draft.patientId || draft.dspUserId);
  const { data: visitsData, isLoading: isLoadingVisits } = useFetchAllVisits(
    isOpen && shouldLoadVisits,
    {
      page: 1,
      limit: 50,
      dspId: draft.dspUserId || undefined,
      clientId: draft.patientId || undefined,
      columns: ['patient', 'dsp', 'startedAt', 'status']
    }
  );

  const categoryOptions = useMemo(
    () =>
      (Object.keys(CATEGORY_LABELS) as SupportTicketCategory[]).map(
        (value) => ({
          label: t(`categories.${value}`, {
            defaultValue: CATEGORY_LABELS[value]
          }),
          value
        })
      ),
    [t]
  );

  const priorityOptions = useMemo(
    () =>
      (Object.keys(PRIORITY_LABELS) as SupportTicketPriority[]).map(
        (value) => ({
          label: t(`priorities.${value}`, {
            defaultValue: PRIORITY_LABELS[value]
          }),
          value
        })
      ),
    [t]
  );

  const requesterOptions = useMemo(
    () => toUserOptions(toUserRows(requesterData)),
    [requesterData]
  );

  const dspOptions = useMemo(
    () => toUserOptions(toUserRows(dspData)),
    [dspData]
  );

  const patientOptions = useMemo(() => {
    const list = (patientsData as unknown as IPatient[] | undefined) ?? [];
    return list
      .filter((patient): patient is IPatient & { id: string } =>
        Boolean(patient.id)
      )
      .map((patient) => ({
        label: combineName({
          names: [patient.firstName, patient.lastName]
        }),
        value: patient.id
      }));
  }, [patientsData]);

  const visitOptions = useMemo(() => {
    const rows =
      (visitsData as PaginatedData<AllVisitsResponse> | undefined)?.rows ?? [];
    return rows
      .filter((visit): visit is Partial<AllVisitsResponse> & { id: string } =>
        Boolean(visit.id)
      )
      .map((visit) => {
        const clientName = combineName({
          names: [visit.patient?.firstName, visit.patient?.lastName]
        });
        const dspName = combineName({
          names: [visit.dsp?.firstName, visit.dsp?.lastName]
        });
        const when = visit.startedAt
          ? formatDateTime12Hour(visit.startedAt)
          : '—';
        return {
          label: `${clientName || t('create.unknownClient')} · ${dspName || t('create.unknownDsp')} · ${when}`,
          value: visit.id
        };
      });
  }, [t, visitsData]);

  useEffect(() => {
    if (!draft.patientId) return;
    if (patientOptions.some((option) => option.value === draft.patientId)) {
      return;
    }
    setDraft((prev) => ({ ...prev, patientId: '', visitId: '' }));
  }, [draft.patientId, patientOptions]);

  useEffect(() => {
    if (!draft.visitId) return;
    if (visitOptions.some((option) => option.value === draft.visitId)) {
      return;
    }
    setDraft((prev) => ({ ...prev, visitId: '' }));
  }, [draft.visitId, visitOptions]);

  const clearDraft = () => {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    setDraft(EMPTY_DRAFT);
    setAttachmentFiles([]);
    setRequesterSearch('');
  };

  const addAttachmentFiles = (files: FileList | File[]) => {
    const next = Array.from(files);
    if (!next.length) return;
    setAttachmentFiles((prev) => [...prev, ...next]);
  };

  const { isDragOver, dropHandlers } = useSupportTicketFileDrop({
    onFiles: (files) => {
      addAttachmentFiles(files);
    }
  });

  const removeAttachment = (index: number) => {
    setAttachmentFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleClose = () => {
    onClose();
  };

  const handleDiscard = () => {
    clearDraft();
    onClose();
  };

  const handleSubmit = async () => {
    if (
      !draft.subject.trim() ||
      !draft.description.trim() ||
      !draft.issueCategory
    ) {
      showCustomToast(t('create.validationRequired'), 'ERROR');
      return;
    }

    try {
      let ticketId = createdTicketId ?? undefined;
      if (!ticketId) {
        const result = await createMutation.mutateAsync({
          subject: draft.subject.trim(),
          description: draft.description.trim(),
          issueCategory: draft.issueCategory,
          priority: draft.priority,
          ...(draft.requesterUserId
            ? { requesterUserId: draft.requesterUserId }
            : {}),
          ...(draft.dspUserId ? { dspUserId: draft.dspUserId } : {}),
          ...(draft.patientId ? { patientId: draft.patientId } : {}),
          ...(draft.visitId ? { visitId: draft.visitId } : {})
        });
        ticketId =
          typeof result === 'object' &&
          result !== null &&
          'data' in result &&
          typeof (result as { data?: { id?: string } }).data?.id === 'string'
            ? (result as { data: { id: string } }).data.id
            : typeof result === 'object' &&
                result !== null &&
                'id' in result &&
                typeof (result as { id?: string }).id === 'string'
              ? (result as { id: string }).id
              : undefined;
        if (ticketId) {
          setCreatedTicketId(ticketId);
        }
      }

      if (ticketId && attachmentFiles.length > 0) {
        await uploadAttachmentsMutation.mutateAsync({
          id: ticketId,
          files: attachmentFiles
        });
        setAttachmentFiles([]);
      }

      if (!ticketId) {
        showCustomToast(t('create.error'), 'ERROR');
        return;
      }

      clearDraft();
      showCustomToast(t('create.success'), 'SUCCESS');
      onClose();
      onCreated?.(ticketId);
    } catch {
      showCustomToast(t('create.error'), 'ERROR');
    }
  };

  const footer = (
    <div className="flex w-full items-center justify-between gap-3">
      <Button
        variant="none"
        onClick={handleDiscard}
        className="cursor-pointer rounded-lg px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:text-destructive"
      >
        {t('create.discard')}
      </Button>
      <div className="flex gap-3">
        <Button
          variant="outline"
          onClick={handleClose}
          className={supportTicketOutlineButtonClass}
        >
          {t('common:buttons.cancel')}
        </Button>
        <Button
          variant="filled"
          title={t('create.submit')}
          onClick={() => void handleSubmit()}
          icon={
            <Icon
              name="check"
              strokeWidth="2"
              className="icon-wrapper h-4 w-4 text-white"
            />
          }
          isIconFirst
          isLoading={
            createMutation.isPending || uploadAttachmentsMutation.isPending
          }
          isDisabled={
            createMutation.isPending || uploadAttachmentsMutation.isPending
          }
          className="cursor-pointer rounded-xl"
        />
      </div>
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={t('create.title')}
      footer={footer}
      width="custom"
      className="w-[600px] max-w-full"
    >
      <div className="flex min-w-0 flex-col gap-4">
        <InputField
          type="text"
          label={t('create.subject')}
          value={draft.subject}
          onChange={(event) =>
            setDraft((prev) => ({ ...prev, subject: event.target.value }))
          }
          placeholder={t('create.subjectPlaceholder')}
        />

        <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
          <Select
            label={t('create.category')}
            name="issueCategory"
            value={
              categoryOptions.find(
                (opt) => opt.value === draft.issueCategory
              ) ?? null
            }
            onChange={(option) => {
              const selected = Array.isArray(option) ? option[0] : option;
              setDraft((prev) => ({
                ...prev,
                issueCategory: (selected?.value as SupportTicketCategory) ?? ''
              }));
            }}
            options={categoryOptions}
            placeholder={t('create.categoryPlaceholder')}
            portalRootId
          />
          <Select
            label={t('create.priority')}
            name="priority"
            value={
              priorityOptions.find((opt) => opt.value === draft.priority) ??
              null
            }
            onChange={(option) => {
              const selected = Array.isArray(option) ? option[0] : option;
              setDraft((prev) => ({
                ...prev,
                priority: (selected?.value as SupportTicketPriority) ?? 'MEDIUM'
              }));
            }}
            options={priorityOptions}
            portalRootId
          />
        </div>

        <div>
          <label
            className={`mb-2 block text-sm font-medium ${supportTicketText}`}
          >
            {t('create.description')}
          </label>
          <textarea
            value={draft.description}
            onChange={(event) =>
              setDraft((prev) => ({
                ...prev,
                description: event.target.value
              }))
            }
            onPaste={(event) => {
              dropHandlers.onPaste(event);
            }}
            rows={6}
            placeholder={t('create.descriptionPlaceholder')}
            className={supportTicketTextareaClass}
          />
        </div>

        <div className="min-w-0 space-y-3 rounded-xl border border-border p-3 dark:border-border/80">
          <p className={supportTicketSectionLabel}>
            {t('create.relatedRecords')}
          </p>
          <p className={`text-xs ${supportTicketTextMuted}`}>
            {t('create.relatedRecordsHint')}
          </p>

          <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
            <Select
              label={t('create.requester')}
              name="requesterUserId"
              value={
                requesterOptions.find(
                  (opt) => opt.value === draft.requesterUserId
                ) ?? null
              }
              onChange={(option) => {
                const selected = Array.isArray(option) ? option[0] : option;
                setDraft((prev) => ({
                  ...prev,
                  requesterUserId: selected?.value ?? ''
                }));
              }}
              onInputChange={(value, meta) => {
                if (meta.action === 'input-change') {
                  setRequesterSearch(value);
                }
              }}
              options={requesterOptions}
              placeholder={t('create.requesterPlaceholder')}
              isSearchable
              isClearable
              isLoading={isLoadingRequesters}
              parentClassName="min-w-0"
              portalRootId
            />
            <Select
              label={t('create.dsp')}
              name="dspUserId"
              value={
                dspOptions.find((opt) => opt.value === draft.dspUserId) ?? null
              }
              onChange={(option) => {
                const selected = Array.isArray(option) ? option[0] : option;
                setDraft((prev) => ({
                  ...prev,
                  dspUserId: selected?.value ?? '',
                  patientId: '',
                  visitId: ''
                }));
              }}
              options={dspOptions}
              placeholder={t('create.dspPlaceholder')}
              isSearchable
              isClearable
              isLoading={isLoadingDsps}
              parentClassName="min-w-0"
              portalRootId
            />
            <Select
              label={t('create.client')}
              name="patientId"
              value={
                patientOptions.find((opt) => opt.value === draft.patientId) ??
                null
              }
              onChange={(option) => {
                const selected = Array.isArray(option) ? option[0] : option;
                setDraft((prev) => ({
                  ...prev,
                  patientId: selected?.value ?? '',
                  visitId: ''
                }));
              }}
              options={patientOptions}
              placeholder={t('create.clientPlaceholder')}
              isSearchable
              isClearable
              isLoading={isLoadingPatients}
              parentClassName="min-w-0"
              portalRootId
            />
            <Select
              label={t('create.visit')}
              name="visitId"
              value={
                visitOptions.find((opt) => opt.value === draft.visitId) ?? null
              }
              onChange={(option) => {
                const selected = Array.isArray(option) ? option[0] : option;
                setDraft((prev) => ({
                  ...prev,
                  visitId: selected?.value ?? ''
                }));
              }}
              options={visitOptions}
              placeholder={
                shouldLoadVisits
                  ? t('create.visitPlaceholder')
                  : t('create.visitRequiresRelated')
              }
              isSearchable
              isClearable
              isDisabled={!shouldLoadVisits}
              isLoading={isLoadingVisits}
              parentClassName="min-w-0"
              portalRootId
            />
          </div>
        </div>

        <div>
          <label
            className={`mb-2 block text-sm font-medium ${supportTicketText}`}
          >
            {t('create.attachments')}
          </label>
          <div
            role="button"
            tabIndex={0}
            className={supportTicketDropZoneClass(isDragOver)}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            {...dropHandlers}
          >
            <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-dsp-cta/10 text-dsp-cta dark:bg-dsp-link/12 dark:text-dsp-link">
              <Icon
                name="upload"
                className="icon-wrapper h-6 w-6 text-current"
              />
            </span>
            <p className={supportTicketText}>
              {t('create.dragDrop')}{' '}
              <span className={supportTicketLink}>
                {t('create.chooseFile')}
              </span>
            </p>
            <p className={`mt-1 text-xs ${supportTicketTextMuted}`}>
              {t('create.acceptedFormats')}
            </p>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(event) => {
                if (event.target.files) {
                  addAttachmentFiles(event.target.files);
                  event.target.value = '';
                }
              }}
            />
          </div>
          {attachmentFiles.length > 0 && (
            <ul className="mt-3 space-y-2">
              {attachmentFiles.map((file, index) => (
                <li
                  key={`${file.name}-${index}`}
                  className={supportTicketAttachmentRowClass}
                >
                  <span
                    className={`flex min-w-0 items-center gap-2.5 ${supportTicketText}`}
                  >
                    <span className={supportTicketAttachmentTileClass}>
                      <Icon
                        name="paperclip"
                        className="icon-wrapper h-3.5 w-3.5 text-current"
                      />
                    </span>
                    <span className="truncate">{file.name}</span>
                  </span>
                  <Button
                    type="button"
                    variant="none"
                    className={supportTicketIconButtonClass}
                    onClick={() => removeAttachment(index)}
                    tooltip={t('create.removeAttachment')}
                    icon={
                      <Icon
                        name="x"
                        className="icon-wrapper h-4 w-4 text-current"
                      />
                    }
                  >
                    <span className="sr-only">
                      {t('create.removeAttachment')}
                    </span>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <p className={`text-xs ${supportTicketTextMuted}`}>
          {t('create.draftHint')}
        </p>
      </div>
    </Modal>
  );
};

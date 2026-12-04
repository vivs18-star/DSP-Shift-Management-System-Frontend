import { useMemo, useRef, useState } from 'react';

import {
  useGetCareCoordinatorList,
  useUploadCareCoordinatorFiles
} from '@api/careCoordinator';
import { useUploadAdminFile } from '@api/files';
import { useGetPatientList } from '@api/patient';
import { USER_ROLE, UserDTO } from '@api/types/user.dto';
import { useGetUserList } from '@api/user';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import Select, { OptionTypeGlobal } from '@lib/Common/Select';
import TextArea from '@lib/Common/Textarea';
import {
  FILE_MAGIC_PROFILE,
  validateFileMagicBytes
} from '@lib/fileValidation';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { combineName, formatFileSize, showToast } from '@/helper';

import { FILE_DOCUMENT_TYPE_OPTIONS } from './constants';

import type { PaginatedData } from '@api/types';
import type { CareCoordinatorDTO } from '@api/types/careCoordinator.dto';
import type { IPatient } from '@api/types/patient.dto';
import type { FieldValues } from 'react-hook-form';
import type { GroupBase } from 'react-select';

type UploadFileModalProps = {
  isOpen: boolean;
  onClose: () => void;
};

const MAX_FILE_BYTES = 50 * 1024 * 1024;
const INPUT_ACCEPT =
  '.pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.gif,.webp,.zip,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,image/jpeg,image/png,image/gif,image/webp,application/zip';

function appendSharedMetadata(
  formData: FormData,
  documentType: string,
  description: string,
  tagsRaw: string
) {
  formData.append('documentType', documentType);
  const d = description.trim();
  if (d) formData.append('description', d);
  const tags = tagsRaw
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
  if (tags.length) formData.append('tags', tags.join(','));
}

const UploadFileModal = ({ isOpen, onClose }: UploadFileModalProps) => {
  const { t } = useTranslation(['files', 'common']);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [documentType, setDocumentType] = useState<OptionTypeGlobal | null>(
    null
  );
  const [relatedType, setRelatedType] = useState<OptionTypeGlobal | null>(null);
  const [relatedRecord, setRelatedRecord] = useState<OptionTypeGlobal | null>(
    null
  );
  const [systemRecordName, setSystemRecordName] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const { data: patientsData } = useGetPatientList({
    limit: 500,
    page: 1,
    optionsOnly: true
  });

  const { data: dspData } = useGetUserList<UserDTO>({
    userType: USER_ROLE.DSP,
    limit: 500,
    page: 1
  });

  const { data: ccResponse, isLoading: isCcListLoading } =
    useGetCareCoordinatorList<CareCoordinatorDTO>({
      page: 1,
      limit: 500
    });

  const relatedTypeOptions = useMemo<OptionTypeGlobal[]>(
    () => [
      { label: t('relatedTypes.client'), value: 'PATIENT' },
      { label: t('relatedTypes.dsp'), value: 'DSP' },
      { label: t('relatedTypes.careCoordinator'), value: 'CARE_COORDINATOR' },
      { label: t('relatedTypes.system'), value: 'SYSTEM' }
    ],
    [t]
  );

  const documentTypeOptions = useMemo<OptionTypeGlobal[]>(
    () =>
      FILE_DOCUMENT_TYPE_OPTIONS.map((o) => ({
        label: t(o.labelKey),
        value: o.value
      })),
    [t]
  );

  const patientOptions = useMemo(() => {
    const list = (patientsData as unknown as IPatient[] | undefined) ?? [];
    return list
      .filter((p) => p.id)
      .map((p) => ({
        label: combineName({ names: [p.firstName, p.lastName] }),
        value: p.id as string
      }));
  }, [patientsData]);

  const dspOptions = useMemo(() => {
    const r = (dspData as PaginatedData<UserDTO> | undefined)?.rows ?? [];
    return r
      .filter((u) => u.id)
      .map((u) => ({
        label: combineName({ names: [u.firstName, u.lastName] }),
        value: u.id as string
      }));
  }, [dspData]);

  const coordinatorOptions = useMemo(() => {
    const rows =
      (ccResponse as PaginatedData<CareCoordinatorDTO> | undefined)?.rows ?? [];
    return rows
      .filter((c) => c.id)
      .map((c) => ({
        label: combineName({ names: [c.firstName, c.lastName] }),
        value: c.id as string
      }));
  }, [ccResponse]);

  const relatedRecordOptions = useMemo(() => {
    switch (relatedType?.value) {
      case 'PATIENT':
        return patientOptions;
      case 'DSP':
        return dspOptions;
      case 'CARE_COORDINATOR':
        return coordinatorOptions;
      default:
        return [];
    }
  }, [relatedType?.value, patientOptions, dspOptions, coordinatorOptions]);

  const { mutateAsync: uploadCcFiles, isPending: isCcUploading } =
    useUploadCareCoordinatorFiles();
  const { mutateAsync: uploadAdminFile, isPending: isAdminUploading } =
    useUploadAdminFile();

  const isUploading = isCcUploading || isAdminUploading;

  const reset = () => {
    setSelectedFile(null);
    setDocumentType(null);
    setRelatedType(null);
    setRelatedRecord(null);
    setSystemRecordName('');
    setDescription('');
    setTags('');
    setIsDragging(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const applyPickedFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      showToast(t('uploadModal.errors.fileTooLarge'), 'ERROR');
      return;
    }
    const result = await validateFileMagicBytes(
      file,
      FILE_MAGIC_PROFILE.documentsAndImages
    );
    if (!result.ok) {
      showToast(result.message, 'ERROR');
      return;
    }
    setSelectedFile(file);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    void applyPickedFile(f);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const f = e.dataTransfer.files?.[0];
    void applyPickedFile(f);
  };

  const relatedRecordLabel = () => {
    switch (relatedType?.value) {
      case 'PATIENT':
        return t('uploadModal.selectClient');
      case 'DSP':
        return t('uploadModal.selectDsp');
      case 'CARE_COORDINATOR':
        return t('uploadModal.selectCareCoordinator');
      default:
        return t('uploadModal.selectRecord');
    }
  };

  const relatedRecordPlaceholder = () => {
    switch (relatedType?.value) {
      case 'PATIENT':
        return t('uploadModal.selectClientPlaceholder');
      case 'DSP':
        return t('uploadModal.selectDspPlaceholder');
      case 'CARE_COORDINATOR':
        return t('uploadModal.selectCareCoordinatorPlaceholder');
      default:
        return t('uploadModal.selectRecordPlaceholder');
    }
  };

  const canSubmit =
    Boolean(selectedFile) &&
    Boolean(documentType?.value) &&
    Boolean(relatedType?.value) &&
    (relatedType?.value === 'SYSTEM'
      ? systemRecordName.trim().length > 0
      : Boolean(relatedRecord?.value)) &&
    !isUploading;

  const handleSubmit = async () => {
    if (!selectedFile || !documentType?.value || !relatedType?.value) {
      showToast(t('uploadModal.errors.fillRequired'), 'ERROR');
      return;
    }

    if (relatedType.value === 'SYSTEM' && !systemRecordName.trim()) {
      showToast(t('uploadModal.errors.systemRecordName'), 'ERROR');
      return;
    }

    if (relatedType.value !== 'SYSTEM' && !relatedRecord?.value) {
      showToast(t('uploadModal.errors.selectRelatedRecord'), 'ERROR');
      return;
    }

    try {
      /** Non-file fields first so multer `destination` can read `relatedEntityType` / `relatedEntityId`. */
      const relatedRecordId = relatedRecord?.value;
      if (relatedType.value === 'CARE_COORDINATOR') {
        if (!relatedRecordId) {
          showToast(t('uploadModal.errors.selectRelatedRecord'), 'ERROR');
          return;
        }
        const formData = new FormData();
        appendSharedMetadata(formData, documentType.value, description, tags);
        formData.append('files', selectedFile);
        await uploadCcFiles({ id: relatedRecordId, formData });
      } else if (relatedType.value === 'SYSTEM') {
        const formData = new FormData();
        formData.append('relatedEntityType', 'SYSTEM');
        formData.append('systemRecordName', systemRecordName.trim());
        appendSharedMetadata(formData, documentType.value, description, tags);
        formData.append('files', selectedFile);
        await uploadAdminFile(formData);
      } else {
        if (!relatedRecordId) {
          showToast(t('uploadModal.errors.selectRelatedRecord'), 'ERROR');
          return;
        }
        const formData = new FormData();
        formData.append('relatedEntityType', relatedType.value);
        formData.append('relatedEntityId', relatedRecordId);
        appendSharedMetadata(formData, documentType.value, description, tags);
        formData.append('files', selectedFile);
        await uploadAdminFile(formData);
      }
      handleClose();
    } catch {
      /* toasts from mutation */
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={isUploading ? () => undefined : handleClose}
      width="md"
      id="upload-file-modal"
      title={
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-teal-100">
            <Icon name="upload" className="icon-wrapper size-5 text-teal-800" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold leading-6 text-foreground sm:text-lg">
              {t('uploadModal.title')}
            </h3>
            <p className="truncate text-xs font-normal text-muted-foreground">
              {t('uploadModal.subtitle')}
            </p>
          </div>
        </div>
      }
      parentTitleInnerClassName="!py-3 md:!py-4"
      modalBodyRGClassName="max-h-[min(72dvh,700px)] overflow-y-auto !p-5 md:!p-6"
      footer={
        <div className="flex w-full flex-wrap items-center justify-end gap-3">
          <Button
            variant="outline"
            title={t('common:buttons.cancel')}
            onClick={handleClose}
            isDisabled={isUploading}
            className="cursor-pointer rounded-xl"
          />
          <Button
            variant="filled"
            title={t('uploadFile')}
            icon={
              <Icon name="upload" className="icon-wrapper size-4 text-white" />
            }
            isIconFirst
            onClick={() => void handleSubmit()}
            isLoading={isUploading}
            isDisabled={!canSubmit}
            className="cursor-pointer rounded-xl"
          />
        </div>
      }
    >
      <div className="space-y-5">
        <div>
          <span className="text-muted-foreground text-sm font-medium mb-2 block leading-5">
            {t('uploadModal.fileLabel')}
            <span className="text-red-500 ml-1">*</span>
          </span>
          <div
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onClick={() => fileInputRef.current?.click()}
            onDrop={handleDrop}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            className={clsx(
              'border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors',
              isDragging && 'border-teal-700 bg-teal-50/80',
              !isDragging &&
                selectedFile &&
                'border-green-600/60 bg-green-50 dark:bg-green-900/40',
              !isDragging &&
                !selectedFile &&
                'border-teal-700/50 hover:border-teal-700 hover:bg-muted/80'
            )}
          >
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept={INPUT_ACCEPT}
              onChange={handleFileInputChange}
            />
            {selectedFile ? (
              <div className="flex items-center justify-center gap-3">
                <Icon
                  name="doc"
                  className="icon-wrapper size-8 text-teal-800 shrink-0"
                />
                <div className="text-left min-w-0">
                  <div className="font-medium text-muted-foreground truncate">
                    {selectedFile.name}
                  </div>
                  <div className="text-sm text-Gray-400">
                    {formatFileSize(selectedFile.size)}
                  </div>
                </div>
              </div>
            ) : (
              <>
                <Icon
                  name="upload"
                  className="icon-wrapper size-10 text-Gray-400 mx-auto mb-3 opacity-80"
                />
                <p className="text-sm text-muted-foreground mb-1">
                  <span className="text-teal-900 font-semibold">
                    {t('uploadModal.clickToUpload')}
                  </span>{' '}
                  {t('uploadModal.orDragDrop')}
                </p>
                <p className="text-xs text-Gray-400">
                  {t('uploadModal.fileTypesHint')}
                </p>
              </>
            )}
          </div>
        </div>

        <Select<
          FieldValues,
          OptionTypeGlobal,
          false,
          GroupBase<OptionTypeGlobal>
        >
          label={t('uploadModal.documentType')}
          isRequired
          options={documentTypeOptions}
          value={documentType}
          onChange={(val) => setDocumentType((val as OptionTypeGlobal) ?? null)}
          placeholder={t('uploadModal.selectDocumentType')}
          parentClassName="w-full"
          portalRootId="upload-file-modal"
        />

        <Select<
          FieldValues,
          OptionTypeGlobal,
          false,
          GroupBase<OptionTypeGlobal>
        >
          label={t('uploadModal.relatedTo')}
          isRequired
          options={relatedTypeOptions}
          value={relatedType}
          onChange={(val) => {
            setRelatedType((val as OptionTypeGlobal) ?? null);
            setRelatedRecord(null);
            setSystemRecordName('');
          }}
          placeholder={t('uploadModal.selectRecordType')}
          parentClassName="w-full"
          portalRootId="upload-file-modal"
        />

        {relatedType?.value && relatedType.value !== 'SYSTEM' && (
          <Select<
            FieldValues,
            OptionTypeGlobal,
            false,
            GroupBase<OptionTypeGlobal>
          >
            label={relatedRecordLabel()}
            isRequired
            options={relatedRecordOptions}
            value={relatedRecord}
            onChange={(val) =>
              setRelatedRecord((val as OptionTypeGlobal) ?? null)
            }
            placeholder={relatedRecordPlaceholder()}
            parentClassName="w-full"
            portalRootId="upload-file-modal"
            isLoading={
              relatedType.value === 'CARE_COORDINATOR' && isCcListLoading
            }
          />
        )}

        {relatedType?.value === 'SYSTEM' && (
          <InputField
            label={t('uploadModal.systemRecordName')}
            isRequired
            type="text"
            value={systemRecordName}
            onChange={(e) => setSystemRecordName(e.target.value)}
            placeholder={t('uploadModal.systemRecordPlaceholder')}
            parentClassName="w-full"
          />
        )}

        <TextArea
          label={t('uploadModal.description')}
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={t('uploadModal.descriptionPlaceholder')}
          parentClassName="w-full"
          className="resize-y text-sm sm:text-base"
        />

        <InputField
          label={t('uploadModal.tags')}
          type="text"
          value={tags}
          onChange={(e) => setTags(e.target.value)}
          placeholder={t('uploadModal.tagsPlaceholder')}
          parentClassName="w-full"
          info={t('uploadModal.tagsInfo')}
        />

        <div className="rounded-xl border border-blue-200 dark:border-blue-700 bg-blue-50 dark:bg-blue-900/40 p-4">
          <p className="text-xs text-blue-900 dark:text-blue-100 leading-relaxed">
            <strong>{t('uploadModal.note')}</strong>{' '}
            {t('uploadModal.versionNote')}
          </p>
        </div>
      </div>
    </Modal>
  );
};

export default UploadFileModal;

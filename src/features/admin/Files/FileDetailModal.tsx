import { useEffect, useRef, useState } from 'react';

import {
  useDeleteFile,
  useFileVersions,
  usePatchFileTags,
  useUploadFileVersion,
  downloadFile
} from '@api/files';
import { filesRepository } from '@api/repositories/files';
import { ROUTES } from '@constant/routesPath';
import Button from '@lib/Common/Button';
import DeleteModal from '@lib/Common/DeleteModal';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import SectionLoader from '@lib/Common/Loader/Spinner';
import Modal from '@lib/Common/Modal';
import {
  FILE_MAGIC_PROFILE,
  validateFileMagicBytes
} from '@lib/fileValidation';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { formatFileSize, showToast } from '@/helper';
import { formatDateTime12Hour } from '@/helper/dateUtils';

import { documentTypeBadgeProps, recordTypeBadgeProps } from './fileBadges';

import type { FileListRowDTO } from '@api/types/file.dto';

const MAX_VERSION_UPLOAD_BYTES = 50 * 1024 * 1024;

type FileDetailModalProps = {
  file: FileListRowDTO | null;
  isOpen: boolean;
  onClose: () => void;
  canDelete: boolean;
  canCreate?: boolean;
  canEdit?: boolean;
  onFileTagsUpdated?: (tags: string[]) => void;
};

function getFilenameExtension(filename: string): string {
  const i = filename.lastIndexOf('.');
  if (i <= 0 || i >= filename.length - 1) return '';
  return filename.slice(i + 1).toUpperCase();
}

function fileTypeLabel(mime: string | null, filename: string): string {
  const ext = getFilenameExtension(filename);
  if (ext) return ext;
  if (!mime) return '—';
  const short: Record<string, string> = {
    'application/pdf': 'PDF',
    'image/jpeg': 'JPEG',
    'image/png': 'PNG',
    'image/gif': 'GIF',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'XLSX',
    'application/vnd.ms-excel': 'XLS'
  };
  return short[mime] || mime.split('/').pop()?.toUpperCase() || '—';
}

function getViewRecordPath(file: FileListRowDTO): string | null {
  if (!file.relatedEntityId?.trim()) return null;
  switch (file.relatedEntityType) {
    case 'PATIENT':
      return ROUTES.ADMIN_CLIENT_MANAGEMENT.path;
    case 'DSP':
      return ROUTES.ADMIN_CAREGIVER_MANAGEMENT.path ?? null;
    case 'CARE_COORDINATOR':
      return ROUTES.ADMIN_CARE_COORDINATORS.path;
    default:
      return null;
  }
}

const FileDetailModal = ({
  file,
  isOpen,
  onClose,
  canDelete,
  canCreate = false,
  canEdit = false,
  onFileTagsUpdated
}: FileDetailModalProps) => {
  const { t } = useTranslation(['files', 'common']);
  const navigate = useNavigate();
  const versionInputRef = useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState<'details' | 'versions'>('details');
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [tagsEdit, setTagsEdit] = useState('');
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadingVersionId, setDownloadingVersionId] = useState<
    string | null
  >(null);
  const { mutateAsync: deleteFile, isPending: isDeleting } = useDeleteFile();
  const { data: versions = [], isFetching: isVersionsLoading } =
    useFileVersions(file?.id ?? null, Boolean(isOpen && file));
  const { mutateAsync: patchTags, isPending: isSavingTags } =
    usePatchFileTags();
  const { mutateAsync: uploadVersion, isPending: isVersionUploading } =
    useUploadFileVersion();

  useEffect(() => {
    if (isOpen && file) setActiveTab('details');
  }, [isOpen, file?.id]);

  useEffect(() => {
    if (!isOpen) setIsDeleteConfirmOpen(false);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !file) {
      setIsDownloading(false);
      setDownloadingVersionId(null);
    }
  }, [isOpen, file?.id]);

  useEffect(() => {
    if (!file) return;
    setTagsEdit(file.tags?.length ? file.tags.join(', ') : '');
  }, [file?.id, file?.tags]);

  const previewObjectUrlRef = useRef<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState(false);

  useEffect(() => {
    const id = file?.id ?? null;
    const mime = file?.mimeType ?? null;
    const shouldFetch =
      Boolean(isOpen && id) &&
      (mime?.startsWith('image/') || mime === 'application/pdf');

    const revoke = () => {
      if (previewObjectUrlRef.current) {
        URL.revokeObjectURL(previewObjectUrlRef.current);
        previewObjectUrlRef.current = null;
      }
    };

    if (!shouldFetch) {
      revoke();
      setPreviewUrl(null);
      setPreviewLoading(false);
      setPreviewError(false);
      return;
    }

    let cancelled = false;
    setPreviewLoading(true);
    setPreviewError(false);
    revoke();
    setPreviewUrl(null);

    filesRepository
      .downloadToBlob(id!)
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
      revoke();
    };
  }, [isOpen, file?.id, file?.mimeType]);

  if (!file) return null;

  const docTypeLabel = file.documentType?.trim() || t('columns.other');
  const extensionDisplay = getFilenameExtension(file.originalFilename);
  const typeLabel = fileTypeLabel(file.mimeType, file.originalFilename);
  const versionDisplay = file.versionLabel?.trim() || '—';
  const viewRecordPath = getViewRecordPath(file);

  const isAnyDownloadBusy = isDownloading || downloadingVersionId !== null;
  const isModalActionBusy = isDeleting || isAnyDownloadBusy;

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      await downloadFile(file.id, file.originalFilename);
    } catch {
      showToast(t('detailModal.errors.downloadFailed'), 'ERROR');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleConfirmDelete = async () => {
    try {
      await deleteFile(file.id);
      setIsDeleteConfirmOpen(false);
      onClose();
    } catch {
      /* toast from mutation */
    }
  };

  const handleViewRecord = () => {
    if (!viewRecordPath) return;
    onClose();
    navigate(viewRecordPath);
  };

  const formatDt = (iso: string) => formatDateTime12Hour(iso);

  const isImageMime = file.mimeType?.startsWith('image/') ?? false;
  const isPdfMime = file.mimeType === 'application/pdf';
  const shouldShowInlinePreview = isImageMime || isPdfMime;

  const versionCountLabel = isVersionsLoading ? '…' : String(versions.length);

  const handleSaveTags = async () => {
    const tags = tagsEdit
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    try {
      await patchTags({ fileId: file.id, tags });
      onFileTagsUpdated?.(tags);
    } catch {
      /* toast from mutation */
    }
  };

  const handleVersionFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > MAX_VERSION_UPLOAD_BYTES) {
      showToast(t('detailModal.errors.fileTooLarge'), 'ERROR');
      return;
    }
    const result = await validateFileMagicBytes(
      f,
      FILE_MAGIC_PROFILE.documentsAndImages
    );
    if (!result.ok) {
      showToast(result.message, 'ERROR');
      return;
    }
    const fd = new FormData();
    fd.append('files', f);
    try {
      await uploadVersion({ fileId: file.id, formData: fd });
      onClose();
    } catch {
      /* toast from mutation */
    }
  };

  const handleDownloadVersion = async (versionId: string, filename: string) => {
    setDownloadingVersionId(versionId);
    try {
      await downloadFile(versionId, filename);
    } catch {
      showToast(t('detailModal.errors.downloadFailed'), 'ERROR');
    } finally {
      setDownloadingVersionId(null);
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        hideCloseButton
        width="lg"
        id="file-detail-modal"
        contentClassName="p-0 flex flex-col min-h-0 flex-1 overflow-hidden !overflow-hidden"
        footerClassName="bg-muted/50 px-6"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-3 w-full">
            <div>
              {canDelete && (
                <Button
                  variant="none"
                  title={t('detailModal.deleteFile')}
                  icon={
                    <Icon
                      name="delete"
                      className="icon-wrapper w-4 h-4 text-red"
                    />
                  }
                  isIconFirst
                  onClick={() => setIsDeleteConfirmOpen(true)}
                  isDisabled={isModalActionBusy}
                  className="text-red! font-medium bg-transparent hover:bg-red-500/10 rounded-md px-3 py-2"
                />
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="none"
                title={t('common:buttons.close')}
                onClick={onClose}
                isDisabled={isModalActionBusy}
                className="text-muted-foreground font-medium hover:bg-muted rounded-md px-4 py-2"
              />
              <Button
                variant="filled"
                title={t('detailModal.download')}
                icon={
                  <Icon
                    name="doc"
                    className="icon-wrapper w-4 h-4 text-white"
                  />
                }
                isIconFirst
                onClick={() => void handleDownload()}
                isLoading={isDownloading}
                isDisabled={isModalActionBusy}
                className="rounded-md bg-foreground! border-foreground! hover:bg-foreground/90! text-background! px-4 py-2"
              />
            </div>
          </div>
        }
      >
        <div className="flex flex-col min-h-0 flex-1 max-h-[min(90vh,calc(100dvh-40px))]">
          {/* Figma-style header */}
          <div className="shrink-0 border-b border-border bg-muted/80 px-6 py-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <div className="w-12 h-12 bg-teal-100 rounded-lg flex items-center justify-center shrink-0">
                  <Icon
                    name={isImageMime ? 'gallery' : 'doc'}
                    className="icon-wrapper w-6 h-6 text-teal-800"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg font-semibold text-muted-foreground leading-snug wrap-break-word">
                    {file.originalFilename}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <span className={documentTypeBadgeProps(file.documentType)}>
                      {docTypeLabel}
                    </span>
                    <span className="text-xs text-Gray-400">
                      {formatFileSize(file.byteSize)}
                      {extensionDisplay ? ` • ${extensionDisplay}` : ''}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={onClose}
                disabled={isModalActionBusy}
                className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Icon name="x" className="icon-wrapper size-4" />
              </button>
            </div>
          </div>

          {/* Tabs */}
          <div className="shrink-0 border-b border-border px-6">
            <div className="flex gap-8">
              <Button
                variant="none"
                onClick={() => setActiveTab('details')}
                className={clsx(
                  'py-3! text-sm! font-medium border-b-2 -mb-px transition-colors',
                  activeTab === 'details'
                    ? 'border-teal-900 text-teal-900'
                    : 'border-transparent text-Gray-400 hover:text-muted-foreground'
                )}
              >
                {t('detailModal.fileDetails')}
              </Button>
              <Button
                variant="none"
                onClick={() => setActiveTab('versions')}
                className={clsx(
                  'py-3! text-sm! font-medium border-b-2 -mb-px transition-colors inline-flex items-center gap-1.5!',
                  activeTab === 'versions'
                    ? 'border-teal-900 text-teal-900'
                    : 'border-transparent text-Gray-400 hover:text-muted-foreground'
                )}
              >
                <Icon name="timer" className="icon-wrapper w-4 h-4" />
                {t('detailModal.versionHistory')} ({versionCountLabel})
              </Button>
            </div>
          </div>

          {/* Scrollable body */}
          <div className="flex-1 min-h-0 overflow-y-auto px-6 py-6">
            {activeTab === 'details' && (
              <div className="space-y-8">
                <section>
                  <h3 className="text-sm font-semibold text-muted-foreground mb-4">
                    {t('detailModal.fileInformation')}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
                    <div>
                      <div className="text-xs font-medium text-Gray-400 mb-1">
                        {t('detailModal.fileName')}
                      </div>
                      <div className="text-sm text-muted-foreground break-all">
                        {file.originalFilename}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-medium text-Gray-400 mb-1">
                        {t('detailModal.currentVersion')}
                      </div>
                      <div className="text-sm font-mono text-muted-foreground">
                        {versionDisplay}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-medium text-Gray-400 mb-1">
                        {t('detailModal.fileSize')}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {formatFileSize(file.byteSize)}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-medium text-Gray-400 mb-1">
                        {t('detailModal.fileType')}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {typeLabel}
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <div className="text-xs font-medium text-Gray-400 mb-1">
                        {t('detailModal.documentType')}
                      </div>
                      <span
                        className={documentTypeBadgeProps(file.documentType)}
                      >
                        {docTypeLabel}
                      </span>
                    </div>
                  </div>
                </section>

                <section>
                  <h3 className="text-sm font-semibold text-muted-foreground mb-4">
                    {t('detailModal.relatedRecord')}
                  </h3>
                  <div className="bg-muted border border-border rounded-lg p-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold text-muted-foreground">
                          {file.relatedDisplayName}
                        </div>
                        <span
                          className={recordTypeBadgeProps(
                            file.relatedRoleLabel
                          )}
                        >
                          {file.relatedRoleLabel}
                        </span>
                      </div>
                      <Button
                        variant="none"
                        title={t('detailModal.viewRecord')}
                        icon={
                          <Icon
                            name="nextarrow"
                            className="icon-wrapper w-4 h-4 text-teal-900"
                          />
                        }
                        onClick={handleViewRecord}
                        isDisabled={!viewRecordPath || isModalActionBusy}
                        titleClassName="text-teal-900 font-medium"
                        className="hover:bg-teal-50 rounded-md px-3 py-1.5 shrink-0 self-start sm:self-center"
                      />
                    </div>
                  </div>
                </section>

                <section>
                  <h3 className="text-sm font-semibold text-muted-foreground mb-4">
                    {t('detailModal.uploadInformation')}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <div className="text-xs font-medium text-Gray-400 mb-1 flex items-center gap-1">
                        <Icon
                          name="users"
                          className="icon-wrapper w-3.5 h-3.5"
                        />
                        {t('detailModal.uploadedBy')}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {file.uploadedByName || '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-medium text-Gray-400 mb-1 flex items-center gap-1">
                        <Icon
                          name="calendar"
                          className="icon-wrapper w-3.5 h-3.5"
                        />
                        {t('detailModal.uploadDate')}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {formatDt(file.createdAt)}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-medium text-Gray-400 mb-1 flex items-center gap-1">
                        <Icon
                          name="calendar"
                          className="icon-wrapper w-3.5 h-3.5"
                        />
                        {t('detailModal.lastModified')}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {formatDt(file.updatedAt)}
                      </div>
                    </div>
                  </div>
                </section>

                <section>
                  <h3 className="text-sm font-semibold text-muted-foreground mb-4">
                    {t('detailModal.preview')}
                  </h3>
                  <div
                    className={clsx(
                      'relative bg-muted border-2 border-dashed border-border rounded-lg overflow-hidden',
                      !shouldShowInlinePreview ||
                        previewLoading ||
                        previewError ||
                        !previewUrl
                        ? 'py-12 px-6 text-center'
                        : 'p-3 sm:p-4'
                    )}
                  >
                    {!shouldShowInlinePreview && (
                      <>
                        <Icon
                          name="doc"
                          className="icon-wrapper w-16 h-16 text-Gray-400 mx-auto mb-3 opacity-60"
                        />
                        <p className="text-sm text-Gray-400 mb-1">
                          {t('detailModal.previewNotAvailable')}
                        </p>
                        <p className="text-xs text-Gray-400">
                          {t('detailModal.downloadToView')}
                        </p>
                      </>
                    )}
                    {shouldShowInlinePreview && previewLoading && (
                      <div className="flex justify-center py-10">
                        <SectionLoader
                          className="!static !inset-auto !h-auto !w-auto !bg-transparent"
                          size="h-10 w-10"
                        />
                      </div>
                    )}
                    {shouldShowInlinePreview && previewError && (
                      <>
                        <Icon
                          name="doc"
                          className="icon-wrapper w-16 h-16 text-Gray-400 mx-auto mb-3 opacity-60"
                        />
                        <p className="text-sm text-Gray-400 mb-1">
                          {t('detailModal.couldNotLoadPreview')}
                        </p>
                        <p className="text-xs text-Gray-400">
                          {t('detailModal.downloadToView')}
                        </p>
                      </>
                    )}
                    {shouldShowInlinePreview &&
                      !previewLoading &&
                      !previewError &&
                      previewUrl &&
                      isImageMime && (
                        <div className="max-h-[min(70vh,780px)] overflow-y-auto">
                          <img
                            src={previewUrl}
                            alt={file.originalFilename}
                            className="mx-auto w-full rounded-md object-contain"
                          />
                        </div>
                      )}
                    {shouldShowInlinePreview &&
                      !previewLoading &&
                      !previewError &&
                      previewUrl &&
                      isPdfMime && (
                        <div className="h-[min(70vh,780px)] w-full overflow-hidden rounded-md bg-muted/20">
                          <iframe
                            title={t('detailModal.previewTitle', {
                              filename: file.originalFilename
                            })}
                            src={previewUrl}
                            className="h-full w-full border-0 bg-card"
                          />
                        </div>
                      )}
                  </div>
                </section>

                <section>
                  <h3 className="text-sm font-semibold text-muted-foreground mb-4 flex items-center gap-2">
                    <Icon name="filter" className="icon-wrapper w-4 h-4" />
                    {t('detailModal.tagsMetadata')}
                  </h3>
                  {file.tags && file.tags.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-3">
                      {file.tags.map((t, i) => (
                        <span
                          key={`${t}-${i}`}
                          className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-teal-50 text-teal-900 border border-teal-100"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                  {canEdit ? (
                    <div className="space-y-2">
                      <InputField
                        type="text"
                        label={t('detailModal.editTags')}
                        value={tagsEdit}
                        onChange={(e) => setTagsEdit(e.target.value)}
                        placeholder={t('detailModal.tagsPlaceholder')}
                        info={t('detailModal.tagsInfo')}
                        parentClassName="w-full"
                      />
                      <Button
                        variant="outline"
                        title={t('detailModal.saveTags')}
                        onClick={() => void handleSaveTags()}
                        isLoading={isSavingTags}
                        className="rounded-md text-sm py-2"
                      />
                    </div>
                  ) : (
                    <p className="text-xs text-Gray-400">
                      {(file.tags?.length ?? 0) === 0
                        ? t('detailModal.noTags')
                        : t('detailModal.noEditTagsPermission')}
                    </p>
                  )}
                </section>
              </div>
            )}

            {activeTab === 'versions' && (
              <div className="space-y-4">
                <input
                  ref={versionInputRef}
                  type="file"
                  className="hidden"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.gif,.webp,.zip,image/*"
                  onChange={(e) => void handleVersionFileChange(e)}
                />
                <p className="text-xs text-Gray-400 mb-2">
                  {t('detailModal.versionNote')}
                </p>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                  <h3 className="text-sm font-semibold text-muted-foreground">
                    {t('detailModal.versionHistory')}
                  </h3>
                  {canCreate && (
                    <Button
                      variant="none"
                      title={t('detailModal.uploadNewVersion')}
                      icon={
                        <Icon name="upload" className="icon-wrapper w-4 h-4" />
                      }
                      isIconFirst
                      isDisabled={isVersionUploading || isModalActionBusy}
                      onClick={() => versionInputRef.current?.click()}
                      className="text-teal-900 hover:bg-teal-50 rounded-md px-3 py-1.5"
                    />
                  )}
                </div>

                {isVersionsLoading ? (
                  <div className="flex justify-center py-10">
                    <SectionLoader
                      className="!static !inset-auto !h-auto !w-auto !bg-transparent"
                      size="h-10 w-10"
                    />
                  </div>
                ) : versions.length === 0 ? (
                  <p className="text-sm text-Gray-400">
                    {t('detailModal.noVersions')}
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {versions.map((v) => (
                      <li
                        key={v.id}
                        className="border border-border rounded-lg p-4 hover:border-teal-700/40 transition-colors"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-3 mb-2">
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-mono font-medium bg-teal-100 text-teal-800">
                                {v.versionLabel?.trim() ||
                                  `v${v.versionNumber}`}
                                {v.isCurrent
                                  ? ` (${t('detailModal.current')})`
                                  : ''}
                              </span>
                              <span className="text-xs text-Gray-400">
                                {formatFileSize(v.byteSize)}
                              </span>
                            </div>
                            <p className="text-sm text-muted-foreground mb-2 break-all">
                              {v.originalFilename}
                            </p>
                            <div className="flex flex-wrap items-center gap-4 text-xs text-Gray-400">
                              <span className="inline-flex items-center gap-1">
                                <Icon
                                  name="users"
                                  className="icon-wrapper w-3 h-3"
                                />
                                {v.uploadedByName || '—'}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Icon
                                  name="calendar"
                                  className="icon-wrapper w-3 h-3"
                                />
                                {formatDt(v.createdAt)}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <Button
                              variant="none"
                              title=""
                              icon={
                                <Icon
                                  name="download"
                                  className="icon-wrapper w-4 h-4 text-teal-900"
                                />
                              }
                              isIconFirst
                              isLoading={downloadingVersionId === v.id}
                              isDisabled={isModalActionBusy}
                              onClick={() =>
                                void handleDownloadVersion(
                                  v.id,
                                  v.originalFilename
                                )
                              }
                              className="p-2! hover:bg-muted rounded-md"
                            />
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      </Modal>
      <DeleteModal
        isOpen={isDeleteConfirmOpen}
        onClose={() => setIsDeleteConfirmOpen(false)}
        onConfirm={handleConfirmDelete}
        title={t('detailModal.deleteFile')}
        description={t('detailModal.deleteDescription', {
          filename: file.originalFilename
        })}
        isLoading={isDeleting}
        parentClassName="z-[60]"
      />
    </>
  );
};

export default FileDetailModal;

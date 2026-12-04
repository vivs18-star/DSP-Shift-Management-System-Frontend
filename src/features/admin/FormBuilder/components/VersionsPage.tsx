import { useState } from 'react';

import Button from '@lib/Common/Button';
import Chip from '@lib/Common/Chip';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import { toast } from '@lib/Common/Toast/toast';
import { useTranslation } from 'react-i18next';

import { formatDateISO } from '@/helper/dateUtils';

import {
  useCreateNewVersionFormTemplate,
  useDiscardDraftVersion,
  useFormTemplateDetail,
  useFormTemplateVersions,
  usePublishVersion
} from '../api/hooks';
import {
  VERSION_NOTES_MAX_LENGTH,
  canCreateNewVersion as canCreateNewVersionFor,
  canDiscardVersion,
  getVersionStatusClass,
  getVersionStatusLabelKey,
  normalizeVersionNotes,
  sortVersionsDesc
} from '../utils/versionUtils';

import type { FormTemplateVersionDTO } from '../api/types';

interface VersionsPageProps {
  templateId: string;
  onBack: () => void;
  onViewVersion: (version: FormTemplateVersionDTO) => void;
  onEditDraftVersion: () => void;
}

const ACTION_BUTTON_CLASS =
  'flex items-center gap-1! px-2! py-1! hover:bg-muted/50 rounded! text-xs! text-muted-foreground/60 hover:text-muted-foreground';

const VersionsPage = ({
  templateId,
  onBack,
  onViewVersion,
  onEditDraftVersion
}: VersionsPageProps) => {
  const { t } = useTranslation('formBuilder');
  const { data: detail, refetch: refetchDetail } =
    useFormTemplateDetail(templateId);
  const {
    data: versions = [],
    isLoading,
    refetch: refetchVersions
  } = useFormTemplateVersions(templateId);
  const { mutateAsync: createNewVersion, isPending: isCreatingVersion } =
    useCreateNewVersionFormTemplate();
  const { mutateAsync: publishVersion, isPending: isPublishing } =
    usePublishVersion();
  const { mutateAsync: discardDraft, isPending: isDiscarding } =
    useDiscardDraftVersion();

  const [publishTarget, setPublishTarget] =
    useState<FormTemplateVersionDTO | null>(null);
  const [publishNotes, setPublishNotes] = useState('');
  const [discardTarget, setDiscardTarget] =
    useState<FormTemplateVersionDTO | null>(null);

  const template = detail?.template;
  const canCreateNewVersion = canCreateNewVersionFor(template, versions);
  const notesTooLong = publishNotes.trim().length > VERSION_NOTES_MAX_LENGTH;

  const refetchAll = () => Promise.all([refetchDetail(), refetchVersions()]);

  const handleCreateNewVersion = async () => {
    try {
      await createNewVersion(templateId);
      toast.success(t('toast.newDraftVersionCreated'));
      await refetchAll();
    } catch {
      toast.error(t('toast.createVersionFailed'));
    }
  };

  const openPublishModal = (version: FormTemplateVersionDTO) => {
    setPublishNotes(version.notes ?? '');
    setPublishTarget(version);
  };

  const closePublishModal = () => {
    setPublishTarget(null);
    setPublishNotes('');
  };

  const handlePublish = async () => {
    if (!publishTarget) return;
    if (notesTooLong) {
      toast.error(
        t('versions.notesTooLong', { max: VERSION_NOTES_MAX_LENGTH })
      );
      return;
    }
    try {
      await publishVersion({
        templateId,
        version: publishTarget.version,
        notes: normalizeVersionNotes(publishNotes)
      });
      toast.success(t('toast.published'));
      closePublishModal();
      await refetchAll();
    } catch {
      toast.error(t('toast.publishFailed'));
    }
  };

  const handleDiscard = async () => {
    if (!discardTarget) return;
    try {
      await discardDraft({ templateId, version: discardTarget.version });
      toast.success(t('versions.toast.discarded'));
      setDiscardTarget(null);
      await refetchAll();
    } catch {
      toast.error(t('versions.toast.discardFailed'));
    }
  };

  const getStatusLabel = (status: string) => {
    const key = getVersionStatusLabelKey(status);
    return key ? t(key) : status;
  };

  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return '—';
    return formatDateISO(dateStr) || '—';
  };

  const getCreatedByName = (v: FormTemplateVersionDTO) => {
    if (v.createdBy) return `${v.createdBy.firstName} ${v.createdBy.lastName}`;
    if (v.publishedBy)
      return `${v.publishedBy.firstName} ${v.publishedBy.lastName}`;
    return '—';
  };

  return (
    <>
      <div className="mb-6">
        <Button
          variant="none"
          onClick={onBack}
          className="flex items-center gap-2! text-sm! text-muted-foreground/60 hover:text-muted-foreground mb-4"
        >
          <Icon name="backarrow" className="icon-wrapper w-4 h-4" />
          Back to Forms Builder
        </Button>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-muted-foreground mb-1">
              Template Versions
            </h2>
            <p className="text-sm text-muted-foreground">
              {template?.name ?? '—'} - Version history and management
            </p>
          </div>
          {canCreateNewVersion && (
            <Button
              variant="filled"
              title="Create New Version"
              isIconFirst
              icon={<Icon name="plus" className="w-4 h-4" />}
              onClick={() => void handleCreateNewVersion()}
              isDisabled={isCreatingVersion}
              isLoading={isCreatingVersion}
              className="rounded-lg!"
            />
          )}
        </div>
      </div>

      <div className="bg-blue-50 dark:bg-blue-900/40 border border-blue-200 dark:border-blue-700 rounded-10px p-4 mb-6">
        <div className="flex items-start gap-3">
          <Icon
            name="info"
            className="icon-wrapper w-5 h-5 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5"
          />
          <div>
            <h4 className="text-sm font-medium text-blue-900 mb-1">
              Version Integrity
            </h4>
            <p className="text-xs text-blue-800 dark:text-blue-300">
              Historical submissions remain tied to the exact version used at
              submission time. This ensures data integrity and compliance with
              audit requirements.
            </p>
          </div>
        </div>
      </div>

      <div className="bg-card border border-border rounded-20px overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-sm text-muted-foreground">
            Loading versions...
          </div>
        ) : versions.length === 0 ? (
          <div className="p-12 text-center">
            <Icon
              name="timer"
              className="w-12 h-12 text-Graymedium mx-auto mb-3"
            />
            <p className="text-sm text-muted-foreground">
              No versions published yet. Publish the template to create version
              1.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-muted border-b border-border">
                <tr>
                  <th className="px-5 py-4 text-left text-sm font-semibold text-muted-foreground whitespace-nowrap">
                    Version
                  </th>
                  <th className="px-5 py-4 text-left text-sm font-semibold text-muted-foreground whitespace-nowrap">
                    Status
                  </th>
                  <th className="px-5 py-4 text-left text-sm font-semibold text-muted-foreground whitespace-nowrap">
                    Date
                  </th>
                  <th className="px-5 py-4 text-left text-sm font-semibold text-muted-foreground whitespace-nowrap">
                    Created By
                  </th>
                  <th className="px-5 py-4 text-left text-sm font-semibold text-muted-foreground whitespace-nowrap">
                    Notes
                  </th>
                  <th className="px-5 py-4 text-left text-sm font-semibold text-muted-foreground whitespace-nowrap">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {sortVersionsDesc(versions).map((version) => {
                  const isCurrent =
                    version.status === 'PUBLISHED' &&
                    template?.currentVersion === version.version;
                  return (
                    <tr
                      key={version.id}
                      className="hover:bg-muted/40 transition-colors"
                    >
                      <td className="px-5 py-3.5 text-sm text-muted-foreground">
                        v{version.version}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <Chip
                            label={getStatusLabel(version.status)}
                            className={getVersionStatusClass(version.status)}
                          />
                          {isCurrent && (
                            <span className="text-xs text-muted-foreground">
                              {t('versions.current')}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-sm text-muted-foreground">
                        {formatDate(
                          version.status === 'DRAFT'
                            ? version.createdAt
                            : version.publishedAt
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-sm text-muted-foreground">
                        {getCreatedByName(version)}
                      </td>
                      <td className="px-5 py-3.5 text-sm text-muted-foreground whitespace-pre-wrap">
                        {version.notes ?? '—'}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-1">
                          <Button
                            variant="none"
                            onClick={() => onViewVersion(version)}
                            tooltip="View this version"
                            className={ACTION_BUTTON_CLASS}
                          >
                            <Icon
                              name="passwordvisible"
                              className="icon-wrapper w-3.5 h-3.5"
                            />
                          </Button>
                          {version.status === 'DRAFT' && (
                            <>
                              <Button
                                variant="none"
                                onClick={onEditDraftVersion}
                                tooltip="Edit draft version"
                                className={ACTION_BUTTON_CLASS}
                              >
                                <Icon
                                  name="edit"
                                  className="icon-wrapper w-3.5 h-3.5"
                                />
                              </Button>
                              <Button
                                variant="none"
                                onClick={() => openPublishModal(version)}
                                tooltip={t('versions.publishDraft')}
                                className={ACTION_BUTTON_CLASS}
                                title={t('actions.publish')}
                              />
                            </>
                          )}
                          {canDiscardVersion(version.status) && (
                            <Button
                              variant="none"
                              onClick={() => setDiscardTarget(version)}
                              tooltip={t('versions.discardDraft')}
                              className={ACTION_BUTTON_CLASS}
                            >
                              <Icon
                                name="delete"
                                className="icon-wrapper w-3.5 h-3.5"
                              />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        isOpen={!!publishTarget}
        onClose={closePublishModal}
        title={t('publishModal.title')}
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            {t('publishModal.description')}
          </p>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">
              {t('publishModal.versionNotes')}{' '}
              <span className="text-muted-foreground font-normal">
                {t('publishModal.optional')}
              </span>
            </label>
            <textarea
              value={publishNotes}
              onChange={(e) => setPublishNotes(e.target.value)}
              placeholder={t('publishModal.notesPlaceholder')}
              rows={3}
              className="w-full px-3 py-2 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
            {notesTooLong && (
              <p className="text-xs text-red-500 mt-1.5">
                {t('versions.notesTooLong', { max: VERSION_NOTES_MAX_LENGTH })}
              </p>
            )}
          </div>
          <div className="flex gap-3 justify-end">
            <Button
              onClick={closePublishModal}
              isDisabled={isPublishing}
              variant="outline"
              title={t('publishModal.cancel')}
              className="px-4! py-2! border-border! text-foreground! hover:bg-muted disabled:opacity-50"
            />
            <Button
              onClick={() => void handlePublish()}
              isDisabled={isPublishing || notesTooLong}
              isLoading={isPublishing}
              variant="filled"
              title={
                isPublishing
                  ? t('publishModal.publishing')
                  : t('publishModal.publish')
              }
              className="px-4! py-2! disabled:opacity-50"
            />
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={!!discardTarget}
        onClose={() => setDiscardTarget(null)}
        title={t('versions.discardModal.title')}
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            {t('versions.discardModal.description', {
              version: discardTarget?.version ?? ''
            })}
          </p>
          <div className="flex gap-3 justify-end">
            <Button
              onClick={() => setDiscardTarget(null)}
              isDisabled={isDiscarding}
              variant="outline"
              title={t('versions.discardModal.cancel')}
              className="px-4! py-2! border-border! text-foreground! hover:bg-muted disabled:opacity-50"
            />
            <Button
              onClick={() => void handleDiscard()}
              isDisabled={isDiscarding}
              isLoading={isDiscarding}
              variant="filled"
              title={
                isDiscarding
                  ? t('versions.discardModal.discarding')
                  : t('versions.discardModal.discard')
              }
              className="px-4! py-2! disabled:opacity-50"
            />
          </div>
        </div>
      </Modal>
    </>
  );
};

export default VersionsPage;

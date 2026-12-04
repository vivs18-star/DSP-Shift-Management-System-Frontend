import { useState } from 'react';

import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import type { ReportFolderDTO } from '@api/types/savedReport.dto';

type FolderGridProps = {
  folders: ReportFolderDTO[];
  selectedFolderId?: string | null;
  canCreate: boolean;
  canDelete: boolean;
  isCreating?: boolean;
  onSelect: (folderId: string) => void;
  onCreate: (name: string) => Promise<void> | void;
  onDelete: (folderId: string) => void;
};

const FolderGrid = ({
  folders,
  selectedFolderId,
  canCreate,
  canDelete,
  isCreating,
  onSelect,
  onCreate,
  onDelete
}: FolderGridProps) => {
  const { t } = useTranslation('reports');
  const [draftName, setDraftName] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const handleCreate = async () => {
    const name = draftName.trim();
    if (!name) return;
    await onCreate(name);
    setDraftName('');
    setShowCreate(false);
  };

  const closeCreate = () => {
    setDraftName('');
    setShowCreate(false);
  };

  return (
    <div className="bg-card rounded-14px p-5 border border-border">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="text-base font-semibold leading-5 text-foreground">
          {t('folders.title')}
        </h2>
        {canCreate ? (
          <Button
            variant="outline"
            title={t('folders.create')}
            icon={<Icon name="plus" className="icon-wrapper w-4 h-4" />}
            isIconFirst
            className="rounded-lg! px-3! py-2!"
            onClick={() => setShowCreate((open) => !open)}
          />
        ) : null}
      </div>

      {showCreate ? (
        <div className="flex flex-col sm:flex-row sm:items-end gap-3 mb-5">
          <InputField
            type="text"
            label={t('folders.namePlaceholder')}
            isRequired
            placeholder={t('folders.namePlaceholder')}
            value={draftName}
            onChange={(event) => setDraftName(event.target.value)}
            parentClassName="flex-1 min-w-0"
          />
          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="filled"
              title={t('folders.create')}
              isLoading={isCreating}
              isDisabled={!draftName.trim()}
              onClick={() => void handleCreate()}
              className="rounded-lg! h-11 px-5! py-0!"
            />
            <button
              type="button"
              aria-label={t('folders.closeCreate')}
              title={t('folders.closeCreate')}
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted/40 hover:text-foreground"
              onClick={closeCreate}
            >
              <Icon name="close" className="icon-wrapper w-4 h-4" />
            </button>
          </div>
        </div>
      ) : null}

      {folders.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('folders.empty')}</p>
      ) : (
        <div className="flex flex-wrap gap-3">
          {folders.map((folder) => (
            <button
              key={folder.id}
              type="button"
              onClick={() => onSelect(folder.id)}
              className={clsx(
                'text-left border rounded-20px p-3 min-w-[160px] flex-1 sm:flex-none sm:w-48 transition hover:shadow-sm',
                selectedFolderId === folder.id
                  ? 'border-primary bg-primary/5'
                  : 'border-border bg-muted/20'
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <Icon
                  name="folderopen"
                  className="icon-wrapper w-5 h-5 text-primary"
                />
                {canDelete ? (
                  <button
                    type="button"
                    aria-label={t('folders.delete')}
                    title={t('folders.delete')}
                    className="p-1 rounded-md text-muted-foreground hover:text-red-600 hover:bg-red-50"
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      onDelete(folder.id);
                    }}
                  >
                    <Icon name="delete" className="icon-wrapper w-4 h-4" />
                  </button>
                ) : null}
              </div>
              <div className="mt-2 text-sm font-medium text-foreground truncate">
                {folder.name}
                {selectedFolderId === folder.id ? (
                  <span className="ml-2 text-xs font-normal text-primary">
                    {t('folders.current')}
                  </span>
                ) : null}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                {t('folders.count', { count: folder.reportCount ?? 0 })}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default FolderGrid;

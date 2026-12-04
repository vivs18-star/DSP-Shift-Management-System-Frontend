import { useState, type ReactNode } from 'react';

import {
  useGetSystemConfigByCategory,
  useCreateSystemConfig,
  useDeleteSystemConfig,
  useUpdateSystemConfig
} from '@api/systemConfig';
import { SystemConfigItem } from '@api/types/systemConfig.dto';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import { showCustomToast } from '@lib/Common/Toast';
import { isAxiosError } from 'axios';
import { useTranslation } from 'react-i18next';

interface ConfigListTabProps {
  category: string;
  description: string;
  inputPlaceholder: string;
  /** Opt-in: show an editable label + Save on each row (needs edit permission). */
  allowRename?: boolean;
  /** Table with Item name and Actions, matching other System Settings lists. */
  layout?: 'list' | 'table';
  /** Pencil edit only for rows that were seeded (metadata.seedKey). No delete. */
  seededEditOnly?: boolean;
}

interface RenameRowProps {
  item: SystemConfigItem;
  siblings: SystemConfigItem[];
  isSaving: boolean;
  children?: ReactNode;
  onSave: (
    id: string,
    label: string,
    onFail: (message: string) => void,
    onDone: () => void
  ) => void;
}

const RenameRow = ({
  item,
  siblings,
  isSaving,
  children,
  onSave
}: RenameRowProps) => {
  const { t } = useTranslation(['systemSettings', 'common']);
  const [draft, setDraft] = useState(item.label);
  const [error, setError] = useState<string | null>(null);

  const handleSave = () => {
    if (isSaving) return;
    const trimmed = draft.trim();
    if (!trimmed) {
      setError(t('configList.errors.fieldRequired'));
      return;
    }
    if (trimmed === item.label) {
      setError(null);
      return;
    }
    if (
      siblings.some(
        (other) =>
          other.id !== item.id &&
          other.label.toLowerCase() === trimmed.toLowerCase()
      )
    ) {
      setError(t('configList.errors.alreadyExists', { label: trimmed }));
      return;
    }
    setError(null);
    onSave(item.id, trimmed, setError, () => setDraft(trimmed));
  };

  return (
    <div className="flex items-start gap-3 py-2.5 px-1 border-b border-border/30">
      <div className="flex-1">
        <InputField
          name={`rename-${item.id}`}
          type="text"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            if (error) setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleSave();
            }
          }}
          error={error || ''}
        />
      </div>
      <Button
        type="button"
        variant="filled"
        title={t('common:buttons.save')}
        onClick={handleSave}
        isDisabled={isSaving || draft.trim() === item.label}
        className="rounded-10px! whitespace-nowrap min-h-50px"
      />
      {children}
    </div>
  );
};

const isSeededItem = (item: SystemConfigItem) =>
  typeof item.metadata?.seedKey === 'string' &&
  item.metadata.seedKey.trim().length > 0;

const ConfigListTab = ({
  category,
  description,
  inputPlaceholder,
  allowRename = false,
  layout = 'list',
  seededEditOnly = false
}: ConfigListTabProps) => {
  const { t } = useTranslation(['systemSettings', 'common']);
  const perm = usePermission('SETTINGS');
  const [newLabel, setNewLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const { data: itemsRaw, isLoading } = useGetSystemConfigByCategory(category);
  const items = itemsRaw as SystemConfigItem[] | undefined;
  const { mutate: createItem, isPending: isCreating } = useCreateSystemConfig();
  const { mutate: deleteItem } = useDeleteSystemConfig(category);
  const { mutate: updateItem, isPending: isUpdating } =
    useUpdateSystemConfig(category);
  const showRename = allowRename && perm.canEdit;

  const handleRename = (
    id: string,
    label: string,
    onFail: (message: string) => void,
    onDone: () => void
  ) => {
    updateItem(
      { id, data: { label } },
      {
        onSuccess: onDone,
        onError: (err) => {
          const message = isAxiosError<{ message?: string }>(err)
            ? err.response?.data?.message || t('configList.errors.updateFailed')
            : t('configList.errors.updateFailed');
          onFail(message);
          showCustomToast(message, 'ERROR');
        }
      }
    );
  };

  const handleAdd = () => {
    const trimmed = newLabel.trim();
    if (!trimmed) {
      setError(t('configList.errors.fieldRequired'));
      return;
    }

    // Check duplicate locally
    if (
      items?.some((item) => item.label.toLowerCase() === trimmed.toLowerCase())
    ) {
      setError(t('configList.errors.alreadyExists', { label: trimmed }));
      return;
    }

    setError(null);
    createItem(
      { category, label: trimmed },
      {
        onSuccess: () => {
          setNewLabel('');
        },
        onError: (err) => {
          const message = isAxiosError<{ message?: string }>(err)
            ? err.response?.data?.message || t('configList.errors.addFailed')
            : t('configList.errors.addFailed');
          showCustomToast(message, 'ERROR');
        }
      }
    );
  };

  const handleDelete = (id: string) => {
    deleteItem(id, {
      onError: (err) => {
        const message = isAxiosError<{ message?: string }>(err)
          ? err.response?.data?.message || t('configList.errors.removeFailed')
          : t('configList.errors.removeFailed');
        showCustomToast(message, 'ERROR');
      }
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAdd();
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground text-sm leading-5">{description}</p>

      {isLoading ? (
        <p className="text-muted-foreground text-sm">
          {t('configList.loading')}
        </p>
      ) : layout === 'table' ? (
        <div className="overflow-x-auto rounded-10px border border-border bg-card">
          <table className="w-full border-collapse">
            <thead className="bg-muted border-b border-border">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-semibold text-muted-foreground">
                  {t('configList.columns.itemName')}
                </th>
                <th className="w-28 px-4 py-3 text-right text-sm font-semibold text-muted-foreground">
                  {t('configList.columns.actions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {!items?.length ? (
                <tr>
                  <td
                    colSpan={2}
                    className="px-4 py-8 text-center text-sm text-muted-foreground"
                  >
                    {t('configList.empty')}
                  </td>
                </tr>
              ) : (
                items.map((item) => {
                  const canEditSeed =
                    showRename && (!seededEditOnly || isSeededItem(item));
                  if (editingId === item.id && canEditSeed) {
                    return (
                      <tr key={item.id} className="bg-muted/30">
                        <td colSpan={2} className="px-4 py-3">
                          <RenameRow
                            item={item}
                            siblings={items}
                            isSaving={isUpdating}
                            onSave={(id, label, onFail, onDone) =>
                              handleRename(id, label, onFail, () => {
                                onDone();
                                setEditingId(null);
                              })
                            }
                          >
                            <Button
                              type="button"
                              variant="outline"
                              title={t('common:buttons.cancel', {
                                defaultValue: 'Cancel'
                              })}
                              onClick={() => setEditingId(null)}
                              className="rounded-10px! whitespace-nowrap min-h-50px"
                            />
                          </RenameRow>
                        </td>
                      </tr>
                    );
                  }
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-muted/20 transition-colors"
                    >
                      <td className="px-4 py-3 text-sm font-medium text-foreground">
                        {item.label}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          {canEditSeed ? (
                            <button
                              type="button"
                              className="rounded-8px p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                              onClick={() => setEditingId(item.id)}
                              aria-label={t('configList.editTooltip', {
                                label: item.label
                              })}
                            >
                              <Icon name="edit" className="h-4 w-4" />
                            </button>
                          ) : null}
                          {!item.isSystem && perm.canDelete ? (
                            <Button
                              variant="none"
                              onClick={() => handleDelete(item.id)}
                              className="p-1! rounded-md! bg-transparent hover:bg-red-500/10 transition-colors"
                              tooltip={t('configList.removeTooltip', {
                                label: item.label
                              })}
                            >
                              <Icon
                                name="close"
                                className="icon-wrapper h-4 w-4 text-red-400 hover:text-red-600 dark:text-red-400"
                              />
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {items?.map((item) =>
            showRename ? (
              <RenameRow
                key={`${item.id}:${item.label}`}
                item={item}
                siblings={items}
                isSaving={isUpdating}
                onSave={handleRename}
              >
                {!item.isSystem && perm.canDelete && (
                  <Button
                    variant="none"
                    onClick={() => handleDelete(item.id)}
                    className="p-1! rounded-md! bg-transparent hover:bg-red-500/10 transition-colors mt-3"
                    tooltip={t('configList.removeTooltip', {
                      label: item.label
                    })}
                  >
                    <Icon
                      name="close"
                      className="icon-wrapper w-4 h-4 text-red-400 hover:text-red-600 dark:text-red-400"
                    />
                  </Button>
                )}
              </RenameRow>
            ) : (
              <div
                key={item.id}
                className="flex items-center justify-between py-2.5 px-1 border-b border-border/30"
              >
                <span
                  className={`text-sm font-medium leading-5 ${
                    item.isSystem ? 'text-primary' : 'text-foreground'
                  }`}
                >
                  {item.label}
                </span>
                {!item.isSystem && perm.canDelete && (
                  <Button
                    variant="none"
                    onClick={() => handleDelete(item.id)}
                    className="p-1! rounded-md! bg-transparent hover:bg-red-500/10 transition-colors"
                    tooltip={t('configList.removeTooltip', {
                      label: item.label
                    })}
                  >
                    <Icon
                      name="close"
                      className="icon-wrapper w-4 h-4 text-red-400 hover:text-red-600 dark:text-red-400"
                    />
                  </Button>
                )}
              </div>
            )
          )}
        </div>
      )}

      {perm.canCreate && (
        <div className="flex items-start gap-3 mt-2">
          <div className="flex-1">
            <InputField
              name={`newLabel-${category}`}
              type="text"
              placeholder={inputPlaceholder}
              value={newLabel}
              onChange={(e) => {
                setNewLabel(e.target.value);
                if (error) setError(null);
              }}
              onKeyDown={handleKeyDown}
              error={error || ''}
            />
          </div>
          <Button
            type="button"
            variant="filled"
            title={t('common:buttons.add')}
            icon={
              <Icon name="plus" className="icon-wrapper w-4 h-4 text-white" />
            }
            isIconFirst
            onClick={handleAdd}
            isDisabled={isCreating}
            className="rounded-10px! gap-1.5! whitespace-nowrap min-h-50px"
          />
        </div>
      )}
    </div>
  );
};

export default ConfigListTab;

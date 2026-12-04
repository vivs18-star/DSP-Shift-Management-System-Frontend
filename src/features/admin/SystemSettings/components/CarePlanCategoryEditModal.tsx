import { useEffect, useState } from 'react';

import { SystemConfigItem } from '@api/types/systemConfig.dto';
import {
  DEFAULT_COMMENT_HELP_TEXT,
  DEFAULT_TIME_HELP_TEXT,
  type CarePlanCategoryStatusOption,
  buildCarePlanCategoryMetadata,
  createCustomStatusOption,
  parseCarePlanCategorySettings
} from '@constant/carePlanCategorySettings';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

type FormState = {
  label: string;
  color: string;
  aiSummaryAvailable: boolean;
  condensed: boolean;
  oneSummaryForSection: boolean;
  timeRequired: boolean;
  notesRequired: boolean;
  statusOptions: CarePlanCategoryStatusOption[];
};

type Props = {
  isOpen: boolean;
  item: SystemConfigItem | null;
  isSaving: boolean;
  onClose: () => void;
  onSave: (payload: {
    label: string;
    metadata: ReturnType<typeof buildCarePlanCategoryMetadata>;
  }) => void;
};

function StatusRequirementsEditor({
  option,
  onChange,
  disabled
}: {
  option: CarePlanCategoryStatusOption;
  onChange: (next: CarePlanCategoryStatusOption) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation('systemSettings');
  const isPending = option.key === 'PENDING';
  const isCompleted = option.key === 'COMPLETED';
  const isSkipped = option.key === 'SKIPPED';
  // Skipped: only "require note" (time is always auto-stamped at save).
  const showCommentFields = isCompleted || isSkipped || !option.isSystem;
  const showTimeFields = isCompleted || (!option.isSystem && !isSkipped);

  return (
    <div className="mt-2 flex flex-col gap-2 rounded-8px border border-border/70 bg-muted/30 p-2.5">
      {isPending ? (
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            className="checkbox_icon size-3.5 cursor-pointer appearance-none rounded border-2 border-border bg-input-background checked:border-primary checked:bg-primary"
            checked={option.requireChange ?? false}
            disabled={disabled}
            onChange={(e) =>
              onChange({ ...option, requireChange: e.target.checked })
            }
          />
          <span className="text-[11px] text-muted-foreground">
            {t('carePlanCategories.edit.requireChange')}
          </span>
        </label>
      ) : null}

      {showCommentFields ? (
        <>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              className="checkbox_icon size-3.5 cursor-pointer appearance-none rounded border-2 border-border bg-input-background checked:border-primary checked:bg-primary"
              checked={option.requireComment ?? false}
              disabled={disabled}
              onChange={(e) =>
                onChange({ ...option, requireComment: e.target.checked })
              }
            />
            <span className="text-[11px] text-muted-foreground">
              {t('carePlanCategories.edit.requireComment')}
            </span>
          </label>
          <InputField
            type="text"
            label={t('carePlanCategories.edit.commentHelpText')}
            placeholder={DEFAULT_COMMENT_HELP_TEXT}
            value={option.commentHelpText ?? ''}
            onChange={(e) =>
              onChange({ ...option, commentHelpText: e.target.value })
            }
            parentClassName="!gap-1"
            isDisabled={disabled}
          />
        </>
      ) : null}

      {showTimeFields ? (
        <>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              className="checkbox_icon size-3.5 cursor-pointer appearance-none rounded border-2 border-border bg-input-background checked:border-primary checked:bg-primary"
              checked={option.requireTime ?? false}
              disabled={disabled}
              onChange={(e) =>
                onChange({ ...option, requireTime: e.target.checked })
              }
            />
            <span className="text-[11px] text-muted-foreground">
              {t('carePlanCategories.edit.requireTime')}
            </span>
          </label>
          <InputField
            type="text"
            label={t('carePlanCategories.edit.timeHelpText')}
            placeholder={DEFAULT_TIME_HELP_TEXT}
            value={option.timeHelpText ?? ''}
            onChange={(e) =>
              onChange({ ...option, timeHelpText: e.target.value })
            }
            parentClassName="!gap-1"
            isDisabled={disabled}
          />
        </>
      ) : null}
    </div>
  );
}

const CarePlanCategoryEditModal = ({
  isOpen,
  item,
  isSaving,
  onClose,
  onSave
}: Props) => {
  const { t } = useTranslation(['systemSettings', 'common']);
  const [form, setForm] = useState<FormState>({
    label: '',
    color: '#E5E7EB',
    aiSummaryAvailable: false,
    condensed: false,
    oneSummaryForSection: false,
    timeRequired: false,
    notesRequired: false,
    statusOptions: []
  });
  const [newStatusLabel, setNewStatusLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [expandedStatusKey, setExpandedStatusKey] = useState<string | null>(
    null
  );

  useEffect(() => {
    if (!isOpen || !item) return;
    const settings = parseCarePlanCategorySettings(item.metadata);
    setForm({
      label: item.label,
      color: settings.color ?? '#E5E7EB',
      aiSummaryAvailable: settings.aiSummaryAvailable ?? false,
      condensed: settings.condensed ?? false,
      oneSummaryForSection: settings.oneSummaryForSection ?? false,
      timeRequired: settings.timeRequired ?? false,
      notesRequired: settings.notesRequired ?? false,
      statusOptions: settings.statusOptions ?? []
    });
    setNewStatusLabel('');
    setError(null);
    setExpandedStatusKey(null);
  }, [isOpen, item]);

  if (!item) return null;

  const labelRequiredError = t('carePlanCategories.errors.labelRequired');

  const updateStatusOption = (
    key: string,
    patch: Partial<CarePlanCategoryStatusOption>
  ) => {
    setForm((prev) => ({
      ...prev,
      statusOptions: prev.statusOptions.map((row) =>
        row.key === key ? { ...row, ...patch } : row
      )
    }));
  };

  const handleAddStatus = () => {
    const created = createCustomStatusOption(
      newStatusLabel,
      form.statusOptions
    );
    if (!created) {
      setError(t('carePlanCategories.edit.statusLabelRequired'));
      return;
    }
    setForm((prev) => ({
      ...prev,
      statusOptions: [...prev.statusOptions, created]
    }));
    setNewStatusLabel('');
    setExpandedStatusKey(created.key);
    setError(null);
  };

  const handleRemoveStatus = (key: string) => {
    setForm((prev) => ({
      ...prev,
      statusOptions: prev.statusOptions.filter((row) => row.key !== key)
    }));
    if (expandedStatusKey === key) setExpandedStatusKey(null);
  };

  const handleSave = () => {
    const trimmed = form.label.trim();
    if (!trimmed) {
      setError(t('carePlanCategories.errors.labelRequired'));
      return;
    }
    if (!HEX_COLOR_RE.test(form.color)) {
      setError(t('carePlanCategories.errors.colorInvalid'));
      return;
    }

    setError(null);
    onSave({
      label: trimmed,
      metadata: buildCarePlanCategoryMetadata(item.metadata, {
        color: form.color.toUpperCase(),
        aiSummaryAvailable: form.aiSummaryAvailable,
        condensed: form.condensed,
        oneSummaryForSection: form.oneSummaryForSection,
        timeRequired: form.timeRequired,
        notesRequired: form.notesRequired,
        statusOptions: form.statusOptions
      })
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      width="lg"
      title={t('carePlanCategories.edit.title', { name: item.label })}
      footer={
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            title={t('common:cancel', { defaultValue: 'Cancel' })}
            onClick={onClose}
            isDisabled={isSaving}
          />
          <Button
            type="button"
            variant="filled"
            title={t('common:save', { defaultValue: 'Save' })}
            onClick={handleSave}
            isDisabled={isSaving}
            isLoading={isSaving}
          />
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <InputField
          type="text"
          label={t('carePlanCategories.labelField')}
          value={form.label}
          onChange={(e) => {
            setForm((prev) => ({ ...prev, label: e.target.value }));
            if (error) setError(null);
          }}
          error={error === labelRequiredError ? error : ''}
          isRequired
        />

        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">
            {t('carePlanCategories.colorField')}
            <span className="ml-1 text-red-500">*</span>
          </label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label={t('carePlanCategories.colorField')}
              className="h-9 w-10 cursor-pointer rounded border border-border bg-transparent p-0.5"
              value={form.color}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, color: e.target.value }));
                if (error) setError(null);
              }}
            />
            <input
              type="text"
              className="h-9 w-28 rounded-8px border border-border bg-input-background px-2 text-xs"
              value={form.color}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, color: e.target.value }));
                if (error) setError(null);
              }}
            />
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2 rounded-10px border border-border bg-card p-3">
          <input
            type="checkbox"
            className="checkbox_icon size-4 cursor-pointer appearance-none rounded border-2 border-border bg-input-background checked:border-primary checked:bg-primary"
            checked={form.aiSummaryAvailable}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                aiSummaryAvailable: e.target.checked
              }))
            }
          />
          <div>
            <p className="text-sm font-medium text-foreground">
              {t('carePlanCategories.edit.aiSummaryAvailable')}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {t('carePlanCategories.edit.aiSummaryHint')}
            </p>
          </div>
        </label>

        <label className="flex cursor-pointer items-center gap-2 rounded-10px border border-border bg-card p-3">
          <input
            type="checkbox"
            className="checkbox_icon size-4 cursor-pointer appearance-none rounded border-2 border-border bg-input-background checked:border-primary checked:bg-primary"
            checked={form.condensed}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                condensed: e.target.checked
              }))
            }
          />
          <div>
            <p className="text-sm font-medium text-foreground">
              {t('carePlanCategories.edit.condensed')}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {t('carePlanCategories.edit.condensedHint')}
            </p>
          </div>
        </label>

        <label className="flex cursor-pointer items-center gap-2 rounded-10px border border-border bg-card p-3">
          <input
            type="checkbox"
            className="checkbox_icon size-4 cursor-pointer appearance-none rounded border-2 border-border bg-input-background checked:border-primary checked:bg-primary"
            checked={form.oneSummaryForSection}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                oneSummaryForSection: e.target.checked
              }))
            }
          />
          <div>
            <p className="text-sm font-medium text-foreground">
              {t('carePlanCategories.edit.oneSummaryForSection')}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {t('carePlanCategories.edit.oneSummaryForSectionHint')}
            </p>
          </div>
        </label>

        <div className="flex flex-col gap-2 rounded-10px border border-border bg-card p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {t('carePlanCategories.edit.itemDefaultsHeading')}
          </p>
          <p className="text-[11px] leading-5 text-muted-foreground">
            {t('carePlanCategories.edit.itemDefaultsHint')}
          </p>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              className="checkbox_icon size-4 cursor-pointer appearance-none rounded border-2 border-border bg-input-background checked:border-primary checked:bg-primary"
              checked={form.timeRequired}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  timeRequired: e.target.checked
                }))
              }
            />
            <span className="text-sm font-medium text-foreground">
              {t('carePlanCategories.edit.timeRequired')}
            </span>
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              className="checkbox_icon size-4 cursor-pointer appearance-none rounded border-2 border-border bg-input-background checked:border-primary checked:bg-primary"
              checked={form.notesRequired}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  notesRequired: e.target.checked
                }))
              }
            />
            <span className="text-sm font-medium text-foreground">
              {t('carePlanCategories.edit.notesRequired')}
            </span>
          </label>
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {t('carePlanCategories.edit.statusOptionsHeading')}
          </p>
          <p className="text-[11px] text-muted-foreground leading-5">
            {t('carePlanCategories.edit.statusOptionsHint')}
          </p>

          <ul className="flex flex-col gap-2">
            {form.statusOptions.map((option) => {
              const isExpanded = expandedStatusKey === option.key;
              return (
                <li
                  key={option.key}
                  className="rounded-10px border border-border bg-card p-3"
                >
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      {option.isSystem ? (
                        <p className="text-sm font-medium text-foreground">
                          {option.label}
                          <span className="ml-2 text-[10px] font-normal uppercase text-muted-foreground">
                            {t('carePlanCategories.systemDefault')}
                          </span>
                        </p>
                      ) : (
                        <InputField
                          type="text"
                          label={t('carePlanCategories.edit.statusLabel')}
                          value={option.label}
                          onChange={(e) =>
                            updateStatusOption(option.key, {
                              label: e.target.value
                            })
                          }
                          parentClassName="!gap-1"
                        />
                      )}
                      <p className="mt-0.5 text-[10px] text-muted-foreground">
                        {option.key}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        className="rounded-8px p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                        onClick={() =>
                          setExpandedStatusKey(isExpanded ? null : option.key)
                        }
                        aria-label={t(
                          'carePlanCategories.edit.configureStatus'
                        )}
                      >
                        <Icon
                          name={isExpanded ? 'arrowup' : 'downarrow'}
                          className="h-4 w-4"
                        />
                      </button>
                      {!option.isSystem ? (
                        <button
                          type="button"
                          className="rounded-8px p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive"
                          onClick={() => handleRemoveStatus(option.key)}
                          aria-label={t('common:delete', {
                            defaultValue: 'Delete'
                          })}
                        >
                          <Icon name="delete" className="h-4 w-4" />
                        </button>
                      ) : null}
                    </div>
                  </div>

                  {isExpanded ? (
                    <StatusRequirementsEditor
                      option={option}
                      onChange={(next) => updateStatusOption(option.key, next)}
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>

          <div className="flex flex-col gap-2 rounded-10px border border-dashed border-border p-3 sm:flex-row sm:items-end">
            <InputField
              type="text"
              label={t('carePlanCategories.edit.addStatusLabel')}
              placeholder={t('carePlanCategories.edit.addStatusPlaceholder')}
              value={newStatusLabel}
              onChange={(e) => {
                setNewStatusLabel(e.target.value);
                if (error) setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddStatus();
                }
              }}
              parentClassName="flex-1 !gap-1"
            />
            <Button
              type="button"
              variant="outline"
              className="!px-3 !py-2 text-xs"
              title={t('carePlanCategories.edit.addStatus')}
              onClick={handleAddStatus}
            />
          </div>
        </div>

        {error && error !== labelRequiredError ? (
          <p className={clsx('text-xs text-destructive')}>{error}</p>
        ) : null}
      </div>
    </Modal>
  );
};

export default CarePlanCategoryEditModal;

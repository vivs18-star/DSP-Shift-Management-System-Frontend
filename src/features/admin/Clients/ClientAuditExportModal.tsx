import { useEffect, useMemo, useState } from 'react';

import { exportClientAuditPackage } from '@api/patient';
import { handleAxiosError, showToast } from '@helper/index';
import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

type ClientAuditExportModalProps = {
  isOpen: boolean;
  onClose: () => void;
  clientId: string;
  clientName?: string;
};

type AuditCategoryKey = 'chats' | 'notes' | 'shifts' | 'files';
type ExportFormat = 'zip' | 'csv';

const CATEGORY_KEYS: AuditCategoryKey[] = ['chats', 'notes', 'shifts', 'files'];

const DEFAULT_SELECTED: Record<AuditCategoryKey, boolean> = {
  chats: true,
  notes: true,
  shifts: true,
  files: true
};

const checkboxClassName =
  'checkbox_icon size-4 shrink-0 appearance-none rounded border-2 border-border bg-input-background checked:border-primary checked:bg-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50';

const ClientAuditExportModal = ({
  isOpen,
  onClose,
  clientId,
  clientName
}: ClientAuditExportModalProps) => {
  const { t } = useTranslation('clients');
  const [selected, setSelected] =
    useState<Record<AuditCategoryKey, boolean>>(DEFAULT_SELECTED);
  const [format, setFormat] = useState<ExportFormat>('zip');
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setSelected({ ...DEFAULT_SELECTED });
    setFormat('zip');
    setIsExporting(false);
  }, [isOpen, clientId]);

  const selectedCount = useMemo(
    () => CATEGORY_KEYS.filter((key) => selected[key]).length,
    [selected]
  );
  const anySelected = selectedCount > 0;
  const filesSelected = selected.files;
  const effectiveFormat: ExportFormat = filesSelected ? 'zip' : format;
  const allSelected = selectedCount === CATEGORY_KEYS.length;

  const toggle = (key: AuditCategoryKey) => {
    if (isExporting) return;
    setSelected((prev) => {
      const nextChecked = !prev[key];
      if (key === 'files' && nextChecked) {
        setFormat('zip');
      }
      return { ...prev, [key]: nextChecked };
    });
  };

  const toggleAll = (value: boolean) => {
    if (isExporting) return;
    setSelected({
      chats: value,
      notes: value,
      shifts: value,
      files: value
    });
    if (value) {
      setFormat('zip');
    }
  };

  const handleFormatChange = (next: ExportFormat) => {
    if (isExporting) return;
    if (next === 'csv' && filesSelected) {
      showToast(t('audit.filesForceZip'), 'ERROR');
      return;
    }
    setFormat(next);
  };

  const handleClose = () => {
    if (isExporting) return;
    onClose();
  };

  const handleExport = async () => {
    if (!anySelected || isExporting) {
      if (!anySelected) {
        showToast(t('audit.selectAtLeastOne'), 'ERROR');
      }
      return;
    }

    setIsExporting(true);
    try {
      await exportClientAuditPackage(clientId, {
        chats: selected.chats,
        notes: selected.notes,
        shifts: selected.shifts,
        files: selected.files,
        format: effectiveFormat
      });
      showToast(t('audit.exportSuccess'), 'SUCCESS');
      onClose();
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={
        clientName
          ? t('audit.titleWithClient', { clientName })
          : t('audit.title')
      }
      width="md"
      footer={
        <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
          <Button
            title={t('audit.cancel')}
            variant="outline"
            onClick={handleClose}
            isDisabled={isExporting}
            className="rounded-10px! min-w-30 px-6! py-3!"
            parentClassName="w-full sm:w-auto"
          />
          <Button
            title={t('audit.export')}
            variant="danger"
            onClick={() => void handleExport()}
            isDisabled={!anySelected || isExporting}
            isLoading={isExporting}
            className="rounded-10px! min-w-30 px-6! py-3! font-semibold!"
            parentClassName="w-full sm:w-auto"
          />
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        <p className="text-sm leading-relaxed text-muted-foreground">
          {t('audit.description')}
        </p>

        <section className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-baseline gap-2">
              <h3 className="text-sm font-semibold text-foreground">
                {t('audit.selectCategories')}
              </h3>
              <span className="text-xs text-muted-foreground">
                {t('audit.selectedCount', {
                  count: selectedCount,
                  total: CATEGORY_KEYS.length
                })}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                className="cursor-pointer text-xs font-medium text-primarybtn transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40"
                onClick={() => toggleAll(true)}
                disabled={isExporting || allSelected}
              >
                {t('audit.selectAll')}
              </button>
              <span className="text-xs text-muted-foreground" aria-hidden>
                ·
              </span>
              <button
                type="button"
                className="cursor-pointer text-xs font-medium text-primarybtn transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40"
                onClick={() => toggleAll(false)}
                disabled={isExporting || !anySelected}
              >
                {t('audit.clearAll')}
              </button>
            </div>
          </div>

          <ul className="flex flex-col gap-1 rounded-xl border border-border bg-card p-2">
            {CATEGORY_KEYS.map((key) => {
              const checked = selected[key];
              return (
                <li key={key}>
                  <label
                    className={clsx(
                      'flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 transition-colors',
                      checked
                        ? 'bg-primary/8 text-foreground'
                        : 'text-foreground hover:bg-muted/60',
                      isExporting && 'cursor-not-allowed opacity-70'
                    )}
                  >
                    <input
                      type="checkbox"
                      className={checkboxClassName}
                      checked={checked}
                      onChange={() => toggle(key)}
                      disabled={isExporting}
                    />
                    <span className="text-sm font-medium">
                      {t(`audit.categories.${key}`)}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="flex flex-col gap-2.5 border-t border-border pt-5">
          <h3 className="text-sm font-semibold text-foreground">
            {t('audit.formatLabel')}
          </h3>

          <div
            role="group"
            aria-label={t('audit.formatLabel')}
            className="inline-flex w-full overflow-hidden rounded-xl border border-border bg-muted/30 p-1 sm:w-auto"
          >
            {(['zip', 'csv'] as const).map((option) => {
              const isActive = effectiveFormat === option;
              const isCsvBlocked = option === 'csv' && filesSelected;
              return (
                <button
                  key={option}
                  type="button"
                  disabled={isExporting || isCsvBlocked}
                  onClick={() => handleFormatChange(option)}
                  aria-pressed={isActive}
                  className={clsx(
                    'min-w-22 flex-1 rounded-lg px-4 py-2 text-sm font-semibold transition-colors sm:flex-none',
                    isActive
                      ? 'bg-card text-foreground shadow-sm ring-1 ring-border'
                      : 'text-muted-foreground hover:text-foreground',
                    (isExporting || isCsvBlocked) &&
                      !isActive &&
                      'cursor-not-allowed opacity-45 hover:text-muted-foreground'
                  )}
                >
                  {option === 'zip'
                    ? t('audit.formatZip')
                    : t('audit.formatCsv')}
                </button>
              );
            })}
          </div>

          {filesSelected ? (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {t('audit.filesForceZip')}
            </p>
          ) : (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {t('audit.formatHint')}
            </p>
          )}
        </section>
      </div>
    </Modal>
  );
};

export default ClientAuditExportModal;

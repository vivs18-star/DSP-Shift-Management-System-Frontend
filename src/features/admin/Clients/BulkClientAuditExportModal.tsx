import { useEffect, useMemo, useState } from 'react';

import { exportBulkClientAuditPackage, useGetPatientList } from '@api/patient';
import { IPatient } from '@api/types/patient.dto';
import { combineName, handleAxiosError, showToast } from '@helper/index';
import Button from '@lib/Common/Button';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

type BulkClientAuditExportModalProps = {
  isOpen: boolean;
  onClose: () => void;
};

type AuditCategoryKey = 'chats' | 'notes' | 'shifts' | 'files';

const CATEGORY_KEYS: AuditCategoryKey[] = ['chats', 'notes', 'shifts', 'files'];
const MAX_BULK_CLIENTS = 25;

const DEFAULT_SELECTED: Record<AuditCategoryKey, boolean> = {
  chats: true,
  notes: true,
  shifts: true,
  files: true
};

const checkboxClassName =
  'checkbox_icon size-4 shrink-0 appearance-none rounded border-2 border-border bg-input-background checked:border-primary checked:bg-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50';

const BulkClientAuditExportModal = ({
  isOpen,
  onClose
}: BulkClientAuditExportModalProps) => {
  const { t } = useTranslation('clients');
  const [selectedCategories, setSelectedCategories] =
    useState<Record<AuditCategoryKey, boolean>>(DEFAULT_SELECTED);
  const [selectedClientIds, setSelectedClientIds] = useState<Set<string>>(
    () => new Set()
  );
  const [clientSearch, setClientSearch] = useState('');
  const [isExporting, setIsExporting] = useState(false);

  const { data: clientsData, isLoading: isClientsLoading } = useGetPatientList(
    { limit: 1000, optionsOnly: true },
    { enabled: isOpen }
  );

  const clients = useMemo(() => {
    const rows = (clientsData as unknown as IPatient[] | undefined) ?? [];
    return rows
      .filter((c): c is IPatient & { id: string } => Boolean(c.id))
      .map((c) => ({
        id: c.id,
        name:
          combineName({ names: [c.firstName, c.lastName] }) ||
          t('audit.unknownClient')
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [clientsData, t]);

  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter((c) => c.name.toLowerCase().includes(q));
  }, [clients, clientSearch]);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedCategories({ ...DEFAULT_SELECTED });
    setSelectedClientIds(new Set());
    setClientSearch('');
    setIsExporting(false);
  }, [isOpen]);

  const selectedCategoryCount = useMemo(
    () => CATEGORY_KEYS.filter((key) => selectedCategories[key]).length,
    [selectedCategories]
  );
  const anyCategorySelected = selectedCategoryCount > 0;
  const allCategoriesSelected = selectedCategoryCount === CATEGORY_KEYS.length;
  const selectedClientCount = selectedClientIds.size;
  const allFilteredSelected =
    filteredClients.length > 0 &&
    filteredClients.every((c) => selectedClientIds.has(c.id));
  const canExport =
    anyCategorySelected &&
    selectedClientCount > 0 &&
    selectedClientCount <= MAX_BULK_CLIENTS;

  const toggleCategory = (key: AuditCategoryKey) => {
    if (isExporting) return;
    setSelectedCategories((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleAllCategories = (value: boolean) => {
    if (isExporting) return;
    setSelectedCategories({
      chats: value,
      notes: value,
      shifts: value,
      files: value
    });
  };

  const toggleClient = (id: string) => {
    if (isExporting) return;
    setSelectedClientIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        return next;
      }
      if (next.size >= MAX_BULK_CLIENTS) {
        showToast(
          t('audit.bulk.maxClients', { max: MAX_BULK_CLIENTS }),
          'ERROR'
        );
        return prev;
      }
      next.add(id);
      return next;
    });
  };

  const selectAllFiltered = () => {
    if (isExporting) return;
    setSelectedClientIds((prev) => {
      const next = new Set(prev);
      for (const client of filteredClients) {
        if (next.size >= MAX_BULK_CLIENTS) break;
        next.add(client.id);
      }
      if (
        filteredClients.some((c) => !prev.has(c.id)) &&
        next.size >= MAX_BULK_CLIENTS &&
        prev.size < MAX_BULK_CLIENTS
      ) {
        showToast(
          t('audit.bulk.maxClients', { max: MAX_BULK_CLIENTS }),
          'ERROR'
        );
      }
      return next;
    });
  };

  const clearClients = () => {
    if (isExporting) return;
    setSelectedClientIds(new Set());
  };

  const handleClose = () => {
    if (isExporting) return;
    onClose();
  };

  const handleExport = async () => {
    if (!canExport || isExporting) {
      if (selectedClientCount === 0) {
        showToast(t('audit.bulk.selectAtLeastOneClient'), 'ERROR');
      } else if (!anyCategorySelected) {
        showToast(t('audit.selectAtLeastOne'), 'ERROR');
      }
      return;
    }

    setIsExporting(true);
    try {
      await exportBulkClientAuditPackage({
        clientIds: [...selectedClientIds],
        chats: selectedCategories.chats,
        notes: selectedCategories.notes,
        shifts: selectedCategories.shifts,
        files: selectedCategories.files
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
      title={t('audit.bulk.title')}
      width="md"
      className="max-h-full w-[calc(100%-1rem)] sm:w-full sm:max-h-[min(88dvh,720px)]"
      parentTitleClassName="[&_.modalHeaderInnerRG]:!py-2.5 md:[&_.modalHeaderInnerRG]:!py-3"
      modalBodyRGClassName="flex min-h-0 flex-col !overflow-hidden !p-3 sm:!px-5 sm:!py-3.5"
      footerClassName="shrink-0"
      footerInnerClassName="!py-2.5 md:!py-3"
      footer={
        <div className="flex w-full flex-row items-center justify-between gap-3">
          <p className="min-w-0 flex-1 text-left text-xs text-muted-foreground">
            {t('audit.bulk.selectionSummary', {
              clients: selectedClientCount,
              max: MAX_BULK_CLIENTS,
              categories: selectedCategoryCount
            })}
          </p>
          <div className="flex shrink-0 flex-row items-center justify-end gap-2.5">
            <Button
              title={t('audit.cancel')}
              variant="outline"
              onClick={handleClose}
              isDisabled={isExporting}
              className="rounded-10px! min-w-24 px-5! py-2.5!"
              parentClassName="w-auto"
            />
            <Button
              title={t('audit.export')}
              variant="danger"
              onClick={() => void handleExport()}
              isDisabled={!canExport || isExporting}
              isLoading={isExporting}
              className="rounded-10px! min-w-24 px-5! py-2.5! font-semibold!"
              parentClassName="w-auto"
            />
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-xs leading-snug text-muted-foreground sm:text-sm">
          {t('audit.bulk.description')}
        </p>

        {/* Clients — stacked full-width */}
        <section className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <h3 className="text-sm font-semibold text-foreground">
                {t('audit.bulk.selectClients')}
              </h3>
              <span className="text-xs text-muted-foreground">
                {t('audit.bulk.clientsSelectedCount', {
                  count: selectedClientCount,
                  max: MAX_BULK_CLIENTS
                })}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                className="cursor-pointer text-xs font-medium text-primarybtn transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40"
                onClick={selectAllFiltered}
                disabled={
                  isExporting ||
                  filteredClients.length === 0 ||
                  selectedClientCount >= MAX_BULK_CLIENTS ||
                  allFilteredSelected
                }
              >
                {t('audit.selectAll')}
              </button>
              <span className="text-xs text-muted-foreground" aria-hidden>
                ·
              </span>
              <button
                type="button"
                className="cursor-pointer text-xs font-medium text-primarybtn transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40"
                onClick={clearClients}
                disabled={isExporting || selectedClientCount === 0}
              >
                {t('audit.clearAll')}
              </button>
            </div>
          </div>

          <div className="flex h-[min(10.5rem,26dvh)] flex-col overflow-hidden rounded-xl border border-border bg-card sm:h-[min(12rem,28dvh)]">
            <div className="shrink-0 border-b border-border px-2 py-1.5">
              <InputField
                type="Search"
                placeholder={t('audit.bulk.searchClients')}
                icon="search"
                iconFirst
                iconClassName="text-muted-foreground"
                onChange={(e) => setClientSearch(e.target.value)}
                value={clientSearch}
                parentClassName="w-full"
                isDisabled={isExporting}
              />
            </div>
            <ul
              className="scrollbar-dsp min-h-0 flex-1 overflow-y-auto overscroll-contain p-1 sm:p-1.5"
              role="listbox"
              aria-multiselectable
              aria-label={t('audit.bulk.selectClients')}
            >
              {isClientsLoading ? (
                <li className="px-3 py-2 text-sm text-muted-foreground">
                  {t('audit.bulk.loadingClients')}
                </li>
              ) : filteredClients.length === 0 ? (
                <li className="px-3 py-2 text-sm text-muted-foreground">
                  {t('audit.bulk.noClients')}
                </li>
              ) : (
                filteredClients.map((client) => {
                  const checked = selectedClientIds.has(client.id);
                  return (
                    <li key={client.id} role="option" aria-selected={checked}>
                      <label
                        className={clsx(
                          'flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 transition-colors sm:px-3',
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
                          onChange={() => toggleClient(client.id)}
                          disabled={isExporting}
                        />
                        <span className="min-w-0 truncate text-sm font-medium">
                          {client.name}
                        </span>
                      </label>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        </section>

        {/* Categories — stacked full-width below clients */}
        <section className="flex shrink-0 flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <h3 className="text-sm font-semibold text-foreground">
                {t('audit.selectCategories')}
              </h3>
              <span className="text-xs text-muted-foreground">
                {t('audit.selectedCount', {
                  count: selectedCategoryCount,
                  total: CATEGORY_KEYS.length
                })}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                className="cursor-pointer text-xs font-medium text-primarybtn transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40"
                onClick={() => toggleAllCategories(true)}
                disabled={isExporting || allCategoriesSelected}
              >
                {t('audit.selectAll')}
              </button>
              <span className="text-xs text-muted-foreground" aria-hidden>
                ·
              </span>
              <button
                type="button"
                className="cursor-pointer text-xs font-medium text-primarybtn transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40"
                onClick={() => toggleAllCategories(false)}
                disabled={isExporting || !anyCategorySelected}
              >
                {t('audit.clearAll')}
              </button>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <ul className="flex flex-col gap-0.5 p-1 sm:p-1.5">
              {CATEGORY_KEYS.map((key) => {
                const checked = selectedCategories[key];
                return (
                  <li key={key}>
                    <label
                      className={clsx(
                        'flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 transition-colors sm:px-3 sm:py-2',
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
                        onChange={() => toggleCategory(key)}
                        disabled={isExporting}
                      />
                      <span className="text-sm font-medium leading-snug">
                        {t(`audit.categories.${key}`)}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
            <p className="border-t border-border px-3 py-1.5 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              {t('audit.bulk.formatHint')}
            </p>
          </div>
        </section>
      </div>
    </Modal>
  );
};

export default BulkClientAuditExportModal;

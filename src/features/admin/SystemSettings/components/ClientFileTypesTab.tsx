import { useState, type ChangeEvent } from 'react';

import {
  useCreateClientFileType,
  useDeleteClientFileType,
  useGetClientFileTypesPaginated,
  useUpdateClientFileType
} from '@api/clientFileTypes';
import {
  ClientFileTypeDTO,
  ClientFileTypesPageDTO
} from '@api/types/clientFileType.dto';
import { GRID_VIEW_PAGE_SIZE } from '@constant/index';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import CheckboxField from '@lib/Common/CheckBox';
import CustomDatePicker from '@lib/Common/CustomDatePicker';
import DeleteModal from '@lib/Common/DeleteModal';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import { ServerListPagination } from '@lib/Common/ServerListPagination';
import { useTableManagement } from '@lib/Common/Table';
import { useTranslation } from 'react-i18next';

import {
  addCalendarYearsToDateISO,
  formatLocalDateISO,
  getCurrentDateISO
} from '@/helper/dateUtils';

type FormState = {
  name: string;
  effectiveDate: string;
  hasExpirationDate: boolean;
  expirationDate: string;
  isRequired: boolean;
};

const emptyForm: FormState = {
  name: '',
  effectiveDate: '',
  hasExpirationDate: false,
  expirationDate: '',
  isRequired: false
};

const defaultExpirationFromEffective = (effectiveDate: string): string =>
  addCalendarYearsToDateISO(effectiveDate || getCurrentDateISO(), 1);

/**
 * The list endpoint answers with `{ data: { rows, total } }`, but the shape is
 * read defensively so an unwrapped page still resolves.
 */
const readClientFileTypesPage = (
  payload: unknown
): { rows: ClientFileTypeDTO[]; total: number } => {
  if (!payload || typeof payload !== 'object') return { rows: [], total: 0 };
  const envelope = payload as { data?: unknown };
  const page = (
    envelope.data && typeof envelope.data === 'object' ? envelope.data : payload
  ) as Partial<ClientFileTypesPageDTO>;
  const rows = Array.isArray(page.rows) ? page.rows : [];
  return {
    rows,
    total: typeof page.total === 'number' ? page.total : rows.length
  };
};

const toIsoDate = (date: Date | string | null | undefined): string => {
  if (!date) return '';
  if (typeof date === 'string') return date.slice(0, 10);
  return formatLocalDateISO(date);
};

/** Hook wrapper so useTableManagement can call a named hook (rules-of-hooks). */
function useClientFileTypesTabPage(params: object) {
  return useGetClientFileTypesPaginated({
    ...(params as { page: number; limit: number; search?: string }),
    includeInactive: true
  });
}

const ClientFileTypesTab = () => {
  const { t } = useTranslation(['systemSettings', 'common']);
  const perm = usePermission('SETTINGS');
  const {
    apiData,
    currentPage,
    pageSize,
    setCurrentPage,
    setPageSize,
    searchQuery,
    setSearchQuery
  } = useTableManagement<ClientFileTypeDTO[], object>({
    apiCall: useClientFileTypesTabPage,
    initialQueryParams: {
      page: 1,
      limit: GRID_VIEW_PAGE_SIZE
    },
    defaultPageSize: GRID_VIEW_PAGE_SIZE
  });
  const { rows: clientFileTypes, total } = readClientFileTypesPage(
    apiData.data
  );
  const isLoading = apiData.isLoading;
  const { mutateAsync: createClientFileType, isPending: isCreating } =
    useCreateClientFileType();
  const { mutateAsync: updateClientFileType, isPending: isUpdating } =
    useUpdateClientFileType();
  const { mutateAsync: deleteClientFileType, isPending: isDeleting } =
    useDeleteClientFileType();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<ClientFileTypeDTO | null>(null);
  const [rowToDelete, setRowToDelete] = useState<ClientFileTypeDTO | null>(
    null
  );
  const [form, setForm] = useState<FormState>(emptyForm);
  const [error, setError] = useState('');

  const isSaving = isCreating || isUpdating;
  const trimmedName = form.name.trim();

  const resetForm = () => {
    setForm(emptyForm);
    setEditingRow(null);
    setError('');
  };

  const closeModal = () => {
    setIsModalOpen(false);
    resetForm();
  };

  const openCreate = () => {
    setEditingRow(null);
    setForm({
      ...emptyForm,
      effectiveDate: getCurrentDateISO()
    });
    setError('');
    setIsModalOpen(true);
  };

  const openEdit = (row: ClientFileTypeDTO) => {
    setEditingRow(row);
    setForm({
      name: row.name,
      effectiveDate: row.effectiveDate,
      hasExpirationDate: Boolean(row.expirationDate),
      expirationDate: row.expirationDate ?? '',
      isRequired: row.isRequired
    });
    setError('');
    setIsModalOpen(true);
  };

  const ensureValid = (): boolean => {
    if (!trimmedName) {
      setError(t('clientFileTypes.errors.nameRequired'));
      return false;
    }
    if (!form.effectiveDate) {
      setError(t('clientFileTypes.errors.effectiveDateRequired'));
      return false;
    }
    if (form.hasExpirationDate && form.expirationDate) {
      if (form.expirationDate < form.effectiveDate) {
        setError(t('clientFileTypes.errors.expirationBeforeEffective'));
        return false;
      }
    }
    return true;
  };

  const handleSave = async () => {
    if (!ensureValid()) return;

    const payload = {
      name: trimmedName,
      effectiveDate: form.effectiveDate,
      hasExpirationDate: form.hasExpirationDate,
      ...(form.hasExpirationDate && form.expirationDate
        ? { expirationDate: form.expirationDate }
        : {}),
      isRequired: form.isRequired,
      isActive: true
    };

    try {
      if (editingRow) {
        await updateClientFileType({ id: editingRow.id, data: payload });
      } else {
        await createClientFileType(payload);
      }
      closeModal();
    } catch {
      // toast is handled by mutation wrapper
    }
  };

  const handleConfirmDelete = async () => {
    if (!rowToDelete) return;
    try {
      await deleteClientFileType(rowToDelete.id);
      setRowToDelete(null);
    } catch {
      // toast is handled by mutation wrapper
    }
  };

  const handleSearchChange = (event: ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(event.target.value);
    setCurrentPage(1);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted-foreground text-sm leading-5">
          {t('clientFileTypes.description')}
        </p>
        {perm.canCreate && (
          <Button
            type="button"
            variant="filled"
            title={t('clientFileTypes.addType')}
            icon={
              <Icon name="plus" className="icon-wrapper h-4 w-4 text-white" />
            }
            isIconFirst
            onClick={openCreate}
            className="rounded-10px! whitespace-nowrap"
          />
        )}
      </div>

      <InputField
        type="search"
        placeholder={t('clientFileTypes.searchPlaceholder')}
        value={searchQuery}
        onChange={handleSearchChange}
        parentClassName="md:w-80"
      />

      {isLoading ? (
        <p className="text-muted-foreground text-sm">
          {t('clientFileTypes.loading')}
        </p>
      ) : clientFileTypes.length === 0 ? (
        <div className="rounded-10px border border-border bg-muted/30 px-4 py-6 text-center text-sm text-muted-foreground">
          {t('clientFileTypes.empty')}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-14px border border-border">
          <div className="grid min-w-[720px] grid-cols-[minmax(150px,1fr)_130px_130px_100px_130px_150px] gap-3 bg-muted px-4 py-3 text-xs font-semibold text-muted-foreground">
            <span>{t('clientFileTypes.columns.name')}</span>
            <span>{t('clientFileTypes.columns.effective')}</span>
            <span>{t('clientFileTypes.columns.expiration')}</span>
            <span>{t('clientFileTypes.columns.required')}</span>
            <span>{t('clientFileTypes.columns.status')}</span>
            <span className="text-right">
              {t('clientFileTypes.columns.action')}
            </span>
          </div>
          {clientFileTypes.map((row) => (
            <div
              key={row.id}
              className="grid min-w-[720px] grid-cols-[minmax(150px,1fr)_130px_130px_100px_130px_150px] items-center gap-3 border-t border-border px-4 py-3 text-sm"
            >
              <span className="font-medium text-foreground">{row.name}</span>
              <span className="text-muted-foreground">{row.effectiveDate}</span>
              <span className="text-muted-foreground">
                {row.expirationDate ?? t('shared.none')}
              </span>
              <span className="text-muted-foreground">
                {row.isRequired ? t('shared.yes') : t('shared.no')}
              </span>
              <span
                className={
                  row.isActive
                    ? 'text-greendark font-medium'
                    : 'text-red font-medium'
                }
              >
                {row.isActive ? t('shared.active') : t('shared.inactive')}
              </span>
              <div className="flex justify-end gap-2">
                {perm.canEdit && (
                  <Button
                    type="button"
                    variant="none"
                    onClick={() => openEdit(row)}
                    className="rounded-md! border border-border p-2!"
                    tooltip={t('clientFileTypes.editTooltip')}
                    aria-label={t('clientFileTypes.editAriaLabel', {
                      name: row.name
                    })}
                    icon={
                      <Icon
                        name="edit"
                        className="icon-wrapper h-4 w-4 text-muted-foreground"
                      />
                    }
                  />
                )}
                {perm.canDelete && (
                  <Button
                    type="button"
                    variant="none"
                    onClick={() => setRowToDelete(row)}
                    className="rounded-md! border border-border p-2! hover:bg-red-50"
                    tooltip={t('clientFileTypes.deleteTooltip')}
                    aria-label={t('clientFileTypes.deleteAriaLabel', {
                      name: row.name
                    })}
                    icon={
                      <Icon
                        name="delete"
                        className="icon-wrapper h-4 w-4 text-red"
                      />
                    }
                  />
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <ServerListPagination
        enabled
        isLoading={isLoading}
        totalCount={total}
        pageIndex={currentPage}
        pageSize={pageSize}
        onPageChange={setCurrentPage}
        onPageSizeChange={setPageSize}
      />

      <Modal
        isOpen={isModalOpen}
        onClose={closeModal}
        title={
          editingRow
            ? t('clientFileTypes.editType')
            : t('clientFileTypes.addType')
        }
        width="sm"
        id="client-file-types-modal"
        footer={
          <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              title={t('common:buttons.cancel')}
              onClick={closeModal}
              className="rounded-10px! w-full sm:w-auto"
            />
            <Button
              type="button"
              variant="filled"
              title={
                editingRow
                  ? t('clientFileTypes.saveChanges')
                  : t('clientFileTypes.createType')
              }
              isLoading={isSaving}
              isDisabled={isSaving}
              onClick={handleSave}
              className="rounded-10px! w-full sm:w-auto"
            />
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <InputField
            name="clientFileTypeName"
            type="text"
            label={t('shared.name')}
            placeholder={t('clientFileTypes.namePlaceholder')}
            value={form.name}
            onChange={(e) => {
              setForm((prev) => ({
                ...prev,
                name: e.target.value
              }));
              if (error) setError('');
            }}
            isRequired
          />

          <CustomDatePicker
            id="clientFileTypeEffectiveDate"
            label={t('clientFileTypes.effectiveDate')}
            selected={form.effectiveDate ? new Date(form.effectiveDate) : null}
            onChange={(date: Date | string) => {
              setForm((prev) => ({
                ...prev,
                effectiveDate: toIsoDate(date),
                expirationDate:
                  prev.hasExpirationDate && !prev.expirationDate
                    ? defaultExpirationFromEffective(toIsoDate(date))
                    : prev.expirationDate
              }));
              if (error) setError('');
            }}
            isRequired
            placeholderText={t('clientFileTypes.datePlaceholder')}
            dateFormat="dd/MM/yyyy"
            portalRootId="client-file-types-modal"
          />

          <CheckboxField
            id="client-file-type-has-expiration"
            label={t('clientFileTypes.enableExpirationDate')}
            isChecked={form.hasExpirationDate}
            onChange={(e) => {
              setForm((prev) => ({
                ...prev,
                hasExpirationDate: e.target.checked,
                expirationDate: e.target.checked
                  ? prev.expirationDate ||
                    defaultExpirationFromEffective(
                      prev.effectiveDate || getCurrentDateISO()
                    )
                  : ''
              }));
              if (error) setError('');
            }}
          />

          {form.hasExpirationDate && (
            <CustomDatePicker
              id="clientFileTypeExpirationDate"
              label={t('clientFileTypes.expirationDate')}
              selected={
                form.expirationDate ? new Date(form.expirationDate) : null
              }
              onChange={(date: Date | string) => {
                setForm((prev) => ({
                  ...prev,
                  expirationDate: toIsoDate(date)
                }));
                if (error) setError('');
              }}
              placeholderText={t('clientFileTypes.datePlaceholder')}
              dateFormat="dd/MM/yyyy"
              portalRootId="client-file-types-modal"
            />
          )}

          <CheckboxField
            id="client-file-type-required"
            label={t('clientFileTypes.requiredForClientSave')}
            isChecked={form.isRequired}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, isRequired: e.target.checked }))
            }
          />

          {error && <p className="text-xs text-red-500">{error}</p>}
        </div>
      </Modal>

      <DeleteModal
        isOpen={Boolean(rowToDelete)}
        onClose={() => setRowToDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
        title={t('clientFileTypes.deleteTitle')}
        description={
          rowToDelete
            ? t('clientFileTypes.deleteDescription', { name: rowToDelete.name })
            : ''
        }
        isLoading={isDeleting}
      />
    </div>
  );
};

export default ClientFileTypesTab;

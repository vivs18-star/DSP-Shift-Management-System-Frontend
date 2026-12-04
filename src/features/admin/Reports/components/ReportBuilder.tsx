import { useMemo } from 'react';

import { useGetPatientList } from '@api/patient';
import { IPatient } from '@api/types/patient.dto';
import { USER_ROLE, UserDTO } from '@api/types/user.dto';
import { useGetUserList } from '@api/user';
import { combineName } from '@helper/index';
import Button from '@lib/Common/Button';
import CheckboxField from '@lib/Common/CheckBox';
import CustomDatePicker from '@lib/Common/CustomDatePicker';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import { ServerListPagination } from '@lib/Common/ServerListPagination';
import Table from '@lib/Common/Table';
import { ColumnDef } from '@tanstack/react-table';
import { useTranslation } from 'react-i18next';

import {
  defaultDefinitionForSource,
  getFilterSupport,
  GROUPABLE_FIELDS,
  resolveSourceKey
} from '../reportDefinition';

import type {
  ReportDefinition,
  ReportFieldDTO,
  ReportFolderDTO,
  ReportPreviewDTO,
  ReportSourceDTO,
  ReportSourceKey
} from '@api/types/savedReport.dto';

type SelectOption = { label: string; value: string };

type ReportBuilderProps = {
  name: string;
  onNameChange: (name: string) => void;
  folders: ReportFolderDTO[];
  folderId?: string | null;
  onFolderChange: (folderId: string) => void;
  catalog: ReportSourceDTO[];
  definition: ReportDefinition;
  onDefinitionChange: (next: ReportDefinition) => void;
  preview?: ReportPreviewDTO | null;
  isRunning?: boolean;
  isSaving?: boolean;
  isExporting?: boolean;
  canSave: boolean;
  pageIndex: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onRun: () => void;
  onSave: () => void;
  onClose: () => void;
  onExport: (format: 'csv' | 'excel') => void;
  showOnDashboard: boolean;
  dashboardColumnKeys: string[];
  onShowOnDashboardChange: (checked: boolean) => void;
  onDashboardColumnsChange: (keys: string[]) => void;
};

const toOptions = (fields: ReportFieldDTO[]): OptionTypeGlobal[] =>
  fields.map((field) => ({ value: field.key, label: field.label }));

const ReportBuilder = ({
  name,
  onNameChange,
  folders,
  folderId,
  onFolderChange,
  catalog,
  definition,
  onDefinitionChange,
  preview,
  isRunning,
  isSaving,
  isExporting,
  canSave,
  pageIndex,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onRun,
  onSave,
  onClose,
  onExport,
  showOnDashboard,
  dashboardColumnKeys,
  onShowOnDashboardChange,
  onDashboardColumnsChange
}: ReportBuilderProps) => {
  const { t } = useTranslation(['reports', 'common']);
  const sourceKey = resolveSourceKey(definition);
  const source = catalog.find((item) => item.key === sourceKey);
  const filterSupport = getFilterSupport(definition);
  const fieldOptions = toOptions(source?.fields ?? []);
  const selectedColumns = definition.columns
    .map((column) => fieldOptions.find((option) => option.value === column.key))
    .filter((option): option is OptionTypeGlobal => Boolean(option));
  const dashboardColumnOptions: OptionTypeGlobal[] = definition.columns.map(
    (column) => ({
      value: column.key,
      label:
        column.label ||
        source?.fields.find((field) => field.key === column.key)?.label ||
        column.key
    })
  );
  const dateField = filterSupport.dateField;

  const { data: userData } = useGetUserList<UserDTO>({
    userType: USER_ROLE.DSP,
    limit: 1000
  });
  const caregiverOptions =
    userData?.rows
      ?.map((user) => ({
        label: combineName({ names: [user.firstName, user.lastName] }),
        value: user.id!
      }))
      .filter((option): option is SelectOption => Boolean(option.value)) || [];

  const { data: clientsData } = useGetPatientList({
    limit: 1000,
    optionsOnly: true
  });
  const clientOptions =
    ((clientsData as unknown as IPatient[]) || []).map((client) => ({
      label: combineName({ names: [client.firstName, client.lastName] }),
      value: client.id!
    })) || [];

  const dspFilter = definition.filters?.find(
    (filter) => filter.field === 'dspName'
  );
  const clientFilter = definition.filters?.find(
    (filter) => filter.field === 'clientName'
  );
  const dateFilter = dateField
    ? definition.filters?.find((filter) => filter.field === dateField)
    : undefined;
  const dateValue = Array.isArray(dateFilter?.value) ? dateFilter.value : [];
  const startDate = dateValue[0] ? new Date(String(dateValue[0])) : null;
  const endDate = dateValue[1] ? new Date(String(dateValue[1])) : null;

  const selectedDsp = caregiverOptions.filter((option) =>
    (Array.isArray(dspFilter?.value) ? dspFilter.value : []).includes(
      option.value
    )
  );
  const selectedClients = clientOptions.filter((option) =>
    (Array.isArray(clientFilter?.value) ? clientFilter.value : []).includes(
      option.value
    )
  );

  const updateFilter = (
    field: string,
    op: 'in' | 'between',
    value: unknown
  ) => {
    const filters = (definition.filters ?? []).filter(
      (filter) => filter.field !== field
    );
    const empty =
      value == null || (Array.isArray(value) && value.every((item) => !item));
    onDefinitionChange({
      ...definition,
      filters: empty ? filters : [...filters, { field, op, value }]
    });
  };

  const applyExclusiveMulti = (
    field: string,
    selected: SelectOption[],
    allValue: string
  ) => {
    if (selected.some((option) => option.value === allValue)) {
      updateFilter(field, 'in', [allValue]);
      return;
    }
    updateFilter(
      field,
      'in',
      selected
        .filter((option) => option.value !== allValue)
        .map((option) => option.value)
    );
  };

  const columns: ColumnDef<Record<string, string>>[] = useMemo(
    () =>
      (preview?.columns ?? definition.columns).map((column) => ({
        accessorKey: column.key,
        header: column.label || column.key,
        cell: ({ row }) => row.original[column.key] || t('notAvailable')
      })),
    [definition.columns, preview?.columns, t]
  );

  const groupField = definition.groupBy?.[0];
  const groupedRows = useMemo(() => {
    if (!groupField || !preview?.rows.length) return null;
    const groups = new Map<string, Record<string, string>[]>();
    for (const row of preview.rows) {
      const key = `${row[groupField] ?? ''}`.trim() || t('notAvailable');
      const rows = groups.get(key) ?? [];
      rows.push(row);
      groups.set(key, rows);
    }
    return [...groups.entries()];
  }, [groupField, preview?.rows, t]);

  if (catalog.length === 0) {
    return (
      <div className="bg-card rounded-14px p-5 border border-border">
        <p className="text-sm text-muted-foreground">{t('builder.noSource')}</p>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-14px p-5 border border-border flex flex-col gap-5">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div className="flex-1">
          <h2 className="text-base font-semibold text-foreground mb-1">
            {t('builder.title')}
          </h2>
          <p className="text-sm text-muted-foreground mb-3">
            {folderId
              ? t('builder.savingTo', {
                  folder:
                    folders.find((folder) => folder.id === folderId)?.name ??
                    t('builder.unknownFolder')
                })
              : t('builder.pickFolder')}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label={t('builder.folder')}
              isRequired
              options={folders.map((folder) => ({
                value: folder.id,
                label: folder.name
              }))}
              value={
                folderId
                  ? {
                      value: folderId,
                      label:
                        folders.find((folder) => folder.id === folderId)
                          ?.name || t('builder.unknownFolder')
                    }
                  : null
              }
              onChange={(value) => {
                const next = (value as OptionTypeGlobal | null)?.value;
                if (next) onFolderChange(next);
              }}
            />
            <InputField
              type="text"
              label={t('builder.name')}
              isRequired
              placeholder={t('builder.namePlaceholder')}
              value={name}
              onChange={(event) => onNameChange(event.target.value)}
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {canSave ? (
            <Button
              variant="filled"
              title={
                folderId
                  ? t('builder.saveToFolder', {
                      folder:
                        folders.find((folder) => folder.id === folderId)
                          ?.name ?? t('builder.unknownFolder')
                    })
                  : t('builder.save')
              }
              isLoading={isSaving}
              isDisabled={!folderId}
              onClick={onSave}
              className="rounded-lg! px-4! py-2.5!"
            />
          ) : null}
          <Button
            variant="outline"
            title={t('builder.close')}
            onClick={onClose}
            className="rounded-lg! px-3! py-2.5!"
          />
          <Button
            variant="outline"
            title={t('builder.exportCsv')}
            isLoading={isExporting}
            icon={<Icon name="csv" className="icon-wrapper w-4 h-4" />}
            isIconFirst
            onClick={() => onExport('csv')}
            className="rounded-lg! px-3! py-2.5!"
          />
          <Button
            variant="outline"
            title={t('builder.exportExcel')}
            isLoading={isExporting}
            icon={<Icon name="excel" className="icon-wrapper w-4 h-4" />}
            isIconFirst
            onClick={() => onExport('excel')}
            className="rounded-lg! px-3! py-2.5!"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <section className="border border-border rounded-xl p-4">
          <h3 className="text-sm font-semibold mb-3">
            {t('builder.source')}
            <span className="text-red-500 font-medium"> *</span>
          </h3>
          <Select
            isRequired
            options={catalog.map((item) => ({
              value: item.key,
              label: item.label
            }))}
            value={{
              value: sourceKey,
              label: source?.label || sourceKey
            }}
            onChange={(value) => {
              const next = (value as OptionTypeGlobal | null)?.value;
              if (!next || next === sourceKey) return;
              onDefinitionChange(
                defaultDefinitionForSource(next as ReportSourceKey, catalog)
              );
            }}
          />
          <p className="text-xs text-muted-foreground mt-2">
            {t('builder.sourceHint')}
          </p>
        </section>

        <section className="border border-border rounded-xl p-4">
          <h3 className="text-sm font-semibold mb-3">
            {t('builder.columns')}
            <span className="text-red-500 font-medium"> *</span>
          </h3>
          <Select
            isMulti
            isRequired
            options={fieldOptions}
            value={selectedColumns}
            placeholder={t('builder.addField')}
            onChange={(value) => {
              const selected = (value as OptionTypeGlobal[]) ?? [];
              onDefinitionChange({
                ...definition,
                columns: selected.map((option) => ({
                  key: option.value,
                  label: option.label
                }))
              });
            }}
          />
          {definition.columns.length === 0 ? (
            <p className="text-xs text-muted-foreground mt-2">
              {t('builder.noColumns')}
            </p>
          ) : null}
        </section>

        <section className="border border-border rounded-xl p-4">
          <h3 className="text-sm font-semibold mb-3">{t('builder.filters')}</h3>
          <div className="flex flex-col gap-3">
            {filterSupport.dsp ? (
              <Select
                label={t('filters.dsp')}
                isRequired={filterSupport.requiresPeople}
                isMulti
                options={[
                  { label: t('filters.allDsp'), value: 'all' },
                  ...caregiverOptions
                ]}
                value={
                  Array.isArray(dspFilter?.value) &&
                  dspFilter?.value[0] === 'all'
                    ? [{ label: t('filters.allDsp'), value: 'all' }]
                    : selectedDsp
                }
                onChange={(value) =>
                  applyExclusiveMulti(
                    'dspName',
                    (value as SelectOption[]) ?? [],
                    'all'
                  )
                }
              />
            ) : null}
            {filterSupport.client ? (
              <Select
                label={t('filters.client')}
                isRequired={filterSupport.requiresPeople}
                isMulti
                options={[
                  { label: t('filters.allClients'), value: 'all' },
                  ...clientOptions
                ]}
                value={
                  Array.isArray(clientFilter?.value) &&
                  clientFilter?.value[0] === 'all'
                    ? [{ label: t('filters.allClients'), value: 'all' }]
                    : selectedClients
                }
                onChange={(value) =>
                  applyExclusiveMulti(
                    'clientName',
                    (value as SelectOption[]) ?? [],
                    'all'
                  )
                }
              />
            ) : null}
            {dateField ? (
              <div>
                <label className="text-muted-foreground text-sm font-medium leading-5 block mb-2">
                  {sourceKey === 'SHIFTS'
                    ? t('filters.dateRange')
                    : t('filters.createdRange')}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <CustomDatePicker
                    selected={startDate}
                    onChange={(date) =>
                      updateFilter(dateField, 'between', [
                        date ? new Date(date as Date).toISOString() : '',
                        dateValue[1] ?? ''
                      ])
                    }
                    placeholderText={t('filters.datePlaceholder')}
                    isClearable
                    portalRootId="body"
                  />
                  <CustomDatePicker
                    selected={endDate}
                    onChange={(date) =>
                      updateFilter(dateField, 'between', [
                        dateValue[0] ?? '',
                        date ? new Date(date as Date).toISOString() : ''
                      ])
                    }
                    placeholderText={t('filters.datePlaceholder')}
                    isClearable
                    portalRootId="body"
                  />
                </div>
              </div>
            ) : null}
          </div>
        </section>

        <section className="border border-border rounded-xl p-4">
          <h3 className="text-sm font-semibold mb-3">{t('builder.sort')}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-end">
            <Select
              label={t('builder.sortBy')}
              placeholder={t('filters.select')}
              options={fieldOptions.filter(
                (option) =>
                  source?.fields.find((field) => field.key === option.value)
                    ?.sortable
              )}
              value={
                fieldOptions.find(
                  (option) => option.value === definition.sort?.[0]?.field
                ) ?? null
              }
              onChange={(value) => {
                const field = (value as OptionTypeGlobal | null)?.value;
                onDefinitionChange({
                  ...definition,
                  sort: field
                    ? [{ field, dir: definition.sort?.[0]?.dir ?? 'desc' }]
                    : []
                });
              }}
              isClearable
            />
            {definition.sort?.[0]?.field ? (
              <Button
                variant="outline"
                title={
                  definition.sort[0].dir === 'asc'
                    ? t('builder.sortAsc')
                    : t('builder.sortDesc')
                }
                onClick={() => {
                  const current = definition.sort![0];
                  onDefinitionChange({
                    ...definition,
                    sort: [
                      {
                        field: current.field,
                        dir: current.dir === 'asc' ? 'desc' : 'asc'
                      }
                    ]
                  });
                }}
                className="rounded-lg! px-3! py-2.5!"
              />
            ) : null}
          </div>
          <div className="mt-3">
            <Select
              label={t('builder.groupBy')}
              placeholder={t('filters.select')}
              options={fieldOptions.filter((option) =>
                (GROUPABLE_FIELDS[sourceKey] ?? []).includes(option.value)
              )}
              value={
                fieldOptions.find(
                  (option) => option.value === definition.groupBy?.[0]
                ) ?? null
              }
              onChange={(value) => {
                const field = (value as OptionTypeGlobal | null)?.value;
                onDefinitionChange({
                  ...definition,
                  groupBy: field ? [field] : []
                });
              }}
              isClearable
            />
          </div>
          <div className="mt-3">
            <InputField
              type="text"
              label={t('builder.search')}
              placeholder={t('builder.searchPlaceholder')}
              value={definition.search ?? ''}
              onChange={(event) =>
                onDefinitionChange({
                  ...definition,
                  search: event.target.value
                })
              }
            />
          </div>
        </section>
      </div>

      <section className="border border-border rounded-xl p-4">
        <h3 className="text-sm font-semibold mb-3">
          {t('builder.dashboardSummary')}
        </h3>
        <CheckboxField
          id="report-builder-show-on-dashboard"
          label={t('library.showOnDashboard')}
          isChecked={showOnDashboard}
          onChange={(event) => onShowOnDashboardChange(event.target.checked)}
        />
        {showOnDashboard ? (
          <div className="mt-3">
            <Select
              label={t('library.dashboardColumns')}
              isMulti
              options={dashboardColumnOptions}
              value={dashboardColumnOptions.filter((option) =>
                dashboardColumnKeys.includes(option.value)
              )}
              placeholder={t('filters.select')}
              onChange={(value) =>
                onDashboardColumnsChange(
                  ((value as OptionTypeGlobal[]) ?? []).map(
                    (option) => option.value
                  )
                )
              }
            />
            <p className="text-xs text-muted-foreground mt-2">
              {t('builder.dashboardHint')}
            </p>
          </div>
        ) : null}
      </section>

      <div className="border border-border rounded-xl p-4">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h3 className="text-sm font-semibold">{t('builder.results')}</h3>
          <Button
            variant="filled"
            title={t('builder.run')}
            isLoading={isRunning}
            onClick={onRun}
            className="rounded-lg! px-4! py-2.5!"
          />
        </div>
        {!preview || preview.rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('builder.noData')}</p>
        ) : groupedRows ? (
          <div className="flex flex-col gap-4">
            {groupedRows.map(([label, rows]) => (
              <div key={label}>
                <p className="text-sm font-semibold mb-2">{label}</p>
                <Table
                  data={rows}
                  columns={columns}
                  className="w-full"
                  pagination={false}
                  pageIndex={0}
                  pageSize={rows.length}
                  totalCount={rows.length}
                  sorting={[]}
                  setSorting={() => undefined}
                  isLoading={isRunning}
                />
              </div>
            ))}
            <ServerListPagination
              totalCount={preview.total}
              pageIndex={pageIndex}
              pageSize={pageSize}
              onPageChange={onPageChange}
              onPageSizeChange={onPageSizeChange}
            />
          </div>
        ) : (
          <Table
            data={preview.rows}
            columns={columns}
            className="w-full"
            pageIndex={pageIndex}
            pageSize={pageSize}
            totalCount={preview.total}
            onPageChange={onPageChange}
            onPageSizeChange={onPageSizeChange}
            sorting={[]}
            setSorting={() => undefined}
            isLoading={isRunning}
          />
        )}
      </div>
    </div>
  );
};

export default ReportBuilder;

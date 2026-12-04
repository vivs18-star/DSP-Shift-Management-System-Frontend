import { useEffect, useMemo, useState, type ReactNode } from 'react';

import {
  useApproveBlackoutException,
  useBlackoutTimes,
  useCreateBlackoutTime,
  useDeleteBlackoutTime,
  useDenyBlackoutException,
  usePendingBlackoutExceptions,
  useUpdateBlackoutTime
} from '@api/blackoutTime';
import { useGetPatientList } from '@api/patient';
import { useGetSystemConfigByCategory } from '@api/systemConfig';
import { SYSTEM_CONFIG_CATEGORY } from '@constant/index';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import DeleteModal from '@lib/Common/DeleteModal';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';

import { combineName, handleAxiosError, showToast } from '@/helper';

import BlackoutFilterBar from './BlackoutFilterBar';
import {
  EMPTY_BLACKOUT_LIST_FILTERS,
  blackoutExceptionMatchesFilters,
  blackoutRuleMatchesFilters,
  collectBlackoutFilterChoices,
  type BlackoutListFilterState
} from './blackoutListFilters';
import BlackoutLocationFields from './BlackoutLocationFields';

import type { PaginatedData } from '@api/types';
import type { BlackoutTimeDTO } from '@api/types/blackoutTime.dto';
import type { IClient } from '@api/types/patient.dto';
import type { SystemConfigItem } from '@api/types/systemConfig.dto';

type BlackoutViewTab = 'rules' | 'exceptions';

const DAY_OPTIONS = [
  { value: 1, key: 'mon' },
  { value: 2, key: 'tue' },
  { value: 3, key: 'wed' },
  { value: 4, key: 'thu' },
  { value: 5, key: 'fri' },
  { value: 6, key: 'sat' },
  { value: 0, key: 'sun' }
] as const;

const CHECKBOX_CLASS =
  'checkbox_icon absolute inset-0 size-4 appearance-none border-2 border-border rounded-md bg-input-background checked:bg-primary checked:border-primary focus:ring-2 focus:ring-primary/30 cursor-pointer';

function openNativePicker(input: HTMLInputElement) {
  try {
    input.showPicker?.();
  } catch {
    // Some browsers only allow showPicker during direct user gestures.
  }
}

function FieldHint({ children }: { children: ReactNode }) {
  return (
    <span className="text-xs text-muted-foreground leading-4">{children}</span>
  );
}

const emptyForm = {
  reason: '',
  startDate: '',
  endDate: '',
  daysOfWeek: [1, 2, 3, 4, 5] as number[],
  startTime: '08:00',
  endTime: '15:00',
  applyToAllClients: true,
  clientIds: [] as string[],
  counties: [] as string[],
  cities: [] as string[],
  schools: [] as string[],
  isActive: true
};

export default function BlackoutTimes() {
  const { t } = useTranslation('blackoutTimes');
  const perm = usePermission('BLACKOUT_TIMES');
  const { data: blackouts = [], isLoading } = useBlackoutTimes(perm.canView);
  const { data: pending = [], isFetched: isPendingFetched } =
    usePendingBlackoutExceptions(perm.canView);
  const { data: clientsData } = useGetPatientList({ optionsOnly: true });
  const { data: schoolItems } = useGetSystemConfigByCategory(
    SYSTEM_CONFIG_CATEGORY.SCHOOL
  );

  const createMutation = useCreateBlackoutTime();
  const updateMutation = useUpdateBlackoutTime();
  const deleteMutation = useDeleteBlackoutTime();
  const approveMutation = useApproveBlackoutException();
  const denyMutation = useDenyBlackoutException();

  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<BlackoutViewTab>(() =>
    searchParams.get('tab') === 'exceptions' ? 'exceptions' : 'rules'
  );
  const [focusedExceptionId, setFocusedExceptionId] = useState(() =>
    searchParams.get('exceptionId')
  );
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editing, setEditing] = useState<BlackoutTimeDTO | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [denyTargetId, setDenyTargetId] = useState<string | null>(null);
  const [denialReason, setDenialReason] = useState('');
  const [processingExceptionId, setProcessingExceptionId] = useState<
    string | null
  >(null);
  const [deleteTarget, setDeleteTarget] = useState<BlackoutTimeDTO | null>(
    null
  );
  const [listFilters, setListFilters] = useState<BlackoutListFilterState>(
    EMPTY_BLACKOUT_LIST_FILTERS
  );

  const clientRows = useMemo(() => {
    const raw = clientsData as
      | IClient[]
      | PaginatedData<IClient>
      | { data?: IClient[] | PaginatedData<IClient> }
      | undefined;
    const nested = raw && !Array.isArray(raw) && 'data' in raw ? raw.data : raw;
    const rows = Array.isArray(nested)
      ? nested
      : ((nested as PaginatedData<IClient> | undefined)?.rows ?? []);
    return rows.filter((c) => c?.id);
  }, [clientsData]);

  const clientOptions = useMemo(() => {
    return clientRows.map((c) => ({
      value: c.id,
      label: combineName({ names: [c.firstName, c.lastName] })
    }));
  }, [clientRows]);

  const schoolOptions = useMemo(
    () =>
      ((schoolItems as SystemConfigItem[]) ?? [])
        .filter((s) => s.isActive)
        .map((s) => ({ label: s.label, value: s.label })),
    [schoolItems]
  );
  const filterChoices = useMemo(
    () =>
      collectBlackoutFilterChoices({
        rules: blackouts,
        exceptions: pending,
        schools: schoolOptions.map((option) => option.value)
      }),
    [blackouts, pending, schoolOptions]
  );
  const countyOptions = useMemo(
    () => filterChoices.counties.map((value) => ({ label: value, value })),
    [filterChoices.counties]
  );
  const cityOptions = useMemo(
    () => filterChoices.cities.map((value) => ({ label: value, value })),
    [filterChoices.cities]
  );
  const filterSchoolOptions = useMemo(
    () => filterChoices.schools.map((value) => ({ label: value, value })),
    [filterChoices.schools]
  );
  const filteredBlackouts = useMemo(
    () =>
      blackouts.filter((row) => blackoutRuleMatchesFilters(row, listFilters)),
    [blackouts, listFilters]
  );
  const filteredPending = useMemo(
    () =>
      pending.filter((item) =>
        blackoutExceptionMatchesFilters(item, listFilters)
      ),
    [pending, listFilters]
  );
  const dayLabels = useMemo(
    () =>
      new Map<number, string>(
        DAY_OPTIONS.map((day) => [day.value, t(`days.${day.key}`)] as const)
      ),
    [t]
  );

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setIsFormOpen(true);
  };

  const openEdit = (row: BlackoutTimeDTO) => {
    setEditing(row);
    setForm({
      reason: row.reason,
      startDate: String(row.startDate).slice(0, 10),
      endDate: String(row.endDate).slice(0, 10),
      daysOfWeek: row.daysOfWeek ?? [],
      startTime: String(row.startTime).slice(0, 5),
      endTime: String(row.endTime).slice(0, 5),
      applyToAllClients: row.applyToAllClients,
      clientIds: row.clientIds ?? [],
      counties: row.counties ?? [],
      cities: row.cities ?? [],
      schools: row.schools ?? [],
      isActive: row.isActive
    });
    setIsFormOpen(true);
  };

  const toggleDay = (day: number) => {
    setForm((prev) => ({
      ...prev,
      daysOfWeek: prev.daysOfWeek.includes(day)
        ? prev.daysOfWeek.filter((d) => d !== day)
        : [...prev.daysOfWeek, day]
    }));
  };

  const handleSave = async () => {
    const payload = {
      reason: form.reason.trim(),
      startDate: form.startDate,
      endDate: form.endDate,
      daysOfWeek: form.daysOfWeek,
      startTime: form.startTime,
      endTime: form.endTime,
      applyToAllClients: form.applyToAllClients,
      clientIds: form.applyToAllClients ? [] : form.clientIds,
      counties: form.counties,
      cities: form.cities,
      schools: form.schools,
      isActive: form.isActive
    };

    try {
      if (editing) {
        await updateMutation.mutateAsync({ id: editing.id, payload });
        showToast(t('toasts.updated'), 'SUCCESS');
      } else {
        await createMutation.mutateAsync(payload);
        showToast(t('toasts.created'), 'SUCCESS');
      }
      setIsFormOpen(false);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  useEffect(() => {
    if (searchParams.get('tab') === 'exceptions') {
      setActiveTab('exceptions');
    }
  }, [searchParams]);

  useEffect(() => {
    if (!focusedExceptionId || !perm.canView || !isPendingFetched) return;

    if (!pending.some((item) => item.id === focusedExceptionId)) {
      showToast(t('toasts.noLongerPending'), 'ERROR');
      setFocusedExceptionId(null);
    }

    if (!searchParams.has('exceptionId')) return;
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete('exceptionId');
        if (!next.get('tab')) next.set('tab', 'exceptions');
        return next;
      },
      { replace: true }
    );
  }, [
    focusedExceptionId,
    isPendingFetched,
    pending,
    perm.canView,
    searchParams,
    setSearchParams,
    t
  ]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.id);
      showToast(t('toasts.deleted'), 'SUCCESS');
      setDeleteTarget(null);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  return (
    <div className="page-stack flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-foreground">
            {t('title')}
          </h1>
          <p className="text-sm text-muted-foreground">
            {activeTab === 'rules'
              ? t('descriptions.rules')
              : t('descriptions.exceptions')}
          </p>
        </div>
        {perm.canCreate && activeTab === 'rules' && (
          <Button
            variant="filled"
            title={t('actions.add')}
            onClick={openCreate}
            className="rounded-10px font-semibold! px-5"
          />
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('rules')}
          className={clsx(
            'cursor-pointer rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
            activeTab === 'rules'
              ? 'bg-dsp-cta text-on-brand dark:bg-dsp-link'
              : 'bg-card text-muted-foreground ring-1 ring-inset ring-border hover:bg-dsp-cta/8 hover:text-foreground dark:bg-card/90 dark:text-foreground/70 dark:ring-border/80 dark:hover:bg-dsp-link/10'
          )}
        >
          {t('tabs.rules')}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('exceptions')}
          className={clsx(
            'cursor-pointer rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
            activeTab === 'exceptions'
              ? 'bg-dsp-cta text-on-brand dark:bg-dsp-link'
              : 'bg-card text-muted-foreground ring-1 ring-inset ring-border hover:bg-dsp-cta/8 hover:text-foreground dark:bg-card/90 dark:text-foreground/70 dark:ring-border/80 dark:hover:bg-dsp-link/10'
          )}
        >
          {t('tabs.exceptions')}
          {pending.length > 0 ? (
            <span
              className={clsx(
                'ml-1.5 rounded-full px-1.5 py-0.5 text-[10px]',
                activeTab === 'exceptions'
                  ? 'bg-white text-primary'
                  : 'bg-primary/10 text-primary dark:bg-base500 dark:text-white'
              )}
            >
              {pending.length}
            </span>
          ) : null}
        </button>
      </div>

      <BlackoutFilterBar
        filters={listFilters}
        onChange={setListFilters}
        showActivity={activeTab === 'rules'}
        clientOptions={clientOptions}
        countyOptions={countyOptions}
        cityOptions={cityOptions}
        schoolOptions={filterSchoolOptions}
      />

      {activeTab === 'exceptions' ? (
        <section className="rounded-lg border border-border bg-card p-4 flex flex-col gap-3">
          {pending.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t('empty.exceptions')}
            </p>
          ) : filteredPending.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t('empty.exceptionsFiltered')}
            </p>
          ) : (
            <>
              {filteredPending.length !== pending.length ? (
                <p className="text-xs text-muted-foreground">
                  {t('filters.showing', {
                    shown: filteredPending.length,
                    total: pending.length
                  })}
                </p>
              ) : null}
              {filteredPending.map((item) => (
                <div
                  key={item.id}
                  className={clsx(
                    'flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between',
                    focusedExceptionId === item.id
                      ? 'border-primary bg-primary/5'
                      : 'border-border'
                  )}
                >
                  <div className="min-w-0 text-sm">
                    <p className="font-medium">
                      {combineName({
                        names: [item.dsp?.firstName, item.dsp?.lastName]
                      })}{' '}
                      →{' '}
                      {combineName({
                        names: [item.client?.firstName, item.client?.lastName]
                      })}
                    </p>
                    <p className="text-muted-foreground">
                      {t('labels.blackout')}: {item.blackout?.reason}
                    </p>
                    <p>{item.explanation}</p>
                  </div>
                  {perm.canEdit && (
                    <div className="flex gap-2 shrink-0">
                      <Button
                        variant="filled"
                        title={t('actions.approve')}
                        isLoading={
                          approveMutation.isPending &&
                          processingExceptionId === item.id
                        }
                        isDisabled={
                          Boolean(processingExceptionId) ||
                          denyMutation.isPending
                        }
                        onClick={() => {
                          if (processingExceptionId) return;
                          setProcessingExceptionId(item.id);
                          approveMutation
                            .mutateAsync(item.id)
                            .then(() =>
                              showToast(t('toasts.approved'), 'SUCCESS')
                            )
                            .catch(handleAxiosError)
                            .finally(() => setProcessingExceptionId(null));
                        }}
                        className="rounded-10px px-4"
                      />
                      <Button
                        variant="outline"
                        title={t('actions.deny')}
                        isDisabled={
                          Boolean(processingExceptionId) ||
                          denyMutation.isPending
                        }
                        onClick={() => {
                          if (processingExceptionId) return;
                          setDenyTargetId(item.id);
                          setDenialReason('');
                        }}
                        className="rounded-10px px-4"
                      />
                    </div>
                  )}
                </div>
              ))}
            </>
          )}
        </section>
      ) : (
        <section className="rounded-lg border border-border bg-card overflow-hidden">
          {isLoading ? (
            <p className="p-4 text-sm text-muted-foreground">{t('loading')}</p>
          ) : blackouts.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">
              {t('empty.rules')}
            </p>
          ) : filteredBlackouts.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">
              {t('empty.rulesFiltered')}
            </p>
          ) : (
            <>
              {filteredBlackouts.length !== blackouts.length ? (
                <p className="px-4 pt-4 text-xs text-muted-foreground">
                  {t('filters.showing', {
                    shown: filteredBlackouts.length,
                    total: blackouts.length
                  })}
                </p>
              ) : null}
              <ul className="divide-y divide-border">
                {filteredBlackouts.map((row) => (
                  <li
                    key={row.id}
                    className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium text-foreground">
                          {row.reason}
                        </p>
                        <span
                          className={clsx(
                            'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium',
                            row.isActive
                              ? 'bg-success700/10 text-success700'
                              : 'bg-muted text-muted-foreground'
                          )}
                        >
                          {row.isActive
                            ? t('status.active')
                            : t('status.inactive')}
                        </span>
                      </div>
                      <p className="text-muted-foreground">
                        {String(row.startDate).slice(0, 10)} –{' '}
                        {String(row.endDate).slice(0, 10)} ·{' '}
                        {String(row.startTime).slice(0, 5)}–
                        {String(row.endTime).slice(0, 5)} · {t('labels.days')}:{' '}
                        {(row.daysOfWeek ?? [])
                          .map((d) => dayLabels.get(d) ?? d)
                          .join(', ')}
                      </p>
                      <p className="text-muted-foreground">
                        {row.applyToAllClients
                          ? t('summary.allClients')
                          : t('summary.clientCount', {
                              count: row.clientIds?.length ?? 0
                            })}
                        {(row.counties?.length ?? 0) > 0 &&
                          ` · ${t('summary.counties', { value: row.counties.join(', ') })}`}
                        {(row.cities?.length ?? 0) > 0 &&
                          ` · ${t('summary.cities', { value: row.cities.join(', ') })}`}
                        {(row.schools?.length ?? 0) > 0 &&
                          ` · ${t('summary.schools', { value: row.schools.join(', ') })}`}
                      </p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      {perm.canEdit && (
                        <Button
                          variant="none"
                          aria-label={t('actions.edit')}
                          className="p-2! rounded-lg border border-border text-muted-foreground bg-card hover:bg-primary/10 transition-all"
                          onClick={() => openEdit(row)}
                          icon={
                            <Icon
                              name="edit"
                              className="w-4 h-4 text-muted-foreground"
                            />
                          }
                        />
                      )}
                      {perm.canDelete && (
                        <Button
                          variant="none"
                          aria-label={t('actions.delete')}
                          className="p-2! rounded-lg border border-red-500/40 text-red-500 bg-transparent hover:bg-red-500/10 transition-all"
                          onClick={() => setDeleteTarget(row)}
                          icon={<Icon name="delete" className="w-4 h-4" />}
                        />
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editing ? t('form.editTitle') : t('form.addTitle')}
        width="md"
        footer={
          <div className="flex w-full justify-between gap-3">
            <Button
              variant="outline"
              title={t('actions.cancel')}
              onClick={() => setIsFormOpen(false)}
              className="rounded-10px px-5"
            />
            <Button
              variant="filled"
              title={t('actions.save')}
              onClick={handleSave}
              isLoading={createMutation.isPending || updateMutation.isPending}
              className="rounded-10px px-6"
            />
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <InputField
              name="reason"
              label={t('labels.reason')}
              isRequired
              type="text"
              value={form.reason}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, reason: e.target.value }))
              }
              placeholder={t('form.reasonPlaceholder')}
            />
            <FieldHint>{t('form.reasonHint')}</FieldHint>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <InputField
                name="startDate"
                label={t('labels.startDate')}
                isRequired
                type="date"
                value={form.startDate}
                inputClassName="cursor-pointer"
                onClick={(e) => openNativePicker(e.currentTarget)}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, startDate: e.target.value }))
                }
              />
              <FieldHint>{t('form.startDateHint')}</FieldHint>
            </div>
            <div className="flex flex-col gap-1">
              <InputField
                name="endDate"
                label={t('labels.endDate')}
                isRequired
                type="date"
                value={form.endDate}
                inputClassName="cursor-pointer"
                onClick={(e) => openNativePicker(e.currentTarget)}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, endDate: e.target.value }))
                }
              />
              <FieldHint>{t('form.endDateHint')}</FieldHint>
            </div>
            <div className="flex flex-col gap-1">
              <InputField
                name="startTime"
                label={t('labels.startTime')}
                isRequired
                type="time"
                value={form.startTime}
                inputClassName="cursor-pointer"
                onClick={(e) => openNativePicker(e.currentTarget)}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, startTime: e.target.value }))
                }
              />
              <FieldHint>{t('form.startTimeHint')}</FieldHint>
            </div>
            <div className="flex flex-col gap-1">
              <InputField
                name="endTime"
                label={t('labels.endTime')}
                isRequired
                type="time"
                value={form.endTime}
                inputClassName="cursor-pointer"
                onClick={(e) => openNativePicker(e.currentTarget)}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, endTime: e.target.value }))
                }
              />
              <FieldHint>{t('form.endTimeHint')}</FieldHint>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium text-muted-foreground">
              {t('labels.daysOfWeek')}
            </p>
            <div className="flex flex-wrap gap-2">
              {DAY_OPTIONS.map((day) => (
                <button
                  key={day.value}
                  type="button"
                  onClick={() => toggleDay(day.value)}
                  className={`rounded-md border px-3 py-1.5 text-sm transition-colors ${
                    form.daysOfWeek.includes(day.value)
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-card text-foreground hover:bg-muted'
                  }`}
                >
                  {t(`days.${day.key}`)}
                </button>
              ))}
            </div>
            <FieldHint>{t('form.daysHint')}</FieldHint>
          </div>

          <label className="flex items-start gap-2 text-sm text-foreground">
            <span className="relative mt-0.5 size-4 shrink-0">
              <input
                type="checkbox"
                className={CHECKBOX_CLASS}
                checked={form.applyToAllClients}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    applyToAllClients: e.target.checked,
                    clientIds: e.target.checked ? [] : prev.clientIds
                  }))
                }
              />
            </span>
            <span>
              {t('form.applyAll')}
              <span className="block text-xs text-muted-foreground font-normal mt-1 leading-4">
                {t('form.applyAllHint')}
              </span>
            </span>
          </label>

          {!form.applyToAllClients && (
            <div className="flex flex-col gap-1">
              <Select
                label={t('labels.clients')}
                isMulti
                options={clientOptions}
                value={clientOptions.filter((o) =>
                  form.clientIds.includes(o.value)
                )}
                onChange={(val) =>
                  setForm((prev) => ({
                    ...prev,
                    clientIds: ((val as OptionTypeGlobal[] | null) ?? []).map(
                      (o) => o.value
                    )
                  }))
                }
                placeholder={t('form.clientsPlaceholder')}
              />
              <FieldHint>{t('form.clientsHint')}</FieldHint>
            </div>
          )}

          <BlackoutLocationFields
            counties={form.counties}
            cities={form.cities}
            onCountiesChange={(counties) =>
              setForm((prev) => ({ ...prev, counties }))
            }
            onCitiesChange={(cities) =>
              setForm((prev) => ({ ...prev, cities }))
            }
          />

          <div className="flex flex-col gap-1">
            <Select
              label={t('labels.schools')}
              isMulti
              options={schoolOptions}
              value={schoolOptions.filter((o) =>
                form.schools.includes(o.value)
              )}
              onChange={(val) =>
                setForm((prev) => ({
                  ...prev,
                  schools: ((val as OptionTypeGlobal[] | null) ?? []).map(
                    (o) => o.value
                  )
                }))
              }
              placeholder={t('form.schoolsPlaceholder')}
            />
            <FieldHint>{t('form.schoolsHint')}</FieldHint>
          </div>

          <label className="flex items-start gap-2 text-sm text-foreground">
            <span className="relative mt-0.5 size-4 shrink-0">
              <input
                type="checkbox"
                className={CHECKBOX_CLASS}
                checked={form.isActive}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, isActive: e.target.checked }))
                }
              />
            </span>
            <span>
              {t('status.active')}
              <span className="block text-xs text-muted-foreground font-normal mt-1 leading-4">
                {t('form.activeHint')}
              </span>
            </span>
          </label>
        </div>
      </Modal>

      <DeleteModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title={t('deleteModal.title')}
        description={
          deleteTarget
            ? t('deleteModal.descriptionNamed', {
                reason: deleteTarget.reason
              })
            : t('deleteModal.description')
        }
        isLoading={deleteMutation.isPending}
      />

      <Modal
        isOpen={Boolean(denyTargetId)}
        onClose={() => {
          if (denyMutation.isPending) return;
          setDenyTargetId(null);
        }}
        title={t('denyModal.title')}
        width="sm"
        footer={
          <div className="flex w-full justify-between gap-3">
            <Button
              variant="outline"
              title={t('actions.cancel')}
              isDisabled={denyMutation.isPending}
              onClick={() => setDenyTargetId(null)}
              className="rounded-10px px-5"
            />
            <Button
              variant="filled"
              title={t('actions.deny')}
              isLoading={denyMutation.isPending}
              isDisabled={denyMutation.isPending}
              onClick={() => {
                if (!denyTargetId || denialReason.trim().length < 3) {
                  showToast(t('toasts.denialRequired'), 'ERROR');
                  return;
                }
                if (denyMutation.isPending) return;
                setProcessingExceptionId(denyTargetId);
                denyMutation
                  .mutateAsync({
                    id: denyTargetId,
                    denialReason: denialReason.trim()
                  })
                  .then(() => {
                    showToast(t('toasts.denied'), 'SUCCESS');
                    setDenyTargetId(null);
                  })
                  .catch(handleAxiosError)
                  .finally(() => setProcessingExceptionId(null));
              }}
              className="rounded-10px px-6"
            />
          </div>
        }
      >
        <InputField
          name="denialReason"
          label={t('labels.denialReason')}
          isRequired
          type="text"
          value={denialReason}
          onChange={(e) => setDenialReason(e.target.value)}
          placeholder={t('denyModal.placeholder')}
        />
      </Modal>
    </div>
  );
}

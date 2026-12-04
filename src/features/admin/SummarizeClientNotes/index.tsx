import { useMemo, useState } from 'react';

import { useSummarizeClientNotes } from '@api/clientNoteSummary';
import { useGetClientById, useGetPatientList } from '@api/patient';
import { IPatient } from '@api/types/patient.dto';
import { USER_ROLE, UserDTO } from '@api/types/user.dto';
import { useGetUserList } from '@api/user';
import { combineName } from '@helper/index';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import CheckboxField from '@lib/Common/CheckBox';
import CustomDatePicker from '@lib/Common/CustomDatePicker';
import { SanitizedHtml } from '@lib/Common/SanitizedHtml';
import Select from '@lib/Common/Select';
import { showCustomToast } from '@lib/Common/Toast';
import axios from 'axios';
import moment from 'moment';
import { useTranslation } from 'react-i18next';
import { MultiValue, SingleValue } from 'react-select';

import { htmlToPlainText } from '@/helper/htmlContent';

import type {
  ClientNoteDetail,
  ClientNotePeriod,
  ClientNotePeriodSummary,
  ClientNoteSource,
  ClientNoteSummaryPayload
} from '@api/repositories/clientNoteSummary';

interface SelectOption {
  label: string;
  value: string;
}

const ALL_DSP = 'all';
const MAX_RANGE_DAYS = 90;

const lastCallAtFromClient = (clientData: unknown): string | null => {
  if (!clientData) return null;
  const raw = ((clientData as { data?: Record<string, unknown> })?.data ??
    clientData) as Record<string, unknown>;
  return typeof raw.lastCallAt === 'string' ? raw.lastCallAt : null;
};

const apiErrorMessage = (error: unknown, fallback: string): string => {
  if (!axios.isAxiosError(error)) {
    return fallback;
  }
  const data = error.response?.data as { message?: string | string[] };
  if (typeof data?.message === 'string' && data.message.trim()) {
    return data.message;
  }
  if (Array.isArray(data?.message) && data.message[0]) {
    return data.message[0];
  }
  return fallback;
};

const SummarizeClientNotes = () => {
  const { t } = useTranslation('summarizeClientNotes');
  const perm = usePermission('AI_ASSIST');
  const mutation = useSummarizeClientNotes();

  const [includeShifts, setIncludeShifts] = useState(true);
  const [includeGoals, setIncludeGoals] = useState(true);
  const [includeChats, setIncludeChats] = useState(false);
  const [sourceError, setSourceError] = useState<string | null>(null);

  const [client, setClient] = useState<SelectOption | null>(null);
  const [caregiver, setCaregiver] = useState<SelectOption[]>([]);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [period, setPeriod] = useState<SelectOption>({
    label: t('period.weekly'),
    value: 'weekly'
  });
  const [entireRange, setEntireRange] = useState(false);
  const [detail, setDetail] = useState<SelectOption>({
    label: t('detail.quick'),
    value: 'quick'
  });
  const [clientError, setClientError] = useState<string | null>(null);
  const [startDateError, setStartDateError] = useState<string | null>(null);
  const [endDateError, setEndDateError] = useState<string | null>(null);
  const [periods, setPeriods] = useState<ClientNotePeriodSummary[] | null>(
    null
  );
  const [copiedLabel, setCopiedLabel] = useState<string | null>(null);
  const [sinceLastCall, setSinceLastCall] = useState(false);

  const { data: selectedClientData, isFetching: isClientFetching } =
    useGetClientById(client?.value ?? '', Boolean(client?.value));
  const lastCallAt = useMemo(
    () => lastCallAtFromClient(selectedClientData),
    [selectedClientData]
  );

  const { data: userData } = useGetUserList<UserDTO>({
    userType: USER_ROLE.DSP,
    limit: 1000
  });
  const caregiverOptions =
    userData?.rows
      ?.map((user: Partial<UserDTO>) => ({
        label: combineName({ names: [user.firstName, user.lastName] }),
        value: user.id!
      }))
      .filter((option): option is SelectOption => option.value !== undefined) ||
    [];

  const { data: clientsData } = useGetPatientList({
    limit: 1000,
    optionsOnly: true
  });
  const clientOptions =
    ((clientsData as unknown as IPatient[]) || []).map((item) => ({
      label: combineName({ names: [item.firstName, item.lastName] }),
      value: item.id!
    })) || [];

  const applySinceLastCallRange = (): boolean => {
    if (!lastCallAt) {
      showCustomToast(t('filters.noLastCall'), 'ERROR');
      return false;
    }
    const start = moment(lastCallAt).startOf('day').toDate();
    const end = moment().startOf('day').toDate();
    setStartDate(start);
    setEndDate(end);
    setStartDateError(null);
    if (moment(end).diff(moment(start), 'days') > MAX_RANGE_DAYS) {
      setEndDateError(t('errors.rangeTooLong'));
    } else {
      setEndDateError(null);
    }
    return true;
  };

  const handleDspChange = (
    selected: MultiValue<SelectOption> | SingleValue<SelectOption>
  ) => {
    const values = (selected as SelectOption[]) || [];
    if (values.some((option) => option.value === ALL_DSP)) {
      setCaregiver([{ label: t('filters.allDsp'), value: ALL_DSP }]);
      return;
    }
    setCaregiver(values);
  };

  const validate = (): ClientNoteSummaryPayload | null => {
    let valid = true;
    if (!client?.value) {
      setClientError(t('errors.clientRequired'));
      valid = false;
    }
    if (!startDate) {
      setStartDateError(t('errors.startDateRequired'));
      valid = false;
    }
    if (!endDate) {
      setEndDateError(t('errors.endDateRequired'));
      valid = false;
    }
    if (startDate && endDate && endDate < startDate) {
      setEndDateError(t('errors.endBeforeStart'));
      valid = false;
    }
    if (startDate && endDate) {
      const days = moment(endDate).diff(moment(startDate), 'days');
      if (days > MAX_RANGE_DAYS) {
        setEndDateError(t('errors.rangeTooLong'));
        valid = false;
      }
    }
    if (!includeShifts && !includeGoals && !includeChats) {
      setSourceError(t('errors.sourceRequired'));
      valid = false;
    } else {
      setSourceError(null);
    }
    if (!valid || !client || !startDate || !endDate) {
      return null;
    }
    const sources: ClientNoteSource[] = [];
    if (includeShifts) {
      sources.push('shift_notes');
    }
    if (includeGoals) {
      sources.push('goal_comments');
    }
    if (includeChats) {
      sources.push('chat_messages');
    }
    const dspIds =
      caregiver.length > 0 && caregiver[0].value !== ALL_DSP
        ? caregiver.map((item) => item.value)
        : undefined;
    return {
      clientId: client.value,
      dspIds,
      startDate: moment(startDate).format('YYYY-MM-DD'),
      endDate: moment(endDate).format('YYYY-MM-DD'),
      period: (entireRange ? 'range' : period.value) as ClientNotePeriod,
      detail: detail.value as ClientNoteDetail,
      sources
    };
  };

  const handleSummarize = async () => {
    const payload = validate();
    if (!payload) {
      return;
    }
    try {
      const result = await mutation.mutateAsync(payload);
      setPeriods(result.periods);
      if (!result.periods.length) {
        showCustomToast(t('empty'), 'INFO');
      }
    } catch (error) {
      showCustomToast(apiErrorMessage(error, t('errors.generic')), 'ERROR');
    }
  };

  const handleCopy = async (item: ClientNotePeriodSummary) => {
    const plain = htmlToPlainText(item.summary) || item.summary;
    await navigator.clipboard.writeText(`${item.label}\n${plain}`.trim());
    setCopiedLabel(item.label);
    showCustomToast(t('buttons.copied'), 'SUCCESS');
  };

  if (!perm.canView) {
    return (
      <p className="text-sm text-muted-foreground">{t('permissionDenied')}</p>
    );
  }

  return (
    <div className="flex w-full flex-col gap-5">
      <p className="text-sm text-muted-foreground">{t('intro')}</p>
      <div className="rounded-14px border border-border bg-card p-5">
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <label className="block text-sm font-medium leading-5 text-muted-foreground">
              {t('filters.include')}
            </label>
            <div className="flex flex-col gap-2 sm:flex-row sm:gap-6">
              <CheckboxField
                id="summarize-include-shifts"
                label={t('filters.includeShifts')}
                isChecked={includeShifts}
                onChange={(event) => {
                  setIncludeShifts(event.target.checked);
                  setSourceError(null);
                }}
              />
              <CheckboxField
                id="summarize-include-goals"
                label={t('filters.includeGoals')}
                isChecked={includeGoals}
                onChange={(event) => {
                  setIncludeGoals(event.target.checked);
                  setSourceError(null);
                }}
              />
              <CheckboxField
                id="summarize-include-chats"
                label={t('filters.includeChats')}
                isChecked={includeChats}
                onChange={(event) => {
                  setIncludeChats(event.target.checked);
                  setSourceError(null);
                }}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {t('filters.includeHint')}
            </p>
            {sourceError ? (
              <p className="text-xs text-destructive">{sourceError}</p>
            ) : null}
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Select
              label={t('filters.client')}
              placeholder={t('filters.selectClient')}
              options={clientOptions}
              value={client}
              onChange={(selected) => {
                setClient(selected as SelectOption | null);
                setClientError(null);
                setSinceLastCall(false);
              }}
              isClearable
              error={clientError || ''}
            />
            <Select
              label={t('filters.dsp')}
              placeholder={t('filters.selectDsp')}
              isMulti
              options={[
                { label: t('filters.allDsp'), value: ALL_DSP },
                ...caregiverOptions
              ]}
              value={caregiver}
              onChange={handleDspChange}
              isClearable
              isOptionDisabled={(option: SelectOption) => {
                const isAllSelected = caregiver.some(
                  (item) => item.value === ALL_DSP
                );
                return isAllSelected && option.value !== ALL_DSP;
              }}
            />
          </div>
          <div className="flex flex-col gap-2">
            <label className="block text-sm font-medium leading-5 text-muted-foreground">
              {t('filters.dateRange')}
            </label>
            <CheckboxField
              id="since-last-client-call"
              label={t('filters.sinceLastCall')}
              isChecked={sinceLastCall}
              isDisabled={!client?.value || isClientFetching}
              onChange={(event) => {
                const checked = event.target.checked;
                if (!client?.value) {
                  showCustomToast(
                    t('filters.selectClientForLastCall'),
                    'ERROR'
                  );
                  return;
                }
                if (checked) {
                  if (!applySinceLastCallRange()) {
                    setSinceLastCall(false);
                    return;
                  }
                }
                setSinceLastCall(checked);
              }}
            />
            <p className="text-xs text-muted-foreground">
              {t('filters.sinceLastCallHint')}
            </p>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <CustomDatePicker
                selected={startDate}
                onChange={(date: Date | string) => {
                  setStartDate(date as Date | null);
                  setStartDateError(null);
                  setSinceLastCall(false);
                }}
                placeholderText={t('filters.datePlaceholder')}
                maxDate={endDate || undefined}
                isClearable
                error={startDateError || ''}
                portalRootId="body"
              />
              <CustomDatePicker
                selected={endDate}
                onChange={(date: Date | string) => {
                  setEndDate(date as Date | null);
                  setEndDateError(null);
                  setSinceLastCall(false);
                }}
                placeholderText={t('filters.datePlaceholder')}
                minDate={startDate || undefined}
                isClearable
                error={endDateError || ''}
                portalRootId="body"
              />
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <CheckboxField
              id="summarize-entire-range"
              label={t('filters.entireRange')}
              isChecked={entireRange}
              onChange={(event) => setEntireRange(event.target.checked)}
            />
            <p className="text-xs text-muted-foreground">
              {t('filters.entireRangeHint')}
            </p>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Select
              label={t('filters.period')}
              options={[
                { label: t('period.weekly'), value: 'weekly' },
                { label: t('period.monthly'), value: 'monthly' },
                { label: t('period.daily'), value: 'daily' },
                { label: t('period.shift'), value: 'shift' }
              ]}
              value={period}
              isDisabled={entireRange}
              onChange={(selected) =>
                setPeriod((selected as SelectOption) || period)
              }
            />
            <Select
              label={t('filters.detail')}
              options={[
                { label: t('detail.quick'), value: 'quick' },
                { label: t('detail.detailed'), value: 'detailed' },
                { label: t('detail.full'), value: 'full' }
              ]}
              value={detail}
              onChange={(selected) =>
                setDetail((selected as SelectOption) || detail)
              }
            />
          </div>
          <div className="pb-2 md:pb-0">
            <Button
              variant="filled"
              type="button"
              isLoading={mutation.isPending}
              isDisabled={mutation.isPending}
              onClick={() => {
                void handleSummarize();
              }}
              parentClassName="w-full sm:w-auto"
              className="w-full sm:w-auto"
            >
              {mutation.isPending
                ? t('buttons.summarizing')
                : t('buttons.summarize')}
            </Button>
          </div>
        </div>
      </div>
      {periods && periods.length === 0 && (
        <p className="text-sm text-muted-foreground">{t('empty')}</p>
      )}
      {periods && periods.length > 0 && (
        <div className="flex flex-col gap-4">
          {periods.map((item) => (
            <article
              key={`${item.start}-${item.end}-${item.label}`}
              className="rounded-14px border border-border bg-card p-5"
            >
              <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-foreground">
                    {item.label}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {t('shiftsCount', { count: item.shift_count })}
                  </p>
                </div>
                <Button
                  variant="outline"
                  type="button"
                  onClick={() => {
                    void handleCopy(item);
                  }}
                >
                  {copiedLabel === item.label
                    ? t('buttons.copied')
                    : t('buttons.copy')}
                </Button>
              </div>
              <SanitizedHtml
                html={item.summary}
                className="text-sm leading-6 text-foreground"
              />
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

export default SummarizeClientNotes;

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type MouseEvent as ReactMouseEvent,
  type SetStateAction
} from 'react';

import {
  useCreateEmailAlert,
  useDeleteEmailAlert,
  useGetEmailAlertRecipientOptions,
  useGetEmailAlerts,
  useUpdateEmailAlert,
  useUpdateEmailAlertStatus
} from '@api/emailAlert';
import { formatRoleDisplayName } from '@helper/index';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import RowDropdown from '@lib/Common/RowDropdown';
import Select from '@lib/Common/Select';
import Table from '@lib/Common/Table';
import { toast } from '@lib/Common/Toast/toast';
import Tooltip from '@lib/Common/Tooltip';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import EmailAlertHistoryModal from './components/EmailAlertHistoryModal';
import EmailAlertPlaceholderKey from './components/EmailAlertPlaceholderKey';
import HardCodedAlertsSection from './components/HardCodedAlertsSection';
import SearchableMultiSelect, {
  type RecipientOption
} from './components/SearchableMultiSelect';
import {
  CONFIGURABLE_ALERT_PLACEHOLDER_KEYS,
  getUnsupportedConfigurablePlaceholders
} from './emailAlertPlaceholders';

import type { RoleDto } from '@api/repositories/roles';
import type {
  CreateEmailAlertPayload,
  EmailAlertDTO,
  EmailAlertFrequencyConfig,
  EmailAlertFrequencyType
} from '@api/types/emailAlert.dto';
import type { TagDto } from '@api/types/tags.dto';
import type { UserDTO } from '@api/types/user.dto';
import type { ColumnDef, SortingState } from '@tanstack/react-table';
import type { TFunction } from 'i18next';

const DAYS = [
  { label: 'S', value: 0 },
  { label: 'M', value: 1 },
  { label: 'T', value: 2 },
  { label: 'W', value: 3 },
  { label: 'T', value: 4 },
  { label: 'F', value: 5 },
  { label: 'S', value: 6 }
];

const EMPTY_RECIPIENT_USERS: UserDTO[] = [];
const EMPTY_RECIPIENT_ROLES: RoleDto[] = [];
const EMPTY_RECIPIENT_TAGS: TagDto[] = [];

const defaultFrequencyConfig: EmailAlertFrequencyConfig = {
  frequencyConfigured: false,
  startTime: '09:00',
  endTime: '17:00',
  daysOfWeek: [1, 2, 3, 4, 5],
  intervalMinutes: 60,
  randomize: false,
  quietHours: { enabled: false },
  preventDuplicates: true,
  timeOfDay: '09:00',
  repeatType: 'daily',
  monthlyDays: [],
  monthlyLastDay: false
};

const hasFrequencyConfigured = (alert: Partial<EmailAlertDTO>) => {
  const cfg = alert.frequencyConfig;
  if (!cfg) return false;
  if (cfg.frequencyConfigured !== undefined) return cfg.frequencyConfigured;
  return Boolean(cfg.startTime || cfg.timeOfDay || cfg.intervalMinutes);
};

const parseOptionalNumber = (value: string) =>
  value === '' ? undefined : Number(value);

const numberInputValue = (value?: number) => value ?? '';

const selectInputValue = (event: ReactMouseEvent<HTMLInputElement>) => {
  event.currentTarget.select();
};

const isPositiveNumber = (value?: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0;

const isMinuteRangeNumber = (value?: number) =>
  isPositiveNumber(value) && value <= 60;

const EVENING_START_MINUTES = 18 * 60;

const parseTimeToMinutes = (value?: string) => {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value ?? '');
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
};

const isTimeInWindow = (time: number, start: number, end: number): boolean => {
  if (start <= end) return time >= start && time <= end;
  return time >= start || time <= end;
};

const getTimeWindowSegments = (start: number, end: number) => {
  if (start <= end) return [[start, end] as const];
  return [[start, 1439] as const, [0, end] as const];
};

const doTimeWindowsOverlap = (
  firstStart: number,
  firstEnd: number,
  secondStart: number,
  secondEnd: number
) =>
  getTimeWindowSegments(firstStart, firstEnd).some(([startA, endA]) =>
    getTimeWindowSegments(secondStart, secondEnd).some(
      ([startB, endB]) => startA <= endB && startB <= endA
    )
  );

const validateFrequency = (
  form: AlertFormState,
  t: TFunction<'emailAlerts'>
) => {
  const cfg = form.frequencyConfig;
  const selectedDays = cfg.daysOfWeek ?? [];
  const quietHoursEnabled = cfg.quietHours?.enabled === true;
  const quietStart = parseTimeToMinutes(cfg.quietHours?.startTime);
  const quietEnd = parseTimeToMinutes(cfg.quietHours?.endTime);

  if (cfg.maxAttempts !== undefined && !isPositiveNumber(cfg.maxAttempts)) {
    return t('validation.maxAttempts');
  }

  if (form.frequencyType === 'RECURRING') {
    if (!cfg.startTime || !cfg.endTime) {
      return t('validation.alertTimesRequired');
    }
    const alertStart = parseTimeToMinutes(cfg.startTime);
    const alertEnd = parseTimeToMinutes(cfg.endTime);
    if (alertStart === null || alertEnd === null) {
      return t('validation.alertTimesValid');
    }
    if (alertStart >= alertEnd) {
      return t('validation.alertEndAfterStart');
    }
    if (!cfg.randomize && !isMinuteRangeNumber(cfg.intervalMinutes)) {
      return t('validation.intervalRange');
    }
    if (cfg.randomize) {
      if (
        !isMinuteRangeNumber(cfg.randomizeMinMinutes) ||
        !isMinuteRangeNumber(cfg.randomizeMaxMinutes)
      ) {
        return t('validation.randomRange');
      }
      if ((cfg.randomizeMinMinutes ?? 0) > (cfg.randomizeMaxMinutes ?? 0)) {
        return t('validation.randomMinGreater');
      }
      if ((cfg.randomizeMaxMinutes ?? 0) < (cfg.randomizeMinMinutes ?? 0)) {
        return t('validation.randomMaxLower');
      }
    }
  } else {
    if (!cfg.timeOfDay) {
      return t('validation.scheduledTimeRequired');
    }
    const scheduledTime = parseTimeToMinutes(cfg.timeOfDay);
    if (scheduledTime === null) {
      return t('validation.scheduledTimeValid');
    }
    if (cfg.repeatType === 'monthly') {
      const monthlyDays = cfg.monthlyDays ?? [];
      if (!monthlyDays.length && !cfg.monthlyLastDay) {
        return t('validation.monthlyDateRequired');
      }
      if (
        monthlyDays.some((day) => !Number.isInteger(day) || day < 1 || day > 31)
      ) {
        return t('validation.monthlyDateRange');
      }
    }
  }

  if (
    (form.frequencyType === 'RECURRING' || cfg.repeatType === 'weekly') &&
    selectedDays.length === 0
  ) {
    return t('validation.dayRequired');
  }

  if (quietHoursEnabled) {
    if (!cfg.quietHours?.startTime || !cfg.quietHours?.endTime) {
      return t('validation.quietHoursRequired');
    }
    if (quietStart === null || quietEnd === null) {
      return t('validation.quietHoursValid');
    }
    if (quietStart === quietEnd) {
      return t('validation.quietHoursSame');
    }
    if (quietStart > quietEnd && quietStart < EVENING_START_MINUTES) {
      return t('validation.quietHoursOvernight');
    }
    if (form.frequencyType === 'RECURRING') {
      const alertStart = parseTimeToMinutes(cfg.startTime);
      const alertEnd = parseTimeToMinutes(cfg.endTime);
      if (
        alertStart !== null &&
        alertEnd !== null &&
        doTimeWindowsOverlap(alertStart, alertEnd, quietStart, quietEnd)
      ) {
        return t('validation.alertOverlapQuietHours');
      }
    } else {
      const scheduledTime = parseTimeToMinutes(cfg.timeOfDay);
      if (
        scheduledTime !== null &&
        isTimeInWindow(scheduledTime, quietStart, quietEnd)
      ) {
        return t('validation.scheduledInQuietHours');
      }
    }
  }

  return null;
};

const getFrequencyConfig = (
  form: AlertFormState
): EmailAlertFrequencyConfig => {
  const cfg = form.frequencyConfig;
  const shared = {
    frequencyConfigured: cfg.frequencyConfigured,
    maxAttempts: cfg.maxAttempts,
    quietHours: cfg.quietHours,
    preventDuplicates: cfg.preventDuplicates
  };

  if (form.frequencyType === 'SCHEDULED') {
    return {
      ...shared,
      timeOfDay: cfg.timeOfDay,
      repeatType: cfg.repeatType ?? 'daily',
      daysOfWeek: cfg.repeatType === 'weekly' ? cfg.daysOfWeek : undefined,
      monthlyDays: cfg.repeatType === 'monthly' ? cfg.monthlyDays : undefined,
      monthlyLastDay:
        cfg.repeatType === 'monthly' ? cfg.monthlyLastDay : undefined,
      dayOfMonth: undefined
    };
  }

  return {
    ...shared,
    startTime: cfg.startTime,
    endTime: cfg.endTime,
    daysOfWeek: cfg.daysOfWeek,
    intervalMinutes: cfg.randomize ? undefined : cfg.intervalMinutes,
    randomize: cfg.randomize,
    randomizeMinMinutes: cfg.randomize ? cfg.randomizeMinMinutes : undefined,
    randomizeMaxMinutes: cfg.randomize ? cfg.randomizeMaxMinutes : undefined,
    randomizeNextRunAt: undefined
  };
};

type AlertFormState = {
  id?: string;
  name: string;
  subject: string;
  body: string;
  manualUserIds: string[];
  manualRoleIds: string[];
  manualTagIds: string[];
  lowHoursThreshold?: number | null;
  isActive: boolean;
  frequencyType: EmailAlertFrequencyType;
  frequencyConfig: EmailAlertFrequencyConfig;
};

const emptyForm: AlertFormState = {
  name: '',
  subject: '',
  body: '',
  manualUserIds: [],
  manualRoleIds: [],
  manualTagIds: [],
  lowHoursThreshold: null,
  isActive: false,
  frequencyType: 'RECURRING',
  frequencyConfig: defaultFrequencyConfig
};

const getPayload = (form: AlertFormState): CreateEmailAlertPayload => ({
  name: form.name.trim(),
  templateId: null,
  subject: form.subject.trim(),
  body: form.body.trim(),
  manualUserIds: form.manualUserIds,
  manualRoleIds: form.manualRoleIds,
  manualTagIds: form.manualTagIds,
  lowHoursThreshold:
    form.lowHoursThreshold === null || form.lowHoursThreshold === undefined
      ? null
      : Number(form.lowHoursThreshold),
  isActive: form.isActive,
  frequencyType: form.frequencyType,
  frequencyConfig: getFrequencyConfig(form)
});

const getRows = (data: unknown): Partial<EmailAlertDTO>[] => {
  const payload = data as { rows?: Partial<EmailAlertDTO>[] };
  return payload?.rows ?? [];
};

const getTotal = (data: unknown): number => {
  const payload = data as { total?: number };
  return payload?.total ?? 0;
};

const toForm = (alert: Partial<EmailAlertDTO>): AlertFormState => ({
  id: alert.id,
  name: alert.name ?? '',
  subject: alert.subject ?? '',
  body: alert.body ?? '',
  manualUserIds: alert.manualUserIds ?? [],
  manualRoleIds: alert.manualRoleIds ?? [],
  manualTagIds: alert.manualTagIds ?? [],
  lowHoursThreshold:
    alert.lowHoursThreshold === null || alert.lowHoursThreshold === undefined
      ? null
      : Number(alert.lowHoursThreshold),
  isActive: alert.isActive ?? true,
  frequencyType: alert.frequencyType ?? 'RECURRING',
  frequencyConfig: {
    ...defaultFrequencyConfig,
    ...(alert.frequencyConfig ?? {}),
    monthlyDays:
      alert.frequencyConfig?.monthlyDays ??
      (alert.frequencyConfig?.dayOfMonth
        ? [alert.frequencyConfig.dayOfMonth]
        : [])
  }
});

const summarizeFrequency = (
  alert: Partial<EmailAlertDTO>,
  t: TFunction<'emailAlerts'>
) => {
  if (!hasFrequencyConfigured(alert)) return t('frequencySummary.toBeSet');
  const cfg = alert.frequencyConfig ?? {};
  if (alert.frequencyType === 'SCHEDULED') {
    const repeat = cfg.repeatType ?? 'daily';
    if (repeat === 'weekly') {
      const days =
        cfg.daysOfWeek
          ?.map((d) => DAYS.find((x) => x.value === d)?.label)
          .join(', ') || t('frequencySummary.selectedDays');
      return t('frequencySummary.scheduledWeekly', {
        time: cfg.timeOfDay ?? '--:--',
        days
      });
    }
    if (repeat === 'monthly') {
      const monthlyDays =
        cfg.monthlyDays !== undefined
          ? cfg.monthlyDays
          : cfg.dayOfMonth
            ? [cfg.dayOfMonth]
            : [];
      const parts = [
        ...(monthlyDays.length ? [monthlyDays.join(', ')] : []),
        ...(cfg.monthlyLastDay ? [t('frequencySummary.lastDay')] : [])
      ];
      return t('frequencySummary.scheduledMonthly', {
        time: cfg.timeOfDay ?? '--:--',
        dates: parts.join(', ') || t('frequencySummary.selectedDates')
      });
    }
    return t('frequencySummary.scheduledDaily', {
      time: cfg.timeOfDay ?? '--:--'
    });
  }
  const interval = cfg.intervalMinutes ?? 60;
  if (cfg.randomize) {
    return t('frequencySummary.randomInterval', {
      min: cfg.randomizeMinMinutes ?? 1,
      max: cfg.randomizeMaxMinutes ?? 60
    });
  }
  return t('frequencySummary.everyInterval', { interval });
};

const roleLabel = (slug: string | undefined, t: TFunction<'emailAlerts'>) => {
  const value = slug ?? '';
  switch (value.toUpperCase()) {
    case 'SUPERADMIN':
      return t('roles.superAdmin');
    case 'ADMIN':
      return t('roles.admin');
    case 'DSP':
      return t('roles.dsp');
    case 'CARE_COORDINATOR':
      return t('roles.careCoordinator');
    case 'RESPONSIBLE_PARTY':
      return t('roles.designatedRepresentative');
    default:
      return formatRoleDisplayName(value, value) || t('roles.fallback');
  }
};

const EmailAlertSystem = () => {
  const { t } = useTranslation(['emailAlerts', 'common']);
  const perm = usePermission('EMAIL_ALERTS');
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState<AlertFormState>(emptyForm);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [previewAlert, setPreviewAlert] =
    useState<Partial<EmailAlertDTO> | null>(null);
  const [frequencyAlert, setFrequencyAlert] =
    useState<Partial<EmailAlertDTO> | null>(null);
  const [activateAfterFrequencySave, setActivateAfterFrequencySave] =
    useState(false);
  const [alertHistory, setAlertHistory] =
    useState<Partial<EmailAlertDTO> | null>(null);
  const [isOutsideModalOpen, setIsOutsideModalOpen] = useState(false);
  const [outsideRecipients, setOutsideRecipients] = useState<
    Array<{
      id: string;
      name: string;
      email: string;
      roleId?: string;
    }>
  >([]);
  const [checkedRecipientsState, setCheckedRecipientsState] = useState<
    Record<string, boolean>
  >({});

  const params = useMemo(
    () => ({
      page: pageIndex,
      limit: pageSize,
      search,
      sortColumn: sorting[0]?.id ?? 'createdAt',
      sortOrder: sorting[0] ? (sorting[0].desc ? 'DESC' : 'ASC') : 'DESC'
    }),
    [pageIndex, pageSize, search, sorting]
  );

  const { data, isLoading, isFetching } = useGetEmailAlerts(params);
  const { data: optionsData } = useGetEmailAlertRecipientOptions();
  const { mutate: createAlert, isPending: isCreating } = useCreateEmailAlert();
  const { mutate: updateAlert, isPending: isUpdating } = useUpdateEmailAlert();
  const { mutate: updateStatus } = useUpdateEmailAlertStatus();
  const { mutate: deleteAlert } = useDeleteEmailAlert();

  const alerts = getRows(data);
  const total = getTotal(data);
  const isSearchFetching = isFetching && search.trim().length > 0;
  const showTableSkeleton =
    (isLoading && alerts.length === 0) || isSearchFetching;

  useEffect(() => {
    if (total <= 0) return;
    const maxPage = Math.max(1, Math.ceil(total / pageSize));
    if (pageIndex > maxPage) {
      setPageIndex(maxPage);
    }
  }, [total, pageSize, pageIndex]);

  const recipientOptions = optionsData as
    | {
        users?: Partial<UserDTO>[];
        roles?: RoleDto[];
        tags?: TagDto[];
        tagAssignments?: Array<{
          tagId: string;
          subjectType: string;
          subjectId: string;
          expiresAt: string | null;
        }>;
      }
    | undefined;
  const users = recipientOptions?.users ?? EMPTY_RECIPIENT_USERS;
  const roles = recipientOptions?.roles ?? EMPTY_RECIPIENT_ROLES;
  const tags = recipientOptions?.tags ?? EMPTY_RECIPIENT_TAGS;
  const tagAssignments = recipientOptions?.tagAssignments ?? [];
  const userOptions = useMemo<RecipientOption[]>(
    () =>
      users
        .filter((u) => u.id && u.email)
        .map((u) => ({
          value: u.id ?? '',
          label:
            `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() ||
            u.email ||
            t('users.unnamed'),
          subLabel: u.email,
          badge: roleLabel(u.role?.slug, t)
        })),
    [users, t]
  );
  const roleOptions = useMemo<RecipientOption[]>(
    () =>
      roles.map((role) => ({
        value: role.id,
        label: roleLabel(role.slug || role.name, t)
      })),
    [roles, t]
  );
  const tagOptions = useMemo<RecipientOption[]>(
    () =>
      tags.map((tag) => ({
        value: tag.id,
        label: tag.label,
        badge:
          tag.expirationDays !== null
            ? t('tags.days', { count: tag.expirationDays })
            : t('tags.permanent')
      })),
    [tags, t]
  );

  const openCreate = () => {
    setForm(emptyForm);
    setIsFormModalOpen(true);
  };

  const openEdit = (alert: Partial<EmailAlertDTO>) => {
    setForm(toForm(alert));
    setIsFormModalOpen(true);
  };

  const proceedWithSave = (currentForm: AlertFormState) => {
    const payload = getPayload(currentForm);
    if (currentForm.id) {
      updateAlert(
        { id: currentForm.id, data: payload },
        { onSuccess: () => setIsFormModalOpen(false) }
      );
    } else {
      createAlert(payload, { onSuccess: () => setIsFormModalOpen(false) });
    }
  };

  const saveForm = () => {
    if (!form.name.trim() || !form.subject.trim() || !form.body.trim()) {
      toast.error(t('validation.requiredFields'));
      return;
    }
    if (
      form.manualUserIds.length === 0 &&
      form.manualRoleIds.length === 0 &&
      form.manualTagIds.length === 0
    ) {
      toast.error(t('validation.recipientRequired'));
      return;
    }
    const invalidPlaceholders = getUnsupportedConfigurablePlaceholders(
      form.body
    );
    if (invalidPlaceholders.length) {
      toast.error(
        t('validation.unsupportedPlaceholders', {
          placeholders: invalidPlaceholders.join(', ')
        })
      );
      return;
    }
    if (
      form.lowHoursThreshold !== null &&
      form.lowHoursThreshold !== undefined &&
      form.lowHoursThreshold < 0
    ) {
      toast.error(t('validation.lowHoursThresholdNonNegative'));
      return;
    }
    if (form.isActive || form.frequencyConfig.frequencyConfigured) {
      const frequencyError = validateFrequency(form, t);
      if (frequencyError) {
        toast.error(frequencyError);
        return;
      }
    }

    const list: Array<{
      id: string;
      name: string;
      email: string;
      roleId?: string;
    }> = [];
    const seenUserIds = new Set<string>();

    const addUserIfOutside = (u: Partial<UserDTO>) => {
      if (!u.id || !u.email) return;
      if (seenUserIds.has(u.id)) return;
      seenUserIds.add(u.id);

      const email = u.email;
      if (!email.toLowerCase().endsWith('@rgoregon.com')) {
        const name =
          `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() || email || u.id;
        list.push({
          id: u.id,
          name,
          email,
          roleId: u.role?.id
        });
      }
    };

    form.manualUserIds.forEach((uid) => {
      const u = users.find((x) => x.id === uid);
      if (u) addUserIfOutside(u);
    });

    form.manualRoleIds.forEach((roleId) => {
      const matchingUsers = users.filter((x) => x.role?.id === roleId);
      matchingUsers.forEach(addUserIfOutside);
    });

    form.manualTagIds.forEach((tagId) => {
      const activeAssignments = tagAssignments.filter(
        (a) =>
          a.tagId === tagId &&
          (!a.expiresAt || new Date(a.expiresAt) > new Date())
      );
      activeAssignments.forEach((a) => {
        if (a.subjectType === 'user') {
          const u = users.find((x) => x.id === a.subjectId);
          if (u) addUserIfOutside(u);
        } else if (a.subjectType === 'role') {
          const matchingUsers = users.filter((x) => x.role?.id === a.subjectId);
          matchingUsers.forEach(addUserIfOutside);
        }
      });
    });

    if (list.length > 0) {
      setOutsideRecipients(list);
      const initialChecked: Record<string, boolean> = {};
      list.forEach((r) => {
        initialChecked[r.id] = true;
      });
      setCheckedRecipientsState(initialChecked);
      setIsOutsideModalOpen(true);
    } else {
      proceedWithSave(form);
    }
  };

  const saveFrequency = () => {
    if (!frequencyAlert?.id) return;
    const frequencyError = validateFrequency(form, t);
    if (frequencyError) {
      toast.error(frequencyError);
      return;
    }
    updateAlert(
      {
        id: frequencyAlert.id,
        data: {
          frequencyType: form.frequencyType,
          frequencyConfig: getFrequencyConfig({
            ...form,
            frequencyConfig: {
              ...form.frequencyConfig,
              frequencyConfigured: true
            }
          }),
          ...(activateAfterFrequencySave ? { isActive: true } : {})
        }
      },
      {
        onSuccess: () => {
          setFrequencyAlert(null);
          setActivateAfterFrequencySave(false);
        }
      }
    );
  };

  const handleStatusChange = useCallback(
    (alert: Partial<EmailAlertDTO>, isActive: boolean) => {
      if (!alert.id) return;
      if (isActive && !hasFrequencyConfigured(alert)) {
        setActivateAfterFrequencySave(true);
        setFrequencyAlert(alert);
        setForm(toForm(alert));
        return;
      }
      updateStatus({ id: alert.id, isActive });
    },
    [updateStatus]
  );

  const columns = useMemo<ColumnDef<Partial<EmailAlertDTO>>[]>(
    () => [
      {
        accessorKey: 'name',
        header: t('columns.name'),
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <span className="font-medium text-foreground">
              {row.original.name}
            </span>
            {row.original.informationLeavingOrg && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-10px font-semibold text-amber-700 dark:text-amber-400 border border-amber-500/30">
                {t('badge.informationLeavingOrg')}
              </span>
            )}
          </div>
        )
      },
      {
        id: 'manageRecipients',
        header: t('columns.manageRecipients'),
        cell: ({ row }) => {
          const selectedUsers = users.filter((u) =>
            row.original.manualUserIds?.includes(u.id ?? '')
          );
          const selectedRoles = roles.filter((r) =>
            row.original.manualRoleIds?.includes(r.id)
          );
          const selectedTags = tags.filter((tag) =>
            row.original.manualTagIds?.includes(tag.id)
          );
          const recipients = [
            ...selectedUsers.map((u) => u.email),
            ...selectedRoles.map((r) => r.name),
            ...selectedTags.map((tag) =>
              t('recipients.tagPrefix', { label: tag.label })
            )
          ].filter(Boolean);
          const visibleRecipients = recipients.slice(0, 2);
          const hiddenRecipients = recipients.slice(2);
          return (
            <button
              type="button"
              className="rounded-10px text-left text-primary underline-offset-2 hover:underline"
              onClick={() => openEdit(row.original)}
            >
              {recipients.length ? (
                <span className="inline-flex flex-wrap items-center gap-1">
                  <span>{visibleRecipients.join(', ')}</span>
                  {hiddenRecipients.length > 0 && (
                    <Tooltip
                      content={
                        <span className="block max-w-72 whitespace-normal">
                          {hiddenRecipients.join(', ')}
                        </span>
                      }
                      placement="top"
                    >
                      <span
                        className="inline-flex rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary"
                        onClick={(event) => event.stopPropagation()}
                      >
                        +{hiddenRecipients.length}
                      </span>
                    </Tooltip>
                  )}
                </span>
              ) : (
                t('recipients.addUsersRolesTags')
              )}
            </button>
          );
        },
        enableSorting: false
      },
      {
        accessorKey: 'isActive',
        header: t('columns.status'),
        cell: ({ row }) => (
          <label className="inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              className="sr-only peer"
              checked={row.original.isActive ?? false}
              disabled={!perm.canEdit}
              onChange={(e) =>
                handleStatusChange(row.original, e.target.checked)
              }
            />
            <span className="w-11 h-6 bg-muted rounded-full peer peer-checked:bg-primarybtn relative after:content-[''] after:absolute after:top-1 after:left-1 after:w-4 after:h-4 after:bg-white after:rounded-full after:transition-all peer-checked:after:translate-x-5" />
          </label>
        )
      },
      {
        id: 'frequency',
        header: t('columns.notificationFrequency'),
        cell: ({ row }) => (
          <button
            type="button"
            className="rounded-10px text-left text-primary underline-offset-2 hover:underline cursor-pointer"
            onClick={() => {
              setActivateAfterFrequencySave(false);
              setFrequencyAlert(row.original);
              setForm(toForm(row.original));
            }}
          >
            {summarizeFrequency(row.original, t)}
          </button>
        ),
        enableSorting: false
      },
      {
        id: 'history',
        header: () => <div className="text-center">{t('columns.history')}</div>,

        enableSorting: false,
        cell: ({ row }) => {
          return (
            <div className="flex items-center justify-center gap-2">
              {
                <Button
                  variant="none"
                  tooltip={t('tooltips.executionHistory')}
                  aria-label={t('tooltips.executionHistory')}
                  className="inline-flex cursor-pointer items-center justify-center p-2! rounded-lg border border-border text-muted-foreground bg-card hover:bg-primary/10 transition-all"
                  onClick={() => setAlertHistory(row.original)}
                >
                  <Icon
                    name="timer"
                    className="w-4 h-4 text-muted-foreground"
                  />
                </Button>
              }
            </div>
          );
        }
      },
      {
        id: 'action',
        header: t('columns.action'),
        cell: ({ row }) => (
          <RowDropdown<HTMLButtonElement>
            content={({ setIsOpen }) => (
              <div className="w-64 max-w-64 overflow-hidden py-2 text-sm">
                <button
                  type="button"
                  className="block w-full rounded-10px px-4 py-2 text-left whitespace-normal wrap-break-word hover:bg-muted"
                  onClick={() => {
                    setPreviewAlert(row.original);
                    setIsOpen(false);
                  }}
                >
                  {t('actions.viewTemplate')}
                </button>
                <button
                  type="button"
                  className="block w-full rounded-10px px-4 py-2 text-left whitespace-normal wrap-break-word hover:bg-muted"
                  onClick={() => {
                    setActivateAfterFrequencySave(false);
                    setFrequencyAlert(row.original);
                    setForm(toForm(row.original));
                    setIsOpen(false);
                  }}
                >
                  {t('actions.editNotificationFrequency')}
                </button>
                {perm.canEdit && (
                  <button
                    type="button"
                    className="block w-full rounded-10px px-4 py-2 text-left whitespace-normal wrap-break-word hover:bg-muted"
                    onClick={() => {
                      openEdit(row.original);
                      setIsOpen(false);
                    }}
                  >
                    {t('actions.editAlert')}
                  </button>
                )}
                {perm.canDelete && (
                  <button
                    type="button"
                    className="block w-full rounded-10px px-4 py-2 text-left text-red whitespace-normal wrap-break-word hover:bg-muted"
                    onClick={() => {
                      if (row.original.id) deleteAlert(row.original.id);
                      setIsOpen(false);
                    }}
                  >
                    {t('common:buttons.delete')}
                  </button>
                )}
              </div>
            )}
          >
            {({ onToggle, targetRef }) => (
              <button
                ref={targetRef}
                type="button"
                onClick={onToggle}
                className="rounded-10px cursor-pointer"
              >
                <Icon name="threedots" className="icon-wrapper w-5 h-5" />
              </button>
            )}
          </RowDropdown>
        ),
        enableSorting: false
      }
    ],
    [
      deleteAlert,
      handleStatusChange,
      perm.canDelete,
      perm.canEdit,
      roles,
      tags,
      t,
      users
    ]
  );

  const handleSortingChange = (nextSorting: SortingState) => {
    setSorting(nextSorting);
    setPageIndex(1);
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="bg-card border border-border rounded-20px shadow-sm p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <InputField
            type="text"
            placeholder={t('searchPlaceholder')}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPageIndex(1);
            }}
            parentClassName="md:w-80"
          />
          {perm.canCreate && (
            <Button
              variant="filled"
              title={t('addEmailAlert')}
              onClick={openCreate}
              className="rounded-10px"
            />
          )}
        </div>

        <Table
          data={alerts}
          columns={columns}
          totalCount={total}
          pageIndex={pageIndex}
          pageSize={pageSize}
          sorting={sorting}
          setSorting={setSorting}
          onSortingChange={handleSortingChange}
          onPageChange={setPageIndex}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPageIndex(1);
          }}
          isLoading={showTableSkeleton}
          skeletonCount={3}
          emptyCellClassName="h-[204px]"
          emptyStateClassName="py-0 h-full"
        />
      </div>

      <HardCodedAlertsSection users={users} userOptions={userOptions} />

      <Modal
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        title={form.id ? t('editEmailAlert') : t('addEmailAlert')}
        width="xl"
        footer={
          <div className="flex items-center justify-between w-full gap-4">
            <Button
              variant="outline"
              title={t('common:buttons.cancel')}
              onClick={() => setIsFormModalOpen(false)}
              className="rounded-10px"
            />
            <Button
              variant="filled"
              title={t('common:buttons.save')}
              isLoading={isCreating || isUpdating}
              onClick={saveForm}
              className="rounded-10px"
            />
          </div>
        }
      >
        <EmailAlertForm
          form={form}
          setForm={setForm}
          userOptions={userOptions}
          roleOptions={roleOptions}
          tagOptions={tagOptions}
        />
      </Modal>

      <Modal
        isOpen={previewAlert !== null}
        onClose={() => setPreviewAlert(null)}
        title={t('previewModal.title')}
        width="md"
      >
        {previewAlert && (
          <div className="space-y-5">
            <div className="rounded-14px border border-border bg-muted/30 p-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t('previewModal.emailAlert')}
              </div>
              <div className="mt-1 text-xl font-semibold text-foreground">
                {previewAlert.name}
              </div>
            </div>

            <div className="grid gap-3">
              <div className="rounded-14px border border-border bg-card p-4">
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t('previewModal.subject')}
                </div>
                <div className="mt-2 text-base font-semibold text-foreground">
                  {previewAlert.subject}
                </div>
              </div>
            </div>

            <div className="rounded-14px border border-border bg-card overflow-hidden">
              <div className="border-b border-border bg-muted/40 px-4 py-3">
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t('previewModal.messagePreview')}
                </div>
              </div>
              <div className="p-4">
                <div className="rounded-10px border border-border bg-background/60 p-4 text-sm leading-6 text-foreground whitespace-pre-wrap">
                  {previewAlert.body}
                </div>
              </div>
            </div>

            <div className="rounded-14px border border-border bg-card p-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t('previewModal.recipients')}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {[
                  ...userOptions
                    .filter((option) =>
                      previewAlert.manualUserIds?.includes(option.value)
                    )
                    .map((option) => ({
                      id: `user-${option.value}`,
                      label: option.subLabel ?? option.label,
                      badge: option.badge
                    })),
                  ...roleOptions
                    .filter((option) =>
                      previewAlert.manualRoleIds?.includes(option.value)
                    )
                    .map((option) => ({
                      id: `role-${option.value}`,
                      label: option.label,
                      badge: t('previewModal.badgeRole')
                    })),
                  ...tagOptions
                    .filter((option) =>
                      previewAlert.manualTagIds?.includes(option.value)
                    )
                    .map((option) => ({
                      id: `tag-${option.value}`,
                      label: option.label,
                      badge: t('previewModal.badgeTag')
                    }))
                ].map((recipient) => (
                  <span
                    key={recipient.id}
                    className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary"
                  >
                    {recipient.label}
                    {recipient.badge && (
                      <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold">
                        {recipient.badge}
                      </span>
                    )}
                  </span>
                ))}
                {![
                  ...(previewAlert.manualUserIds ?? []),
                  ...(previewAlert.manualRoleIds ?? []),
                  ...(previewAlert.manualTagIds ?? [])
                ].length && (
                  <span className="text-sm text-muted-foreground">-</span>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={frequencyAlert !== null}
        onClose={() => {
          setFrequencyAlert(null);
          setActivateAfterFrequencySave(false);
        }}
        title={
          activateAfterFrequencySave
            ? t('frequencyModal.setTitle')
            : t('frequencyModal.editTitle')
        }
        width="lg"
        footer={
          <div className="flex items-center justify-between w-full gap-4">
            <Button
              variant="outline"
              title={t('common:buttons.cancel')}
              onClick={() => {
                setFrequencyAlert(null);
                setActivateAfterFrequencySave(false);
              }}
              className="rounded-10px"
            />
            <Button
              variant="filled"
              title={t('frequencyModal.saveFrequency')}
              isLoading={isUpdating}
              onClick={saveFrequency}
              className="rounded-10px"
            />
          </div>
        }
      >
        <FrequencyEditor form={form} setForm={setForm} />
      </Modal>

      <Modal
        isOpen={isOutsideModalOpen}
        onClose={() => setIsOutsideModalOpen(false)}
        hideCloseButton
        parentClassName="z-[100]"
        contentClassName="py-6 px-6"
        footerClassName="px-6"
        footerInnerClassName="flex-col items-stretch! gap-3 sm:flex-row sm:items-center!"
        footer={
          <>
            <Button
              variant="outline"
              title={t('common:buttons.cancel')}
              onClick={() => setIsOutsideModalOpen(false)}
              parentClassName="w-full sm:flex-1"
              className="w-full rounded-10px font-semibold!"
            />
            <Button
              variant="filled"
              title={t('outsideOrgModal.yesProceed')}
              onClick={() => {
                const unchecked = outsideRecipients.filter(
                  (r) => !checkedRecipientsState[r.id]
                );

                let updatedUserIds = [...form.manualUserIds];
                let updatedRoleIds = [...form.manualRoleIds];
                let updatedTagIds = [...form.manualTagIds];

                if (unchecked.length > 0) {
                  const uncheckedUserIds = unchecked.map((r) => r.id);

                  // Expand roles if they contain unchecked users
                  updatedRoleIds = updatedRoleIds.filter((roleId) => {
                    const hasUncheckedUser = unchecked.some(
                      (r) => r.roleId === roleId
                    );
                    if (hasUncheckedUser) {
                      const usersInRole = users.filter(
                        (u) => u.id && u.role?.id === roleId
                      );
                      usersInRole.forEach((u) => {
                        if (
                          u.id &&
                          !uncheckedUserIds.includes(u.id) &&
                          !updatedUserIds.includes(u.id)
                        ) {
                          updatedUserIds.push(u.id);
                        }
                      });
                      return false;
                    }
                    return true;
                  });

                  // Expand tags if they contain unchecked users
                  updatedTagIds = updatedTagIds.filter((tagId) => {
                    const activeAssignments = tagAssignments.filter(
                      (a) =>
                        a.tagId === tagId &&
                        (!a.expiresAt || new Date(a.expiresAt) > new Date())
                    );
                    const usersInTag: Partial<UserDTO>[] = [];
                    activeAssignments.forEach((a) => {
                      if (a.subjectType === 'user') {
                        const u = users.find((x) => x.id === a.subjectId);
                        if (u) usersInTag.push(u);
                      } else if (a.subjectType === 'role') {
                        const matching = users.filter(
                          (x) => x.role?.id === a.subjectId
                        );
                        usersInTag.push(...matching);
                      }
                    });

                    const hasUncheckedUser = usersInTag.some(
                      (u) => u.id && uncheckedUserIds.includes(u.id)
                    );
                    if (hasUncheckedUser) {
                      usersInTag.forEach((u) => {
                        if (
                          u.id &&
                          !uncheckedUserIds.includes(u.id) &&
                          !updatedUserIds.includes(u.id)
                        ) {
                          updatedUserIds.push(u.id);
                        }
                      });
                      return false;
                    }
                    return true;
                  });

                  // Exclude unchecked users from manualUserIds
                  updatedUserIds = updatedUserIds.filter(
                    (uid) => !uncheckedUserIds.includes(uid)
                  );
                }

                if (
                  updatedUserIds.length === 0 &&
                  updatedRoleIds.length === 0 &&
                  updatedTagIds.length === 0
                ) {
                  toast.error(t('validation.recipientMustRemain'));
                  return;
                }

                const finalForm = {
                  ...form,
                  manualUserIds: updatedUserIds,
                  manualRoleIds: updatedRoleIds,
                  manualTagIds: updatedTagIds
                };

                setIsOutsideModalOpen(false);
                proceedWithSave(finalForm);
              }}
              parentClassName="w-full sm:flex-1"
              className="w-full rounded-10px font-semibold! bg-primary! border-primary! text-primary-foreground! hover:bg-primary/90!"
            />
          </>
        }
      >
        <div className="flex flex-col items-center gap-5">
          <div className="w-16 h-16 rounded-full flex items-center justify-center bg-amber-50 dark:bg-amber-900/40">
            <Icon
              name="alerttriangle"
              className="icon-wrapper w-7 h-7 text-amber-500"
            />
          </div>
          <div className="text-center space-y-2">
            <h3 className="text-lg font-bold text-foreground">
              {t('outsideOrgModal.title')}
            </h3>
            <p className="text-sm text-muted-foreground max-w-sm">
              {t('outsideOrgModal.description')}
            </p>
          </div>
          <div className="w-full border border-border rounded-xl bg-muted/20 overflow-hidden">
            <div className="max-h-48 overflow-y-auto divide-y divide-border scrollbar-thin">
              {outsideRecipients.map((rec) => {
                const isChecked = checkedRecipientsState[rec.id] ?? true;
                return (
                  <label
                    key={rec.id}
                    className="flex items-center gap-3 px-4 py-3 hover:bg-muted/40 cursor-pointer select-none"
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={(e) => {
                        setCheckedRecipientsState((prev) => ({
                          ...prev,
                          [rec.id]: e.target.checked
                        }));
                      }}
                      className="checkbox_icon h-4.5 w-4.5 rounded cursor-pointer"
                    />
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-semibold text-foreground truncate">
                        {rec.name}
                      </span>
                      <span className="text-xs text-muted-foreground truncate">
                        {rec.email}
                      </span>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      </Modal>

      <EmailAlertHistoryModal
        isOpen={alertHistory !== null}
        onClose={() => setAlertHistory(null)}
        alertConfigId={alertHistory?.id ?? null}
        alertName={alertHistory?.name ?? ''}
      />
    </div>
  );
};

type FormProps = {
  form: AlertFormState;
  setForm: Dispatch<SetStateAction<AlertFormState>>;
  userOptions: RecipientOption[];
  roleOptions: RecipientOption[];
  tagOptions: RecipientOption[];
};

const EmailAlertForm = ({
  form,
  setForm,
  userOptions,
  roleOptions,
  tagOptions
}: FormProps) => {
  const { t } = useTranslation('emailAlerts');

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(200px,240px)_1fr]">
      <EmailAlertPlaceholderKey
        fieldKeys={CONFIGURABLE_ALERT_PLACEHOLDER_KEYS}
        translationPrefix="placeholderKey.configurable"
      />
      <div className="space-y-4">
        <InputField
          type="number"
          min={0}
          step="any"
          label={t('form.lowHoursThreshold')}
          value={form.lowHoursThreshold ?? ''}
          onChange={(e) => {
            const raw = e.target.value;
            if (raw === '') {
              setForm((p) => ({ ...p, lowHoursThreshold: null }));
              return;
            }
            const num = Number(raw);
            if (Number.isNaN(num) || num < 0) return;
            setForm((p) => ({ ...p, lowHoursThreshold: num }));
          }}
          placeholder={t('form.lowHoursPlaceholder')}
        />
        <InputField
          type="text"
          label={t('form.name')}
          isRequired
          value={form.name}
          onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
        />
        <InputField
          type="text"
          label={t('form.subject')}
          isRequired
          value={form.subject}
          onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}
        />
        <label className="text-muted-foreground text-sm font-medium block">
          <span className="inline-flex items-center gap-1.5">
            {t('form.body')}
            <span className="text-red-500">*</span>
            <Tooltip
              content={
                <span className="block max-w-xs">{t('form.bodyTooltip')}</span>
              }
              placement="top"
            >
              <span className="inline-flex cursor-pointer text-muted-foreground">
                <Icon name="info" className="icon-wrapper w-4 h-4" />
              </span>
            </Tooltip>
          </span>
          <textarea
            className="mt-2 w-full min-h-32 rounded-10px border border-border bg-card px-4 py-3 text-foreground"
            value={form.body}
            onChange={(e) => setForm((p) => ({ ...p, body: e.target.value }))}
            placeholder={t('form.bodyPlaceholder')}
          />
        </label>
        <SearchableMultiSelect
          title={t('form.users')}
          isRequired
          placeholder={t('form.usersPlaceholder')}
          items={userOptions}
          selected={form.manualUserIds}
          onChange={(manualUserIds) =>
            setForm((p) => ({ ...p, manualUserIds }))
          }
        />
        <SearchableMultiSelect
          title={t('form.roles')}
          placeholder={t('form.rolesPlaceholder')}
          items={roleOptions}
          selected={form.manualRoleIds}
          onChange={(manualRoleIds) =>
            setForm((p) => ({ ...p, manualRoleIds }))
          }
        />
        <SearchableMultiSelect
          title={t('form.tags')}
          placeholder={t('form.tagsPlaceholder')}
          items={tagOptions}
          selected={form.manualTagIds}
          onChange={(manualTagIds) => setForm((p) => ({ ...p, manualTagIds }))}
        />
      </div>
    </div>
  );
};

const MonthlyDateSelector = ({
  selectedDays,
  includeLastDay,
  onChangeDays,
  onChangeLastDay
}: {
  selectedDays: number[];
  includeLastDay: boolean;
  onChangeDays: (days: number[]) => void;
  onChangeLastDay: (value: boolean) => void;
}) => {
  const { t } = useTranslation('emailAlerts');

  const monthlyDateOptions: RecipientOption[] = [
    ...Array.from({ length: 31 }, (_, index) => {
      const day = index + 1;
      return {
        value: String(day),
        label: String(day),
        badge: t('frequencyModal.badgeDate')
      };
    }),
    {
      value: 'last-day',
      label: t('frequencyModal.lastDayOfMonth'),
      badge: t('frequencyModal.badgeMonthEnd')
    }
  ];

  const selectedValues = [
    ...selectedDays.map(String),
    ...(includeLastDay ? ['last-day'] : [])
  ];

  const handleChange = (values: string[]) => {
    onChangeDays(
      values
        .filter((value) => value !== 'last-day')
        .map(Number)
        .filter((day) => Number.isInteger(day))
        .sort((a, b) => a - b)
    );
    onChangeLastDay(values.includes('last-day'));
  };

  return (
    <div className="md:col-span-2">
      <SearchableMultiSelect
        title={t('frequencyModal.monthlyDates')}
        placeholder={t('frequencyModal.monthlyDatesPlaceholder')}
        items={monthlyDateOptions}
        selected={selectedValues}
        onChange={handleChange}
      />
      <p className="mt-2 text-xs text-muted-foreground">
        {t('frequencyModal.monthlyDatesHint')}
      </p>
    </div>
  );
};

const CustomTimePicker = ({
  label,
  value,
  onChange,
  isRequired = false,
  error
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  isRequired?: boolean;
  error?: string;
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const hourListRef = useRef<HTMLDivElement>(null);
  const minuteListRef = useRef<HTMLDivElement>(null);

  const [hourStr, minuteStr] = (value || '00:00').split(':');

  const hours = Array.from({ length: 24 }, (_, i) =>
    String(i).padStart(2, '0')
  );
  const minutes = Array.from({ length: 60 }, (_, i) =>
    String(i).padStart(2, '0')
  );

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        const activeHourEl = hourListRef.current?.querySelector(
          '[data-active="true"]'
        );
        if (activeHourEl) {
          activeHourEl.scrollIntoView({ block: 'center', behavior: 'auto' });
        }
        const activeMinEl = minuteListRef.current?.querySelector(
          '[data-active="true"]'
        );
        if (activeMinEl) {
          activeMinEl.scrollIntoView({ block: 'center', behavior: 'auto' });
        }
      }, 50);
    }
  }, [isOpen]);

  const selectHour = (h: string) => {
    onChange(`${h}:${minuteStr || '00'}`);
  };

  const selectMinute = (m: string) => {
    onChange(`${hourStr || '00'}:${m}`);
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <InputField
        type="text"
        label={label}
        value={value}
        readOnly
        isRequired={isRequired}
        error={error}
        icon="timer"
        iconLast
        inputClassName="cursor-pointer font-medium select-none bg-input-background"
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          setIsOpen(!isOpen);
        }}
      />
      {isOpen && (
        <div className="absolute z-9999 mt-1.5 w-[160px] bg-card border border-border rounded-14px shadow-dropdown flex overflow-hidden">
          {/* Hours Column */}
          <div
            ref={hourListRef}
            className="flex-1 h-60 overflow-y-auto border-r border-border scrollbar-none py-1.5 select-none"
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
          >
            {hours.map((h) => {
              const isActive = h === hourStr;
              return (
                <div
                  key={h}
                  data-active={isActive}
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    selectHour(h);
                  }}
                  className={clsx(
                    'py-2 text-center text-sm font-medium transition-colors cursor-pointer mx-1.5 rounded-lg',
                    isActive
                      ? 'bg-primary text-primary-foreground font-semibold'
                      : 'text-foreground hover:bg-muted/50'
                  )}
                >
                  {h}
                </div>
              );
            })}
          </div>

          {/* Minutes Column */}
          <div
            ref={minuteListRef}
            className="flex-1 h-60 overflow-y-auto scrollbar-none py-1.5 select-none"
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
          >
            {minutes.map((m) => {
              const isActive = m === minuteStr;
              return (
                <div
                  key={m}
                  data-active={isActive}
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    selectMinute(m);
                  }}
                  className={clsx(
                    'py-2 text-center text-sm font-medium transition-colors cursor-pointer mx-1.5 rounded-lg',
                    isActive
                      ? 'bg-primary text-primary-foreground font-semibold'
                      : 'text-foreground hover:bg-muted/50'
                  )}
                >
                  {m}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

const FrequencyEditor = ({
  form,
  setForm
}: {
  form: AlertFormState;
  setForm: Dispatch<SetStateAction<AlertFormState>>;
}) => {
  const { t } = useTranslation('emailAlerts');
  const cfg = form.frequencyConfig;
  const showDaySelector =
    form.frequencyType === 'RECURRING' || cfg.repeatType === 'weekly';
  const updateConfig = (patch: EmailAlertFrequencyConfig) =>
    setForm((p) => ({
      ...p,
      frequencyConfig: { ...p.frequencyConfig, ...patch }
    }));

  return (
    <div className="space-y-5">
      <div className="flex gap-3">
        {(['RECURRING', 'SCHEDULED'] as EmailAlertFrequencyType[]).map(
          (type) => (
            <Button
              key={type}
              variant={form.frequencyType === type ? 'filled' : 'outline'}
              title={
                type === 'RECURRING'
                  ? t('frequencyModal.recurringAlert')
                  : t('frequencyModal.scheduledAlert')
              }
              onClick={() => setForm((p) => ({ ...p, frequencyType: type }))}
              className="rounded-10px"
            />
          )
        )}
      </div>

      {form.frequencyType === 'RECURRING' ? (
        <>
          <div className="grid md:grid-cols-2 gap-4">
            <CustomTimePicker
              label={t('frequencyModal.alertStartTime')}
              value={cfg.startTime || '09:00'}
              onChange={(time) => updateConfig({ startTime: time })}
            />
            <CustomTimePicker
              label={t('frequencyModal.alertEndTime')}
              value={cfg.endTime || '17:00'}
              onChange={(time) => updateConfig({ endTime: time })}
            />
            <InputField
              type="number"
              label={t('frequencyModal.everyMinutes')}
              min={1}
              max={60}
              value={numberInputValue(cfg.intervalMinutes)}
              isDisabled={cfg.randomize}
              inputClassName={cfg.randomize ? 'cursor-not-allowed' : undefined}
              onClick={selectInputValue}
              onChange={(e) =>
                updateConfig({
                  intervalMinutes: parseOptionalNumber(e.target.value)
                })
              }
            />
            <InputField
              type="number"
              label={t('frequencyModal.maxAttemptsOptional')}
              min={1}
              placeholder={t('frequencyModal.noLimit')}
              value={numberInputValue(cfg.maxAttempts)}
              onClick={selectInputValue}
              onChange={(e) =>
                updateConfig({
                  maxAttempts: parseOptionalNumber(e.target.value)
                })
              }
            />
          </div>
          <label className="flex gap-2 items-center text-sm cursor-pointer select-none">
            <input
              type="checkbox"
              className="checkbox_icon w-4 h-4 appearance-none border border-border rounded bg-card checked:bg-primarybtn checked:border-primarybtn cursor-pointer"
              checked={cfg.randomize ?? false}
              onChange={(e) => updateConfig({ randomize: e.target.checked })}
            />
            {t('frequencyModal.randomize')}
          </label>
          {cfg.randomize && (
            <div className="grid md:grid-cols-2 gap-4">
              <InputField
                type="number"
                label={t('frequencyModal.randomMinMinutes')}
                min={1}
                max={60}
                value={numberInputValue(cfg.randomizeMinMinutes)}
                onClick={selectInputValue}
                onChange={(e) =>
                  updateConfig({
                    randomizeMinMinutes: parseOptionalNumber(e.target.value)
                  })
                }
              />
              <InputField
                type="number"
                label={t('frequencyModal.randomMaxMinutes')}
                min={1}
                max={60}
                value={numberInputValue(cfg.randomizeMaxMinutes)}
                onClick={selectInputValue}
                onChange={(e) =>
                  updateConfig({
                    randomizeMaxMinutes: parseOptionalNumber(e.target.value)
                  })
                }
              />
            </div>
          )}
        </>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          <CustomTimePicker
            label={t('frequencyModal.whatTime')}
            value={cfg.timeOfDay || '09:00'}
            onChange={(time) => updateConfig({ timeOfDay: time })}
          />
          <Select
            label={t('frequencyModal.howOften')}
            options={[
              { value: 'daily', label: t('frequencyModal.repeatDaily') },
              { value: 'weekly', label: t('frequencyModal.repeatWeekly') },
              { value: 'monthly', label: t('frequencyModal.repeatMonthly') }
            ]}
            value={{
              value: cfg.repeatType ?? 'daily',
              label:
                cfg.repeatType === 'weekly'
                  ? t('frequencyModal.repeatWeekly')
                  : cfg.repeatType === 'monthly'
                    ? t('frequencyModal.repeatMonthly')
                    : t('frequencyModal.repeatDaily')
            }}
            onChange={(val) => {
              const selected = val as { value: string } | null;
              updateConfig({
                repeatType: (selected?.value ?? 'daily') as
                  | 'daily'
                  | 'weekly'
                  | 'monthly'
              });
            }}
          />
          <InputField
            type="number"
            label={t('frequencyModal.maxAttemptsOptional')}
            min={1}
            placeholder={t('frequencyModal.noLimit')}
            value={numberInputValue(cfg.maxAttempts)}
            onClick={selectInputValue}
            onChange={(e) =>
              updateConfig({ maxAttempts: parseOptionalNumber(e.target.value) })
            }
          />
          {cfg.repeatType === 'monthly' && (
            <MonthlyDateSelector
              selectedDays={cfg.monthlyDays ?? []}
              includeLastDay={cfg.monthlyLastDay ?? false}
              onChangeDays={(monthlyDays) => updateConfig({ monthlyDays })}
              onChangeLastDay={(monthlyLastDay) =>
                updateConfig({ monthlyLastDay })
              }
            />
          )}
        </div>
      )}

      {showDaySelector && (
        <div>
          <div className="text-sm font-medium text-muted-foreground mb-2">
            {t('frequencyModal.selectDays')}
          </div>
          <div className="flex flex-wrap gap-2">
            {DAYS.map((day) => (
              <button
                type="button"
                key={`${day.label}-${day.value}`}
                className={`w-11 h-11 rounded-10px border cursor-pointer ${
                  cfg.daysOfWeek?.includes(day.value)
                    ? 'bg-primarybtn text-white border-primary'
                    : 'border-border'
                }`}
                onClick={() => {
                  const current = cfg.daysOfWeek ?? [];
                  updateConfig({
                    daysOfWeek: current.includes(day.value)
                      ? current.filter((d) => d !== day.value)
                      : [...current, day.value]
                  });
                }}
              >
                {day.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex gap-2 items-center text-sm cursor-pointer select-none">
            <input
              type="checkbox"
              className="checkbox_icon w-4 h-4 appearance-none border border-border rounded bg-card checked:bg-primarybtn checked:border-primarybtn cursor-pointer"
              checked={cfg.quietHours?.enabled === true}
              onChange={(e) =>
                updateConfig({
                  quietHours: e.target.checked
                    ? {
                        enabled: true,
                        startTime: cfg.quietHours?.startTime,
                        endTime: cfg.quietHours?.endTime
                      }
                    : {
                        enabled: false,
                        startTime: undefined,
                        endTime: undefined
                      }
                })
              }
            />
            {t('frequencyModal.enableQuietHours')}
          </label>
          {cfg.quietHours?.enabled && (
            <button
              type="button"
              className="text-sm text-primarybtn hover:underline"
              onClick={() =>
                updateConfig({
                  quietHours: {
                    enabled: true,
                    startTime: undefined,
                    endTime: undefined
                  }
                })
              }
            >
              {t('frequencyModal.clearQuietHours')}
            </button>
          )}
        </div>
        {cfg.quietHours?.enabled && (
          <div className="grid md:grid-cols-2 gap-4">
            <CustomTimePicker
              label={t('frequencyModal.quietHoursStart')}
              value={cfg.quietHours?.startTime ?? ''}
              onChange={(time) =>
                updateConfig({
                  quietHours: {
                    ...(cfg.quietHours ?? {}),
                    enabled: true,
                    startTime: time
                  }
                })
              }
            />
            <CustomTimePicker
              label={t('frequencyModal.quietHoursEnd')}
              value={cfg.quietHours?.endTime ?? ''}
              onChange={(time) =>
                updateConfig({
                  quietHours: {
                    ...(cfg.quietHours ?? {}),
                    enabled: true,
                    endTime: time
                  }
                })
              }
            />
          </div>
        )}
      </div>
      <label className="flex gap-2 items-center text-sm cursor-pointer select-none">
        <input
          type="checkbox"
          className="checkbox_icon w-4 h-4 appearance-none border border-border rounded bg-card checked:bg-primarybtn checked:border-primarybtn cursor-pointer"
          checked={cfg.preventDuplicates !== false}
          onChange={(e) =>
            updateConfig({ preventDuplicates: e.target.checked })
          }
        />
        {t('frequencyModal.duplicatePrevention')}
      </label>
    </div>
  );
};

export default EmailAlertSystem;

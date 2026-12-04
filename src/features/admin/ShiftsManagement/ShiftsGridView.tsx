import { AllVisitsResponse } from '@api/types/visits.dto';
import { SHIFT_STATUS } from '@constant/index';
import { formatDate, formatDateTime12Hour } from '@helper/dateUtils';
import { combineName } from '@helper/index';
import CheckboxField from '@lib/Common/CheckBox';
import Icon from '@lib/Common/Icon';
import Image from '@lib/Common/Image';
import Skeleton from '@lib/Common/Skeleton';
import { useTranslation } from 'react-i18next';

import OfflineClockBadge from './OfflineClockBadge';
import { formatTotalHoursUsedCell } from './shiftHoursDisplay';
import {
  canSelectShift,
  getClassificationLabel,
  getEffectiveServiceClassification,
  getShiftAiReviewEscalatedAt,
  getShiftStatusBadge,
  resolveEffectiveShiftStatus
} from './shiftManagementShared';

const resolveDateOfServiceDisplay = (shift: Partial<AllVisitsResponse>) => {
  const raw = shift.dateOfService || shift.scheduledStartAt || shift.startedAt;
  return raw ? formatDate(String(raw)) : '—';
};

interface ShiftsGridViewProps {
  rows: Partial<AllVisitsResponse>[];
  /** Visit ids with an offline clock action awaiting review (OFFLINE_PENDING_REVIEW). */
  pendingOfflineVisitIds?: ReadonlySet<string>;
  selectedIds: Record<string, boolean>;
  onToggleRow: (shift: Partial<AllVisitsResponse>, checked: boolean) => void;
  allSelectableSelected: boolean;
  hasSelectableRows: boolean;
  onToggleSelectAll: (checked: boolean) => void;
  onView: (shift: Partial<AllVisitsResponse>) => void;
  onEditDateOfService?: (shift: Partial<AllVisitsResponse>) => void;
  canEditDateOfService: boolean;
  isLoading: boolean;
  skeletonCount?: number;
}

const PersonField = ({
  label,
  firstName,
  lastName
}: {
  label: string;
  firstName?: string;
  lastName?: string;
}) => {
  const name = combineName({ names: [firstName, lastName] }) || '—';
  return (
    <div className="min-w-0">
      <p className="text-[11px] leading-4 text-muted-foreground">{label}</p>
      <div className="mt-1 flex min-w-0 items-center gap-1.5">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-[10px] font-semibold text-foreground">
          <Image
            imgPath=""
            firstName={firstName}
            lastName={lastName}
            className="h-7 w-7"
            initialClassName="text-[10px]! font-semibold! leading-none!"
          />
        </div>
        <span className="truncate text-sm font-medium leading-5 text-foreground" title={name}>
          {name}
        </span>
      </div>
    </div>
  );
};

const ShiftsGridView = ({
  rows,
  pendingOfflineVisitIds,
  selectedIds,
  onToggleRow,
  allSelectableSelected,
  hasSelectableRows,
  onToggleSelectAll,
  onView,
  onEditDateOfService,
  canEditDateOfService,
  isLoading,
  skeletonCount = 9
}: ShiftsGridViewProps) => {
  const { t } = useTranslation('shiftsManagement');

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: skeletonCount }).map((_, index) => (
          <div
            key={`shift-grid-skel-${index}`}
            className="rounded-xl border border-border bg-card p-3.5"
          >
            <div className="mb-2.5 flex items-center justify-between">
              <Skeleton count={1} className="h-4 w-4 rounded" />
              <Skeleton count={1} className="h-4 w-4 rounded" />
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
              {Array.from({ length: 2 }).map((__, personIndex) => (
                <div key={`person-${personIndex}`} className="min-w-0">
                  <Skeleton count={1} className="h-3 w-16" />
                  <div className="mt-1 flex items-center gap-1.5">
                    <Skeleton count={1} className="h-7 w-7 rounded-full" />
                    <Skeleton count={1} className="h-4 w-20" />
                  </div>
                </div>
              ))}
              {Array.from({ length: 4 }).map((__, fieldIndex) => (
                <div key={`field-${fieldIndex}`} className="min-w-0">
                  <Skeleton count={1} className="h-3 w-20" />
                  <Skeleton count={1} className="mt-1 h-4 w-28" />
                </div>
              ))}
            </div>
            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border pt-2.5">
              <Skeleton count={1} className="h-3 w-24" />
              <Skeleton count={1} className="h-4 w-20" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (!rows.length) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-sm text-muted-foreground">
        <Icon name="doc" className="icon-wrapper mb-3 h-10 w-10 opacity-40" />
        {t('empty')}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {hasSelectableRows ? (
        <div className="flex items-center gap-2 px-0.5">
          <CheckboxField
            id="shifts-grid-select-all"
            isChecked={allSelectableSelected}
            onChange={(event) => onToggleSelectAll(event.target.checked)}
          />
          <label
            htmlFor="shifts-grid-select-all"
            className="cursor-pointer text-sm font-medium text-foreground"
          >
            {t('actions.selectAll')}
          </label>
        </div>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map((shift) => {
          const id = shift.id;
          if (!id) return null;
          const dsp = shift.dsp;
          const patient = shift.patient;
          const effectiveClassification =
            getEffectiveServiceClassification(shift);
          const classification = getClassificationLabel(effectiveClassification);
          const hasClassification = Boolean(effectiveClassification);
          const canEditThisDate =
            canEditDateOfService &&
            resolveEffectiveShiftStatus(shift) !== SHIFT_STATUS.RUNNING;
          const isSelectable = canSelectShift(shift);
          const status = resolveEffectiveShiftStatus(shift);
          const statusBadge = getShiftStatusBadge(
            status,
            getShiftAiReviewEscalatedAt(shift)
          );
          const statusLabel =
            statusBadge.key === 'raw'
              ? statusBadge.rawLabel || status
              : t(`status.${statusBadge.key}`);

          const openDetail = () => onView(shift);

          return (
            <article
              key={id}
              role="button"
              tabIndex={0}
              className="cursor-pointer rounded-xl border border-border bg-card p-3.5 transition-colors hover:bg-muted/20"
              onClick={openDetail}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  openDetail();
                }
              }}
            >
              <div className="mb-2.5 flex items-center justify-between gap-2">
                {isSelectable ? (
                  <div
                    className="inline-flex"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <CheckboxField
                      id={`shift-grid-${id}`}
                      isChecked={Boolean(selectedIds[id])}
                      onChange={(event) =>
                        onToggleRow(shift, event.target.checked)
                      }
                    />
                  </div>
                ) : (
                  <span className="h-4 w-4 shrink-0" aria-hidden />
                )}
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`truncate text-xs font-semibold px-2.5 py-0.5 rounded-full ${statusBadge.className}`}
                  >
                    {statusLabel}
                  </span>
                  {pendingOfflineVisitIds?.has(id) ? (
                    <OfflineClockBadge />
                  ) : null}
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      openDetail();
                    }}
                    className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                    aria-label={t('actions.view')}
                  >
                    <Icon name="eye" className="icon-wrapper h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 text-sm">
                <PersonField
                  label={t('columns.dsp')}
                  firstName={dsp?.firstName}
                  lastName={dsp?.lastName}
                />
                <PersonField
                  label={t('columns.client')}
                  firstName={patient?.firstName}
                  lastName={patient?.lastName}
                />

                <div className="min-w-0">
                  <p className="text-[11px] leading-4 text-muted-foreground">
                    {t('columns.start')}
                  </p>
                  <p className="mt-1 text-sm font-medium leading-5 text-foreground">
                    {shift.startedAt
                      ? formatDateTime12Hour(shift.startedAt)
                      : '—'}
                  </p>
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] leading-4 text-muted-foreground">
                    {t('columns.end')}
                  </p>
                  <p className="mt-1 text-sm font-medium leading-5 text-foreground">
                    {shift.endedAt ? formatDateTime12Hour(shift.endedAt) : '—'}
                  </p>
                </div>

                <div className="min-w-0">
                  <p className="text-[11px] leading-4 text-muted-foreground">
                    {t('columns.totalHours')}
                  </p>
                  <p className="mt-1 text-sm font-medium leading-5 text-foreground">
                    {formatTotalHoursUsedCell(shift)}
                  </p>
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] leading-4 text-muted-foreground">
                    {t('columns.classification')}
                  </p>
                  {hasClassification ? (
                    <span
                      title={classification}
                      className="mt-1 inline-flex max-w-full truncate rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary"
                    >
                      {classification}
                    </span>
                  ) : (
                    <p className="mt-1 text-sm font-medium leading-5 text-foreground">
                      —
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border pt-2.5">
                <p className="text-[11px] leading-4 text-muted-foreground">
                  {t('dateOfService.label')}
                </p>
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate text-sm font-medium leading-5 text-foreground">
                    {resolveDateOfServiceDisplay(shift)}
                  </span>
                  {canEditThisDate ? (
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        onEditDateOfService?.(shift);
                      }}
                      className="shrink-0 rounded-lg p-1 transition-colors hover:bg-muted/80"
                      title={t('dateOfService.editHint')}
                      aria-label={t('dateOfService.editHint')}
                    >
                      <Icon
                        name="edit"
                        className="icon-wrapper h-3.5 w-3.5 text-muted-foreground"
                      />
                    </button>
                  ) : null}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};

export default ShiftsGridView;

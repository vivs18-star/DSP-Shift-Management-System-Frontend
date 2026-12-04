import { useMemo, useState } from 'react';

import { useVisitCarePlanSnapshot } from '@api/shiftCarePlan';
import { useGetSystemConfigLookup } from '@api/systemConfig';
import { SYSTEM_CONFIG_CATEGORY } from '@constant/index';
import { CarePlanItemAuditLogsModal } from '@features/Caregiver/NewShift/components/CarePlanItemAuditLogsModal';
import { buildSectionSummaryRows } from '@features/Caregiver/NewShift/utils/shiftCarePlanSectionSummary';
import FamilyShiftItemNotesModal from '@features/Family/components/FamilyShiftItemNotesModal';
import { formatDateTime12Hour } from '@helper/dateUtils';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import { DetailSectionSkeleton } from '@lib/Common/Skeleton';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import type { FamilyShiftFreeformNote } from '@api/repositories/familyPortal';
import type {
  CarePlanFrequencyKind,
  ShiftCarePlanItemDTO
} from '@api/types/shiftCarePlan.dto';

const STATUS_BADGE_STYLES: Record<string, { bg: string; text: string }> = {
  COMPLETED: {
    bg: 'bg-green-50 dark:bg-green-950/40 border border-green-200/50 dark:border-green-900/30',
    text: 'text-green-700 dark:text-green-300'
  },
  SKIPPED: {
    bg: 'bg-amber-50 dark:bg-amber-950/40 border border-amber-200/50 dark:border-amber-900/30',
    text: 'text-amber-700 dark:text-amber-300'
  },
  PENDING: {
    bg: 'bg-red-50 dark:bg-red-950/40 border border-red-200/50 dark:border-red-900/30',
    text: 'text-red-700 dark:text-red-300'
  }
};

export function ShiftCarePlanSummary({
  visitId,
  carePlanName,
  viewerRole = 'dsp',
  familyChecklistNotes = [],
  isShiftRunning = false
}: {
  visitId: string;
  carePlanName?: string;
  viewerRole?: 'dsp' | 'admin' | 'family';
  familyChecklistNotes?: FamilyShiftFreeformNote[];
  isShiftRunning?: boolean;
}) {
  const { t } = useTranslation(['dsp', 'layout']);

  const freqLabel = (item: ShiftCarePlanItemDTO) => {
    if (item.frequencyKind === 'EVERY_N_HOURS' && item.intervalHours) {
      return t('carePlanSummary.frequency.everyHours', {
        hours: item.intervalHours
      });
    }
    if (item.frequencyKind === 'N_TIMES_PER_DAY' && item.timesPerDay) {
      return t('carePlanSummary.frequency.timesDaily', {
        count: item.timesPerDay
      });
    }
    if (item.frequencyKind === 'EVERY_X_DAYS' && item.intervalDays) {
      return t('carePlanSummary.frequency.everyDays', {
        count: item.intervalDays
      });
    }
    const keyMap: Record<CarePlanFrequencyKind, string> = {
      ONCE_PER_SHIFT: 'carePlanSummary.frequency.oncePerShift',
      AT_SHIFT_START: 'carePlanSummary.frequency.atShiftStart',
      AT_SHIFT_END: 'carePlanSummary.frequency.atShiftEnd',
      DAILY: 'carePlanSummary.frequency.daily',
      WEEKLY: 'carePlanSummary.frequency.weekly',
      EVERY_X_DAYS: 'carePlanSummary.frequency.everyXDays',
      EVERY_N_HOURS: 'carePlanSummary.frequency.everyNHours',
      N_TIMES_PER_DAY: 'carePlanSummary.frequency.nTimesPerDay'
    };
    return t(keyMap[item.frequencyKind] ?? 'carePlanSummary.frequency.daily');
  };

  const statusLabel = (status: string) => {
    const keyMap: Record<string, string> = {
      COMPLETED: 'carePlanSummary.status.completed',
      SKIPPED: 'carePlanSummary.status.skipped',
      PENDING: 'carePlanSummary.status.pending'
    };
    return t(keyMap[status] ?? 'carePlanSummary.status.pending');
  };

  const [auditModal, setAuditModal] = useState<{
    itemId: string;
    itemLabel: string;
  } | null>(null);
  const [itemNotesModal, setItemNotesModal] = useState<'leave' | 'view' | null>(
    null
  );
  const { data, isLoading } = useVisitCarePlanSnapshot(visitId);
  const { data: categoryConfigs } = useGetSystemConfigLookup(
    SYSTEM_CONFIG_CATEGORY.CARE_PLAN_CATEGORY
  );
  const categoryLabelByKey = useMemo(() => {
    const map = new Map<string, string>();
    for (const row of categoryConfigs ?? []) {
      const key = String(row.metadata?.key ?? '')
        .trim()
        .toUpperCase();
      if (key) map.set(key, row.label);
    }
    return map;
  }, [categoryConfigs]);
  const isFamilyViewer = viewerRole === 'family';
  const hasFamilyChecklistNotes = familyChecklistNotes.length > 0;
  const showFamilyLeaveItemNote = isFamilyViewer && isShiftRunning;
  const showFamilyViewItemNotes =
    isFamilyViewer && !isShiftRunning && hasFamilyChecklistNotes;

  if (isLoading) {
    return <DetailSectionSkeleton titleWidth="w-40" contentHeight="h-20" />;
  }

  if (!data?.items?.length) {
    return (
      <div className="bg-card border border-border rounded-2xl p-4 sm:p-5 flex flex-col gap-4 shadow-[0_2px_12px_rgba(0,0,0,0.02)] dark:shadow-[0_2px_12px_rgba(0,0,0,0.15)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h5 className="text-13px sm:text-sm font-semibold text-foreground uppercase tracking-0.5px flex items-center gap-2">
            <span className="w-1.5 h-3.5 bg-primary rounded-full" />
            {t('carePlanSummary.title')}
          </h5>
          {carePlanName && (
            <span className="text-xs text-muted-foreground">
              {t('carePlanSummary.source')} {carePlanName}
            </span>
          )}
        </div>
        <div className="rounded-xl border border-border bg-muted/30 px-4 py-5">
          <p className="text-13px sm:text-sm text-muted-foreground">
            {t('carePlanSummary.empty')}
          </p>
        </div>
      </div>
    );
  }

  const { snapshot } = data;
  const items = [...data.items].sort((a, b) => a.label.localeCompare(b.label));
  const sectionSummaryRows = buildSectionSummaryRows(snapshot);

  const completed = items.filter((i) => i.status === 'COMPLETED').length;
  const skipped = items.filter((i) => i.status === 'SKIPPED').length;
  const pending = items.filter((i) => i.status === 'PENDING').length;

  return (
    <div className="bg-card border border-border rounded-2xl p-4 sm:p-5 flex flex-col gap-4 shadow-[0_2px_12px_rgba(0,0,0,0.02)] dark:shadow-[0_2px_12px_rgba(0,0,0,0.15)]">
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h5 className="text-13px sm:text-sm font-semibold text-foreground uppercase tracking-0.5px flex items-center gap-2">
            <span className="w-1.5 h-3.5 bg-primary rounded-full" />
            {t('carePlanSummary.title')}
          </h5>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {showFamilyLeaveItemNote ? (
              <Button
                variant="outline"
                title={
                  hasFamilyChecklistNotes
                    ? t('layout:family.viewShiftItemNotes')
                    : t('layout:family.leaveShiftItemNote')
                }
                onClick={() =>
                  setItemNotesModal(hasFamilyChecklistNotes ? 'view' : 'leave')
                }
                className="rounded-lg! px-3! py-1.5! text-xs!"
              />
            ) : null}
            {showFamilyViewItemNotes ? (
              <Button
                variant="outline"
                title={t('layout:family.viewShiftItemNotes')}
                onClick={() => setItemNotesModal('view')}
                className="rounded-lg! px-3! py-1.5! text-xs!"
              />
            ) : null}
            {completed > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-green-50 dark:bg-green-950/40 border border-green-200/50 dark:border-green-900/30 text-green-700 dark:text-green-300 font-medium">
                {t('carePlanSummary.completedCount', { count: completed })}
              </span>
            )}
            {skipped > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 border border-amber-200/50 dark:border-amber-900/30 text-amber-700 dark:text-amber-300 font-medium">
                {t('carePlanSummary.skipped', { count: skipped })}
              </span>
            )}
            {pending > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-red-50 dark:bg-red-950/40 border border-red-200/50 dark:border-red-900/30 text-red-700 dark:text-red-300 font-medium">
                {t('carePlanSummary.pending', { count: pending })}
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground border-t border-border dark:border-border pt-2">
          {carePlanName && (
            <span className="flex items-center gap-1">
              <span className="font-semibold text-foreground">
                {t('carePlanSummary.source')}
              </span>{' '}
              <span>{carePlanName}</span>
            </span>
          )}
          {snapshot?.sourceCarePlanVersion && (
            <span className="flex items-center gap-1">
              <span className="font-semibold text-foreground">
                {t('carePlanSummary.version')}
              </span>{' '}
              <span>{snapshot.sourceCarePlanVersion}</span>
            </span>
          )}
          {snapshot?.createdAt && (
            <span className="flex items-center gap-1">
              <span className="font-semibold text-foreground">
                {t('carePlanSummary.captured')}
              </span>{' '}
              <span>{formatDateTime12Hour(snapshot.createdAt)}</span>
            </span>
          )}
        </div>
      </div>

      <ul className="divide-y divide-border rounded-xl border border-border bg-card overflow-hidden">
        {items.map((item) => {
          const badgeStyle =
            STATUS_BADGE_STYLES[item.status] ?? STATUS_BADGE_STYLES.PENDING;
          const comment = (item.comment ?? '').trim();

          return (
            <li
              key={item.id}
              className="flex flex-col gap-2 p-4 hover:bg-muted/10 transition-colors duration-250"
            >
              <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2.5 min-w-0">
                <span
                  className={clsx(
                    'text-10px font-semibold px-2.5 py-0.5 rounded-full uppercase tracking-wide shrink-0',
                    badgeStyle.bg,
                    badgeStyle.text
                  )}
                >
                  {statusLabel(item.status)}
                </span>
                <span className="text-sm font-semibold text-foreground truncate max-w-full sm:max-w-[300px]">
                  {item.label}
                </span>
                <span className="text-xs text-muted-foreground bg-muted/65 dark:bg-muted/20 px-2 py-0.5 rounded border border-border shrink-0">
                  {freqLabel(item)}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setAuditModal({ itemId: item.id, itemLabel: item.label })
                  }
                  className="text-xs font-semibold text-primary hover:text-primarylight dark:hover:text-primary-light/80 underline underline-offset-2 transition-colors duration-200 cursor-pointer ml-auto sm:ml-2.5"
                >
                  {t('carePlanSummary.viewLogs')}
                </button>
              </div>
              {comment && (
                <div className="mt-1 rounded-xl bg-muted/40 dark:bg-muted/15 border border-border px-3.5 py-2.5 text-13px sm:text-sm text-foreground break-words relative pl-8">
                  <Icon
                    name="info"
                    className="absolute left-2.5 top-3 w-4 h-4 text-muted-foreground/75"
                  />
                  <p className="font-normal text-muted-foreground/90 leading-relaxed">
                    {comment}
                  </p>
                </div>
              )}
              {item.status !== 'PENDING' && item.completedAt && (
                <div className="flex items-center gap-1.5 mt-1 text-xs text-muted-foreground">
                  <Icon name="timer" className="w-3.5 h-3.5 opacity-60" />
                  <span>
                    {t('carePlanSummary.updated', {
                      date: formatDateTime12Hour(item.completedAt)
                    })}
                  </span>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {sectionSummaryRows.length > 0 ? (
        <div
          className="flex flex-col gap-2"
          data-testid="care-plan-section-summaries"
        >
          {sectionSummaryRows.map((row) => (
            <div
              key={row.category}
              className="rounded-xl border border-border bg-muted/30 px-4 py-3"
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {categoryLabelByKey.get(row.category) ?? row.category}
              </p>
              <p className="mt-1 text-xs font-medium text-foreground">
                {t('carePlanSummary.sectionSummaryPrompt')}
              </p>
              <p className="mt-1 text-13px sm:text-sm text-foreground whitespace-pre-wrap break-words">
                {row.summary}
              </p>
            </div>
          ))}
        </div>
      ) : null}

      <CarePlanItemAuditLogsModal
        isOpen={Boolean(auditModal)}
        onClose={() => setAuditModal(null)}
        itemId={auditModal?.itemId ?? null}
        itemLabel={auditModal?.itemLabel ?? ''}
      />
      {isFamilyViewer ? (
        <FamilyShiftItemNotesModal
          isOpen={itemNotesModal !== null}
          onClose={() => setItemNotesModal(null)}
          visitId={visitId}
          mode={itemNotesModal === 'view' ? 'view' : 'leave'}
          itemNotes={familyChecklistNotes}
          readOnly={!isShiftRunning}
        />
      ) : null}
    </div>
  );
}

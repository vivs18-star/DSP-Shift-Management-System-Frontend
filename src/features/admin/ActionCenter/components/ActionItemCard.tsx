import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import {
  formatDate as formatPreferredDate,
  formatTime12Hour
} from '@/helper/dateUtils';

import { actionCenterTokens } from '../utils/actionCenterTokens';
import {
  getActionItemPriorityLabel,
  getActionItemStatusLabel
} from '../utils/actionItemDisplay';
import { isBlackoutExceptionAlert } from '../utils/blackoutExceptionFlow';
import {
  getRenewalTemplateId,
  isCarePlanRenewalTask,
  isRenewalInProgress
} from '../utils/carePlanRenewalFlow';
import { isClockoutTimeChangeTask } from '../utils/clockoutTimeChangeFlow';
import { isMileageClaimAlert } from '../utils/mileageClaimFlow';
import {
  canShowShiftDetails,
  getShiftDetailsCardLabelKey
} from '../utils/shiftEscalationFlow';

import type {
  ActionItem,
  ActionItemPriority,
  ActionItemStatus
} from '../api/types';

/** Visual row type for styling (alerts only from API today). */
export type DisplayRowType = 'alert' | 'task' | 'message';

interface ActionItemCardProps {
  item: ActionItem;
  displayType?: DisplayRowType;
  onClick: (item: ActionItem) => void;
  onAcknowledge?: (e: React.MouseEvent, id: string) => void;
  onMarkComplete?: (e: React.MouseEvent, id: string) => void;
  onRenewCarePlan?: (e: React.MouseEvent, item: ActionItem) => void;
  onShowShiftDetails?: (e: React.MouseEvent, item: ActionItem) => void;
  onReviewBlackoutException?: (e: React.MouseEvent, item: ActionItem) => void;
  onReviewMileageClaim?: (e: React.MouseEvent, item: ActionItem) => void;
  onReviewClockoutTimeChange?: (e: React.MouseEvent, item: ActionItem) => void;
  onReply?: (e: React.MouseEvent, id: string) => void;
  isAcknowledging?: boolean;
  currentUserId?: string;
}

function resolveDisplayType(item: ActionItem): DisplayRowType {
  if (item.alertType === 'GEOFENCE_SUGGESTION') return 'alert';
  if (item.type === 'TASK') return 'task';
  return 'alert';
}

function getItemIconStyle(
  item: ActionItem,
  displayType: DisplayRowType
): {
  name: 'alerttriangle' | 'validcheck' | 'notification' | 'clock' | 'filetext';
  tileClass: string;
  iconClass: string;
} {
  if (displayType === 'task') {
    return {
      name: 'filetext',
      tileClass:
        'bg-purple-500/10 border border-purple-500/20 dark:bg-purple-950/30',
      iconClass: 'text-purple-600 dark:text-purple-400'
    };
  }
  if (displayType === 'message') {
    return {
      name: 'notification',
      tileClass: 'bg-dsp-brand/90',
      iconClass: 'text-dsp-link'
    };
  }

  switch (item.priority) {
    case 'HIGH':
    case 'URGENT':
      return {
        name: 'alerttriangle',
        tileClass: 'bg-error600/10',
        iconClass: 'stroke-error600'
      };
    case 'MEDIUM':
      return {
        name: 'alerttriangle',
        tileClass: 'bg-amber-500/10',
        iconClass: 'stroke-amber-500'
      };
    case 'LOW':
    default:
      return {
        name: 'alerttriangle',
        tileClass: 'bg-sky-500/10',
        iconClass: 'stroke-sky-500'
      };
  }
}

function getPriorityPillClass(priority: ActionItemPriority): string {
  switch (priority) {
    case 'LOW':
      return 'bg-muted text-muted-foreground border border-border';
    case 'MEDIUM':
      return 'bg-sky-100 text-sky-800 dark:bg-surface';
    case 'URGENT':
      return 'bg-red-100 text-red-800 dark:bg-[#302424]';
    case 'HIGH':
      return 'bg-red-100 text-red-700 dark:bg-[#302424]';
    default:
      return 'bg-muted text-muted-foreground border border-border';
  }
}

function formatDueDate(
  dateString: string | null | undefined,
  locale: string
): string {
  if (!dateString) return '—';
  void locale;
  return formatPreferredDate(dateString) || '—';
}

function formatTimeLabel(dateString: string, locale: string): string {
  void locale;
  return formatTime12Hour(dateString);
}
function getStatusPillClass(status: ActionItemStatus): string {
  switch (status) {
    case 'PENDING':
      return 'bg-amber-100 text-amber-800 border border-amber-200/50 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/30';
    case 'COMPLETED':
    case 'APPROVED':
      return 'bg-emerald-100 text-emerald-800 border border-emerald-200/50 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/30';
    case 'ACKNOWLEDGED':
    case 'IN_PROGRESS':
      return 'bg-sky-100 text-sky-800 border border-sky-200/50 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/30';
    case 'REJECTED':
      return 'bg-red-100 text-red-800 border border-red-200/50 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800/30';
    default:
      return 'bg-muted text-muted-foreground border border-border';
  }
}

const ActionItemCard: React.FC<ActionItemCardProps> = ({
  item,
  displayType: displayTypeProp,
  onClick,
  onAcknowledge,
  onMarkComplete,
  onRenewCarePlan,
  onShowShiftDetails,
  onReviewBlackoutException,
  onReviewMileageClaim,
  onReviewClockoutTimeChange,
  isAcknowledging,
  currentUserId
}) => {
  const { t, i18n } = useTranslation('actionCenter');
  const displayType = displayTypeProp ?? resolveDisplayType(item);
  const icon = getItemIconStyle(item, displayType);
  const renewalTemplateId = getRenewalTemplateId(item);

  const hideManualComplete =
    (item.alertType === 'CARE_PLAN_RENEWAL_DUE' &&
      item.status !== 'COMPLETED') ||
    (currentUserId && item.assignedToId && item.assignedToId !== currentUserId);
  const showRenewButton =
    isCarePlanRenewalTask(item) && renewalTemplateId && onRenewCarePlan;
  const showShiftDetailsButton =
    canShowShiftDetails(item) && onShowShiftDetails;
  const showBlackoutReview =
    isBlackoutExceptionAlert(item) && Boolean(onReviewBlackoutException);
  const showMileageReview =
    isMileageClaimAlert(item) && Boolean(onReviewMileageClaim);
  const showClockoutReview =
    isClockoutTimeChangeTask(item) && Boolean(onReviewClockoutTimeChange);

  const dspName = item.dsp ? `${item.dsp.firstName} ${item.dsp.lastName}` : '—';
  const clientName = item.client
    ? `${item.client.firstName} ${item.client.lastName}`
    : '—';

  const preview = item.details?.trim() || '';
  const dueLabel = formatDueDate(null, i18n.language);

  const showAcknowledge =
    displayType === 'alert' &&
    item.status === 'PENDING' &&
    onAcknowledge &&
    !showBlackoutReview &&
    !showMileageReview &&
    !showClockoutReview;
  const showComplete =
    displayType === 'task' &&
    (item.status === 'PENDING' || item.status === 'ACKNOWLEDGED') &&
    onMarkComplete &&
    !hideManualComplete &&
    !showShiftDetailsButton &&
    !showMileageReview &&
    !showClockoutReview;

  const primaryActionLabel = showRenewButton
    ? t('actionItem.card.renew')
    : showShiftDetailsButton
      ? t(getShiftDetailsCardLabelKey(item))
      : showBlackoutReview
        ? t('actionItem.card.reviewException', {
            defaultValue: 'Review'
          })
        : showMileageReview
          ? t('actionItem.card.reviewMileage', {
              defaultValue: 'Review Mileage'
            })
          : showClockoutReview
            ? t('actionItem.card.reviewTimeChange', {
                defaultValue: 'Review Time Change'
              })
            : showAcknowledge
              ? t('actionItem.card.acknowledge')
              : showComplete
                ? t('actionItem.card.complete')
                : null;

  const handlePrimaryAction = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (showRenewButton && onRenewCarePlan) {
      onRenewCarePlan(e, item);
      return;
    }
    if (showShiftDetailsButton && onShowShiftDetails) {
      onShowShiftDetails(e, item);
      return;
    }
    if (showBlackoutReview && onReviewBlackoutException) {
      onReviewBlackoutException(e, item);
      return;
    }
    if (showMileageReview && onReviewMileageClaim) {
      onReviewMileageClaim(e, item);
      return;
    }
    if (showClockoutReview && onReviewClockoutTimeChange) {
      onReviewClockoutTimeChange(e, item);
      return;
    }
    if (showAcknowledge && onAcknowledge) {
      onAcknowledge(e, item.id);
      return;
    }
    if (showComplete && onMarkComplete) {
      onMarkComplete(e, item.id);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onClick(item)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick(item);
        }
      }}
      className={clsx(
        // actionCenterTokens.itemCard,
        'rounded-[8px] p-4 border border-mediumDarkBorder bg-white dark:bg-base400 dark:border-transparent'
      )}
    >
      {/* Mobile — Figma layout */}
      <div className="">
        <div className="flex items-center justify-between mb-1">
          <div className="inline-flex items-center gap-[12px]">
            <div
              className={clsx(
                actionCenterTokens.itemCardIconTile,
                icon.tileClass
              )}
            >
              <Icon
                name={icon.name}
                className={clsx(
                  actionCenterTokens.itemCardIcon,
                  icon.iconClass
                )}
              />
            </div>
          </div>
          <div className="text-right">
            <div className="flex items-center justify-end text-[10px] text-grey500 mb-1">
              <span className="inline-block">
                {formatTimeLabel(item.createdAt, i18n.language)}
              </span>
              <Icon
                name="chevronDown"
                strokeWidth="2"
                className="size-[14px] -rotate-90 stroke-grey500 ml-0.75"
              />
            </div>
            {primaryActionLabel ? (
              <button
                type="button"
                onClick={handlePrimaryAction}
                disabled={Boolean(isAcknowledging && showAcknowledge)}
                className={actionCenterTokens.mobileCardCtaLink}
              >
                {isAcknowledging && showAcknowledge
                  ? t('actionItem.card.saving')
                  : primaryActionLabel}
              </button>
            ) : null}
          </div>
        </div>
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <p className="text-[12px] font-semibold text-grey500">{item.title}</p>
          {displayType === 'alert' ? (
            <span
              className={clsx(
                actionCenterTokens.priorityPill,
                getPriorityPillClass(item.priority)
              )}
            >
              {getActionItemPriorityLabel(item.priority)}
            </span>
          ) : null}
        </div>
        {preview ? (
          <p className="text-[10px] leading-snug text-grey500 line-clamp-2">
            {preview}
          </p>
        ) : null}

        <div className="flex flex-wrap gap-[10px] mt-2">
          <span className="inline-flex items-center gap-1 text-[10px] text-grey500">
            <Icon name="userRound" className="size-[14px] stroke-grey500" />
            <span className="inline-block">
              {t('actionItem.card.client')}: {clientName}
            </span>
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] text-grey500">
            <Icon
              name="calendaroutline"
              className="size-[14px] stroke-grey500"
            />
            <span className="inline-block">
              {t('actionItem.card.due')}: {dueLabel}
            </span>
          </span>
          <span
            className={clsx(
              'py-1.25 px-2 rounded-[4px] text-[10px] leading-[10px]',
              item.status === 'PENDING'
                ? 'bg-amber-500/10 text-amber-500'
                : item.status === 'COMPLETED' || item.status === 'APPROVED'
                  ? 'bg-emerald-500/10 text-emerald-500'
                  : 'bg-muted-foreground/10 text-muted-foreground'
            )}
          >
            {isRenewalInProgress(item)
              ? t('actionItem.card.renewalInProgress')
              : getActionItemStatusLabel(item.status)}
          </span>
        </div>
      </div>

      {/* Desktop — unchanged */}
      <div className="hidden flex-col gap-4 md:hidden md:flex-row md:items-stretch md:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-3 sm:gap-4">
            <div className="flex shrink-0 items-start gap-2">
              <div
                className={clsx(
                  actionCenterTokens.itemCardIconTile,
                  icon.tileClass
                )}
              >
                <Icon
                  name={icon.name}
                  className={clsx(
                    actionCenterTokens.itemCardIcon,
                    icon.iconClass
                  )}
                  svgWrapperClass={actionCenterTokens.itemCardIcon}
                />
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-semibold text-card-foreground">
                  {item.title}
                </p>
                {displayType === 'alert' ? (
                  <span
                    className={clsx(
                      actionCenterTokens.priorityPill,
                      getPriorityPillClass(item.priority)
                    )}
                  >
                    {getActionItemPriorityLabel(item.priority)}
                  </span>
                ) : null}
              </div>
              {preview ? (
                <p className="text-[10px] leading-snug text-muted-foreground line-clamp-2">
                  {preview}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] font-medium text-card-foreground">
                <span className="inline-flex items-center gap-1">
                  <Icon
                    name="users"
                    className="h-4 w-4 text-muted-foreground"
                    svgWrapperClass="h-4 w-4"
                  />
                  {t('actionItem.card.client')}: {clientName}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Icon
                    name="users"
                    className="h-4 w-4 text-muted-foreground"
                    svgWrapperClass="h-4 w-4"
                  />
                  {t('actionItem.card.dsp')}: {dspName}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Icon
                    name="calendar"
                    className="h-4 w-4 text-muted-foreground"
                    svgWrapperClass="h-4 w-4"
                  />
                  {t('actionItem.card.due')}: {dueLabel}
                </span>
                <span
                  className={clsx(
                    actionCenterTokens.statusPill,
                    getStatusPillClass(item.status)
                  )}
                >
                  {isRenewalInProgress(item)
                    ? t('actionItem.card.renewalInProgress')
                    : getActionItemStatusLabel(item.status)}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div
          className={clsx(
            actionCenterTokens.itemCardActions,
            primaryActionLabel ? 'flex' : 'hidden'
          )}
        >
          <span className="text-[10px] font-medium text-muted-foreground">
            {formatTimeLabel(item.createdAt, i18n.language)}
          </span>
          {primaryActionLabel ? (
            <button
              type="button"
              onClick={handlePrimaryAction}
              disabled={Boolean(isAcknowledging && showAcknowledge)}
              className={actionCenterTokens.ctaButton}
            >
              {isAcknowledging && showAcknowledge
                ? t('actionItem.card.saving')
                : primaryActionLabel}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default ActionItemCard;

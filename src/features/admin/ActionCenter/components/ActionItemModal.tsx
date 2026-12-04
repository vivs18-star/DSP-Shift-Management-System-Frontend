import { useEffect, useMemo, useState } from 'react';

import { CustomDatePicker } from '@lib/Common/CustomDatePicker';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import clsx from 'clsx';
import moment from 'moment';
import { useTranslation } from 'react-i18next';

import {
  formatDate as formatPreferredDate,
  formatDateTime12Hour
} from '@/helper/dateUtils';

import { ActionItem, ActionItemPriority, ActionItemStatus } from '../api/types';
import {
  getActionItemPriorityLabel,
  getActionItemStatusLabel
} from '../utils/actionItemDisplay';
import {
  getBlackoutExceptionRequestId,
  isBlackoutExceptionAlert
} from '../utils/blackoutExceptionFlow';
import {
  getRenewalTemplateId,
  isCarePlanRenewalTask
} from '../utils/carePlanRenewalFlow';
import {
  getClockoutTimeChangeContext,
  getClockoutTimeChangeRequestId,
  isClockoutTimeChangeTask
} from '../utils/clockoutTimeChangeFlow';
import {
  getGeofenceSuggestionContext,
  getGeofenceSuggestionMapsUrl,
  isGeofenceSuggestionItem
} from '../utils/geofenceSuggestionFlow';
import {
  getMileageClaimContext,
  getMileageClaimVisitId,
  isMileageClaimAlert,
  isMileageClaimItem
} from '../utils/mileageClaimFlow';
import {
  canShowShiftDetails,
  getShiftDetailsModalLabelKey
} from '../utils/shiftEscalationFlow';

import type { DisplayRowType } from './ActionItemCard';
import type { eXPRESMileageClassification } from '@api/types/visits.dto';

interface ActionItemModalProps {
  item: ActionItem | null;
  onClose: () => void;
  onAcknowledge: (id: string) => void;
  onMarkComplete?: (id: string) => void;
  onVerifyTask?: (id: string) => void;
  onRenewCarePlan?: (item: ActionItem) => void;
  onShowShiftDetails?: (item: ActionItem) => void;
  onApproveBlackoutException?: (item: ActionItem) => void;
  onDenyBlackoutException?: (item: ActionItem) => void;
  onReviewBlackoutException?: (item: ActionItem) => void;
  onApproveMileageClaim?: (
    item: ActionItem,
    mileageClassification: eXPRESMileageClassification
  ) => void;
  onDenyMileageClaim?: (item: ActionItem) => void;
  onApproveClockoutTimeChange?: (
    item: ActionItem,
    approvedEndedAt: string
  ) => void;
  onRejectClockoutTimeChange?: (item: ActionItem) => void;
  isAcknowledging: boolean;
  isCompleting?: boolean;
  isVerifying?: boolean;
  isResolvingBlackout?: boolean;
  isResolvingMileage?: boolean;
  isResolvingClockoutTimeChange?: boolean;
  /** Row kind — controls footer actions (tasks/messages are static for now). */
  uiKind?: DisplayRowType;
  /** When true, hides all action buttons (Acknowledge/Complete/Reply). DSP read-only view. */
  readOnly?: boolean;
  /** Pass the current user ID to determine permission visibility (like manual completion). */
  currentUserId?: string;
}

function getTypeBadgeClass(kind: DisplayRowType): string {
  switch (kind) {
    case 'task':
      return 'bg-blue-100 text-blue-700 dark:text-blue-400';
    case 'message':
      return 'bg-green-100 text-green-700 dark:text-green-400';
    default:
      return 'bg-orange-100 text-orange-700';
  }
}

function getTypeLabel(
  kind: DisplayRowType,
  t: (key: string) => string
): string {
  switch (kind) {
    case 'task':
      return t('actionItem.types.task');
    case 'message':
      return t('actionItem.types.message');
    default:
      return t('actionItem.types.alert');
  }
}

function getTypeIconName(
  kind: DisplayRowType
): 'alerttriangle' | 'check' | 'bell' {
  switch (kind) {
    case 'task':
      return 'check';
    case 'message':
      return 'bell';
    default:
      return 'alerttriangle';
  }
}

function getTypeIconColorClass(kind: DisplayRowType): string {
  switch (kind) {
    case 'task':
      return 'stroke-blue-500';
    case 'message':
      return 'stroke-green-600';
    default:
      return 'stroke-orange-500';
  }
}

function getPriorityBadgeClass(priority: ActionItemPriority): string {
  switch (priority) {
    case 'LOW':
      return 'bg-muted text-muted-foreground';
    case 'MEDIUM':
      return 'bg-blue-100 text-blue-700 dark:text-blue-400';
    case 'URGENT':
      return 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-400';
    case 'HIGH':
      return 'bg-orange-100 text-orange-700';
  }
}

function getStatusBadgeClass(status: ActionItemStatus): string {
  switch (status) {
    case 'PENDING':
      return 'bg-yellow-100 text-yellow-800';
    case 'COMPLETED':
      return 'bg-green-100 text-green-700 dark:bg-green-950/50 dark:text-green-400';
    case 'ACKNOWLEDGED':
      return 'bg-blue-100 text-blue-700 dark:text-blue-400';
    case 'OPEN':
      return 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300';
    case 'IN_PROGRESS':
      return 'bg-blue-100 text-blue-700 dark:text-blue-400';
    case 'DSP_COMPLETED':
      return 'bg-purple-100 text-purple-700 dark:text-purple-400';
    case 'PENDING_VERIFICATION':
      return 'bg-orange-100 text-orange-700 dark:text-orange-400';
    case 'APPROVED':
      return 'bg-green-100 text-green-700 dark:bg-green-950/50 dark:text-green-400';
    case 'REJECTED':
      return 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-400';
    case 'REOPENED':
      return 'bg-yellow-100 text-yellow-800';
    default:
      return 'bg-gray-100 text-gray-700';
  }
}

function formatDate(dateString: string, locale: string): string {
  void locale;
  return formatPreferredDate(dateString);
}

function getAssignedToDisplayName(item: ActionItem | null): string {
  const first = item?.assignedTo?.firstName?.trim() ?? '';
  const last = item?.assignedTo?.lastName?.trim() ?? '';
  const fullName = `${first} ${last}`.trim();
  if (fullName) return fullName;
  if (item?.assignedGroup?.name) return item.assignedGroup.name;
  return '—';
}

function DetailRow({
  label,
  value
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div>
      <div className="text-[12px] font-medium text-grey500 mb-0.5">{label}</div>
      <div className="text-[10px] text-grey400 dark:text-[#ffffff] dark:opacity-60">
        {value}
      </div>
    </div>
  );
}

// const MODAL_ACTION_BUTTON_CLASS =
//   'h-11 px-6 rounded-xl! font-semibold! whitespace-nowrap';
// const MODAL_ACTION_BUTTON_PARENT = '';
const STATIC_DUE = '—';
const MILEAGE_CLASSIFICATION_OPTIONS: OptionTypeGlobal[] = [
  { value: 'WE', label: 'WE — Community Mileage' },
  { value: 'WD', label: 'WD — To/From Work Mileage' }
];

const ActionItemModal: React.FC<ActionItemModalProps> = ({
  item,
  onClose,
  onAcknowledge,
  onMarkComplete,
  onVerifyTask,
  onRenewCarePlan,
  onShowShiftDetails,
  onApproveBlackoutException,
  onDenyBlackoutException,
  onReviewBlackoutException,
  onApproveMileageClaim,
  onDenyMileageClaim,
  onApproveClockoutTimeChange,
  onRejectClockoutTimeChange,
  isAcknowledging,
  isCompleting = false,
  isVerifying = false,
  isResolvingBlackout = false,
  isResolvingMileage = false,
  isResolvingClockoutTimeChange = false,
  uiKind = 'alert',
  readOnly = false,
  currentUserId
}) => {
  const { t, i18n } = useTranslation('actionCenter');
  const [approvedEndedAt, setApprovedEndedAt] = useState<Date | null>(null);
  const [mileageClassification, setMileageClassification] =
    useState<eXPRESMileageClassification | null>(null);
  const isPending = item?.status === 'PENDING';
  const isAcknowledged = item?.status === 'ACKNOWLEDGED';
  const isCompleted = item?.status === 'COMPLETED';
  const isPendingVerification = item?.status === 'PENDING_VERIFICATION';

  const dspName = item?.dsp
    ? `${item.dsp.firstName} ${item.dsp.lastName}`
    : '—';

  const clientName = item?.client
    ? `${item.client.firstName} ${item.client.lastName}`
    : '—';
  const assignedToName = getAssignedToDisplayName(item);

  const renewalTemplateId = item ? getRenewalTemplateId(item) : undefined;
  const showRenewButton =
    item && isCarePlanRenewalTask(item) && renewalTemplateId && onRenewCarePlan;
  const showShiftDetailsButton =
    item && canShowShiftDetails(item) && onShowShiftDetails;
  const showBlackoutDecide =
    item &&
    isBlackoutExceptionAlert(item) &&
    Boolean(getBlackoutExceptionRequestId(item)) &&
    Boolean(onApproveBlackoutException && onDenyBlackoutException);
  const showBlackoutReviewOnly =
    item &&
    isBlackoutExceptionAlert(item) &&
    !showBlackoutDecide &&
    Boolean(onReviewBlackoutException);
  const showMileageDecide =
    item &&
    isMileageClaimAlert(item) &&
    Boolean(getMileageClaimVisitId(item)) &&
    Boolean(onApproveMileageClaim || onDenyMileageClaim);
  const mileageClaimContext =
    item && isMileageClaimItem(item) ? getMileageClaimContext(item) : null;
  const geofenceSuggestionContext =
    item && isGeofenceSuggestionItem(item)
      ? getGeofenceSuggestionContext(item)
      : null;
  const clockoutContext = item ? getClockoutTimeChangeContext(item) : null;
  const incidentLocation =
    item?.alertType === 'MANUAL_INCIDENT_REPORTED'
      ? (item.context?.reportedLocation ?? item.context?.location ?? null)
      : null;
  const incidentOriginalLocation =
    item?.context?.actionType === 'INCIDENT_LOCATION_CHANGED'
      ? (item.context?.originalLocation ?? null)
      : null;
  const incidentReportedTime =
    item?.alertType === 'MANUAL_INCIDENT_REPORTED'
      ? (item.context?.reportedOccurredAt ?? item.context?.occurredAt ?? null)
      : null;
  const incidentOriginalTime =
    item?.context?.actionType === 'INCIDENT_TIME_CHANGED'
      ? (item.context?.originalOccurredAt ?? null)
      : null;
  const showClockoutDecide =
    item &&
    isClockoutTimeChangeTask(item) &&
    Boolean(getClockoutTimeChangeRequestId(item)) &&
    Boolean(onApproveClockoutTimeChange && onRejectClockoutTimeChange);

  const clockoutMinDate = useMemo(() => {
    if (!clockoutContext?.currentEndedAt) return undefined;
    return moment(clockoutContext.currentEndedAt).startOf('day').toDate();
  }, [clockoutContext?.currentEndedAt]);

  const clockoutMaxDate = useMemo(() => moment().endOf('day').toDate(), []);

  useEffect(() => {
    if (item && isClockoutTimeChangeTask(item)) {
      const ctx = getClockoutTimeChangeContext(item);
      setApprovedEndedAt(
        ctx.requestedEndedAt ? new Date(ctx.requestedEndedAt) : null
      );
    } else {
      setApprovedEndedAt(null);
    }
    setMileageClassification(null);
  }, [item]);

  // Manual completion is hidden if:
  // 1. It's a care supports renewal (which has its own flow) OR
  // 2. We have a currentUserId AND the task has an assignee, but they don't match.
  const hideManualComplete =
    (item?.alertType === 'CARE_PLAN_RENEWAL_DUE' &&
      item.status !== 'COMPLETED') ||
    (currentUserId &&
      item?.assignedToId &&
      item.assignedToId !== currentUserId);

  const handleRenewCarePlan = () => {
    if (!item || !showRenewButton) return;
    onRenewCarePlan(item);
    onClose();
  };

  const handleShowShiftDetails = () => {
    if (!item || !showShiftDetailsButton) return;
    onShowShiftDetails(item);
    onClose();
  };

  const headerIcon = getTypeIconName(uiKind);
  const headerIconColor = getTypeIconColorClass(uiKind);

  const footer = (
    <div className="flex flex-wrap items-center justify-end gap-[10px] md:gap-[15px] w-full min-w-0 flex-none">
      {!readOnly && showBlackoutDecide && (
        <>
          <button
            type="button"
            onClick={() => item && onDenyBlackoutException?.(item)}
            disabled={isResolvingBlackout}
            className={`h-[38px] cursor-pointer whitespace-pre px-[14px] text-[12px] sm:text-[14px] bg-card text-foreground font-medium border-[1px] border-border rounded-[6px] flex items-center justify-center md:h-[38px] w-auto ${isResolvingBlackout && 'opacity-60 pointer-events-none'}`}
          >
            <span className="inline-block">
              {t('actionItem.modal.denyException')}
            </span>
          </button>
          <button
            type="button"
            onClick={() => item && onApproveBlackoutException?.(item)}
            disabled={isResolvingBlackout}
            className={`h-[38px] cursor-pointer whitespace-pre px-[14px] text-[12px] sm:text-[14px] bg-success700 text-[#ffffff] font-medium border-[1px] border-success700 rounded-[6px] flex items-center justify-center md:h-[38px] w-auto ${isResolvingBlackout && 'opacity-60 pointer-events-none'}`}
          >
            <Icon
              name="check"
              strokeWidth="2"
              className="size-[16px] stroke-[#ffffff] shrink-0 mr-2"
            />
            <span className="inline-block">
              {isResolvingBlackout
                ? t('actionItem.modal.saving')
                : t('actionItem.modal.approveException')}
            </span>
          </button>
        </>
      )}
      {!readOnly && showMileageDecide && (
        <>
          <button
            type="button"
            onClick={() => item && onDenyMileageClaim?.(item)}
            disabled={isResolvingMileage}
            className={`h-[38px] cursor-pointer whitespace-pre px-[14px] text-[12px] sm:text-[14px] bg-card text-foreground font-medium border-[1px] border-border rounded-[6px] flex items-center justify-center md:h-[38px] w-auto ${isResolvingMileage && 'opacity-60 pointer-events-none'}`}
          >
            <span className="inline-block">
              {t('actionItem.modal.reject', {
                defaultValue: 'Reject'
              })}
            </span>
          </button>
          <button
            type="button"
            onClick={() =>
              item &&
              mileageClassification &&
              onApproveMileageClaim?.(item, mileageClassification)
            }
            disabled={!mileageClassification || isResolvingMileage}
            className={`h-[38px] cursor-pointer whitespace-pre px-[14px] text-[12px] sm:text-[14px] bg-success700 text-[#ffffff] font-medium border-[1px] border-success700 rounded-[6px] flex items-center justify-center md:h-[38px] w-auto ${isResolvingMileage && 'opacity-60 pointer-events-none'}`}
          >
            <Icon
              name="check"
              strokeWidth="2"
              className="size-[16px] stroke-[#ffffff] shrink-0 mr-2"
            />
            <span className="inline-block">
              {isResolvingMileage
                ? t('actionItem.modal.saving')
                : t('actionItem.modal.approveClaim', {
                    defaultValue: 'Approve Claim'
                  })}
            </span>
          </button>
        </>
      )}
      {!readOnly && showClockoutDecide && (
        <>
          <button
            type="button"
            onClick={() => item && onRejectClockoutTimeChange?.(item)}
            disabled={isResolvingClockoutTimeChange}
            className={`h-[38px] cursor-pointer whitespace-pre px-[14px] text-[12px] sm:text-[14px] bg-card text-foreground font-medium border-[1px] border-border rounded-[6px] flex items-center justify-center md:h-[38px] w-auto ${isResolvingClockoutTimeChange && 'opacity-60 pointer-events-none'}`}
          >
            <span className="inline-block">
              {t('actionItem.modal.reject', {
                defaultValue: 'Reject'
              })}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (!item || !approvedEndedAt) return;
              onApproveClockoutTimeChange?.(
                item,
                approvedEndedAt.toISOString()
              );
            }}
            disabled={!approvedEndedAt || isResolvingClockoutTimeChange}
            className={`h-[38px] cursor-pointer whitespace-pre px-[14px] text-[12px] sm:text-[14px] bg-success700 text-[#ffffff] font-medium border-[1px] border-success700 rounded-[6px] flex items-center justify-center md:h-[38px] w-auto ${isResolvingClockoutTimeChange && 'opacity-60 pointer-events-none'}`}
          >
            <Icon
              name="check"
              strokeWidth="2"
              className="size-[16px] stroke-[#ffffff] shrink-0 mr-2"
            />
            <span className="inline-block">
              {isResolvingClockoutTimeChange
                ? t('actionItem.modal.saving')
                : t('actionItem.modal.approveTimeChange', {
                    defaultValue: 'Approve Time Change'
                  })}
            </span>
          </button>
        </>
      )}
      {!readOnly && showBlackoutReviewOnly && (
        <button
          type="button"
          onClick={() => {
            if (!item) return;
            onReviewBlackoutException?.(item);
            onClose();
          }}
          className="h-[38px] cursor-pointer whitespace-pre px-[14px] text-[12px] sm:text-[14px] bg-success700 text-[#ffffff] font-medium border-[1px] border-success700 rounded-[6px] flex items-center justify-center md:h-[38px] w-auto"
        >
          <span className="inline-block">
            {t('actionItem.modal.reviewException', {
              defaultValue: 'Review Exception'
            })}
          </span>
        </button>
      )}
      {!readOnly && showShiftDetailsButton && (
        <button
          type="button"
          onClick={handleShowShiftDetails}
          className={`h-[38px] cursor-pointer whitespace-pre px-[14px] text-[12px] sm:text-[14px] bg-success700 text-[#ffffff] font-medium border-[1px] border-success700 rounded-[6px] flex items-center justify-center md:h-[38px] w-auto ${isAcknowledging && 'opacity-60 pointer-events-none'}`}
        >
          <Icon
            name="eye"
            strokeWidth="2"
            className="size-[16px] stroke-[#ffffff] shrink-0 mr-2"
          />
          <span className="inline-block">
            {item ? t(getShiftDetailsModalLabelKey(item)) : null}
          </span>
        </button>
      )}
      {!readOnly &&
        uiKind === 'alert' &&
        isPending &&
        !showBlackoutDecide &&
        !showBlackoutReviewOnly &&
        !showMileageDecide &&
        !showClockoutDecide && (
          <button
            type="button"
            onClick={() => item && onAcknowledge(item.id)}
            disabled={isAcknowledging}
            className={`h-[38px] cursor-pointer whitespace-pre px-[14px] text-[12px] sm:text-[14px] bg-success700 text-[#ffffff] font-medium border-[1px] border-success700 rounded-[6px] flex items-center justify-center md:h-[38px] w-auto ${isAcknowledging && 'opacity-60 pointer-events-none'}`}
          >
            <Icon
              name="check"
              strokeWidth="2"
              className="size-[16px] stroke-[#ffffff] shrink-0 mr-2"
            />
            <span className="inline-block">
              {isAcknowledging
                ? t('actionItem.modal.acknowledging')
                : t('actionItem.modal.acknowledgeAlert')}
            </span>
          </button>
        )}
      {!readOnly && showRenewButton && (
        <button
          type="button"
          onClick={handleRenewCarePlan}
          className={`h-[38px] cursor-pointer whitespace-pre px-[14px] text-[12px] sm:text-[14px] bg-success700 text-[#ffffff] font-medium border-[1px] border-success700 rounded-[6px] flex items-center justify-center md:h-[38px] w-auto ${isAcknowledging && 'opacity-60 pointer-events-none'}`}
        >
          <Icon
            name="pencilLine"
            strokeWidth="2"
            className="size-[16px] stroke-[#ffffff] shrink-0 mr-2"
          />
          <span className="inline-block">
            {t('actionItem.modal.renewCarePlan')}
          </span>
        </button>
      )}

      {!readOnly &&
        uiKind === 'task' &&
        (isPending || isAcknowledged) &&
        !hideManualComplete &&
        !showShiftDetailsButton &&
        !showMileageDecide &&
        !showClockoutDecide && (
          <button
            type="button"
            onClick={() => item && onMarkComplete?.(item.id)}
            disabled={isCompleting}
            className={`h-[38px] cursor-pointer whitespace-pre px-[14px] text-[12px] sm:text-[14px] bg-success700 text-[#ffffff] font-medium border-[1px] border-success700 rounded-[6px] flex items-center justify-center md:h-[38px] w-auto ${isCompleting && 'opacity-60 pointer-events-none'}`}
          >
            <Icon
              name="check"
              strokeWidth="2"
              className="size-[16px] stroke-[#ffffff] shrink-0 mr-2"
            />
            <span className="inline-block">
              {isCompleting
                ? t('actionItem.modal.completing')
                : t('actionItem.modal.markComplete')}
            </span>
          </button>
        )}
      {!readOnly &&
        uiKind === 'task' &&
        isPendingVerification &&
        onVerifyTask && (
          <button
            type="button"
            onClick={() => item && onVerifyTask(item.id)}
            disabled={isVerifying}
            className={`h-[38px] cursor-pointer whitespace-pre px-[14px] text-[12px] sm:text-[14px] bg-success700 text-[#ffffff] font-medium border-[1px] border-success700 rounded-[6px] flex items-center justify-center md:h-[38px] w-auto ${isVerifying && 'opacity-60 pointer-events-none'}`}
          >
            <Icon
              name="check"
              strokeWidth="2"
              className="size-[16px] stroke-[#ffffff] shrink-0 mr-2"
            />
            <span className="inline-block">
              {t('actionItem.modal.verifyTask')}
            </span>
          </button>
        )}
      {!readOnly && uiKind === 'message' && (
        <button
          type="button"
          onClick={() => undefined}
          className={`h-[38px] cursor-pointer whitespace-pre px-[14px] text-[12px] sm:text-[14px] bg-success700 text-[#ffffff] font-medium border-[1px] border-success700 rounded-[6px] flex items-center justify-center md:h-[38px] w-auto ${isVerifying && 'opacity-60 pointer-events-none'}`}
        >
          <span className="inline-block">
            {t('actionItem.modal.replyToMessage')}
          </span>
        </button>
      )}
      {(isAcknowledged || isCompleted) &&
        !showBlackoutDecide &&
        !showMileageDecide &&
        !showClockoutDecide && (
          <div className="h-[38px] whitespace-pre px-[14px] text-[12px] sm:text-[14px] bg-success700/5 text-success700 font-medium border-[1px] border-success700 rounded-[6px] flex items-center justify-center md:h-[38px] w-auto">
            <Icon
              name="check"
              strokeWidth="2"
              className="size-[16px] stroke-success700 shrink-0 mr-2"
            />
            <span className="inline-block">
              {isCompleted
                ? t('actionItem.modal.completed')
                : t('actionItem.modal.acknowledged')}
              {item?.acknowledgedAt && (
                <span className="inline-block font-normal ml-1 text-success700">
                  · {formatDate(item.acknowledgedAt, i18n.language)}
                </span>
              )}
            </span>
          </div>
        )}
      <button
        type="button"
        onClick={onClose}
        className={`min-w-[120px] h-[38px] cursor-pointer whitespace-pre px-[14px] text-[12px] sm:text-[14px] text-grey500 font-medium border-[1px] border-mediumDarkBorder rounded-[6px] flex items-center justify-center md:h-[38px] w-auto dark:border-base200`}
      >
        <span className="inline-block">{t('actionItem.modal.close')}</span>
      </button>
    </div>
  );

  return (
    <Modal
      isOpen={!!item}
      onClose={onClose}
      width="sm"
      footer={footer}
      hideCloseButton
      modalBodyRGClassName="overflow-y-hidden! flex flex-col"
    >
      {item && (
        <>
          <div className="flex items-center justify-between gap-2 border-b border-mediumDarkBorder pb-[10px] md:pb-[20px] flex-none dark:border-base200">
            <div className="flex items-center flex-wrap gap-2">
              <h2 className="text-[20px] font-semibold text-grey500">
                {item.title}
              </h2>
              <div className="inline-flex flex-wrap items-center gap-2">
                <Icon
                  name={headerIcon}
                  className={clsx('size-[20px] shrink-0', headerIconColor)}
                />
                <span
                  className={clsx(
                    'px-2 py-0.5 rounded-md text-xs font-medium',
                    getTypeBadgeClass(uiKind)
                  )}
                >
                  {getTypeLabel(uiKind, t)}
                </span>
                <span
                  className={clsx(
                    'px-2 py-0.5 rounded-md text-xs font-medium',
                    getPriorityBadgeClass(item.priority)
                  )}
                >
                  {getActionItemPriorityLabel(item.priority)}
                </span>
                <span
                  className={clsx(
                    'px-2 py-0.5 rounded-md text-xs font-medium',
                    getStatusBadgeClass(item.status)
                  )}
                >
                  {getActionItemStatusLabel(item.status)}
                </span>
              </div>
            </div>
            <button
              type="button"
              aria-label={t('actionItem.modal.close')}
              onClick={onClose}
              className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground dark:border-base200"
            >
              <Icon name="x" className="icon-wrapper h-4 w-4" />
            </button>
          </div>
          <div className="h-full flex-auto overflow-y-auto py-[14px] md:py-[20px]">
            <div className="mb-4">
              <div>
                <div className="text-[16px] font-medium text-grey500 mb-0.5">
                  {t('actionItem.modal.detailsHeading')}
                </div>
                <p className="text-[12px] text-grey400 dark:text-[#ffffff] dark:opacity-80">
                  {item.details || t('actionItem.modal.noDetails')}
                </p>
              </div>
            </div>
            {geofenceSuggestionContext ? (
              <div className="mb-4 rounded-lg border border-mediumDarkBorder p-3 dark:border-base200 space-y-2">
                <div className="text-[16px] font-medium text-grey500">
                  {t('actionItem.modal.suggestedGeofenceHeading')}
                </div>
                <p className="text-[12px] text-grey400 dark:text-[#ffffff] dark:opacity-80">
                  {t('actionItem.modal.suggestedGeofenceDescription', {
                    count: geofenceSuggestionContext.clockInCount,
                    radiusValue: geofenceSuggestionContext.radiusValue,
                    radiusUnit: geofenceSuggestionContext.radiusUnit
                  })}
                </p>
                <p className="text-[12px] text-grey400 dark:text-[#ffffff] dark:opacity-80">
                  {t('actionItem.modal.suggestedGeofenceCoordinates', {
                    latitude:
                      geofenceSuggestionContext.suggestedLatitude.toFixed(6),
                    longitude:
                      geofenceSuggestionContext.suggestedLongitude.toFixed(6)
                  })}
                </p>
                <a
                  href={getGeofenceSuggestionMapsUrl(geofenceSuggestionContext)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block text-[12px] text-blue-600 hover:underline dark:text-blue-400"
                >
                  {t('actionItem.modal.viewSuggestedGeofenceOnMap')}
                </a>
              </div>
            ) : null}
            {incidentLocation ? (
              <div className="mb-4">
                <div className="text-[16px] font-medium text-grey500 mb-0.5">
                  {t('actionItem.modal.incidentLocationHeading', {
                    defaultValue: 'Location'
                  })}
                </div>
                <p className="text-[12px] text-grey400 dark:text-[#ffffff] dark:opacity-80">
                  {incidentLocation}
                </p>
                {incidentOriginalLocation ? (
                  <p className="text-[12px] text-grey400 dark:text-[#ffffff] dark:opacity-80 mt-1">
                    {t('actionItem.modal.incidentOriginalLocation', {
                      defaultValue: 'Expected location: {{location}}',
                      location: incidentOriginalLocation
                    })}
                  </p>
                ) : null}
              </div>
            ) : null}
            {incidentReportedTime ? (
              <div className="mb-4">
                <div className="text-[16px] font-medium text-grey500 mb-0.5">
                  {t('actionItem.modal.incidentTimeHeading', {
                    defaultValue: 'Time'
                  })}
                </div>
                <p className="text-[12px] text-grey400 dark:text-[#ffffff] dark:opacity-80">
                  {formatDateTime12Hour(incidentReportedTime)}
                </p>
                {incidentOriginalTime ? (
                  <p className="text-[12px] text-grey400 dark:text-[#ffffff] dark:opacity-80 mt-1">
                    {t('actionItem.modal.incidentOriginalTime', {
                      defaultValue: 'Expected time: {{time}}',
                      time: formatDateTime12Hour(incidentOriginalTime)
                    })}
                  </p>
                ) : null}
              </div>
            ) : null}
            {showClockoutDecide && clockoutContext ? (
              <div className="mb-4 rounded-lg border border-mediumDarkBorder p-3 dark:border-base200 space-y-3">
                <div className="text-[14px] font-medium text-grey500">
                  {t('actionItem.modal.clockoutTimeChangeHeading', {
                    defaultValue: 'Clock-Out Time Change'
                  })}
                </div>
                <InputField
                  type="text"
                  label={t('actionItem.modal.currentEndTime', {
                    defaultValue: 'Recorded Clock-Out'
                  })}
                  value={
                    clockoutContext.currentEndedAt
                      ? formatDateTime12Hour(clockoutContext.currentEndedAt)
                      : '—'
                  }
                  disabled
                />
                <InputField
                  type="text"
                  label={t('actionItem.modal.requestedEndTime', {
                    defaultValue: 'Requested Clock-Out'
                  })}
                  value={
                    clockoutContext.requestedEndedAt
                      ? formatDateTime12Hour(clockoutContext.requestedEndedAt)
                      : '—'
                  }
                  disabled
                />
                <InputField
                  type="text"
                  label={t('actionItem.modal.timeChangeReason', {
                    defaultValue: 'Reason'
                  })}
                  value={clockoutContext.timeChangeReason || '—'}
                  disabled
                />
                <CustomDatePicker
                  label={t('actionItem.modal.approvedEndTime', {
                    defaultValue: 'Approved Clock-Out Time'
                  })}
                  selected={approvedEndedAt}
                  onChange={(date) =>
                    setApprovedEndedAt(
                      date instanceof Date ? date : new Date(date)
                    )
                  }
                  showTimeSelect
                  timeIntervals={1}
                  dateFormat="MM/dd/yyyy h:mm aa"
                  minDate={clockoutMinDate}
                  maxDate={clockoutMaxDate}
                  disabled={isResolvingClockoutTimeChange}
                  isRequired
                />
              </div>
            ) : mileageClaimContext ? (
              <div className="mb-4 rounded-lg border border-mediumDarkBorder p-3 dark:border-base200">
                <div className="text-[14px] font-medium text-grey500 mb-2">
                  {t('actionItem.modal.mileageDetailsHeading', {
                    defaultValue: 'Mileage Details'
                  })}
                </div>
                <div className="space-y-2 text-[12px] text-grey400 dark:text-[#ffffff] dark:opacity-80">
                  <p>
                    <span className="font-medium text-grey500">
                      {t('actionItem.modal.mileageAmount', {
                        defaultValue: 'Mileage'
                      })}
                      :
                    </span>{' '}
                    {mileageClaimContext.mileageAmount ?? '—'}
                  </p>
                  <p>
                    <span className="font-medium text-grey500">
                      {t('actionItem.modal.mileageDestinations', {
                        defaultValue: 'Destination(s)'
                      })}
                      :
                    </span>{' '}
                    {mileageClaimContext.mileageDestinations || '—'}
                  </p>
                  <p>
                    <span className="font-medium text-grey500">
                      {t('actionItem.modal.mileageSupportedNeed', {
                        defaultValue: 'Supported Need'
                      })}
                      :
                    </span>{' '}
                    {mileageClaimContext.mileageSupportedNeed || '—'}
                  </p>
                </div>
                {showMileageDecide && (
                  <Select
                    label="Mileage classification"
                    placeholder="Select mileage classification"
                    options={MILEAGE_CLASSIFICATION_OPTIONS}
                    value={
                      MILEAGE_CLASSIFICATION_OPTIONS.find(
                        (option) => option.value === mileageClassification
                      ) ?? null
                    }
                    onChange={(option) =>
                      setMileageClassification(
                        ((option as OptionTypeGlobal | null)?.value ??
                          null) as eXPRESMileageClassification | null
                      )
                    }
                    isDisabled={isResolvingMileage}
                    parentClassName="mt-3"
                  />
                )}
              </div>
            ) : null}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <DetailRow
                label={t('actionItem.modal.relatedClient')}
                value={clientName}
              />
              <DetailRow
                label={t('actionItem.modal.relatedDsp')}
                value={dspName}
              />
              <DetailRow
                label={t('actionItem.modal.assignedTo')}
                value={assignedToName}
              />
              <DetailRow
                label={t('actionItem.modal.assignedGroup')}
                value={item.assignedGroup?.name ?? '—'}
              />
              <DetailRow
                label={t('actionItem.modal.date')}
                value={formatDate(item.createdAt, i18n.language)}
              />
              <DetailRow
                label={t('actionItem.modal.dueDate')}
                value={STATIC_DUE}
              />
            </div>
          </div>
        </>
      )}
    </Modal>
  );
};

export default ActionItemModal;

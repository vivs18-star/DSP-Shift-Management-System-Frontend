import { useCallback, useEffect, useState, useRef, useMemo } from 'react';

import {
  useRequestBlackoutException,
  useCheckBlackout
} from '@api/blackoutTime';
import { careSessionQueryKey } from '@api/careSession';
import { useBlurBlankDetect } from '@api/imageValidation';
import {
  useCreateShift,
  useGetExternalTwoToOneStatus,
  useGetLocalVisitById,
  useGetVisitById,
  useLocalVisits,
  useUpdateVisit,
  useValidateAiSubmit,
  type ExternalTwoToOneStatus
} from '@api/newShift';
import { useGetOrganizationSettings } from '@api/organization';
import {
  useGetClientById,
  useGetClientAvailableMilesBalance
} from '@api/patient';
import { thirdPartyRepository } from '@api/repositories/thirdParty';
import { visitRepository } from '@api/repositories/visit';
import { useShiftBehaviorReports } from '@api/shiftBehaviorReport';
import {
  fetchShiftAutofillCandidate,
  useAiNoteReview,
  useGenerateShiftNote
} from '@api/shiftCarePlan';
import { useGetSystemConfigLookup } from '@api/systemConfig';
import { useCreateClockOutTimeChangeRequest } from '@api/timeCardAdjustment';
import { USER_ROLE } from '@api/types/user.dto';
import { useGetMyProfile } from '@api/user';
import { getReverseGeoLocation } from '@api/utils/getReverseGeoLocation';
import { buildCategorySettingsMap } from '@constant/carePlanCategorySettings';
import {
  buildDspViewFlexOrder,
  resolveDspViewBlockOrder
} from '@constant/dspViewBlockOrder';
import {
  COMPLETED_SHIFTS_LOCK_UNITS,
  SCHEDULE_TIME_INTERVAL,
  SHIFT_LOG_STATE,
  SHIFT_STATUS,
  SYSTEM_CONFIG_CATEGORY
} from '@constant/index';
import { ROUTES } from '@constant/routesPath';
import { useDspClientCarePlanSubmissions } from '@features/admin/FormBuilder/api/submission-hooks';
import FormRenderer from '@features/admin/FormBuilder/PreviewPage/components/FormRenderer';
import { getCarePlanForShiftDisplay } from '@features/admin/FormBuilder/utils/carePlanSubmissionUtils';
import { getAiSummaryControlState } from '@features/Caregiver/NewShift/aiSummaryControls';
import MedicalProfessionalVisitsSection from '@features/Caregiver/NewShift/components/MedicalProfessionalVisitsSection';
import MissingCarePlanDocumentationModal from '@features/Caregiver/NewShift/components/MissingCarePlanDocumentationModal';
import NewBehaviorPresentedModal from '@features/Caregiver/NewShift/components/NewBehaviorPresentedModal';
import ReportEmergencyModal from '@features/Caregiver/NewShift/components/ReportEmergencyModal';
import ReportIncidentModal from '@features/Caregiver/NewShift/components/ReportIncidentModal';
import ShiftAcknowledgement from '@features/Caregiver/NewShift/components/ShiftAcknowledgement';
import ShiftAutofillConfirmModal from '@features/Caregiver/NewShift/components/ShiftAutofillConfirmModal';
import { ShiftCarePlanChecklist } from '@features/Caregiver/NewShift/components/ShiftCarePlanChecklist';
import { ShiftNotepad } from '@features/Caregiver/NewShift/components/ShiftNotepad';
import TimeEntryTimingSection from '@features/Caregiver/NewShift/components/TimeEntryTimingSection';
import { ViewFullCarePlanModal } from '@features/Caregiver/NewShift/components/ViewFullCarePlanModal';
import { dedupeCarePlanItemsByLabel } from '@features/Caregiver/NewShift/mergeCarePlanItems';
import {
  getCurrentPositionOrThrow,
  locationGateMessageKey
} from '@features/Caregiver/NewShift/services/location.service';
import { useShiftCarePlan } from '@features/Caregiver/NewShift/useShiftCarePlan';
import { useShiftCarePlanAiAssist } from '@features/Caregiver/NewShift/useShiftCarePlanAiAssist';
import { useShiftEvidence } from '@features/Caregiver/NewShift/useShiftEvidence';
import { useShiftMedicalProfessionalVisits } from '@features/Caregiver/NewShift/useShiftMedicalProfessionalVisits';
import { fileToBase64 } from '@features/Caregiver/NewShift/utils/fileToBase64';
import {
  isShiftPastScheduledEnd,
  mergeServerVisitIntoLocal,
  serverAuthorityFieldsDiffer
} from '@features/Caregiver/NewShift/utils/mergeServerVisitIntoLocal';
import {
  applyScheduleDraft,
  buildScheduleDraft,
  clearScheduleDraft,
  hydrateScheduleFromIso,
  readScheduleDraft,
  writeScheduleDraft
} from '@features/Caregiver/NewShift/utils/scheduleDraftStorage';
import {
  combineScheduleDateAndTime,
  hasAnyValidEndTimeSlotForDate,
  isScheduleTimeOnOrAfterNow
} from '@features/Caregiver/NewShift/utils/scheduleTimingUtils';
import {
  applyShiftAutofill,
  clearAutofillPendingCheck,
  dismissAutofillForVisit,
  isAutofillDismissedForVisit,
  isAutofillPendingCheck,
  isFormEligibleForAutofill,
  markAutofillPendingCheck
} from '@features/Caregiver/NewShift/utils/shiftAutofillUtils';
import { getShiftPhotoBlurWarning } from '@features/Caregiver/NewShift/utils/shiftPhotoBlurWarning';
import {
  buildManualPauseIntervalsFromRows,
  createEmptyPauseIntervalRow,
  type TimeEntryPauseIntervalRow,
  validateTimeEntryPauseIntervals
} from '@features/Caregiver/NewShift/utils/timeEntryPauseIntervals';
import { buildTimeEntryShiftLogs } from '@features/Caregiver/NewShift/utils/timeEntryShiftLogs';
import {
  derivePauseIntervals,
  visitHasAdminTime,
  type PauseInterval
} from '@features/Caregiver/shared/activeShiftControls';
import { isClockInOfflineEligibleError } from '@features/Caregiver/shared/clockInOfflineEligibility';
import { getDspClockInError } from '@features/Caregiver/shared/dspClockInPolicy';
import { useDspShiftModal } from '@features/Caregiver/shared/DspShiftModalProvider';
import ShiftPauseIntervalsStrip from '@features/Caregiver/shared/ShiftPauseIntervalsStrip';
import { MedicationSupportShiftPanel } from '@features/MedicationSupport/MedicationSupportShiftPanel';
import {
  getCompletedShiftLockExpiresAt,
  isCompletedShiftLocked
} from '@helper/completedShiftLock';
import { formatDateTime12Hour, formatTime12Hour } from '@helper/dateUtils';
import {
  filePathsEqual,
  normalizeFilePathsArray,
  toRelativeFilePath,
  toRelativeFilePathsArray
} from '@helper/filePath';
import { formDataToDBObject } from '@helper/index';
import { yupResolver } from '@hookform/resolvers/yup';
import AddressAutocompleteInput from '@lib/Common/AddressAutocomplete';
import Button from '@lib/Common/Button';
import ConfirmationModal from '@lib/Common/ConfirmationModal';
import Icon from '@lib/Common/Icon';
import { ImagePicker } from '@lib/Common/ImagePicker';
import GlobalLoader from '@lib/Common/Loader/GlobalLoader';
import MapBox from '@lib/Common/Map/MapBox';
import Modal from '@lib/Common/Modal';
import Select from '@lib/Common/Select';
import Skeleton from '@lib/Common/Skeleton';
import TextArea from '@lib/Common/Textarea';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import {
  NewShiftFormSchemaType,
  createNewShiftSchema
} from '@schema/shiftSchema.i18n';
import { hasMinimumShiftSummaryLength } from '@schema/shiftSummaryValidation';
import { useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import clsx from 'clsx';
import moment from 'moment';
import { useForm, type FieldErrors, type Resolver } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  matchPath,
  useNavigate,
  useParams,
  useLocation
} from 'react-router-dom';

import { saveFormOffline, updateFormOffline } from '@/db';
import { secureDB } from '@/db/secureDataBase';
import {
  getItemsByVisitId,
  remapShiftCarePlanVisitId
} from '@/db/shiftCarePlan';
import { remapShiftEvidenceShiftId } from '@/db/shiftEvidence';
import { remapShiftMedicalProfessionalVisitShiftId } from '@/db/shiftMedicalProfessionalVisit';
import { syncPendingShiftCarePlanData } from '@/db/syncShiftCarePlan';
import { syncPendingShiftEvidenceData } from '@/db/syncShiftEvidence';
import { syncPendingShiftMedicalProfessionalVisitData } from '@/db/syncShiftMedicalProfessionalVisit';
import {
  extractApiErrorMessage,
  extractBlackoutRejection,
  extractCareChangeRejection,
  isPermanentVisitSyncRejection,
  notifyCareChangeAckRequired,
  isValidVisitUuid,
  showToast
} from '@/helper';
import { hasValidShiftGeo } from '@/helper/resolveShiftGpsCoords';
import { useReportFormDirty } from '@/hooks/useReportFormDirty';
import { getServiceTypeOptions } from '@/i18n/serviceTypeLabels';
import { useShiftTrackingSafe } from '@/providers/shiftTrackingContext';
import type {
  NewShiftSchemaType,
  ImageItem,
  ShiftImageRecord,
  ShiftLogType
} from '@/types';

import AiNoteReviewPanel, {
  type AiNoteReviewPanelStatus
} from './components/AiNoteReviewPanel';
import ClockOutConfirmModal from './components/ClockOutConfirmModal';
import ClockOutElapsedButton from './components/ClockOutElapsedButton';
import LowMileageAcknowledgmentModal from './components/LowMileageAcknowledgmentModal';
import PeerDocumentationReadOnly from './components/PeerDocumentationReadOnly';
import PreviousSessionReviewPreviewModal from './components/PreviousSessionReviewPreviewModal';
import PreviousSessionReviewPromptModal from './components/PreviousSessionReviewPromptModal';
import ShiftElapsedTimers, {
  getWorkedSecondsNow
} from './components/ShiftElapsedTimers';
import ShiftHandoffModal from './components/ShiftHandoffModal';
import ShortNotesAiPromptModal from './components/ShortNotesAiPromptModal';
import VoiceTextField, {
  type VoiceTextFieldHandle
} from './components/VoiceTextField';
import useHandlePatientOptions from './hooks/useHandlePatient';
import { usePeerDocumentation } from './hooks/usePeerDocumentation';
import { usePreviousSessionReview } from './hooks/usePreviousSessionReview';
import { useShiftHandoff } from './hooks/useShiftHandoff';
import useGpsShiftTracking from './hooks/useShiftTracking';
import {
  clearShiftNotificationContext,
  setShiftNotificationContext
} from './services/shift-tracking.service';
import { hasNotepadEvidence } from './shiftAiAssistEvidence';
import {
  SHIFT_SUBMIT_VALIDATION_FIELDS,
  CLOCK_OUT_PRECHECK_VALIDATION_FIELDS
} from './shiftSubmitValidationFields';
import { hasAnyAiMissingChecklistMatch } from './utils/aiMissingCarePlanHighlight';
import { shouldBlockSubmitForAiValidation } from './utils/aiValidationSubmitFlow';
import {
  normalizeClientCarePlanLabels,
  buildCarePlanDocumentLinkMap,
  readCarePlanLabelsFromClient
} from './utils/carePlanLabelUtils';
import { buildChecklistNoteLines } from './utils/checklistNoteLines';
import { 
  areShiftCarePlanItemsIncomplete,
  getUncheckedRequiredItems
} from './utils/shiftCarePlanValidation';
import {
  getValidationFieldAnchorElement,
  scrollAnchorIntoView,
  scrollValidationFieldIntoView
} from './validationFieldAnchors';
import ViewRiskPlanModal from './ViewRiskPlanModal';

import type { ClockOutTimeChangeRequestState } from './components/RequestClockOutTimeChangeFields';
import type { OrganizationData } from '@api/repositories/organization';
import type {
  ShiftAutofillCandidateResponse,
  ShiftNoteGenerateMode
} from '@api/types/shiftCarePlan.dto';
import type { AiValidationSubmitResult } from '@api/types/visits.dto';
import type { FormSubmissionDTO } from '@features/admin/FormBuilder/api/types';
import type { TFunction } from 'i18next';
import type { ShiftCarePlanItemDTO } from '@api/types/shiftCarePlan.dto';

/**
 * Enriches items fetched from IndexedDB with isRequired from the hook's enriched items.
 * This ensures isRequired from System Config is preserved even when re-fetching.
 */
function enrichItemsWithRequired(
  items: ShiftCarePlanItemDTO[],
  enrichedItems: ShiftCarePlanItemDTO[]
): (ShiftCarePlanItemDTO & { isRequired: boolean })[] {
  const enrichedById = new Map(enrichedItems.map((item) => [item.id, item]));
  const enrichedByLabel = new Map(
    enrichedItems.map((item) => [item.label.trim().toLowerCase(), item])
  );
  return items.map((item) => {
    const enriched =
      enrichedById.get(item.id) ||
      enrichedByLabel.get(item.label.trim().toLowerCase());
    return {
      ...item,
      isRequired: enriched?.isRequired === true || item.isRequired === true
    };
  });
}

function ShiftFormFieldSkeleton({
  labelWidth = 'w-24'
}: {
  labelWidth?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Skeleton className={`h-4 ${labelWidth} rounded-md`} />
      <Skeleton className="h-11 w-full rounded-lg" />
    </div>
  );
}

function ShiftFormPageSkeleton() {
  const { t } = useTranslation(['dsp', 'common']);

  return (
    <div
      className="relative flex min-h-[calc(100dvh-5.75rem-env(safe-area-inset-bottom,0px))] flex-col gap-5 pb-6"
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={t('newShift.loadingShift')}
    >
      <div className="flex items-center gap-2">
        <Skeleton className="h-5 w-5 shrink-0 rounded-md" />
        <Skeleton className="h-5 w-40 rounded-md" />
      </div>

      <div className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-4 sm:p-5">
        <Skeleton className="h-4 w-36 rounded-md" />
        <ShiftFormFieldSkeleton labelWidth="w-16" />
        <ShiftFormFieldSkeleton labelWidth="w-36" />
      </div>

      <div className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-4 sm:p-5">
        <Skeleton className="h-4 w-40 rounded-md" />

        <div className="flex flex-col gap-8 border-b border-border pb-4">
          <div className="flex flex-col gap-1.5">
            <Skeleton className="h-4 w-32 rounded-md" />
            <div className="grid grid-cols-1 gap-3 xs:grid-cols-2">
              <Skeleton className="h-11 w-full rounded-lg" />
              <Skeleton className="h-11 w-full rounded-lg" />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Skeleton className="h-4 w-28 rounded-md" />
            <div className="grid grid-cols-1 gap-3 xs:grid-cols-2">
              <Skeleton className="h-11 w-full rounded-lg" />
              <Skeleton className="h-11 w-full rounded-lg" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:divide-x sm:divide-border sm:gap-0">
          <div className="flex flex-col gap-2 sm:pr-5">
            <Skeleton className="h-3 w-24 rounded-md" />
            <Skeleton className="h-9 w-16 rounded-md" />
            <Skeleton className="mt-1 h-10 w-28 rounded-10px" />
          </div>
          <div className="flex flex-col gap-2 border-t border-border pt-4 sm:border-t-0 sm:pl-5 sm:pt-0">
            <Skeleton className="h-3 w-20 rounded-md" />
            <Skeleton className="h-9 w-16 rounded-md" />
            <Skeleton className="mt-1 h-10 w-28 rounded-10px" />
          </div>
        </div>

        <div className="flex flex-col gap-4 border-t border-border pt-5">
          <ShiftFormFieldSkeleton labelWidth="w-24" />
        </div>
      </div>
    </div>
  );
}

function ShiftStartLocationOverlay() {
  return (
    <div className="relative">
      <ShiftFormPageSkeleton />

      <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-background/30 px-6">
        <p className="max-w-sm text-center text-sm font-medium text-foreground">
          Fetching location details (latitude/longitude)...
        </p>
      </div>
    </div>
  );
}

function ShiftSubmittingOverlay({
  isActive,
  message,
  children
}: {
  isActive: boolean;
  message: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative min-h-0 flex flex-1 flex-col">
      <div
        className={clsx(
          'flex min-h-0 flex-1 flex-col',
          isActive && 'pointer-events-none select-none opacity-60'
        )}
        aria-hidden={isActive ? true : undefined}
      >
        {children}
      </div>
      {/* Full-viewport loader so a scrolled Current Shift page still shows status. */}
      <GlobalLoader isOpen={isActive} message={message} />
    </div>
  );
}

const defaultValues = {
  startedAt: '',
  endedAt: '',
  serviceType: undefined,
  notes: '', // Default value provided
  clientId: '', // Default value provided
  address: '', // Default value provided
  submittedAt: '',
  draft: false,
  attestation: false,
  attestationName: '',
  followUp: false,
  clientPresent: false,
  clientPresentNote: '',
  latitude: undefined,
  longitude: undefined,
  medicationReviewed: false,
  medicationReviewedNote: '',
  medicationSupportProvided: false,
  safetyCheck: false,
  safetyCheckNote: '',
  followUpNote: '',
  scheduledStartAt: '',
  scheduledEndAt: '',
  signature: '',
  filePaths: [],
  filePathsToDelete: [],
  mileageAmount: null as number | null,
  mileageDestinations: '',
  mileageSupportedNeed: '',
  hasAdminTime: false,
  adminTimeReason: ''
};

interface AddressType {
  latitude: number;
  longitude: number;
  accuracy: number;
}

export interface GeoLocationResponse {
  city: string;
  continent: string;
  continentCode: string;
  countryCode: string;
  countryName: string;
  latitude: number;
  longitude: number;
  locality: string;
  localityLanguageRequested: string;
  lookupSource: string;
  plusCode: string;
  postcode: string;
  principalSubdivision: string;
  principalSubdivisionCode: string;
}

const shiftStates = {
  FRESH: 'FRESH',
  RUNNING: 'RUNNING',
  ENDED: 'ENDED'
} as const;

type ShiftState = (typeof shiftStates)[keyof typeof shiftStates];

const getShiftStatusBadgeProps = (
  visit: { status?: string; draft?: boolean | number } | undefined,
  shiftState: ShiftState,
  t: TFunction<['dsp', 'common']>
): { label: string; className: string } => {
  const status = visit?.status;
  const isDraft =
    visit?.draft === true ||
    visit?.draft === 1 ||
    status === SHIFT_STATUS.DRAFT;

  if (status === SHIFT_STATUS.PENDING_CLOCKIN) {
    return {
      label: t('newShift.sections.statusPendingClockin'),
      className:
        'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
    };
  }
  if (status === SHIFT_STATUS.RUNNING || shiftState === shiftStates.RUNNING) {
    return {
      label: t('newShift.sections.statusRunning'),
      className:
        'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300'
    };
  }
  if (
    status === SHIFT_STATUS.COMPLETED ||
    status === SHIFT_STATUS.APPROVED ||
    shiftState === shiftStates.ENDED
  ) {
    return {
      label: t('newShift.sections.statusCompleted'),
      className:
        'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300'
    };
  }
  if (status === SHIFT_STATUS.CANCELLED) {
    return {
      label: t('newShift.sections.statusCancelled'),
      className: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-400'
    };
  }
  if (status === SHIFT_STATUS.IN_REVIEW) {
    return {
      label: t('newShift.sections.statusInReview'),
      className: 'bg-muted text-foreground dark:bg-surface dark:text-white/80'
    };
  }
  if (isDraft || shiftState === shiftStates.FRESH) {
    return {
      label: t('newShift.sections.statusDraft'),
      className: 'bg-muted text-foreground dark:bg-surface dark:text-white/80'
    };
  }
  return {
    label: status || t('newShift.sections.statusDraft'),
    className: 'bg-muted text-foreground dark:bg-surface dark:text-white/80'
  };
};

const SCHEDULE_END_MIN_OFFSET_MS = SCHEDULE_TIME_INTERVAL * 60_000;

const parseSavedShiftLogs = (value: unknown): ShiftLogType[] => {
  const rawLogs =
    typeof value === 'string'
      ? (() => {
          try {
            return JSON.parse(value) as unknown;
          } catch {
            return [];
          }
        })()
      : value;
  if (!Array.isArray(rawLogs)) return [];
  return rawLogs
    .filter((log) => log && typeof log === 'object')
    .map((log) => {
      const item = log as Partial<ShiftLogType>;
      return {
        latitude: Number(item.latitude) || 0,
        longitude: Number(item.longitude) || 0,
        accuracy: Number(item.accuracy) || 0,
        ipAddress: item.ipAddress || '',
        timestamp: item.timestamp || moment().toISOString(),
        status: item.status || ''
      };
    })
    .filter((log) => log.status && log.timestamp);
};

const shiftLogDedupeKey = (log: ShiftLogType): string | null => {
  const timeMs = new Date(log.timestamp).getTime();
  if (isNaN(timeMs)) return null;
  return `${log.status}_${Math.round(timeMs / 1000)}`;
};

const dedupeAndSortShiftLogs = (logs: ShiftLogType[]): ShiftLogType[] => {
  const map = new Map<string, ShiftLogType>();
  for (const log of logs) {
    const key = shiftLogDedupeKey(log);
    if (key) map.set(key, log);
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
};

/** Prefer local shiftLogs snapshot; merge with server history without double-replay. */
const mergeRestoredShiftLogs = (
  shiftLogHistory: unknown,
  shiftLogs: unknown
): ShiftLogType[] => {
  const localLogs = parseSavedShiftLogs(shiftLogs);
  const historyLogs = parseSavedShiftLogs(shiftLogHistory);

  if (localLogs.length === 0) {
    return dedupeAndSortShiftLogs(historyLogs);
  }
  if (historyLogs.length === 0) {
    return dedupeAndSortShiftLogs(localLogs);
  }

  const map = new Map<string, ShiftLogType>();
  for (const log of historyLogs) {
    const key = shiftLogDedupeKey(log);
    if (key) map.set(key, log);
  }
  for (const log of localLogs) {
    const key = shiftLogDedupeKey(log);
    if (key) map.set(key, log);
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
};

const shiftLogsStorageKey = (visitId: string) => `shift-logs-${visitId}`;

const readSessionShiftLogs = (visitId: string): ShiftLogType[] => {
  try {
    const raw = sessionStorage.getItem(shiftLogsStorageKey(visitId));
    return raw ? parseSavedShiftLogs(raw) : [];
  } catch {
    return [];
  }
};

const writeSessionShiftLogs = (visitId: string, serialized: string) => {
  try {
    sessionStorage.setItem(shiftLogsStorageKey(visitId), serialized);
  } catch {
    /* sessionStorage may be unavailable */
  }
};

/** Merge IndexedDB/API logs with session backup (survives quick navigation). */
const restoreShiftLogsForVisit = (
  visitId: string,
  shiftLogHistory: unknown,
  shiftLogs: unknown
): ShiftLogType[] => {
  const persisted = mergeRestoredShiftLogs(shiftLogHistory, shiftLogs);
  const session = readSessionShiftLogs(visitId);
  if (session.length === 0) return persisted;
  return mergeRestoredShiftLogs(persisted, session);
};

const shiftLogsSignature = (
  visitId: string,
  shiftLogHistory: unknown,
  shiftLogs: unknown
): string =>
  restoreShiftLogsForVisit(visitId, shiftLogHistory, shiftLogs)
    .map((log) => shiftLogDedupeKey(log))
    .filter((key): key is string => Boolean(key))
    .join('|');

/** React Query cache stores the visit row directly (not `{ data: visit }`). */
const normalizeCachedVisit = (value: unknown): NewShiftSchemaType | null => {
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  if (
    record.data &&
    typeof record.data === 'object' &&
    !('startedAt' in record)
  ) {
    return record.data as NewShiftSchemaType;
  }
  return value as NewShiftSchemaType;
};

const PICKER_SCHEDULE_FIELD_KEYS = new Set([
  'scheduledStartAt',
  'scheduledEndAt'
]);

function hasFieldError(
  errors: FieldErrors<NewShiftFormSchemaType>,
  fieldKey: keyof NewShiftFormSchemaType
): boolean {
  const errObj = errors[fieldKey];
  if (!errObj) return false;
  if (typeof errObj.message === 'string') return true;
  const nested = errObj as { value?: { message?: string } };
  return typeof nested.value?.message === 'string';
}

function getFieldErrorMessage(
  errors: FieldErrors<NewShiftFormSchemaType>,
  fieldKey: keyof NewShiftFormSchemaType
): string | undefined {
  const errObj = errors[fieldKey];
  if (!errObj) return undefined;
  if (typeof errObj.message === 'string') return errObj.message;
  const nested = errObj as { value?: { message?: string } };
  if (typeof nested.value?.message === 'string') return nested.value.message;
  return undefined;
}

function focusValidationField(field: string): void {
  scrollValidationFieldIntoView(field);
  // Programmatic focus on react-datepicker inputs opens the calendar popover.
  if (PICKER_SCHEDULE_FIELD_KEYS.has(field)) return;

  const element = getValidationFieldAnchorElement(field);
  const focusable = element?.querySelector<HTMLElement>(
    'input:not([type=hidden]), textarea, select, [tabindex]:not([tabindex="-1"])'
  );
  focusable?.focus({ preventScroll: true });
}

function focusFirstValidationError(
  fields: (keyof NewShiftFormSchemaType)[],
  errors: FieldErrors<NewShiftFormSchemaType>,
  fallbackMessage: string
): void {
  let targetField: keyof NewShiftFormSchemaType | undefined;

  for (const field of fields) {
    if (!hasFieldError(errors, field)) continue;
    if (!targetField) targetField = field;
    if (getValidationFieldAnchorElement(field)) {
      targetField = field;
      break;
    }
  }

  if (!targetField) return;

  const msg = getFieldErrorMessage(errors, targetField) ?? fallbackMessage;

  focusValidationField(targetField);
  showToast(msg, 'ERROR');
}

const SHIFT_START_VALIDATION_FIELDS: (keyof NewShiftFormSchemaType)[] = [
  'scheduledStartAt',
  'scheduledEndAt',
  'clientId'
];

type ShiftSaveResult = {
  id?: string;
  status?: string;
};

const MODAL_PANEL_CLASS =
  'flex flex-col gap-5 rounded-lg border border-border bg-muted/25 p-5 dark:bg-background';
const MODAL_SECTION_TITLE = 'text-lg font-semibold leading-7 text-foreground';
const MODAL_SECTION_SUBTITLE = 'text-xs leading-normal text-muted-foreground';
const MODAL_GREEN_BTN_CLASS =
  'rounded-lg border border-border bg-dsp-cta text-on-brand hover:bg-dsp-cta/90 disabled:opacity-50';
const MODAL_MUTED_BTN_CLASS =
  'rounded-lg border border-border bg-muted/60 font-medium! text-muted-foreground dark:bg-dsp-hub-accent-surface dark:text-white/70';
const MODAL_SECONDARY_BTN_CLASS =
  'h-10 min-w-[160px] rounded-lg border border-border bg-card font-medium! text-foreground hover:bg-muted/40 dark:bg-card dark:text-white dark:hover:bg-card/80';
const MODAL_FOOTER_SHELL_CLASS =
  'shrink-0 border-t border-border bg-card px-5 py-5 dark:bg-background';
const MODAL_FOOTER_CLASS = clsx(
  MODAL_FOOTER_SHELL_CLASS,
  'flex flex-wrap items-center justify-end gap-4'
);
const MODAL_ACTION_BTN_CLASS = 'h-10 w-full min-w-0 rounded-lg font-medium!';
/**
 * Bottom clearance for the page (not modal) presentation. On phones the
 * help-chat FAB (56px) sits 8px above the DSP bottom nav, inside the area
 * the layout already pads for the nav, so the last action button needs
 * ~64px more to scroll clear of it; from `md` the FAB sits in the corner.
 */
const NEW_SHIFT_PAGE_BOTTOM_CLEARANCE_CLASS = 'pb-24 md:pb-6';

type ShiftProps = {
  presentation?: 'page' | 'modal';
  hideHeader?: boolean;
  visitId?: string;
  isOngoingContext?: boolean;
  /** Retrospective shift submission from Current Shift when no active shift. */
  isTimeEntryMode?: boolean;
  initialClientId?: string;
  initialAddress?: string;
  initialLatitude?: number;
  initialLongitude?: number;
  initialGpsAccuracy?: number;
  onClose?: () => void;
  onSaved?: (result: ShiftSaveResult) => void;
  onSubmittingChange?: (isSubmitting: boolean) => void;
};

const Shift = ({
  presentation = 'page',
  hideHeader = false,
  visitId: visitIdProp,
  isOngoingContext: isOngoingContextProp,
  isTimeEntryMode = false,
  initialClientId: initialClientIdProp,
  initialAddress: initialAddressProp,
  initialLatitude: initialLatitudeProp,
  initialLongitude: initialLongitudeProp,
  initialGpsAccuracy: initialGpsAccuracyProp,
  onClose,
  onSaved,
  onSubmittingChange
}: ShiftProps = {}) => {
  const { t } = useTranslation(['dsp', 'common']);
  const { t: tCommon } = useTranslation('common');
  // Block idle deploy-reload while this form is open (shift notes are high-stakes).
  useReportFormDirty('new-shift', true);
  const typeOptions = useMemo(() => getServiceTypeOptions(tCommon), [tCommon]);
  const isModalPresentation = presentation === 'modal';
  const params = useParams();
  const location = useLocation();
  const { id: routeVisitId } = params;
  const visitId = visitIdProp ?? routeVisitId;
  const isEditMode = Boolean(visitId);
  const isOngoingRoute =
    isOngoingContextProp ??
    Boolean(matchPath(ROUTES.ONGOING_SHIFT.path, location.pathname));
  /** Current Shift page (not the create/edit modal). Drives #592 layout. */
  const isCurrentShiftPage = isOngoingRoute && !isModalPresentation;
  const isTimeEntryDocumentation = isTimeEntryMode && isModalPresentation;
  const isEditingContext = isEditMode || isOngoingRoute;
  // Current Shift (clock-in/ongoing) drives timing from clock-in/out and
  // doesn't collect a scheduled window or service type, so those fields are
  // hidden and not required on this path.
  const newShiftSchema = useMemo(
    () =>
      createNewShiftSchema(tCommon, {
        isOngoingContext: isOngoingRoute,
        isTimeEntryMode
      }),
    [tCommon, isOngoingRoute, isTimeEntryMode]
  );
  const { clientId: routeClientId } = location.state || {};
  const preselectedClientId = initialClientIdProp ?? routeClientId;
  const Navigate = useNavigate();
  const {
    openShift,
    clockOutRequestId,
    clearClockOutRequest,
    setClockOutInProgress
  } = useDspShiftModal();
  const queryClient = useQueryClient();
  const authUser = useAppSelector(currentUser);
  const { data: dspProfile } = useGetMyProfile();
  const allowOneToTwoCare =
    (dspProfile?.allowOneToTwoCare ?? authUser.allowOneToTwoCare) === true;
  const canViewGps =
    authUser?.role?.slug === USER_ROLE.ADMIN ||
    authUser?.role?.slug === USER_ROLE.SUPERADMIN;
  const previousRoute =
    authUser?.role?.slug === USER_ROLE.ADMIN ||
    authUser?.role?.slug === USER_ROLE.SUPERADMIN
      ? ROUTES.ADMIN_DASHBOARD.path
      : ROUTES.DSP_MAIN.path;
  const [coordinates, setCoordinates] = useState<AddressType | null>();
  const [isShiftStartLocationLoading, setIsShiftStartLocationLoading] =
    useState(false);
  const [endCoords, setEndCoords] = useState<AddressType | null>();
  const [isEndShiftProcessing, setIsEndShiftProcessing] = useState(false);
  const [isShiftSaving, setIsShiftSaving] = useState(false);
  const [showAutofillConfirm, setShowAutofillConfirm] = useState(false);
  const [autofillCandidate, setAutofillCandidate] =
    useState<ShiftAutofillCandidateResponse | null>(null);
  const [isApplyingAutofill, setIsApplyingAutofill] = useState(false);
  const [showMissingCarePlanModal, setShowMissingCarePlanModal] =
    useState(false);
  const [showClockOutConfirmModal, setShowClockOutConfirmModal] =
    useState(false);
  const [showShortNotesAiModal, setShowShortNotesAiModal] = useState(false);
  const resumeClockOutAfterShortNotesAiRef = useRef(false);
  const [showLowMileageAckModal, setShowLowMileageAckModal] = useState(false);
  const lowMileageAcknowledgedVisitRef = useRef<string | null>(null);
  const [clockOutTimeChangeRequest, setClockOutTimeChangeRequest] =
    useState<ClockOutTimeChangeRequestState>({
      enabled: false,
      requestedEndedAt: null,
      timeChangeReason: ''
    });
  const clockOutTimeChangeRequestRef = useRef(clockOutTimeChangeRequest);
  const createClockOutTimeChangeRequest = useCreateClockOutTimeChangeRequest();
  const [isClockOutPrechecking, setIsClockOutPrechecking] = useState(false);
  const [blackoutPrompt, setBlackoutPrompt] = useState<{
    blackoutId: string;
    reason: string;
    clientId: string;
  } | null>(null);
  const [blackoutExplanation, setBlackoutExplanation] = useState('');
  const requestBlackoutException = useRequestBlackoutException();
  const checkBlackout = useCheckBlackout();
  const blackoutCacheRef = useRef<
    Record<
      string,
      {
        inBlackout: boolean;
        blackoutId?: string;
        reason?: string;
        hasApprovedException?: boolean;
      }
    >
  >({});
  const clockOutButtonRef = useRef<HTMLButtonElement | null>(null);
  const [aiValidationResult, setAiValidationResult] =
    useState<AiValidationSubmitResult | null>(null);
  /** AI missingCarePlans labels persisted after "Update Documentation". */
  const [aiMissingCarePlanLabels, setAiMissingCarePlanLabels] = useState<
    string[]
  >([]);
  const [blurryImageKeys, setBlurryImageKeys] = useState<Set<string>>(
    () => new Set()
  );
  const blurCheckedImageKeysRef = useRef<Set<string>>(new Set());
  const skipAiValidationRef = useRef(false);
  const forceSubmitRef = useRef(false);
  const autofillCheckCompletedRef = useRef<string | null>(null);
  const autofillCheckInFlightRef = useRef<string | null>(null);
  const autofillCheckFailureCountRef = useRef(0);
  const { startShiftTracking, stopShiftTracking } = useShiftTrackingSafe();

  const patientOptionsResult = useHandlePatientOptions();
  const patientOptions = patientOptionsResult.patientOptions;
  const isPatientOptionsLoading = patientOptionsResult.isLoading;
  const { data: localVisitsForGate = [] } = useLocalVisits();
  const { data: rawVisitData, isFetching: isVisitFetching } =
    useGetLocalVisitById(visitId || '', isEditMode);
  const localVisitData = useMemo(
    () => normalizeCachedVisit(rawVisitData),
    [rawVisitData]
  );
  const shouldFetchServerVisit = Boolean(
    isEditMode &&
    visitId &&
    isValidVisitUuid(visitId) &&
    navigator.onLine &&
    !isVisitFetching &&
    (!localVisitData?.status ||
      localVisitData.status === SHIFT_STATUS.RUNNING ||
      localVisitData.status === SHIFT_STATUS.PENDING_CLOCKIN)
  );
  const { data: serverVisitData, isFetching: isServerVisitFetching } =
    useGetVisitById({ id: visitId }, shouldFetchServerVisit);
  const visitData = useMemo(
    () =>
      mergeServerVisitIntoLocal(
        localVisitData,
        (serverVisitData as NewShiftSchemaType | undefined) ?? null
      ),
    [localVisitData, serverVisitData]
  );
  const serverVisitMergedRef = useRef<string | null>(null);
  // This screen renders its own success/error messaging, including the blackout prompt.
  const { mutateAsync: createShift, isPending: isCreatePending } =
    useCreateShift({ showToast: false });
  const { mutateAsync: updateVisit, isPending: isUpdatePending } =
    useUpdateVisit({ showToast: false });
  const isShiftSubmitting =
    isEndShiftProcessing || isCreatePending || isUpdatePending || isShiftSaving;
  const shiftSubmittingMessage = isEndShiftProcessing
    ? t('newShift.messages.submittingShift')
    : t('newShift.messages.savingShift');

  useEffect(() => {
    onSubmittingChange?.(isShiftSubmitting || isShiftStartLocationLoading);
  }, [isShiftSubmitting, isShiftStartLocationLoading, onSubmittingChange]);

  useEffect(() => {
    setClockOutInProgress(
      isClockOutPrechecking || showClockOutConfirmModal || isEndShiftProcessing
    );
  }, [
    isClockOutPrechecking,
    showClockOutConfirmModal,
    isEndShiftProcessing,
    setClockOutInProgress
  ]);

  useEffect(
    () => () => {
      setClockOutInProgress(false);
    },
    [setClockOutInProgress]
  );

  const { mutateAsync: validateAiSubmit } = useValidateAiSubmit();
  const { mutateAsync: blurBlankDetect } = useBlurBlankDetect();
  const { data: systemSettingsRaw } = useGetOrganizationSettings();
  const systemSettings = systemSettingsRaw as OrganizationData | undefined;

  const dspViewFlexOrder = useMemo(() => {
    if (!isCurrentShiftPage && !isTimeEntryDocumentation) return null;
    return buildDspViewFlexOrder(
      resolveDspViewBlockOrder(systemSettings?.dspViewBlockOrder ?? null)
    );
  }, [
    isCurrentShiftPage,
    isTimeEntryDocumentation,
    systemSettings?.dspViewBlockOrder
  ]);

  const submittedAtForLock =
    (visitData as NewShiftSchemaType | undefined)?.submittedAt ??
    (visitData as NewShiftSchemaType | undefined)?.endedAt;

  const isShiftLocked =
    isEditMode &&
    visitData?.status === SHIFT_STATUS.COMPLETED &&
    isCompletedShiftLocked(submittedAtForLock, systemSettings);

  const lockExpiresAt = getCompletedShiftLockExpiresAt(
    submittedAtForLock,
    systemSettings
  );

  const methods = useForm<NewShiftFormSchemaType>({
    mode: 'onChange',
    shouldFocusError: true,
    defaultValues,
    resolver: yupResolver(newShiftSchema) as Resolver<NewShiftFormSchemaType>
  });

  type ShiftState = (typeof shiftStates)[keyof typeof shiftStates];
  const getShiftStateByStatus = () => {
    if (!isEditMode) return shiftStates.FRESH;
    if (!visitData) return shiftStates.FRESH;
    if (!visitData.status) return shiftStates.ENDED;

    switch (visitData?.status) {
      case SHIFT_STATUS.DRAFT:
        if (!visitData?.startedAt) return shiftStates.FRESH;
        if (!visitData?.endedAt) return shiftStates.RUNNING;
        return shiftStates.ENDED;
      case SHIFT_STATUS.COMPLETED:
        return shiftStates.ENDED;
      case SHIFT_STATUS.CANCELLED:
        return shiftStates.ENDED;
      case SHIFT_STATUS.RUNNING:
        return shiftStates.RUNNING;
      case SHIFT_STATUS.PENDING_CLOCKIN:
        if (visitData?.startedAt && !visitData?.endedAt) {
          return shiftStates.RUNNING;
        }
        return shiftStates.FRESH;
      case SHIFT_STATUS.SCHEDULED:
        return shiftStates.FRESH;
      default:
        return shiftStates.FRESH;
    }
  };
  const [shiftState, setShiftState] = useState<ShiftState>(
    getShiftStateByStatus()
  );
  /** Start/end maps: admins; DSP create/ongoing modal + Current Shift — not completed edit modal. */
  const showShiftLocationMaps = useMemo(() => {
    const mapsEnabledForContext =
      canViewGps || isModalPresentation || isOngoingRoute;
    const hideForDspCompletedEdit =
      !canViewGps &&
      isModalPresentation &&
      isEditMode &&
      visitData?.status === SHIFT_STATUS.COMPLETED;
    return mapsEnabledForContext && !hideForDspCompletedEdit;
  }, [
    canViewGps,
    isModalPresentation,
    isOngoingRoute,
    isEditMode,
    visitData?.status
  ]);
  const showOngoingShiftWorkspace =
    isTimeEntryDocumentation ||
    (isCurrentShiftPage && shiftState === shiftStates.RUNNING);
  const [timeEntryLunchRows, setTimeEntryLunchRows] = useState<
    TimeEntryPauseIntervalRow[]
  >([createEmptyPauseIntervalRow()]);
  const [timeEntryBreakRows, setTimeEntryBreakRows] = useState<
    TimeEntryPauseIntervalRow[]
  >([createEmptyPauseIntervalRow()]);
  const handoffSourceVisitId = (
    visitData as { handoffSourceVisitId?: string | null } | undefined
  )?.handoffSourceVisitId;
  const handoffAcknowledgedAt = (
    visitData as { handoffAcknowledgedAt?: string | null } | undefined
  )?.handoffAcknowledgedAt;

  const shiftHandoff = useShiftHandoff({
    visitId: visitId || undefined,
    handoffSourceVisitId,
    handoffAcknowledgedAt,
    shiftRunning: shiftState === shiftStates.RUNNING
  });

  const peerDocumentation = usePeerDocumentation(visitId ?? null);

  const previousSessionReview = usePreviousSessionReview({
    visitId,
    shiftRunning: shiftState === shiftStates.RUNNING,
    handoffBlocksPrompt:
      shiftHandoff.isOpen && shiftHandoff.mode === 'acknowledge'
  });

  const {
    handleSubmit,
    formState: { errors },
    register,
    setValue,
    getValues,
    watch,
    setError,
    clearErrors,
    trigger
  } = methods;

  const ensureScheduleFieldsFromVisit = useCallback(() => {
    if (!visitData || shiftState === shiftStates.FRESH) return;
    const record = visitData as NewShiftSchemaType;
    if (record.scheduledStartAt && !getValues('scheduledStartAt')) {
      setValue('scheduledStartAt', String(record.scheduledStartAt), {
        shouldValidate: false
      });
      clearErrors('scheduledStartAt');
    }
    if (record.scheduledEndAt && !getValues('scheduledEndAt')) {
      setValue('scheduledEndAt', String(record.scheduledEndAt), {
        shouldValidate: false
      });
      clearErrors('scheduledEndAt');
    }
  }, [visitData, shiftState, getValues, setValue, clearErrors]);

  const shiftLogsRef = useRef<ShiftLogType[]>([]);
  const shiftStateSyncedRef = useRef<string | null>(null);
  const shiftLogsSyncedRef = useRef<string | null>(null);
  const formHydratedSourceRef = useRef<string | null>(null);
  const handledClockOutRequestRef = useRef<string | null>(null);
  const clockOutPrecheckRef = useRef<(() => Promise<void>) | null>(null);
  const clockOutPrecheckFrameRef = useRef<number | null>(null);
  const isSubmittingRef = useRef(false);
  /** Set when the server refuses a clock-in, so the optimistic RUNNING state can be undone. */
  const clockInRejectedRef = useRef(false);
  /**
   * Stable idempotency key for create / offline clock-in. Minted once per new
   * shift so a timeout-after-commit retry does not create a duplicate visit.
   */
  const clientVisitIdRef = useRef<string | null>(null);
  const isLocationFetchingRef = useRef(false);
  const scheduleDraftHydratedRef = useRef(false);

  const [schedStartDate, setSchedStartDate] = useState<Date | null>(null);
  const [schedStartTime, setSchedStartTime] = useState<string>('');
  const [schedEndDate, setSchedEndDate] = useState<Date | null>(null);
  const [schedEndTime, setSchedEndTime] = useState<string>('');
  const [, setForceScheduleValidationDisplay] = useState(false);
  const [activeLunchStartedAt, setActiveLunchStartedAt] = useState<
    string | null
  >(null);
  const [activeBreakStartedAt, setActiveBreakStartedAt] = useState<
    string | null
  >(null);
  const [lunchCompleted, setLunchCompleted] = useState(false);
  const [completedLunchSeconds, setCompletedLunchSeconds] = useState(0);
  const [completedBreakSeconds, setCompletedBreakSeconds] = useState(0);
  const [activeAdminStartedAt, setActiveAdminStartedAt] = useState<
    string | null
  >(null);
  const [completedAdminSeconds, setCompletedAdminSeconds] = useState(0);
  const [breakActionLoading, setBreakActionLoading] = useState<
    'lunch' | 'break' | 'admin' | null
  >(null);
  const [pendingBreakAction, setPendingBreakAction] = useState<
    'lunch' | 'break' | null
  >(null);
  const [isRiskPlanModalOpen, setIsRiskPlanModalOpen] = useState(false);
  const [isReportIncidentOpen, setIsReportIncidentOpen] = useState(false);
  const [isReportEmergencyOpen, setIsReportEmergencyOpen] = useState(false);
  const [isNewBehaviorPresentedOpen, setIsNewBehaviorPresentedOpen] =
    useState(false);
  const [reportIncidentShowSuccess, setReportIncidentShowSuccess] =
    useState(false);

  const [carePlanReviewMode, setCarePlanReviewMode] = useState<
    null | 'choice' | 'summary' | 'full'
  >(null);
  const [showCarePlanValidationError, setShowCarePlanValidationError] =
    useState(false);
  const [riskPlanReviewMode, setRiskPlanReviewMode] = useState<
    null | 'choice' | 'summary' | 'full'
  >(null);
  const [isGeneratingAiSummary, setIsGeneratingAiSummary] = useState(false);
  const [pendingAiSummaryMode, setPendingAiSummaryMode] =
    useState<ShiftNoteGenerateMode | null>(null);
  const [aiSummaryUsed, setAiSummaryUsed] = useState(false);
  const aiSummaryControls = getAiSummaryControlState(
    String(watch('notes') ?? ''),
    aiSummaryUsed,
    isGeneratingAiSummary,
    pendingAiSummaryMode
  );
  const shiftNotesFieldRef = useRef<VoiceTextFieldHandle>(null);
  const [isSavingShiftNotes, setIsSavingShiftNotes] = useState(false);
  const handleShiftNotesChange = useCallback(
    (value: string) => {
      setValue('notes', value, {
        shouldValidate: true,
        shouldDirty: true
      });
    },
    [setValue]
  );
  const shiftNotesValue = String(watch('notes') ?? '');
  const canPersistShiftNotes =
    shiftState === shiftStates.RUNNING &&
    Boolean(visitId || params.id) &&
    !isShiftLocked;
  const persistShiftNotes = useCallback(async () => {
    const id =
      visitId || (params.id && isValidVisitUuid(params.id) ? params.id : null);
    if (!id || !canPersistShiftNotes) return;

    const notes = String(getValues('notes') ?? '')
      .trim()
      .slice(0, 500);
    if (!notes) return;

    setIsSavingShiftNotes(true);
    try {
      if (navigator.onLine && isValidVisitUuid(id)) {
        await updateVisit({ id, data: { notes } });
      }

      const savedLocally = await updateFormOffline({
        id,
        notes
      } as NewShiftSchemaType);

      if (!savedLocally) {
        throw new Error('Failed to update local shift notes');
      }

      queryClient.setQueryData<NewShiftSchemaType | null>(
        ['get-local-visit', id],
        (prev) => {
          const base =
            normalizeCachedVisit(prev) ?? ({ id } as NewShiftSchemaType);
          return { ...base, id, notes };
        }
      );
      await queryClient.invalidateQueries({ queryKey: ['local-visits'] });

      showToast(
        navigator.onLine
          ? t('newShift.shiftNotes.saved')
          : t('newShift.shiftNotes.savedOffline'),
        navigator.onLine ? 'SUCCESS' : 'SAVED_ON_DEVICE'
      );
    } catch {
      showToast(t('newShift.shiftNotes.saveFailed'), 'ERROR');
    } finally {
      setIsSavingShiftNotes(false);
    }
  }, [
    canPersistShiftNotes,
    getValues,
    params.id,
    queryClient,
    t,
    updateVisit,
    visitId
  ]);
  const shiftNotesAddButton = canPersistShiftNotes ? (
    <button
      type="button"
      title={t('newShift.shiftNotes.addNoteTooltip')}
      aria-label={
        isSavingShiftNotes
          ? t('newShift.shiftNotes.adding')
          : t('newShift.shiftNotes.addNoteAria')
      }
      disabled={
        isShiftLocked ||
        isSavingShiftNotes ||
        isShiftSubmitting ||
        !shiftNotesValue.trim()
      }
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => void persistShiftNotes()}
      className={clsx(
        'inline-flex size-8 shrink-0 items-center justify-center rounded-lg border font-medium transition-colors sm:size-9',
        isShiftLocked ||
          isSavingShiftNotes ||
          isShiftSubmitting ||
          !shiftNotesValue.trim()
          ? 'cursor-not-allowed border-border bg-card text-muted-foreground opacity-60'
          : 'cursor-pointer border-primary bg-primarybtn text-white hover:opacity-90'
      )}
    >
      <Icon name="plus" className="icon-wrapper h-4 w-4 text-current" />
    </button>
  ) : undefined;
  const handleShiftNotesKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>) => {
      if (!canPersistShiftNotes) return;
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        void persistShiftNotes();
      }
    },
    [canPersistShiftNotes, persistShiftNotes]
  );
  const selectedClientId =
    watch('clientId') ||
    String((visitData as { clientId?: string } | undefined)?.clientId ?? '');
  const { data: dspCarePlanSubmissionsResponse } =
    useDspClientCarePlanSubmissions(
      selectedClientId,
      Boolean(selectedClientId)
    );
  const dspCarePlanSubmissions = Array.isArray(dspCarePlanSubmissionsResponse)
    ? dspCarePlanSubmissionsResponse
    : ((
        dspCarePlanSubmissionsResponse as
          | { data?: FormSubmissionDTO[] }
          | undefined
      )?.data ?? []);
  const { data: selectedClientData } = useGetClientById(
    selectedClientId,
    Boolean(selectedClientId)
  );
  const allowTwoToOneCare = useMemo(() => {
    const c =
      (
        selectedClientData as
          | { data?: { allowTwoToOneCare?: boolean } }
          | undefined
      )?.data ??
      (selectedClientData as { allowTwoToOneCare?: boolean } | undefined);
    return c?.allowTwoToOneCare === true;
  }, [selectedClientData]);
  const { data: extStatusData } = useGetExternalTwoToOneStatus(
    visitId ?? '',
    isCurrentShiftPage && allowTwoToOneCare && Boolean(visitId)
  );
  const extIntervals = (extStatusData as ExternalTwoToOneStatus | undefined)
    ?.intervals;
  const [cachedClientRecord, setCachedClientRecord] = useState<Record<
    string,
    unknown
  > | null>(null);

  useEffect(() => {
    if (!selectedClientId) {
      setCachedClientRecord(null);
      return;
    }
    if (selectedClientData) {
      setCachedClientRecord(null);
      return;
    }
    void secureDB.get('patients', selectedClientId).then((row) => {
      setCachedClientRecord(
        (row as Record<string, unknown> | undefined) ?? null
      );
    });
  }, [selectedClientId, selectedClientData]);

  const selectedClientPayload = useMemo(() => {
    if (
      selectedClientData &&
      typeof selectedClientData === 'object' &&
      'data' in selectedClientData &&
      (selectedClientData as { data?: unknown }).data &&
      typeof (selectedClientData as { data?: unknown }).data === 'object'
    ) {
      return (selectedClientData as { data: Record<string, unknown> }).data;
    }
    return (selectedClientData as Record<string, unknown> | undefined) ?? null;
  }, [selectedClientData]);

  const clientCarePlanItems = useMemo(() => {
    const clientSource =
      selectedClientPayload ?? cachedClientRecord ?? undefined;
    return normalizeClientCarePlanLabels(
      readCarePlanLabelsFromClient(clientSource)
    );
  }, [selectedClientPayload, cachedClientRecord]);

  const { data: carePlanCategoryLookup } = useGetSystemConfigLookup(
    SYSTEM_CONFIG_CATEGORY.CARE_PLAN_CATEGORY
  );
  const carePlanCategorySettingsByKey = useMemo(
    () => buildCategorySettingsMap(carePlanCategoryLookup),
    [carePlanCategoryLookup]
  );

  const mileageAllowed = useMemo(() => {
    const clientSource =
      (selectedClientData as { mileageAllowed?: boolean } | undefined) ??
      (cachedClientRecord as { mileageAllowed?: boolean } | null) ??
      undefined;
    return Boolean(clientSource?.mileageAllowed);
  }, [selectedClientData, cachedClientRecord]);

  const { data: clientMilesBalance } = useGetClientAvailableMilesBalance(
    selectedClientId,
    undefined,
    mileageAllowed && Boolean(selectedClientId)
  );

  const medicationSupportRequired = useMemo(() => {
    const clientSource =
      (selectedClientData as
        | { medicationSupportRequired?: boolean }
        | undefined) ??
      (cachedClientRecord as {
        medicationSupportRequired?: boolean;
      } | null) ??
      undefined;
    return Boolean(clientSource?.medicationSupportRequired);
  }, [selectedClientData, cachedClientRecord]);

  const carePlanDocumentLinkMap = useMemo(
    () => buildCarePlanDocumentLinkMap(clientCarePlanItems),
    [clientCarePlanItems]
  );

  const reportIncidentClientName = useMemo(() => {
    const clientSource =
      (selectedClientData as
        | { firstName?: string; lastName?: string }
        | undefined) ??
      (cachedClientRecord as {
        firstName?: string;
        lastName?: string;
      } | null) ??
      undefined;
    return (
      [clientSource?.firstName, clientSource?.lastName]
        .filter(Boolean)
        .join(' ')
        .trim() || t('newShift.sections.reportIncidentClientFallback')
    );
  }, [selectedClientData, cachedClientRecord, t]);

  const { data: shiftBehaviorReportsData } = useShiftBehaviorReports(
    visitId || '',
    Boolean(
      visitId &&
      isValidVisitUuid(visitId) &&
      isCurrentShiftPage &&
      shiftState === shiftStates.RUNNING
    )
  );
  const shiftBehaviorReports = Array.isArray(shiftBehaviorReportsData)
    ? shiftBehaviorReportsData
    : [];

  const shiftStartedAt = watch('startedAt') || visitData?.startedAt || null;

  useEffect(() => {
    clockOutTimeChangeRequestRef.current = clockOutTimeChangeRequest;
  }, [clockOutTimeChangeRequest]);

  const resetClockOutTimeChangeRequest = useCallback(() => {
    const emptyState: ClockOutTimeChangeRequestState = {
      enabled: false,
      requestedEndedAt: null,
      timeChangeReason: ''
    };
    setClockOutTimeChangeRequest(emptyState);
    clockOutTimeChangeRequestRef.current = emptyState;
  }, []);
  const shiftCarePlan = useMemo(
    () => getCarePlanForShiftDisplay(dspCarePlanSubmissions, shiftStartedAt),
    [dspCarePlanSubmissions, shiftStartedAt]
  );

  const latestCarePlanVersion =
    dspCarePlanSubmissions[0]?.templateVersion?.version != null
      ? String(dspCarePlanSubmissions[0].templateVersion.version)
      : null;

  const {
    items: shiftCarePlanItems,
    allItems: allShiftCarePlanItems,
    createSnapshotAtClockIn,
    handleItemChange,
    hasIncompleteItems,
    filterVisibleItems: filterVisibleCarePlanItemsForShift,
    actionableCount,
    hasConfiguredActionableLabels,
    isCarePlanSnapshotReady,
    resolvedCarePlanItemCount,
    sectionSummaryState,
    getSectionSummaryState,
    handleSectionSummaryChange
  } = useShiftCarePlan({
    visitId: visitId || undefined,
    clientId: selectedClientId || undefined,
    carePlanLabels: clientCarePlanItems,
    sourceCarePlanVersion: latestCarePlanVersion,
    userId: authUser?.id,
    shiftStarted: shiftState !== shiftStates.FRESH
  });

  /**
   * Items re-read from IndexedDB, enriched with isRequired and with items
   * hidden by "If checked, show" linkage removed, so hidden linked items do
   * not block submit and are not auto-skipped.
   */
  const enrichVisibleItems = (
    rows: ShiftCarePlanItemDTO[],
    _visibleItems: ShiftCarePlanItemDTO[]
  ) =>
    filterVisibleCarePlanItemsForShift(
      enrichItemsWithRequired(rows, allShiftCarePlanItems)
    );

  useEffect(() => {
    if (showCarePlanValidationError && !hasIncompleteItems) {
      setShowCarePlanValidationError(false);
    }
  }, [hasIncompleteItems, showCarePlanValidationError]);

  useEffect(() => {
    if (!isTimeEntryMode || !visitId || !selectedClientId) return;
    if (allShiftCarePlanItems.length > 0) return;
    void createSnapshotAtClockIn(String(visitId));
  }, [
    isTimeEntryMode,
    visitId,
    selectedClientId,
    allShiftCarePlanItems.length,
    createSnapshotAtClockIn
  ]);

  useEffect(() => {
    formHydratedSourceRef.current = null;
    shiftStateSyncedRef.current = null;
    shiftLogsSyncedRef.current = null;
    autofillCheckCompletedRef.current = null;
    autofillCheckInFlightRef.current = null;
    autofillCheckFailureCountRef.current = 0;
    setAiSummaryUsed(false);
  }, [visitId]);

  useEffect(() => {
    if (!visitId || shiftState !== shiftStates.RUNNING || isShiftLocked) return;
    if (!previousSessionReview.isFetched) return;
    if (previousSessionReview.hasPrior) {
      autofillCheckCompletedRef.current = visitId;
      return;
    }
    if (autofillCheckCompletedRef.current === visitId) return;
    if (autofillCheckInFlightRef.current === visitId) return;
    if (isAutofillDismissedForVisit(visitId)) {
      autofillCheckCompletedRef.current = visitId;
      return;
    }
    if (!navigator.onLine) {
      autofillCheckCompletedRef.current = visitId;
      return;
    }
    if (!isCarePlanSnapshotReady) return;

    const values = getValues();
    const pendingAutofill = isAutofillPendingCheck(visitId);
    if (
      !pendingAutofill &&
      !isFormEligibleForAutofill(values, shiftCarePlanItems)
    ) {
      autofillCheckCompletedRef.current = visitId;
      return;
    }

    if (
      hasConfiguredActionableLabels &&
      shiftCarePlanItems.length === 0 &&
      resolvedCarePlanItemCount !== 0
    ) {
      return;
    }

    autofillCheckInFlightRef.current = visitId;
    let cancelled = false;

    void (async () => {
      try {
        const result = await fetchShiftAutofillCandidate(visitId);
        if (cancelled) return;

        autofillCheckCompletedRef.current = visitId;
        autofillCheckInFlightRef.current = null;
        clearAutofillPendingCheck(visitId);

        if (result?.eligible && result.visitPrefill) {
          setAutofillCandidate(result);
          setShowAutofillConfirm(true);
        } else if (result?.reason) {
          console.info('Shift autofill not offered:', result.reason);
        }
      } catch (error) {
        if (cancelled) return;
        autofillCheckInFlightRef.current = null;
        autofillCheckFailureCountRef.current += 1;
        console.error('Shift autofill candidate check failed', error);
        // Transient failures used to kill the offer for the whole shift. Allow a
        // few retries as the effect's deps change, then stop.
        if (autofillCheckFailureCountRef.current >= 3) {
          autofillCheckCompletedRef.current = visitId;
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    visitId,
    shiftState,
    isShiftLocked,
    previousSessionReview.isFetched,
    previousSessionReview.hasPrior,
    isCarePlanSnapshotReady,
    hasConfiguredActionableLabels,
    resolvedCarePlanItemCount,
    shiftCarePlanItems,
    getValues
  ]);

  const handleDeclineAutofill = useCallback(() => {
    if (visitId) {
      dismissAutofillForVisit(visitId);
      clearAutofillPendingCheck(visitId);
      autofillCheckCompletedRef.current = visitId;
    }
    setShowAutofillConfirm(false);
    setAutofillCandidate(null);
  }, [visitId]);

  const handleConfirmAutofill = useCallback(async () => {
    if (!autofillCandidate) {
      setShowAutofillConfirm(false);
      return;
    }

    setIsApplyingAutofill(true);
    try {
      if (!visitId) {
        throw new Error('Missing visit id for autofill');
      }

      const payload = await fetchShiftAutofillCandidate(visitId, {
        rephraseNotes: true
      });
      if (!payload?.eligible || !payload.visitPrefill) {
        throw new Error('Autofill payload unavailable');
      }

      const setAutofillValue = setValue as unknown as Parameters<
        typeof applyShiftAutofill
      >[0]['setValue'];

      const { notesRephrased, notesRephraseFailed } = await applyShiftAutofill({
        candidate: payload,
        setValue: setAutofillValue,
        handleItemChange,
        typeOptions,
        carePlanItems: shiftCarePlanItems
      });
      if (visitId) {
        dismissAutofillForVisit(visitId);
        clearAutofillPendingCheck(visitId);
        autofillCheckCompletedRef.current = visitId;
      }
      setShowAutofillConfirm(false);
      setAutofillCandidate(null);
      if (notesRephrased) {
        showToast(t('newShift.messages.autofillNotesGenerated'), 'SUCCESS');
      } else if (
        Boolean(autofillCandidate.visitPrefill?.notes?.trim()) &&
        (notesRephraseFailed || payload.notesRephraseFailed)
      ) {
        showToast(t('newShift.messages.autofillRephraseFailed'), 'ERROR');
      }
    } catch (error) {
      console.error('Failed to apply shift autofill', error);
      showToast(t('newShift.messages.autofillFailed'), 'ERROR');
    } finally {
      setIsApplyingAutofill(false);
    }
  }, [
    autofillCandidate,
    setValue,
    handleItemChange,
    shiftCarePlanItems,
    visitId,
    t
  ]);

  const handlePreviousSessionAutoFill = useCallback(async () => {
    try {
      const setAutofillValue = setValue as unknown as Parameters<
        typeof applyShiftAutofill
      >[0]['setValue'];

      const result = await previousSessionReview.onAutoFill({
        setValue: setAutofillValue,
        handleItemChange,
        typeOptions,
        carePlanItems: shiftCarePlanItems
      });
      if (result) {
        showToast(
          t('newShift.previousSessionReview.autofillSuccess', {
            defaultValue: t('newShift.messages.autofillSuccess')
          }),
          'SUCCESS'
        );
      }
    } catch (error) {
      console.error('Failed to apply previous session autofill', error);
      showToast(t('newShift.messages.autofillFailed'), 'ERROR');
    }
  }, [
    handleItemChange,
    previousSessionReview,
    setValue,
    shiftCarePlanItems,
    t,
    typeOptions
  ]);

  const authorName = authUser
    ? `${authUser.firstName ?? ''} ${authUser.lastName ?? ''}`.trim() ||
      t('newShift.messages.authorYou')
    : t('newShift.messages.authorYou');

  const defaultAttestationName =
    `${authUser?.firstName ?? ''} ${authUser?.lastName ?? ''}`.trim();

  // Autofills the acknowledgement name for brand-new shifts (no server visit
  // to hydrate from, so the reset() effect below never runs for this field).
  const attestationNameAutofilledRef = useRef(false);
  useEffect(() => {
    if (attestationNameAutofilledRef.current || !defaultAttestationName) return;
    if (getValues('attestationName')) {
      attestationNameAutofilledRef.current = true;
      return;
    }
    setValue('attestationName', defaultAttestationName, {
      shouldDirty: false
    });
    attestationNameAutofilledRef.current = true;
  }, [defaultAttestationName, getValues, setValue]);

  const { notepadEntries, addNotepadEntry, updateNotepadEntry } =
    useShiftEvidence({
      shiftId: visitId || undefined,
      clientId: selectedClientId || undefined,
      userId: authUser?.id,
      authorName,
      disabled: isShiftLocked
    });

  const {
    entries: medicalProfessionalVisits,
    addVisit: addMedicalProfessionalVisit
  } = useShiftMedicalProfessionalVisits({
    shiftId: visitId || undefined,
    userId: authUser?.id,
    disabled: isShiftLocked || isShiftSubmitting
  });

  const prepareShiftForNoteGeneration = useCallback(async (): Promise<
    string | null
  > => {
    const resolvedVisitId =
      visitId || (params.id && isValidVisitUuid(params.id) ? params.id : null);

    if (!resolvedVisitId) {
      showToast(t('newShift.messages.aiAssistStartShiftFirst'), 'ERROR');
      return null;
    }

    if (!navigator.onLine) {
      showToast(t('newShift.messages.aiAssistRequiresInternet'), 'ERROR');
      return null;
    }

    const hasCarePlanEvidence = (shiftCarePlanItems ?? []).some((item) => {
      const status = String(item.status ?? '').toUpperCase();
      return (
        Boolean(String(item.comment ?? '').trim()) ||
        status === 'COMPLETED' ||
        status === 'SKIPPED'
      );
    });

    const hasMedicalVisitEvidence = medicalProfessionalVisits.length > 0;

    if (
      !hasNotepadEvidence(notepadEntries) &&
      !hasCarePlanEvidence &&
      !hasMedicalVisitEvidence
    ) {
      showToast(
        t('newShift.messages.aiSummaryEvidenceRequired', {
          defaultValue:
            'Add notepad entries, care supports items, or medical professional visits before generating a shift note.'
        }),
        'ERROR'
      );
      return null;
    }

    try {
      const evidenceSynced = await syncPendingShiftEvidenceData();
      if (!evidenceSynced) {
        showToast(t('newShift.messages.aiAssistNotepadSaveFailed'), 'ERROR');
        return null;
      }
      const medicalVisitsSynced =
        await syncPendingShiftMedicalProfessionalVisitData();
      if (!medicalVisitsSynced) {
        showToast(
          t('newShift.medicalProfessionalVisits.syncFailed', {
            defaultValue:
              'Could not sync medical professional visits. Check your connection and try again.'
          }),
          'ERROR'
        );
        return null;
      }
      return resolvedVisitId;
    } catch {
      showToast(t('newShift.messages.aiAssistShiftSaveFailed'), 'ERROR');
      return null;
    }
  }, [
    visitId,
    params.id,
    notepadEntries,
    shiftCarePlanItems,
    medicalProfessionalVisits,
    t
  ]);

  const carePlanAiAssist = useShiftCarePlanAiAssist({
    visitId: visitId || undefined,
    items: shiftCarePlanItems,
    onItemChange: handleItemChange
  });

  /** Snapshot at call time — do not drive React state from a 1s clock. */
  const secondsSince = (timestamp: string | null) => {
    if (!timestamp) return 0;
    return Math.max(
      0,
      Math.floor((Date.now() - new Date(timestamp).getTime()) / 1000)
    );
  };

  const activeLunchSeconds = secondsSince(activeLunchStartedAt);
  const activeBreakSeconds = secondsSince(activeBreakStartedAt);
  const activeAdminSeconds = secondsSince(activeAdminStartedAt);
  const totalLunchSeconds = completedLunchSeconds + activeLunchSeconds;
  const totalBreakSeconds = completedBreakSeconds + activeBreakSeconds;
  const totalAdminSeconds = completedAdminSeconds + activeAdminSeconds;
  const isAdminOnlyShift = Boolean(
    (visitData as NewShiftSchemaType | undefined)?.isAdminOnly
  );
  const shiftHasAdminTime = visitHasAdminTime({
    isAdminOnly: isAdminOnlyShift,
    logs: shiftLogsRef.current as Parameters<
      typeof visitHasAdminTime
    >[0]['logs']
  });
  // Open-interval durations refresh inside ShiftPauseIntervalsStrip's own tick.
  const pauseIntervals = useMemo(() => {
    const nowMs = Date.now();
    const base = derivePauseIntervals(
      shiftLogsRef.current as Parameters<typeof derivePauseIntervals>[0],
      nowMs
    );
    if (!extIntervals?.length) return base;
    const ext: PauseInterval[] = extIntervals.map((iv, i) => {
      const startMs = new Date(iv.startedAt).getTime();
      const endMs = iv.endedAt ? new Date(iv.endedAt).getTime() : nowMs;
      return {
        kind: 'external2to1' as const,
        index: i + 1,
        startedAt: iv.startedAt,
        endedAt: iv.endedAt,
        durationSeconds: Math.max(0, Math.floor((endMs - startMs) / 1000))
      };
    });
    return [...base, ...ext].sort(
      (a, b) =>
        new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime()
    );
  }, [
    activeLunchStartedAt,
    activeBreakStartedAt,
    activeAdminStartedAt,
    completedLunchSeconds,
    completedBreakSeconds,
    completedAdminSeconds,
    lunchCompleted,
    shiftState,
    extIntervals
  ]);

  const scheduledStartAt = watch('scheduledStartAt');
  const scheduledEndAt = watch('scheduledEndAt');
  const persistedScheduledStartAt =
    scheduledStartAt ||
    (visitData as NewShiftSchemaType | undefined)?.scheduledStartAt ||
    '';
  const persistedScheduledEndAt =
    scheduledEndAt ||
    (visitData as NewShiftSchemaType | undefined)?.scheduledEndAt ||
    '';
  const startedAt = watch('startedAt');
  const endedAt = watch('endedAt');

  const workedSeconds =
    startedAt && shiftState !== shiftStates.FRESH
      ? getWorkedSecondsNow({
          startedAt,
          endedAt,
          completedLunchSeconds,
          activeLunchStartedAt
        })
      : 0;

  const validateAvailableMiles = useCallback(
    (context: 'submit' = 'submit') => {
      if (!mileageAllowed || clientMilesBalance == null) return true;
      const enteredMiles = Number(getValues('mileageAmount') ?? 0);
      if (!Number.isFinite(enteredMiles) || enteredMiles <= 0) return true;

      const remainingMiles = clientMilesBalance.availableMiles;
      if (!Number.isFinite(remainingMiles) || enteredMiles <= remainingMiles) {
        return true;
      }

      showToast(
        t('newShift.messages.availableMilesExceeded', {
          action: context === 'submit' ? 'submit this shift' : 'continue',
          enteredMiles: enteredMiles.toFixed(1),
          availableMiles: remainingMiles.toFixed(1)
        }),
        'ERROR'
      );
      return false;
    },
    [clientMilesBalance, getValues, mileageAllowed, showToast, t]
  );

  const selectedClientAvailableHours = useMemo(() => {
    const payload =
      selectedClientData &&
      typeof selectedClientData === 'object' &&
      'data' in selectedClientData &&
      (selectedClientData as { data?: unknown }).data &&
      typeof (selectedClientData as { data?: unknown }).data === 'object'
        ? ((selectedClientData as { data?: unknown }).data as Record<
            string,
            unknown
          >)
        : (selectedClientData as Record<string, unknown> | undefined);
    const rawValue = payload?.availableHours;
    if (rawValue === null || rawValue === undefined) return null;
    const parsed = Number(rawValue);
    return Number.isFinite(parsed) ? parsed : null;
  }, [selectedClientData]);

  const combinedScheduledStartIso = useMemo(
    () => combineScheduleDateAndTime(schedStartDate, schedStartTime),
    [schedStartDate, schedStartTime]
  );

  const combinedScheduledEndIso = useMemo(
    () => combineScheduleDateAndTime(schedEndDate, schedEndTime),
    [schedEndDate, schedEndTime]
  );

  const validateAvailableHours = useCallback(
    (context: 'start' | 'submit' = 'submit') => {
      const scheduleStart =
        combinedScheduledStartIso || persistedScheduledStartAt;
      const scheduleEnd = combinedScheduledEndIso || persistedScheduledEndAt;
      if (selectedClientAvailableHours === null) return true;
      if (!scheduleStart || !scheduleEnd) return true;

      const startedMs = new Date(scheduleStart).getTime();
      if (Number.isNaN(startedMs)) return true;
      const effectiveEndMs = new Date(scheduleEnd).getTime();
      if (Number.isNaN(effectiveEndMs) || effectiveEndMs <= startedMs)
        return true;

      const grossSeconds = Math.floor((effectiveEndMs - startedMs) / 1000);
      if (isAdminOnlyShift) return true;

      const billableSeconds = Math.max(
        0,
        grossSeconds - totalLunchSeconds - totalBreakSeconds - totalAdminSeconds
      );
      const billableHours = Math.round((billableSeconds / 3600) * 100) / 100;

      if (billableHours <= selectedClientAvailableHours) return true;

      const actionLabel =
        context === 'start'
          ? t('newShift.validation.actionStartShift')
          : t('newShift.validation.actionSubmitShift');
      showToast(
        t('newShift.messages.availableHoursExceeded', {
          action: actionLabel,
          billableHours: billableHours.toFixed(2),
          availableHours: selectedClientAvailableHours.toFixed(2)
        }),
        'ERROR'
      );
      return false;
    },
    [
      selectedClientAvailableHours,
      scheduledStartAt,
      scheduledEndAt,
      persistedScheduledStartAt,
      persistedScheduledEndAt,
      combinedScheduledStartIso,
      combinedScheduledEndIso,
      totalLunchSeconds,
      totalBreakSeconds,
      totalAdminSeconds,
      isAdminOnlyShift,
      t
    ]
  );

  useEffect(() => {
    if (!combinedScheduledStartIso && shiftState !== shiftStates.FRESH) return;
    setValue('scheduledStartAt', combinedScheduledStartIso, {
      shouldValidate: false
    });
    if (combinedScheduledStartIso) {
      clearErrors('scheduledStartAt');
    }
  }, [combinedScheduledStartIso, shiftState, setValue, clearErrors]);

  useEffect(() => {
    if (!combinedScheduledEndIso && shiftState !== shiftStates.FRESH) return;
    setValue('scheduledEndAt', combinedScheduledEndIso, {
      shouldValidate: false
    });
    if (combinedScheduledEndIso) {
      clearErrors('scheduledEndAt');
    }
  }, [combinedScheduledEndIso, shiftState, setValue, clearErrors]);

  useEffect(() => {
    if (isEditMode) {
      scheduleDraftHydratedRef.current = true;
      return;
    }
    const draft = readScheduleDraft();
    if (draft) {
      applyScheduleDraft({
        draft,
        setSchedStartDate,
        setSchedStartTime,
        setSchedEndDate,
        setSchedEndTime,
        setScheduledStartAt: (iso) =>
          setValue('scheduledStartAt', iso, { shouldValidate: false }),
        setScheduledEndAt: (iso) =>
          setValue('scheduledEndAt', iso, { shouldValidate: false })
      });
    }
    scheduleDraftHydratedRef.current = true;
  }, [isEditMode, setValue]);

  useEffect(() => {
    if (isEditMode || !scheduleDraftHydratedRef.current) return;
    writeScheduleDraft(
      buildScheduleDraft({
        schedStartDate,
        schedStartTime,
        schedEndDate,
        schedEndTime
      })
    );
  }, [isEditMode, schedStartDate, schedStartTime, schedEndDate, schedEndTime]);

  useEffect(() => {
    if (isEditMode) return;

    let isRefreshing = false;
    const onBeforeUnload = () => {
      isRefreshing = true;
    };
    window.addEventListener('beforeunload', onBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      setTimeout(() => {
        if (!isRefreshing) clearScheduleDraft();
      }, 0);
    };
  }, [isEditMode]);

  const leaveShiftPage = useCallback(() => {
    if (isShiftSubmitting) return;
    clearScheduleDraft();
    if (isModalPresentation) {
      onClose?.();
      return;
    }
    Navigate(previousRoute);
  }, [
    Navigate,
    isModalPresentation,
    isShiftSubmitting,
    onClose,
    previousRoute
  ]);

  const effectiveScheduledStartMs = useMemo(() => {
    if (combinedScheduledStartIso) {
      const ms = new Date(combinedScheduledStartIso).getTime();
      if (!Number.isNaN(ms)) return ms;
    }
    if (persistedScheduledStartAt) {
      const ms = new Date(persistedScheduledStartAt).getTime();
      if (!Number.isNaN(ms)) return ms;
    }
    return null;
  }, [combinedScheduledStartIso, persistedScheduledStartAt]);

  const shouldForceNextDayEndDate = useMemo(() => {
    if (!schedStartDate || effectiveScheduledStartMs == null) return false;
    return !hasAnyValidEndTimeSlotForDate({
      startDate: schedStartDate,
      endDate: schedStartDate,
      startMs: effectiveScheduledStartMs,
      minOffsetMs: SCHEDULE_END_MIN_OFFSET_MS,
      intervalMinutes: SCHEDULE_TIME_INTERVAL
    });
  }, [schedStartDate, effectiveScheduledStartMs]);

  useEffect(() => {
    if (!shouldForceNextDayEndDate || !schedStartDate) return;
    const forcedEndDate = new Date(
      schedStartDate.getFullYear(),
      schedStartDate.getMonth(),
      schedStartDate.getDate() + 1
    );

    if (schedEndDate) {
      const selectedDay = new Date(
        schedEndDate.getFullYear(),
        schedEndDate.getMonth(),
        schedEndDate.getDate()
      ).getTime();
      const minAllowedDay = new Date(
        forcedEndDate.getFullYear(),
        forcedEndDate.getMonth(),
        forcedEndDate.getDate()
      ).getTime();

      if (selectedDay >= minAllowedDay) return;
    }

    setSchedEndDate(forcedEndDate);
    setSchedEndTime('');
    setValue('scheduledEndAt', '', { shouldValidate: false });
  }, [
    shouldForceNextDayEndDate,
    schedStartDate,
    schedEndDate,
    setValue,
    setSchedEndDate,
    setSchedEndTime
  ]);

  useEffect(() => {
    if (
      effectiveScheduledStartMs == null ||
      !schedStartDate ||
      !schedEndDate ||
      !schedEndTime
    ) {
      return;
    }

    const combinedEnd = combineScheduleDateAndTime(schedEndDate, schedEndTime);
    if (!combinedEnd) return;

    const endMs = new Date(combinedEnd).getTime();
    const minEndMs = effectiveScheduledStartMs + SCHEDULE_END_MIN_OFFSET_MS;

    if (Number.isNaN(endMs) || endMs >= minEndMs) {
      return;
    }

    if (
      !hasAnyValidEndTimeSlotForDate({
        startDate: schedStartDate,
        endDate: schedEndDate,
        startMs: effectiveScheduledStartMs,
        minOffsetMs: SCHEDULE_END_MIN_OFFSET_MS,
        intervalMinutes: SCHEDULE_TIME_INTERVAL
      })
    ) {
      setSchedEndDate(null);
      setSchedEndTime('');
    } else {
      setSchedEndTime('');
    }
    setValue('scheduledEndAt', '', { shouldValidate: false });
  }, [
    effectiveScheduledStartMs,
    schedStartDate,
    schedEndDate,
    schedEndTime,
    setValue
  ]);

  const filterPastTime =
    (date: Date | null) =>
    (time: Date): boolean => {
      if (!date) return true;
      return isScheduleTimeOnOrAfterNow(date, time);
    };

  const hasAnyStartTimeSlotForDate = useCallback(
    (date: Date | null): boolean => {
      if (!date) return false;
      const allowTime = filterPastTime(date);
      const dayStart = new Date(date);
      dayStart.setHours(0, 0, 0, 0);

      for (
        let minutes = 0;
        minutes < 24 * 60;
        minutes += SCHEDULE_TIME_INTERVAL
      ) {
        const candidate = new Date(dayStart);
        candidate.setMinutes(minutes, 0, 0);
        if (allowTime(candidate)) return true;
      }
      return false;
    },
    [filterPastTime]
  );

  useEffect(() => {
    if (shiftState !== shiftStates.FRESH) return;
    if (!schedStartDate) return;
    if (hasAnyStartTimeSlotForDate(schedStartDate)) return;

    const nextDay = new Date(schedStartDate);
    nextDay.setDate(nextDay.getDate() + 1);
    nextDay.setHours(0, 0, 0, 0);

    setSchedStartDate(nextDay);
    setSchedStartTime('');
    setValue('scheduledStartAt', '', { shouldValidate: false });
    showToast(t('newShift.messages.noStartTimeSlotsMovedNextDay'), 'ERROR');
  }, [shiftState, schedStartDate, hasAnyStartTimeSlotForDate, setValue, t]);

  const focusValidationError = (
    firstErrorKey: string,
    toastMessage?: string
  ) => {
    focusValidationField(firstErrorKey);

    if (toastMessage) {
      showToast(toastMessage, 'ERROR');
    }
  };

  const validateBeforeShiftStart = useCallback(async (): Promise<boolean> => {
    if (!getValues('clientId')) {
      setError('clientId', {
        message: t('newShift.validation.selectClientBeforeStart')
      });
      focusValidationError(
        'clientId',
        t('newShift.validation.selectClientBeforeStart')
      );
      return false;
    }

    const selectedClientId = String(getValues('clientId'));
    const currentVisitKey = String(visitId ?? params.id ?? '');
    const clockInError = getDspClockInError(
      localVisitsForGate,
      allowOneToTwoCare,
      selectedClientId,
      currentVisitKey
    );
    if (clockInError) {
      showToast(clockInError, 'ERROR');
      return false;
    }

    // Blackout gate: verify online when possible; enforce last-known result offline.
    if (navigator.onLine) {
      try {
        const check = await checkBlackout.mutateAsync({
          clientId: selectedClientId
        });
        blackoutCacheRef.current[selectedClientId] = {
          inBlackout: Boolean(check?.inBlackout),
          blackoutId: check?.blackoutId,
          reason: check?.reason,
          hasApprovedException: Boolean(check?.hasApprovedException)
        };
        if (
          check?.inBlackout &&
          !check.hasApprovedException &&
          check.blackoutId
        ) {
          setBlackoutPrompt({
            blackoutId: check.blackoutId,
            reason: check.reason ?? 'Blackout',
            clientId: selectedClientId
          });
          setBlackoutExplanation('');
          return false;
        }
      } catch {
        // Server still enforces on save; do not block start on check failure.
      }
    } else {
      const cached = blackoutCacheRef.current[selectedClientId];
      if (cached?.inBlackout && !cached.hasApprovedException) {
        showToast(
          `You are in a blackout for "${cached.reason ?? 'Blackout'}". Connect to request an exception, or wait until the blackout ends.`,
          'ERROR'
        );
        return false;
      }
    }

    // Clock-in create/ongoing path: scheduled window is hidden and not required.
    // Only client selection gates Start Time.
    if (isOngoingRoute) {
      setValue('draft', false);
      return true;
    }

    setForceScheduleValidationDisplay(true);
    setValue('draft', false);

    if (combinedScheduledStartIso) {
      setValue('scheduledStartAt', combinedScheduledStartIso);
    }
    if (combinedScheduledEndIso) {
      setValue('scheduledEndAt', combinedScheduledEndIso);
    }

    const isValid = await trigger(SHIFT_START_VALIDATION_FIELDS);
    const missingScheduleField = !combinedScheduledStartIso
      ? 'scheduledStartAt'
      : !combinedScheduledEndIso
        ? 'scheduledEndAt'
        : null;

    if (!isValid || missingScheduleField) {
      const latestErrors = methods.formState.errors;
      const firstErrorKey =
        SHIFT_START_VALIDATION_FIELDS.find((f) => latestErrors[f]) ??
        missingScheduleField;
      if (firstErrorKey) {
        const errObj = latestErrors[firstErrorKey];
        const msg =
          typeof errObj?.message === 'string'
            ? errObj.message
            : firstErrorKey === 'scheduledStartAt'
              ? schedStartDate && !schedStartTime
                ? t('newShift.validation.selectScheduledStartTime')
                : t('newShift.validation.scheduledStartRequired')
              : firstErrorKey === 'scheduledEndAt'
                ? schedEndDate && !schedEndTime
                  ? t('newShift.validation.selectScheduledEndTime')
                  : t('newShift.validation.scheduledEndRequired')
                : t('newShift.validation.completeRequiredBeforeStart');
        focusValidationError(firstErrorKey, msg);
      }
      return false;
    }

    // Billable/available-hours limits must never block clock-in (only clock-out/submit).
    return true;
  }, [
    getValues,
    setError,
    setValue,
    trigger,
    isOngoingRoute,
    combinedScheduledStartIso,
    combinedScheduledEndIso,
    localVisitsForGate,
    allowOneToTwoCare,
    visitId,
    params.id,
    t,
    methods.formState.errors,
    schedStartDate,
    schedStartTime,
    schedEndDate,
    schedEndTime,
    focusValidationError,
    checkBlackout
  ]);

  const visitCoreFingerprint = useMemo(() => {
    if (!visitData || !visitId) return null;
    const v = visitData as NewShiftSchemaType & Record<string, unknown>;
    return `${visitId}_${v.startedAt || ''}_${v.endedAt || ''}_${v.status || ''}`;
  }, [visitId, visitData]);

  const visitLogsFingerprint = useMemo(() => {
    if (!visitData || !visitId) return null;
    const v = visitData as Record<string, unknown>;
    return shiftLogsSignature(visitId, v.shiftLogHistory, v.shiftLogs);
  }, [visitId, visitData]);

  /** True while the skeleton renders, so no form anchors exist to scroll to. */
  const isShiftFormLoading =
    isEditMode &&
    (isVisitFetching ||
      (shouldFetchServerVisit && isServerVisitFetching) ||
      !visitData ||
      shiftStateSyncedRef.current !== visitCoreFingerprint);

  const toggleShift = async (): Promise<{
    nextState: ShiftState | null;
    gpsPromise: Promise<void> | null;
  }> => {
    if (!watch('clientId')) {
      setError('clientId', {
        message: t('newShift.validation.selectClientBeforeStart')
      });
      const el =
        document.getElementById('clientId') ||
        document.getElementsByName('clientId')[0];
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return { nextState: null, gpsPromise: null };
    }
    const currentTime = moment().toISOString();
    let nextState: ShiftState | null = shiftState;
    let gpsPromise: Promise<void> | null = null;

    if (shiftState === shiftStates.RUNNING) {
      setValue('endedAt', currentTime, {
        shouldValidate: true,
        shouldDirty: true
      });
      setShiftState(shiftStates.ENDED);
      nextState = shiftStates.ENDED;
      gpsPromise = logAndGetMetaData(SHIFT_LOG_STATE.END)
        .then(() => {})
        .catch(() => {});
    } else if (shiftState === shiftStates.FRESH) {
      // Location gate: clock-in must never create a visit without a confirmed
      // position. Denied/unavailable location -> block here, no state change,
      // no submission below.
      let position;
      try {
        position = await getCurrentPositionOrThrow();
      } catch (err) {
        showToast(t(locationGateMessageKey(err)), 'ERROR');
        return { nextState: null, gpsPromise: null };
      }

      setCoordinates(position);
      setValue('latitude', position.latitude, { shouldDirty: true });
      setValue('longitude', position.longitude, { shouldDirty: true });
      setValue('gpsAccuracy', position.accuracy, { shouldDirty: true });

      setValue('endedAt', '', { shouldValidate: false, shouldDirty: true });
      setValue('submittedAt', '', { shouldValidate: false, shouldDirty: true });
      setValue('startedAt', currentTime, {
        shouldValidate: true,
        shouldDirty: true
      });
      setShiftState(shiftStates.RUNNING);
      nextState = shiftStates.RUNNING;
      gpsPromise = logAndGetMetaData(SHIFT_LOG_STATE.START)
        .then(() => {})
        .catch(() => {});
    }
    return { nextState, gpsPromise };
  };

  const selectedClientName =
    patientOptions?.find((opt) => opt.value === watch('clientId'))?.label ?? '';

  useEffect(() => {
    if (shiftState === shiftStates.RUNNING) {
      setShiftNotificationContext({
        visitId: visitData?.id ? String(visitData.id) : undefined,
        clientName: selectedClientName,
        startedAt: startedAt || undefined,
        clockOutReminderAlreadySent: Boolean(
          (visitData as NewShiftSchemaType | undefined)?.clockOutReminderSentAt
        )
      });
      return;
    }

    clearShiftNotificationContext();
  }, [
    shiftState,
    selectedClientName,
    startedAt,
    visitData?.id,
    visitData?.clockOutReminderSentAt
  ]);

  const { liveLocation, distance } = useGpsShiftTracking(
    shiftState === shiftStates.RUNNING,
    coordinates?.latitude || 0,
    coordinates?.longitude || 0,
    visitData?.id ? String(visitData.id) : undefined
  );

  const getLocation = (): Promise<GeolocationPosition> => {
    return new Promise((resolve, reject) => {
      let bestPosition: GeolocationPosition | null = null;
      const watchRef: { id?: number } = {};
      let isResolved = false;

      const finish = () => {
        if (isResolved) return;
        isResolved = true;
        if (watchRef.id !== undefined) {
          navigator.geolocation.clearWatch(watchRef.id);
        }
        if (bestPosition) {
          resolve(bestPosition);
        } else {
          // If no position acquired, try a low-accuracy fallback
          console.warn(
            'High accuracy watch failed, trying low accuracy fallback...'
          );
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: false,
            timeout: 3000,
            maximumAge: 0
          });
        }
      };

      // Allow up to 5 seconds to collect the best possible accuracy reading
      const timeoutId = setTimeout(() => {
        finish();
      }, 5000);

      watchRef.id = navigator.geolocation.watchPosition(
        (position) => {
          // Track the reading with the lowest (best) accuracy value
          if (
            !bestPosition ||
            position.coords.accuracy < bestPosition.coords.accuracy
          ) {
            bestPosition = position;
          }
          // If we hit an optimal accuracy (< 20 meters), complete early
          if (position.coords.accuracy <= 20) {
            clearTimeout(timeoutId);
            finish();
          }
        },
        (error) => {
          console.warn('Location watch error:', error.message);
          // We don't reject right away, we let it wait for retries until timeout
        },
        {
          enableHighAccuracy: true,
          timeout: 5000,
          maximumAge: 0
        }
      );
    });
  };

  const logAndGetMetaData = async (
    status: (typeof SHIFT_LOG_STATE)[keyof typeof SHIFT_LOG_STATE]
  ) => {
    let isOnline = null;
    try {
      isOnline = navigator.onLine
        ? await thirdPartyRepository.getIpAddress()
        : null;
    } catch (err: unknown) {
      console.error(
        'IP Address error:',
        err instanceof Error ? err.message : err
      );
    }
    const ipAddress = (isOnline?.data as { ip?: string } | undefined)?.ip || '';

    let latitude = 0;
    let longitude = 0;
    let accuracy = 0;
    let hasValidCoords = false;

    const applyCachedCoords = () => {
      const lat = getValues('latitude');
      const lng = getValues('longitude');
      const acc = getValues('gpsAccuracy');
      const latNum = lat != null ? Number(lat) : NaN;
      const lngNum = lng != null ? Number(lng) : NaN;
      if (hasValidShiftGeo(latNum, lngNum)) {
        latitude = latNum;
        longitude = lngNum;
        accuracy = acc != null && !Number.isNaN(Number(acc)) ? Number(acc) : 0;
        hasValidCoords = true;
      } else if (
        coordinates &&
        hasValidShiftGeo(coordinates.latitude, coordinates.longitude)
      ) {
        latitude = coordinates.latitude;
        longitude = coordinates.longitude;
        accuracy = coordinates.accuracy;
        hasValidCoords = true;
      }
    };

    // Geolocation works offline when device location is enabled — always try GPS first.
    try {
      const position: GeolocationPosition = await getLocation();
      if (
        hasValidShiftGeo(position.coords.latitude, position.coords.longitude)
      ) {
        latitude = position.coords.latitude;
        longitude = position.coords.longitude;
        accuracy = position.coords.accuracy;
        hasValidCoords = true;
      } else {
        applyCachedCoords();
      }
    } catch {
      applyCachedCoords();
    }

    const logData = {
      latitude,
      longitude,
      accuracy,
      ipAddress,
      timestamp: moment().toISOString(),
      status
    };
    shiftLogsRef.current.push(logData);

    // Clock-out GPS belongs on the END log (and endCoords UI) only.
    // Never overwrite visit/form latitude·longitude — those are clock-in.
    if (status === SHIFT_LOG_STATE.END) {
      if (hasValidCoords) {
        setEndCoords({ latitude, longitude, accuracy });
      }
      return logData;
    }

    if (hasValidCoords) {
      setCoordinates({ latitude, longitude, accuracy });
      setValue('latitude', latitude);
      setValue('longitude', longitude);
      setValue('gpsAccuracy', accuracy);

      const currentVisitId = params.id || visitId;
      if (currentVisitId && navigator.onLine) {
        const gpsForm = new FormData();
        gpsForm.append('latitude', String(latitude));
        gpsForm.append('longitude', String(longitude));
        gpsForm.append('gpsAccuracy', String(accuracy));
        visitRepository.update(currentVisitId, gpsForm).catch((error) => {
          console.warn('[GPS] visit location update failed', error);
        });
      }
    }

    return logData;
  };

  const handleLocation = async (
    state: (typeof SHIFT_LOG_STATE)[keyof typeof SHIFT_LOG_STATE]
  ) => {
    if (isLocationFetchingRef.current) return;
    isLocationFetchingRef.current = true;
    try {
      await logAndGetMetaData(state);
    } finally {
      isLocationFetchingRef.current = false;
    }
  };

  const appendBreakEvent = (
    status: (typeof SHIFT_LOG_STATE)[keyof typeof SHIFT_LOG_STATE]
  ) => {
    const timestamp = moment().toISOString();
    shiftLogsRef.current.push({
      latitude: 0,
      longitude: 0,
      accuracy: 0,
      ipAddress: '',
      timestamp,
      status
    });
    return timestamp;
  };

  const hydrateBreakStateFromLogs = (logs: ShiftLogType[]) => {
    let cLunchSec = 0;
    let cBreakSec = 0;
    let cAdminSec = 0;
    let openLunchAt: string | null = null;
    let openBreakAt: string | null = null;
    let openAdminAt: string | null = null;
    let lunchDone = false;

    for (const log of logs) {
      switch (log.status) {
        case SHIFT_LOG_STATE.LUNCH_START:
          openLunchAt = log.timestamp;
          break;
        case SHIFT_LOG_STATE.LUNCH_END:
          if (openLunchAt) {
            cLunchSec += Math.max(
              0,
              Math.floor(
                (new Date(log.timestamp).getTime() -
                  new Date(openLunchAt).getTime()) /
                  1000
              )
            );
            openLunchAt = null;
            lunchDone = true;
          }
          break;
        case SHIFT_LOG_STATE.BREAK_START:
          openBreakAt = log.timestamp;
          break;
        case SHIFT_LOG_STATE.BREAK_END:
          if (openBreakAt) {
            cBreakSec += Math.max(
              0,
              Math.floor(
                (new Date(log.timestamp).getTime() -
                  new Date(openBreakAt).getTime()) /
                  1000
              )
            );
            openBreakAt = null;
          }
          break;
        case SHIFT_LOG_STATE.ADMIN_START:
          openAdminAt = log.timestamp;
          break;
        case SHIFT_LOG_STATE.ADMIN_END:
          if (openAdminAt) {
            cAdminSec += Math.max(
              0,
              Math.floor(
                (new Date(log.timestamp).getTime() -
                  new Date(openAdminAt).getTime()) /
                  1000
              )
            );
            openAdminAt = null;
          }
          break;
      }
    }

    setCompletedLunchSeconds(cLunchSec);
    setCompletedBreakSeconds(cBreakSec);
    setCompletedAdminSeconds(cAdminSec);
    setActiveLunchStartedAt(openLunchAt);
    setActiveBreakStartedAt(openBreakAt);
    setActiveAdminStartedAt(openAdminAt);
    setLunchCompleted(lunchDone);
  };

  const handleAdminToggle = async () => {
    if (shiftState !== shiftStates.RUNNING) return;
    if (breakActionLoading || isAdminOnlyShift) return;
    if (activeLunchStartedAt || activeBreakStartedAt) {
      showToast(
        t('headerBar.endPauseBeforeAdmin', {
          defaultValue: 'End lunch or break before switching Admin time.'
        }),
        'ERROR'
      );
      return;
    }
    setBreakActionLoading('admin');
    try {
      if (activeAdminStartedAt) {
        appendBreakEvent(SHIFT_LOG_STATE.ADMIN_END);
        setCompletedAdminSeconds(
          (prev) => prev + secondsSince(activeAdminStartedAt)
        );
        setActiveAdminStartedAt(null);
      } else {
        const startedAt = appendBreakEvent(SHIFT_LOG_STATE.ADMIN_START);
        setActiveAdminStartedAt(startedAt);
      }
      await persistShiftLogs();
    } finally {
      setBreakActionLoading(null);
    }
  };

  const handleLunchToggle = async () => {
    if (shiftState !== shiftStates.RUNNING) return;
    if (breakActionLoading) return;
    if (activeLunchStartedAt) {
      setBreakActionLoading('lunch');
      try {
        appendBreakEvent(SHIFT_LOG_STATE.LUNCH_END);
        setCompletedLunchSeconds(
          (prev) => prev + secondsSince(activeLunchStartedAt)
        );
        setActiveLunchStartedAt(null);
        setLunchCompleted(true);
        await persistShiftLogs();
      } finally {
        setBreakActionLoading(null);
      }
      return;
    }
    if (!activeLunchStartedAt && activeBreakStartedAt) {
      showToast(t('newShift.messages.endBreakBeforeLunch'), 'ERROR');
      return;
    }
    setPendingBreakAction('lunch');
  };

  const handleBreakToggle = async () => {
    if (shiftState !== shiftStates.RUNNING) return;
    if (breakActionLoading) return;
    if (activeBreakStartedAt) {
      setBreakActionLoading('break');
      try {
        appendBreakEvent(SHIFT_LOG_STATE.BREAK_END);
        setCompletedBreakSeconds(
          (prev) => prev + secondsSince(activeBreakStartedAt)
        );
        setActiveBreakStartedAt(null);
        await persistShiftLogs();
      } finally {
        setBreakActionLoading(null);
      }
      return;
    }
    if (!activeBreakStartedAt && activeLunchStartedAt) {
      showToast(t('newShift.messages.endLunchBeforeBreak'), 'ERROR');
      return;
    }
    setPendingBreakAction('break');
  };

  const handleConfirmBreakAction = async () => {
    if (!pendingBreakAction) return;
    const action = pendingBreakAction;
    setBreakActionLoading(action);
    try {
      if (action === 'lunch') {
        const startedAt = appendBreakEvent(SHIFT_LOG_STATE.LUNCH_START);
        setActiveLunchStartedAt(startedAt);
      } else {
        const startedAt = appendBreakEvent(SHIFT_LOG_STATE.BREAK_START);
        setActiveBreakStartedAt(startedAt);
      }
      await persistShiftLogs();
      setPendingBreakAction(null);
    } finally {
      setBreakActionLoading(null);
    }
  };

  const persistShiftLogs = useCallback(async (): Promise<void> => {
    const id = visitId || params.id;
    if (!id) return;
    const serialized = JSON.stringify(shiftLogsRef.current);
    writeSessionShiftLogs(id, serialized);
    try {
      await updateFormOffline({
        id,
        shiftLogs: serialized
      } as unknown as NewShiftSchemaType);
      queryClient.setQueryData<NewShiftSchemaType | null>(
        ['get-local-visit', id],
        (prev) => {
          const base =
            normalizeCachedVisit(prev) ?? ({ id } as NewShiftSchemaType);
          return {
            ...base,
            id,
            shiftLogs: serialized
          };
        }
      );
    } catch (e) {
      console.error('Failed to persist shiftLogs:', e);
    }
  }, [visitId, params.id, queryClient]);

  const hasActivePause = Boolean(activeLunchStartedAt || activeBreakStartedAt);

  useEffect(() => {
    const fetchAddress = async () => {
      if (isOngoingRoute && !isEditMode) return;
      if (coordinates) {
        const existingAddress = getValues('address');
        if (existingAddress) return;
        const { latitude, longitude } = coordinates;
        const address = await getReverseGeoLocation(latitude, longitude);
        setValue('address', address);
      }
    };
    fetchAddress();
  }, [coordinates, isEditMode, isOngoingRoute]);

  useEffect(() => {
    if (
      !isEditMode ||
      !visitId ||
      !navigator.onLine ||
      !serverVisitData ||
      isServerVisitFetching
    ) {
      return;
    }

    const merged = mergeServerVisitIntoLocal(
      localVisitData,
      serverVisitData as NewShiftSchemaType
    );
    if (!merged) return;

    const mergeFingerprint = `${visitId}_${merged.startedAt || ''}_${merged.status || ''}_${merged.endedAt || ''}_${merged.scheduledStartAt || ''}_${merged.scheduledEndAt || ''}`;
    if (serverVisitMergedRef.current === mergeFingerprint) return;

    const authorityChanged = serverAuthorityFieldsDiffer(
      localVisitData,
      merged
    );

    if (!authorityChanged && localVisitData?.synced === 1) {
      serverVisitMergedRef.current = mergeFingerprint;
      return;
    }

    serverVisitMergedRef.current = mergeFingerprint;
    void (async () => {
      const payload: NewShiftSchemaType = {
        ...(localVisitData ?? ({} as NewShiftSchemaType)),
        ...merged,
        synced: localVisitData?.synced === 0 ? 0 : 1
      };
      await updateFormOffline(payload);
      queryClient.setQueryData<NewShiftSchemaType | null>(
        ['get-local-visit', visitId],
        payload
      );
      queryClient.invalidateQueries({ queryKey: ['local-visits'] });
      formHydratedSourceRef.current = null;
      shiftStateSyncedRef.current = null;
    })();
  }, [
    isEditMode,
    visitId,
    serverVisitData,
    isServerVisitFetching,
    localVisitData,
    queryClient
  ]);

  useEffect(() => {
    if (!isEditMode || !visitData || !visitId || isVisitFetching) return;
    if (shiftStateSyncedRef.current === visitCoreFingerprint) return;

    setShiftState(
      isTimeEntryMode ? shiftStates.RUNNING : getShiftStateByStatus()
    );
    shiftStateSyncedRef.current = visitCoreFingerprint;
  }, [
    isEditMode,
    isTimeEntryMode,
    visitData,
    visitCoreFingerprint,
    visitId,
    isVisitFetching
  ]);

  useEffect(() => {
    ensureScheduleFieldsFromVisit();
  }, [ensureScheduleFieldsFromVisit, visitCoreFingerprint]);

  useEffect(() => {
    if (!isEditMode || !visitData || !visitId || isVisitFetching) return;
    if (shiftLogsSyncedRef.current === visitLogsFingerprint) return;

    shiftLogsSyncedRef.current = visitLogsFingerprint;
    const visitRecord = visitData as Record<string, unknown>;
    const restoredLogs = restoreShiftLogsForVisit(
      visitId,
      visitRecord.shiftLogHistory,
      visitRecord.shiftLogs
    );
    shiftLogsRef.current = restoredLogs;
    hydrateBreakStateFromLogs(restoredLogs);

    const startLog = restoredLogs.find(
      (log) => log.status === SHIFT_LOG_STATE.START
    );
    const endLog = [...restoredLogs]
      .reverse()
      .find(
        (log) =>
          log.status === SHIFT_LOG_STATE.END ||
          log.status === SHIFT_LOG_STATE.SUBMITTED
      );
    if (startLog?.latitude && startLog?.longitude) {
      setCoordinates({
        latitude: startLog.latitude,
        longitude: startLog.longitude,
        accuracy: startLog.accuracy || 0
      });
    }
    if (endLog?.latitude && endLog?.longitude) {
      setEndCoords({
        latitude: endLog.latitude,
        longitude: endLog.longitude,
        accuracy: endLog.accuracy || 0
      });
    }
  }, [isEditMode, visitData, visitLogsFingerprint, visitId, isVisitFetching]);

  useEffect(() => {
    if (!isEditMode || !visitData || !visitId || isVisitFetching) return;

    const formSourceKey = `${visitId}_${location.key}`;
    if (
      isSubmittingRef.current ||
      formHydratedSourceRef.current === formSourceKey
    ) {
      return;
    }

    formHydratedSourceRef.current = formSourceKey;

    const {
      startedAt,
      endedAt,
      serviceType,
      notes,
      clientId,
      image,
      address,
      submittedAt,
      draft,
      attestation,
      attestationName,
      clientPresent,
      clientPresentNote,
      followUp,
      followUpNote,
      medicationReviewed,
      medicationReviewedNote,
      medicationSupportProvided,
      safetyCheck,
      safetyCheckNote,
      latitude,
      longitude,
      gpsAccuracy,
      filePaths,
      signature,
      adminTimeReason
    } = visitData as NewShiftSchemaType & Record<string, unknown>;
    const rawScheduled = (visitData as Record<string, unknown>)
      .scheduledStartAt as string | undefined;
    const rawScheduledEnd = (visitData as Record<string, unknown>)
      .scheduledEndAt as string | undefined;

    const normalizedVisitFilePaths = toRelativeFilePathsArray(
      filePaths as string[] | string | null | undefined
    );
    const prepareImage = (
      Array.isArray(image) ? (image as ImageItem[]) : []
    ).map((item: ImageItem) => ({
      key: item.key,
      isNew: Boolean(item.isNew),
      file: item.file
    }));

    const pendingLocalImages = prepareImage
      .filter((item) => {
        const key = toRelativeFilePath(String(item.key || ''));
        return (
          item.isNew ||
          !key ||
          !normalizedVisitFilePaths.some((p) => filePathsEqual(p, key))
        );
      })
      .map((item) => ({ ...item, isNew: true }));

    // Process image data if it comes from DB as serialized object
    // let processedImage = image;
    // if (imageObjects && Array.isArray(imageObjects)) {
    //   processedImage = imageObjects.map((obj: any) => obj.image);
    // } else if (image && Array.isArray(image)) {
    //   processedImage = image.map((img: any) => {
    //     if (img instanceof File || img instanceof Blob) return img;
    //     if (img.data) { // Check for serialized data structure
    //       try {
    //         const uint8 = new Uint8Array(img.data);
    //         return new File([uint8], 'restored-image.jpg', { type: img.type || 'image/jpeg' });
    //       } catch (e) {
    //         console.error("Failed to restore image from blob data", e);
    //         return null;
    //       }
    //     }
    //     return img;
    //   }).filter(Boolean); // Remove any failed conversions
    // }

    const selectedServiceType =
      typeOptions.find((option) => option.value === serviceType) ||
      (serviceType ? { label: serviceType, value: serviceType } : undefined);
    const toBool = (v: unknown): boolean => v === true || v === 'true';

    methods.reset({
      startedAt,
      endedAt,
      serviceType: selectedServiceType,
      notes,
      clientId,
      // Server images live in filePaths; keep unsynced local captures in image.
      image:
        normalizedVisitFilePaths.length > 0 ? pendingLocalImages : prepareImage,
      address,
      submittedAt,
      draft,
      attestation: toBool(attestation),
      attestationName: attestationName || defaultAttestationName,
      clientPresent: toBool(clientPresent),
      clientPresentNote: clientPresentNote || '',
      followUp: toBool(followUp),
      followUpNote: followUpNote || '',
      medicationReviewed: toBool(medicationReviewed),
      medicationReviewedNote: medicationReviewedNote || '',
      medicationSupportProvided: toBool(medicationSupportProvided),
      safetyCheck: toBool(safetyCheck),
      safetyCheckNote: safetyCheckNote || '',
      latitude,
      longitude,
      gpsAccuracy,
      filePaths: normalizedVisitFilePaths,
      filePathsToDelete: [],
      scheduledStartAt: rawScheduled || '',
      scheduledEndAt: rawScheduledEnd || '',
      signature,
      hasAdminTime: Boolean(
        (visitData as NewShiftSchemaType).isAdminOnly || adminTimeReason
      ),
      adminTimeReason: adminTimeReason || ''
    });
    if (rawScheduled || rawScheduledEnd) {
      hydrateScheduleFromIso({
        scheduledStartAt: rawScheduled,
        scheduledEndAt: rawScheduledEnd,
        setSchedStartDate,
        setSchedStartTime,
        setSchedEndDate,
        setSchedEndTime
      });
    }
    if (latitude && longitude) {
      const accuracy = Number(gpsAccuracy) || 0;
      const coord = { latitude, longitude, accuracy };
      setCoordinates(coord);
      if (endedAt) {
        setEndCoords(coord);
      }
    } else if (startedAt) {
      handleLocation(SHIFT_LOG_STATE.DRAFT);
    }
  }, [
    isEditMode,
    visitData,
    visitId,
    isVisitFetching,
    methods,
    location.key,
    defaultAttestationName
  ]);

  useEffect(() => {
    return () => {
      void persistShiftLogs();
    };
  }, [persistShiftLogs]);

  useEffect(() => {
    if (visitId && visitData?.status === SHIFT_STATUS.PENDING_CLOCKIN) {
      if (isModalPresentation) {
        onSaved?.({
          id: visitId,
          status: SHIFT_STATUS.PENDING_CLOCKIN
        });
        onClose?.();
        return;
      }
      Navigate(
        ROUTES.QUEUED_SHIFT.navigatePath?.(visitId) ??
          `/dsp/queued-shift/${visitId}`,
        { replace: true }
      );
    }
  }, [
    visitData?.status,
    visitId,
    Navigate,
    isModalPresentation,
    onClose,
    onSaved
  ]);

  useEffect(() => {
    if (
      isShiftStartLocationLoading &&
      visitData?.status === SHIFT_STATUS.RUNNING
    ) {
      setIsShiftStartLocationLoading(false);
    }
  }, [isShiftStartLocationLoading, visitData?.status]);

  useEffect(() => {
    if (!preselectedClientId) return;
    setValue('clientId', preselectedClientId);
    if (isOngoingRoute && !isEditMode) return;
    const selectedPatient = patientOptions.find(
      (opt) => opt.value === preselectedClientId
    );
    if (
      selectedPatient?.address &&
      !getValues('address') &&
      !initialAddressProp
    ) {
      setValue('address', selectedPatient.address, { shouldValidate: true });
    }
  }, [
    preselectedClientId,
    setValue,
    patientOptions,
    getValues,
    initialAddressProp,
    isEditMode,
    isOngoingRoute
  ]);

  useEffect(() => {
    if (!initialAddressProp) return;
    setValue('address', initialAddressProp, { shouldValidate: true });
    if (
      typeof initialLatitudeProp === 'number' &&
      typeof initialLongitudeProp === 'number'
    ) {
      setCoordinates({
        latitude: initialLatitudeProp,
        longitude: initialLongitudeProp,
        accuracy: initialGpsAccuracyProp ?? 0
      });
      setValue('latitude', initialLatitudeProp);
      setValue('longitude', initialLongitudeProp);
      if (typeof initialGpsAccuracyProp === 'number') {
        setValue('gpsAccuracy', initialGpsAccuracyProp);
      }
    }
  }, [
    initialAddressProp,
    initialLatitudeProp,
    initialLongitudeProp,
    initialGpsAccuracyProp,
    setValue
  ]);

  useEffect(() => {
    if (!isTimeEntryMode || !visitId) return;
    setShiftState(shiftStates.RUNNING);
    setValue('draft', false, { shouldDirty: false });
  }, [isTimeEntryMode, visitId, setValue]);

  const saveForm = async (
    formData: FormData,
    imageMeta?: { filePaths: string[] }
  ): Promise<
    | {
        id?: string;
        status?: string;
        filePaths?: string[];
        savedOffline?: boolean;
        /** Server refused the clock-in; the caller must abort instead of navigating away. */
        blocked?: boolean;
      }
    | undefined
  > => {
    try {
      const dataObj = await formDataToDBObject<NewShiftSchemaType>(formData);
      const formStatus = formData.get('status');
      const effectiveStatus =
        typeof formStatus === 'string' ? formStatus : undefined;
      let synced = 0;
      let imgMetadata: {
        fileName: string;
        originalName: string;
        serverPath: string;
      }[] = [];
      let id: string | null = null;
      let responseStatus: string | undefined;
      let queuePosition: number | undefined;
      let activatedAt: string | undefined;
      let responseData: Record<string, unknown> | undefined;
      // Idempotency key for create / offline clock-in (CRIT-3 / MED-BUG-15).
      const existingClientVisitId =
        (typeof dataObj.clientVisitId === 'string' &&
          dataObj.clientVisitId.trim()) ||
        (typeof (visitData as NewShiftSchemaType | undefined)?.clientVisitId ===
          'string' &&
          (visitData as NewShiftSchemaType).clientVisitId) ||
        clientVisitIdRef.current;
      if (!existingClientVisitId) {
        clientVisitIdRef.current = crypto.randomUUID();
      } else {
        clientVisitIdRef.current = existingClientVisitId;
      }
      const clientVisitId = clientVisitIdRef.current;
      if (clientVisitId && !formData.has('clientVisitId')) {
        formData.append('clientVisitId', clientVisitId);
      }

      if (navigator.onLine) {
        try {
          let response;
          const serverVisitId =
            visitId && isValidVisitUuid(visitId)
              ? visitId
              : params.id && isValidVisitUuid(params.id)
                ? params.id
                : null;

          if (serverVisitId) {
            const res = await updateVisit({
              id: serverVisitId,
              data: formData
            });
            response = { data: res };
            id = serverVisitId;
          } else {
            response = await createShift(formData);
          }

          responseData = ((
            response?.data as { data?: NewShiftSchemaType } | undefined
          )?.data ?? response?.data) as Record<string, unknown> | undefined;
          imgMetadata =
            (responseData as { imageObjects?: typeof imgMetadata })
              ?.imageObjects || [];

          if (response && response.success !== false) {
            if (responseData?.id) id = String(responseData.id);
            responseStatus = (responseData as { status?: string })?.status;
            queuePosition = (responseData as { queuePosition?: number })
              ?.queuePosition;
            activatedAt = (responseData as { activatedAt?: string })
              ?.activatedAt;
            synced = 1;
          } else {
            const message =
              (response as { message?: string })?.message ||
              'Failed to save shift to server';
            throw new Error(message);
          }
        } catch (err) {
          const isClockInAttempt =
            effectiveStatus === SHIFT_STATUS.RUNNING ||
            String(formData.get('status') ?? '') === SHIFT_STATUS.RUNNING;
          const apiMessage = extractApiErrorMessage(err);
          const blackoutClientId = String(
            dataObj.clientId || selectedClientId || ''
          );
          const blackout = extractBlackoutRejection(err);
          const careChange = extractCareChangeRejection(err);

          // MED-BUG-15: never create a local RUNNING visit when the server
          // returned any HTTP response (403, unknown 400, 5xx, …). Offline
          // RUNNING is only for true no-response failures.
          if (isClockInAttempt && !isClockInOfflineEligibleError(err)) {
            clockInRejectedRef.current = true;
            if (blackout && blackoutClientId) {
              setBlackoutPrompt({
                blackoutId: blackout.blackoutId,
                reason: blackout.reason,
                clientId: blackoutClientId
              });
              setBlackoutExplanation('');
              return { blocked: true };
            }
            if (careChange) {
              notifyCareChangeAckRequired();
              return { blocked: true };
            }
            showToast(
              apiMessage?.trim() ||
                t('newShift.messages.openShiftClockOutFirst'),
              'ERROR'
            );
            return { blocked: true };
          }

          // Never queue rejected clock-outs / overlap / open-shift / immutable
          // snapshot errors as synced:0 — that poisons IndexedDB and blocks
          // download from restoring the real server RUNNING visit.
          if (isPermanentVisitSyncRejection(err)) {
            showToast(
              apiMessage.trim() ||
                t('newShift.messages.openShiftClockOutFirst'),
              'ERROR'
            );
            return { blocked: true };
          }

          console.error(
            'Error saving shift online, falling back to offline',
            err
          );
          synced = 0;
          if (!id && (visitId || params.id)) {
            id = String(visitId || params.id);
          }
        }
      }
      const clientName = patientOptions.find((item) => {
        return item.value === dataObj.clientId;
      })?.label;

      const imageList: ShiftImageRecord[] = Array.isArray(dataObj.image)
        ? dataObj.image
        : [];
      const { clientId, ...restDataObj } = dataObj;

      const resolvedStatus = responseStatus ?? effectiveStatus;

      // Offline (or online-fallback) clock-in: never create a local RUNNING visit
      // when we already know this client is in an unapproved blackout.
      if (synced === 0 && resolvedStatus === SHIFT_STATUS.RUNNING && clientId) {
        const cached = blackoutCacheRef.current[String(clientId)];
        if (cached?.inBlackout && !cached.hasApprovedException) {
          clockInRejectedRef.current = true;
          showToast(
            `You are in a blackout for "${cached.reason ?? 'Blackout'}". Connect to request an exception, or wait until the blackout ends.`,
            'ERROR'
          );
          return { blocked: true };
        }
      }

      const responseFilePaths = toRelativeFilePathsArray(
        (responseData as { filePaths?: string[] | string } | undefined)
          ?.filePaths
      );

      let normalizedFilePaths =
        responseFilePaths.length > 0
          ? responseFilePaths
          : (imageMeta?.filePaths ??
            toRelativeFilePathsArray(
              restDataObj.filePaths as string[] | string | null | undefined
            ));

      if (imgMetadata.length > 0) {
        const uploadedPaths = imgMetadata
          .map((meta) => toRelativeFilePathsArray(meta.serverPath))
          .flat();
        const merged = [...normalizedFilePaths];
        uploadedPaths.forEach((path) => {
          if (!merged.some((p) => filePathsEqual(p, path))) {
            merged.push(path);
          }
        });
        normalizedFilePaths = merged;
      }

      const imageObjects = Promise.all(
        imageList.map(async (img) => {
          const image = imgMetadata.find(
            (imgMeta) => img.name === imgMeta.originalName
          );
          const imageBlob = new Blob([new Uint8Array(img.data ?? [])], {
            type: img.type
          });
          const uploadedPath = image
            ? toRelativeFilePathsArray(image.serverPath)[0]
            : undefined;
          return {
            key: uploadedPath ?? crypto.randomUUID(),
            file: imageBlob,
            isNew: !uploadedPath
          };
        }) || []
      );

      const pendingLocalImages = synced
        ? []
        : (await imageObjects).filter((item) => item.isNew);

      const restWithoutDeletes = { ...restDataObj };
      delete (restWithoutDeletes as { filePathsToDelete?: unknown })
        .filePathsToDelete;

      const localPayload = {
        ...restWithoutDeletes,
        clientId,
        ...(clientVisitId ? { clientVisitId } : {}),
        filePaths: normalizedFilePaths,
        image: pendingLocalImages,
        shiftLogs: JSON.stringify(shiftLogsRef.current),
        ...(id || visitId || params.id
          ? { id: id || visitId || params.id }
          : {}),
        ...(clientName && { clientName }),
        ...(resolvedStatus && { status: resolvedStatus }),
        draft: resolvedStatus === SHIFT_STATUS.DRAFT,
        ...(isTimeEntryMode ? { isManualTimeEntry: true } : {}),
        ...(isAdminOnlyShift || visitData?.isAdminOnly
          ? { isAdminOnly: true }
          : {}),
        ...(queuePosition != null && { queuePosition }),
        ...(activatedAt && { activatedAt }),
        synced,
        // Editing and saving is the resubmit. Drop the rejection so the next
        // sync uploads this shift again instead of skipping it forever.
        ...(isEditMode ? { syncRejection: null } : {})
      };

      const localVisitKey = visitId ?? params.id;
      if (isEditMode && localVisitKey) {
        const updated = await updateFormOffline(
          localPayload as NewShiftSchemaType
        );
        if (!updated) {
          const offlineId = await saveFormOffline(
            localPayload as NewShiftSchemaType
          );
          if (!id && offlineId) id = offlineId.toString();
        } else if (!id) {
          id = String(localVisitKey);
        }
      } else {
        const offlineId = await saveFormOffline(
          localPayload as NewShiftSchemaType
        );
        if (!id && offlineId) id = offlineId.toString();
      }

      const savedOffline = synced === 0;
      const resolvedId = id ?? visitId ?? params.id ?? undefined;

      const cacheId = resolvedId;
      if (cacheId) {
        queryClient.setQueryData<NewShiftSchemaType | null>(
          ['get-local-visit', cacheId],
          localPayload as NewShiftSchemaType
        );
      }

      if (
        synced === 1 &&
        id &&
        localVisitKey &&
        String(localVisitKey) !== String(id) &&
        !isValidVisitUuid(String(localVisitKey))
      ) {
        await remapShiftCarePlanVisitId(String(localVisitKey), String(id));
        await remapShiftEvidenceShiftId(String(localVisitKey), String(id));
        await remapShiftMedicalProfessionalVisitShiftId(
          String(localVisitKey),
          String(id)
        );
        if (navigator.onLine) {
          await syncPendingShiftCarePlanData();
          await syncPendingShiftEvidenceData();
          await syncPendingShiftMedicalProfessionalVisitData();
        }
      }

      return {
        id: resolvedId,
        status: resolvedStatus,
        filePaths: normalizedFilePaths,
        savedOffline
      };
    } catch (err) {
      console.error('Error in saveForm', err);
    }
  };

  const sanitizeImage = (data: NewShiftFormSchemaType) => {
    const { image, ...restData } = data;
    const items = image ? Array.from(image as ImageItem[]) : [];
    const newFiles = items
      .filter((img) => img.isNew)
      .map((img) => img.file || img);
    return {
      ...restData,
      image: newFiles.length ? newFiles : null
    };
  };

  const handleFormSubmit = async (
    data: NewShiftFormSchemaType,
    currentShiftState?: string,
    forceDraft?: boolean,
    redirectToList?: boolean,
    options?: { forceSubmit?: boolean; scheduleOnly?: boolean }
  ): Promise<boolean> => {
    if (isSubmittingRef.current) return false;
    if (isShiftLocked) {
      showToast(t('newShift.messages.shiftLockedCannotEdit'), 'ERROR');
      return false;
    }
    isSubmittingRef.current = true;
    setIsShiftSaving(true);
    try {
      if (navigator.onLine && (!visitId || isValidVisitUuid(visitId))) {
        await syncPendingShiftCarePlanData();
      }
      await persistShiftLogs();
      const activeShiftState = currentShiftState || shiftState;

      const currentFilePaths = toRelativeFilePathsArray(
        getValues('filePaths') as string[] | string | null | undefined
      );
      const currentFilePathsToDelete = toRelativeFilePathsArray(
        getValues('filePathsToDelete') as string[] | string | null | undefined
      );

      const formData = new FormData();
      if (data?.image && data.image.length > 0) {
        const imageItems = Array.isArray(data.image)
          ? data.image
          : Array.from(data.image as FileList);
        imageItems.forEach((item) => {
          const file =
            item && typeof item === 'object' && 'file' in item
              ? (item as ImageItem).file
              : item;
          if (file instanceof Blob) {
            formData.append('image', file);
          }
        });
      }
      // Always send the current keep-list from form state (relative paths for API).
      if (currentFilePaths.length === 0) {
        formData.append('filePaths', '');
      } else {
        currentFilePaths.forEach((path) => {
          formData.append('filePaths', path);
        });
      }

      currentFilePathsToDelete.forEach((path) => {
        formData.append('filePathsToDelete', path);
      });

      const fields: (keyof NewShiftFormSchemaType)[] = [
        'startedAt',
        'endedAt',
        'address',
        'attestation',
        'attestationName',
        'followUp',
        'followUpNote',
        'clientPresent',
        'clientPresentNote',
        'latitude',
        'longitude',
        'gpsAccuracy',
        'clientId',
        'medicationReviewed',
        'medicationReviewedNote',
        'medicationSupportProvided',
        'notes',
        'safetyCheck',
        'safetyCheckNote',
        'serviceType',
        'signature',
        'mileageAmount',
        'mileageDestinations',
        'mileageSupportedNeed',
        'adminTimeReason'
      ];
      fields.forEach((field) => {
        if (field === 'endedAt' && activeShiftState !== shiftStates.ENDED) {
          return;
        }
        const value = data[field];
        if (
          value !== undefined &&
          value !== null &&
          value !== '' &&
          !(typeof value === 'object' && Object.keys(value).length === 0)
        ) {
          formData.append(field, String(value));
        }
      });
      if (data.scheduledStartAt) {
        try {
          formData.append(
            'scheduledStartAt',
            new Date(data.scheduledStartAt).toISOString()
          );
        } catch {
          // invalid date — omit
        }
      }
      if (data.scheduledEndAt) {
        try {
          formData.append(
            'scheduledEndAt',
            new Date(data.scheduledEndAt).toISOString()
          );
        } catch {
          // invalid date — omit
        }
      }
      formData.append('orgName', 'Default Organization');
      if (data?.serviceType?.value) {
        formData.set('serviceType', data?.serviceType?.value);
      }
      if (activeShiftState === shiftStates.ENDED && !forceDraft) {
        const existingSubmittedAt =
          isEditMode && visitData?.submittedAt
            ? String(visitData.submittedAt)
            : null;
        formData.set(
          'submittedAt',
          existingSubmittedAt ?? moment().toISOString()
        );
      }
      const isDraft = options?.scheduleOnly
        ? false
        : (forceDraft ??
          (activeShiftState === shiftStates.RUNNING ||
          activeShiftState === shiftStates.ENDED
            ? false
            : getValues('draft')));
      formData.append('draft', String(isDraft));

      if (options?.scheduleOnly) {
        formData.append('status', SHIFT_STATUS.SCHEDULED);
      } else if (forceDraft && visitData?.status === SHIFT_STATUS.SCHEDULED) {
        formData.append('status', SHIFT_STATUS.SCHEDULED);
      } else if (forceDraft) {
        formData.append('status', SHIFT_STATUS.DRAFT);
      } else {
        switch (activeShiftState) {
          case shiftStates.RUNNING:
            formData.append('status', SHIFT_STATUS.RUNNING);
            break;
          case shiftStates.ENDED:
            formData.append('status', SHIFT_STATUS.COMPLETED);
            break;
          default:
            formData.append('status', SHIFT_STATUS.DRAFT);
        }
      }

      formData.append('shiftLogs', JSON.stringify(shiftLogsRef.current));
      if (isTimeEntryMode) {
        formData.append('isManualTimeEntry', 'true');
      }
      if (isAdminOnlyShift || visitData?.isAdminOnly) {
        formData.append('isAdminOnly', 'true');
      }
      const shouldForceSubmit =
        options?.forceSubmit === true || forceSubmitRef.current;
      if (shouldForceSubmit) {
        formData.append('forceSubmit', 'true');
        forceSubmitRef.current = false;
      }
      const saveResult = await saveForm(formData, {
        filePaths: currentFilePaths
      });
      // A rejected clock-in must not fall through to the local save and redirect.
      if (saveResult?.blocked) {
        return false;
      }
      const shiftId =
        saveResult?.id ??
        visitId ??
        (params.id ? String(params.id) : undefined);
      const responseStatus = saveResult?.status;
      const savedFilePaths = saveResult?.filePaths ?? currentFilePaths;
      setValue('filePaths', savedFilePaths, { shouldDirty: false });
      setValue('image', null, { shouldDirty: false });
      setValue('filePathsToDelete', [], { shouldDirty: false });

      if (shiftId && activeShiftState === shiftStates.RUNNING) {
        try {
          await createSnapshotAtClockIn(String(shiftId));
          markAutofillPendingCheck(String(shiftId));
        } catch (e) {
          console.error('Failed to create attendant care supports snapshot', e);
        }
      }

      if (
        !shiftId &&
        activeShiftState === shiftStates.ENDED &&
        !forceDraft &&
        !saveResult?.savedOffline
      ) {
        showToast(
          t('newShift.messages.shiftSaveFailedHoursNotUpdated'),
          'ERROR'
        );
        return false;
      }

      if (activeShiftState === shiftStates.ENDED && !forceDraft) {
        setShowClockOutConfirmModal(false);

        const pendingTimeChange = clockOutTimeChangeRequestRef.current;
        if (
          shiftId &&
          !saveResult?.savedOffline &&
          navigator.onLine &&
          pendingTimeChange.enabled &&
          pendingTimeChange.requestedEndedAt &&
          pendingTimeChange.timeChangeReason
        ) {
          try {
            const requestedAt =
              pendingTimeChange.requestedEndedAt instanceof Date
                ? pendingTimeChange.requestedEndedAt
                : new Date(pendingTimeChange.requestedEndedAt);
            await createClockOutTimeChangeRequest.mutateAsync({
              visitId: String(shiftId),
              requestedEndedAt: requestedAt.toISOString(),
              timeChangeReason: pendingTimeChange.timeChangeReason
            });
          } catch (error) {
            const responseMessage = isAxiosError(error)
              ? error.response?.data?.message
              : undefined;
            const message =
              typeof responseMessage === 'string'
                ? responseMessage
                : responseMessage &&
                    typeof responseMessage === 'object' &&
                    'message' in responseMessage &&
                    typeof responseMessage.message === 'string'
                  ? responseMessage.message
                  : t('newShift.messages.clockOutTimeChangeRequestFailed');
            showToast(message, 'ERROR');
          } finally {
            resetClockOutTimeChangeRequest();
          }
        }
      }

      if (
        activeShiftState === shiftStates.ENDED &&
        !forceDraft &&
        systemSettings?.completedShiftsLockValue &&
        systemSettings?.completedShiftsLockUnit
      ) {
        const unitLabel =
          COMPLETED_SHIFTS_LOCK_UNITS.find(
            (u) => u.value === systemSettings.completedShiftsLockUnit
          )?.label?.toLowerCase() ?? 'hours';
        showToast(
          t('newShift.messages.shiftSubmittedWithEditWindow', {
            value: systemSettings.completedShiftsLockValue,
            unit: unitLabel
          }),
          'SUCCESS'
        );
      } else if (activeShiftState === shiftStates.ENDED && !forceDraft) {
        if (!navigator.onLine || saveResult?.savedOffline) {
          showToast(
            t('newShift.messages.shiftSavedOffline'),
            'SAVED_ON_DEVICE'
          );
        } else {
          showToast(
            t('newShift.messages.shiftSubmittedSuccessfully'),
            'SUCCESS'
          );
        }
      }

      if (isModalPresentation) {
        clearScheduleDraft();
        if (options?.scheduleOnly) {
          showToast(
            isEditMode
              ? t('newShift.messages.shiftUpdatedSuccessfully')
              : t('newShift.messages.shiftScheduledSuccessfully'),
            'SUCCESS'
          );
        }
        if (
          shiftId &&
          activeShiftState === shiftStates.RUNNING &&
          !forceDraft &&
          !redirectToList
        ) {
          if (responseStatus !== SHIFT_STATUS.PENDING_CLOCKIN) {
            startShiftTracking(String(shiftId));
          }
          void queryClient.invalidateQueries({
            queryKey: careSessionQueryKey.myConfirmation()
          });
          onSaved?.({
            id: String(shiftId),
            status: responseStatus
          });
          return true;
        }
        if (
          shiftId &&
          responseStatus === SHIFT_STATUS.PENDING_CLOCKIN &&
          !forceDraft
        ) {
          onSaved?.({
            id: String(shiftId),
            status: responseStatus
          });
          onClose?.();
          return true;
        }
        onSaved?.({
          id: shiftId ? String(shiftId) : undefined,
          status: responseStatus
        });
        onClose?.();
        return true;
      }

      if (
        shiftId &&
        activeShiftState === shiftStates.RUNNING &&
        !forceDraft &&
        !redirectToList
      ) {
        clearScheduleDraft();
        if (responseStatus === SHIFT_STATUS.PENDING_CLOCKIN) {
          Navigate(
            ROUTES.QUEUED_SHIFT.navigatePath?.(String(shiftId)) ??
              `/dsp/queued-shift/${shiftId}`
          );
        } else {
          startShiftTracking(String(shiftId));
          Navigate(
            ROUTES.ONGOING_SHIFT.navigatePath?.(String(shiftId)) ??
              `/dsp/ongoing-shift/${shiftId}`
          );
        }
        return true;
      }

      const postSave =
        authUser?.role?.slug === USER_ROLE.ADMIN ||
        authUser?.role?.slug === USER_ROLE.SUPERADMIN
          ? ROUTES.ADMIN_DASHBOARD.path
          : ROUTES.DSP_MAIN.path;
      clearScheduleDraft();
      Navigate(postSave);
      return true;
    } finally {
      isSubmittingRef.current = false;
      setIsShiftSaving(false);
      setIsEndShiftProcessing(false);
    }
  };

  const handleShiftButton = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur?.();
    if (isShiftStartLocationLoading) return;
    if (shiftState === shiftStates.RUNNING) {
      if (hasActivePause) {
        showToast(t('newShift.messages.endPauseBeforeEndingShift'), 'ERROR');
        return;
      }
      setValue('draft', false);
      setForceScheduleValidationDisplay(true);
      ensureScheduleFieldsFromVisit();
      const fieldsToValidate = SHIFT_SUBMIT_VALIDATION_FIELDS;
      const isValid = await trigger(fieldsToValidate);
      if (!isValid) {
        focusFirstValidationError(
          fieldsToValidate,
          methods.formState.errors,
          t('newShift.validation.fillRequiredBeforeEnding')
        );
        return;
      }
      if (visitId) stopShiftTracking(visitId);
      const { gpsPromise } = await toggleShift();
      if (gpsPromise) {
        await Promise.race([
          gpsPromise,
          new Promise((r) => setTimeout(r, 15000))
        ]);
      }
      await persistShiftLogs();
      return;
    }
    if (shiftState === shiftStates.FRESH) {
      const canStart = await validateBeforeShiftStart();
      if (!canStart) return;

      setValue('draft', false);
      setIsShiftStartLocationLoading(true);
      const shiftLogsLengthBeforeStart = shiftLogsRef.current.length;
      clockInRejectedRef.current = false;
      try {
        const { nextState, gpsPromise } = await toggleShift();
        if (!nextState) {
          setIsShiftStartLocationLoading(false);
          return;
        }

        if (gpsPromise) {
          await Promise.race([
            gpsPromise,
            new Promise((r) => setTimeout(r, 15000))
          ]);
        }

        const sanitizedData = sanitizeImage(
          getValues() as NewShiftFormSchemaType
        );
        const didRedirect = await handleFormSubmit(sanitizedData, nextState);
        if (clockInRejectedRef.current) {
          clockInRejectedRef.current = false;
          shiftLogsRef.current.splice(shiftLogsLengthBeforeStart);
          setShiftState(shiftStates.FRESH);
          setValue('startedAt', '', {
            shouldValidate: false,
            shouldDirty: true
          });
        }
        if (!didRedirect) {
          setIsShiftStartLocationLoading(false);
        }
      } catch (error) {
        setIsShiftStartLocationLoading(false);
        const message = extractApiErrorMessage(error);
        if (message) {
          showToast(message, 'ERROR');
        }
      }
    }
  };

  const handleSaveScheduledShift = async (
    e: React.MouseEvent<HTMLButtonElement>
  ) => {
    e.preventDefault();
    setValue('draft', false, { shouldValidate: false });
    setForceScheduleValidationDisplay(true);
    const fieldsToValidate: (keyof NewShiftFormSchemaType)[] = [
      'scheduledStartAt',
      'scheduledEndAt',
      'clientId',
      'address'
    ];
    const isValid = await trigger(fieldsToValidate);
    if (!isValid) {
      handleFormError(methods.formState.errors);
      return;
    }
    await persistShiftLogs();
    const data = sanitizeImage(getValues() as NewShiftFormSchemaType);
    await handleFormSubmit(data, shiftStates.FRESH, false, true, {
      scheduleOnly: true
    });
  };

  const handleSaveDraft = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (isShiftSubmitting) return;
    const clientId = getValues('clientId');
    if (!clientId) {
      setError('clientId', {
        message: t('newShift.validation.selectClientBeforeDraft')
      });
      const el =
        document.getElementById('clientId') ||
        document.getElementsByName('clientId')[0];
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setValue('draft', true);
    if (shiftState === shiftStates.RUNNING && visitId) {
      stopShiftTracking(visitId);
    }
    await persistShiftLogs();
    handleSubmit((data) => {
      const sanitizedData = sanitizeImage(data);
      handleFormSubmit(
        sanitizedData,
        shiftState,
        shiftState === shiftStates.FRESH ? true : undefined,
        true
      );
    }, handleFormError)();
  };

  const handleEndShiftAndSubmit = async (
    e: React.MouseEvent<HTMLButtonElement>,
    isDraft: boolean
  ) => {
    e.preventDefault();
    if (isEndShiftProcessing || isShiftSubmitting) return;
    if (hasActivePause) {
      showToast(t('newShift.messages.endPauseBeforeSubmitting'), 'ERROR');
      return;
    }
    // Step 1: Set draft flag to activate non-draft validation rules
    setValue('draft', isDraft);
    if (!isDraft) {
      setForceScheduleValidationDisplay(true);
    }
    ensureScheduleFieldsFromVisit();

    // Step 2: Validate FIRST — same fields as "End Time" button — before changing any state
    const fieldsToValidate = SHIFT_SUBMIT_VALIDATION_FIELDS;
    const isValid = await trigger(fieldsToValidate);
    if (!isValid) {
      focusFirstValidationError(
        fieldsToValidate,
        methods.formState.errors,
        t('newShift.validation.fillRequiredBeforeEnding')
      );
      return;
    }
    if (!isDraft && !validateAvailableHours('submit')) {
      return;
    }

    if (!isDraft && hasConfiguredActionableLabels) {
      const resolvedVisitId =
        visitId ||
        (params.id && isValidVisitUuid(params.id)
          ? params.id
          : params.id
            ? String(params.id)
            : null);

      let checklistItems = shiftCarePlanItems;
      if (resolvedVisitId) {
        const localItems = await getItemsByVisitId(String(resolvedVisitId));
        if (localItems.length > 0) {
          // UI already shows deduped rows; submit must use the same set or
          // PENDING duplicate snapshots from earlier race will block completion.
          checklistItems = enrichVisibleItems(
            dedupeCarePlanItemsByLabel(localItems),
            shiftCarePlanItems
          );
        }
      }

      if (checklistItems.length === 0 && resolvedVisitId) {
        try {
          await createSnapshotAtClockIn(String(resolvedVisitId));
          checklistItems = enrichVisibleItems(
            dedupeCarePlanItemsByLabel(
              await getItemsByVisitId(String(resolvedVisitId))
            ),
            shiftCarePlanItems
          );
        } catch (error) {
          console.error(
            'Failed to build attendant care supports snapshot before submit',
            error
          );
        }
      }

      // Empty checklist is valid when the snapshot resolved with nothing due
      // (e.g. DAILY labels already completed). Only block when we never got ready.
      if (checklistItems.length === 0) {
        if (isCarePlanSnapshotReady && resolvedCarePlanItemCount === 0) {
          // nothing due this shift — proceed
        } else {
          setShowCarePlanValidationError(true);
          showToast(t('newShift.messages.carePlanOfflineUnavailable'), 'ERROR');
          scrollAnchorIntoView('shift-care-plan-checklist');
          return;
        }
      }

      // Check for unchecked required items first
      const uncheckedRequiredItems = getUncheckedRequiredItems(checklistItems);
      if (uncheckedRequiredItems.length > 0) {
        setShowCarePlanValidationError(true);
        const itemLabels = uncheckedRequiredItems.map((item) => item.label).join(', ');
        showToast(
          `${t('newShift.messages.missingRequired')}: ${itemLabels}`,
          'ERROR'
        );
        scrollAnchorIntoView('shift-care-plan-checklist');
        return;
      }

      // Auto-mark unchecked optional items as SKIPPED (treat unchecked as skipped)
      const uncheckedOptionalItems = checklistItems.filter(
        (item) => item.status === 'PENDING' && item.isRequired !== true
      );
      for (const item of uncheckedOptionalItems) {
        await handleItemChange(item.id, {
          status: 'SKIPPED',
          completedAt: new Date().toISOString()
        });
      }

      // Re-fetch items after auto-skipping
      if (uncheckedOptionalItems.length > 0) {
        checklistItems = enrichVisibleItems(
          dedupeCarePlanItemsByLabel(
            await getItemsByVisitId(String(resolvedVisitId))
          ),
          shiftCarePlanItems
        );
      }

      if (
        areShiftCarePlanItemsIncomplete(
          checklistItems,
          carePlanCategorySettingsByKey,
          getSectionSummaryState()
        )
      ) {
        setShowCarePlanValidationError(true);
        showToast(
          t('newShift.messages.carePlanIncomplete'),
          'ERROR'
        );
        scrollAnchorIntoView('shift-care-plan-checklist');
        return;
      }
    }

    // Step 3: Lock button to prevent double-clicks during GPS wait + submit
    setIsEndShiftProcessing(true);

    const wasRunningBeforeEnd = shiftState === shiftStates.RUNNING;
    const shiftLogsLengthBeforeEnd = shiftLogsRef.current.length;
    const endCoordsBeforeEnd = endCoords;
    let endedShiftLocally = false;
    let endLogPromise: Promise<void> | null = null;

    try {
      const shouldSkipAiValidation = skipAiValidationRef.current;
      if (shouldSkipAiValidation) {
        skipAiValidationRef.current = false;
      }

      if (!isDraft && !shouldSkipAiValidation && navigator.onLine) {
        const shiftId =
          visitId ||
          (params.id && isValidVisitUuid(params.id) ? params.id : null);
        if (shiftId) {
          await syncPendingShiftCarePlanData();
          try {
            const result = await validateAiSubmit({
              visitId: String(shiftId),
              notes: String(getValues('notes') ?? ''),
              attestation: Boolean(getValues('attestation')),
              attestationName: String(getValues('attestationName') ?? '')
            });
            setAiValidationResult(result);
            if (shouldBlockSubmitForAiValidation(result)) {
              setAiMissingCarePlanLabels(result.missingCarePlans ?? []);
              setShowClockOutConfirmModal(false);
              setShowMissingCarePlanModal(true);
              setIsEndShiftProcessing(false);
              return;
            }
            setAiMissingCarePlanLabels([]);
          } catch {
            const fallbackResult: AiValidationSubmitResult = {
              status: 'ERROR',
              missingCarePlans: [],
              canForceSubmit: true,
              errorType: 'unavailable'
            };
            setAiValidationResult(fallbackResult);
            setAiMissingCarePlanLabels([]);
            setShowClockOutConfirmModal(false);
            setShowMissingCarePlanModal(true);
            setIsEndShiftProcessing(false);
            return;
          }
        }
      }

      // Step 4: AI validation passed — stop tracking before ending the shift.
      // Post-toggle failures restore RUNNING and restart tracking in the catch below.
      if (visitId) {
        stopShiftTracking(visitId);
      }
      const { nextState, gpsPromise } = await toggleShift();
      endLogPromise = gpsPromise;
      if (!nextState) {
        setIsEndShiftProcessing(false);
        return;
      }
      if (wasRunningBeforeEnd && nextState === shiftStates.ENDED) {
        endedShiftLocally = true;
      }

      // Ensure end time is on the form before full submit (toggle may not run when already ENDED)
      if (
        !getValues('endedAt') &&
        (shiftState === shiftStates.RUNNING ||
          shiftState === shiftStates.ENDED ||
          nextState === shiftStates.ENDED)
      ) {
        setValue('endedAt', moment().toISOString(), {
          shouldValidate: true,
          shouldDirty: true
        });
        if (shiftState === shiftStates.RUNNING) {
          setShiftState(shiftStates.ENDED);
        }
      }

      const shiftTimesValid = await trigger(['startedAt', 'endedAt']);
      if (!shiftTimesValid) {
        const timeErrors = methods.formState.errors;
        const timeErrorKey = (['endedAt', 'startedAt'] as const).find(
          (key) => timeErrors[key]
        );
        if (timeErrorKey) {
          focusValidationError(timeErrorKey);
        }
        throw new Error('Shift times validation failed');
      }

      if (gpsPromise) {
        await Promise.race([
          gpsPromise,
          new Promise((r) => setTimeout(r, 15000))
        ]);
      }

      await persistShiftLogs();

      if (activeAdminStartedAt) {
        appendBreakEvent(SHIFT_LOG_STATE.ADMIN_END);
        setActiveAdminStartedAt(null);
      }

      const submitStatus = isDraft
        ? SHIFT_LOG_STATE.DRAFT
        : SHIFT_LOG_STATE.SUBMITTED;
      const fallback = endCoords || coordinates;
      let ipAddress = '';
      try {
        const online = navigator.onLine
          ? await thirdPartyRepository.getIpAddress()
          : null;
        ipAddress = (online?.data as { ip?: string } | undefined)?.ip || '';
      } catch {
        /* ignore */
      }
      shiftLogsRef.current.push({
        latitude: fallback?.latitude ?? 0,
        longitude: fallback?.longitude ?? 0,
        accuracy: fallback?.accuracy ?? 0,
        ipAddress,
        timestamp: moment().toISOString(),
        status: submitStatus
      });

      await new Promise<void>((resolve, reject) => {
        handleSubmit(
          (data) => {
            void handleFormSubmit(sanitizeImage(data), nextState)
              .then((saved) => {
                if (saved) resolve();
                else reject(new Error('Shift save failed'));
              })
              .catch(reject);
          },
          (errors) => {
            setIsEndShiftProcessing(false);
            handleFormError(errors);
            reject(errors);
          }
        )();
      });
    } catch {
      if (endedShiftLocally) {
        if (endLogPromise) {
          await endLogPromise;
        }
        shiftLogsRef.current.splice(shiftLogsLengthBeforeEnd);
        await persistShiftLogs();
        setShiftState(shiftStates.RUNNING);
        setValue('endedAt', '', { shouldValidate: false, shouldDirty: true });
        setEndCoords(endCoordsBeforeEnd);
        if (visitId) {
          startShiftTracking(visitId);
        }
      }
      setIsEndShiftProcessing(false);
    }
  };

  const closeClockOutConfirmModal = () => {
    if (isEndShiftProcessing || isShiftSubmitting) return;
    setShowClockOutConfirmModal(false);
    resetClockOutTimeChangeRequest();
    requestAnimationFrame(() => clockOutButtonRef.current?.focus());
  };

  const openClockOutConfirmModal = async () => {
    if (
      isEndShiftProcessing ||
      isShiftSubmitting ||
      isCreatePending ||
      isShiftLocked ||
      isClockOutPrechecking
    ) {
      clearClockOutRequest();
      return;
    }

    setIsClockOutPrechecking(true);
    setClockOutInProgress(true);
    clearClockOutRequest();

    try {
      if (hasActivePause) {
        showToast(t('newShift.messages.endPauseBeforeSubmitting'), 'ERROR');
        return;
      }

      // Validate page documentation first. Acknowledgement is collected only in the popup.
      setValue('draft', false);
      setForceScheduleValidationDisplay(true);
      ensureScheduleFieldsFromVisit();

      const isValid = await trigger(CLOCK_OUT_PRECHECK_VALIDATION_FIELDS);
      if (!isValid) {
        if (!hasMinimumShiftSummaryLength(getValues('notes'))) {
          resumeClockOutAfterShortNotesAiRef.current = true;
          setShowShortNotesAiModal(true);
          return;
        }
        focusFirstValidationError(
          CLOCK_OUT_PRECHECK_VALIDATION_FIELDS,
          methods.formState.errors,
          t('newShift.validation.fillRequiredBeforeEnding')
        );
        return;
      }
      if (!validateAvailableHours('submit')) {
        return;
      }

      if (hasConfiguredActionableLabels) {
        const resolvedVisitId =
          visitId ||
          (params.id && isValidVisitUuid(params.id)
            ? params.id
            : params.id
              ? String(params.id)
              : null);

        let checklistItems = shiftCarePlanItems;
        if (resolvedVisitId) {
          const localItems = await getItemsByVisitId(String(resolvedVisitId));
          if (localItems.length > 0) {
            checklistItems = enrichVisibleItems(
              dedupeCarePlanItemsByLabel(localItems),
              shiftCarePlanItems
            );
          }
        }

        if (checklistItems.length === 0 && resolvedVisitId) {
          try {
            await createSnapshotAtClockIn(String(resolvedVisitId));
            checklistItems = enrichVisibleItems(
              dedupeCarePlanItemsByLabel(
                await getItemsByVisitId(String(resolvedVisitId))
              ),
              shiftCarePlanItems
            );
          } catch (error) {
            console.error(
              'Failed to build attendant care supports snapshot before clock-out',
              error
            );
          }
        }

        if (checklistItems.length === 0) {
          if (!(isCarePlanSnapshotReady && resolvedCarePlanItemCount === 0)) {
            setShowCarePlanValidationError(true);
            showToast(
              t('newShift.messages.carePlanOfflineUnavailable'),
              'ERROR'
            );
            scrollAnchorIntoView('shift-care-plan-checklist');
            return;
          }
        } else {
          // Check for unchecked required items first
          const uncheckedRequiredItems = getUncheckedRequiredItems(checklistItems);
          if (uncheckedRequiredItems.length > 0) {
            setShowCarePlanValidationError(true);
            const itemLabels = uncheckedRequiredItems.map((item) => item.label).join(', ');
            showToast(
              `${t('newShift.messages.missingRequired')}: ${itemLabels}`,
              'ERROR'
            );
            scrollAnchorIntoView('shift-care-plan-checklist');
            return;
          }

          // Auto-mark unchecked optional items as SKIPPED
          const uncheckedOptionalItems = checklistItems.filter(
            (item) => item.status === 'PENDING' && item.isRequired !== true
          );
          for (const item of uncheckedOptionalItems) {
            await handleItemChange(item.id, {
              status: 'SKIPPED',
              completedAt: new Date().toISOString()
            });
          }

          // Re-check validation after auto-skipping
          if (
            areShiftCarePlanItemsIncomplete(
              checklistItems,
              carePlanCategorySettingsByKey,
              getSectionSummaryState()
            )
          ) {
            setShowCarePlanValidationError(true);
            showToast(
              t('newShift.messages.carePlanIncomplete'),
              'ERROR'
            );
            scrollAnchorIntoView('shift-care-plan-checklist');
            return;
          }
        }
      }

      const mileageThreshold = Number(
        systemSettings?.mileageLowBalanceThreshold ?? 10
      );
      const remainingMiles = clientMilesBalance?.availableMiles;
      const resolvedVisitIdForAck =
        visitId ||
        (params.id && isValidVisitUuid(params.id) ? params.id : null);
      if (
        mileageAllowed &&
        remainingMiles != null &&
        Number.isFinite(remainingMiles) &&
        remainingMiles <= mileageThreshold &&
        resolvedVisitIdForAck &&
        lowMileageAcknowledgedVisitRef.current !== String(resolvedVisitIdForAck)
      ) {
        setShowLowMileageAckModal(true);
        return;
      }

      setValue('hasAdminTime', shiftHasAdminTime, { shouldValidate: false });
      setShowClockOutConfirmModal(true);
    } finally {
      setIsClockOutPrechecking(false);
    }
  };

  useEffect(() => {
    clockOutPrecheckRef.current = openClockOutConfirmModal;
  });

  useEffect(
    () => () => {
      if (clockOutPrecheckFrameRef.current !== null) {
        cancelAnimationFrame(clockOutPrecheckFrameRef.current);
      }
    },
    []
  );

  // Header clock-out routes here first. Run the same prechecks as the bottom
  // clock-out button so the confirm popup only opens on a complete shift. The
  // form must be past its skeleton and painted, otherwise validation runs on
  // unhydrated values and there is no anchor to scroll the first error into.
  useEffect(() => {
    if (!clockOutRequestId) {
      handledClockOutRequestRef.current = null;
      return;
    }
    if (!visitId) return;
    // The ongoing page can resolve a different visit than the header asked for
    // (offline cache miss), and it only ever shows the running shift.
    if (String(clockOutRequestId) !== String(visitId) && !isCurrentShiftPage) {
      return;
    }
    if (shiftState !== shiftStates.RUNNING) return;
    if (isShiftFormLoading) return;
    if (handledClockOutRequestRef.current === String(clockOutRequestId)) return;

    handledClockOutRequestRef.current = String(clockOutRequestId);

    // Keep clockOutRequestId until precheck starts so the header stays locked.
    // Clearing here would re-enable Start Break / Clock out for one frame.
    clockOutPrecheckFrameRef.current = requestAnimationFrame(() => {
      clockOutPrecheckFrameRef.current = null;
      void clockOutPrecheckRef.current?.();
    });
  }, [
    clockOutRequestId,
    visitId,
    isCurrentShiftPage,
    shiftState,
    isShiftFormLoading
  ]);

  const handleTimeEntrySubmit = async (
    e: React.MouseEvent<HTMLButtonElement>
  ) => {
    e.preventDefault();
    if (isEndShiftProcessing || isShiftSubmitting) return;

    setValue('draft', false);
    setForceScheduleValidationDisplay(true);

    const startedAt = getValues('startedAt');
    const endedAt = getValues('endedAt');
    if (!startedAt || !endedAt) {
      await trigger(['startedAt', 'endedAt']);
      showToast(
        t('timeEntry.messages.timesRequired', {
          defaultValue: 'Start and end times are required.'
        }),
        'ERROR'
      );
      return;
    }

    const pauseValidationError = validateTimeEntryPauseIntervals(
      timeEntryLunchRows,
      timeEntryBreakRows,
      startedAt,
      endedAt
    );
    if (pauseValidationError) {
      showToast(
        t(`timeEntry.messages.${pauseValidationError}`, {
          defaultValue: 'Fix lunch or break times before submitting.'
        }),
        'ERROR'
      );
      return;
    }

    const existingNotesForMerge = String(getValues('notes') ?? '').trim();
    const aggregatedNotes = buildAggregatedChecklistNotes();
    const notepadNotes = notepadEntries
      .map((entry) => entry.content?.trim())
      .filter(Boolean)
      .join('\n\n');
    let mergedNotes = existingNotesForMerge;
    if (aggregatedNotes && !mergedNotes.includes(aggregatedNotes)) {
      mergedNotes = mergedNotes
        ? `${mergedNotes}\n\n${aggregatedNotes}`
        : aggregatedNotes;
    }
    if (notepadNotes && !mergedNotes.includes(notepadNotes)) {
      mergedNotes = mergedNotes
        ? `${mergedNotes}\n\n${notepadNotes}`
        : notepadNotes;
    }
    if (mergedNotes && mergedNotes !== existingNotesForMerge) {
      setValue('notes', mergedNotes, {
        shouldDirty: true,
        shouldValidate: false
      });
    }

    const fieldsToValidate = SHIFT_SUBMIT_VALIDATION_FIELDS;
    const isValid = await trigger(fieldsToValidate);
    if (!isValid) {
      focusFirstValidationError(
        fieldsToValidate,
        methods.formState.errors,
        t('timeEntry.messages.documentationRequired', {
          defaultValue:
            'Add shift notes or complete care supports documentation before submitting.'
        })
      );
      scrollAnchorIntoView('notes-field');
      return;
    }

    if (!validateAvailableHours('submit')) {
      return;
    }

    if (hasConfiguredActionableLabels) {
      const resolvedVisitId = visitId ? String(visitId) : null;
      let checklistItems = shiftCarePlanItems;
      if (resolvedVisitId) {
        const localItems = await getItemsByVisitId(resolvedVisitId);
        if (localItems.length > 0) {
          checklistItems = enrichVisibleItems(
            dedupeCarePlanItemsByLabel(localItems),
            shiftCarePlanItems
          );
        }
      }

      if (
        checklistItems.length === 0 &&
        !(isCarePlanSnapshotReady && resolvedCarePlanItemCount === 0)
      ) {
        setShowCarePlanValidationError(true);
        showToast(t('newShift.messages.carePlanOfflineUnavailable'), 'ERROR');
        scrollAnchorIntoView('shift-care-plan-checklist');
        return;
      }

      // Check for unchecked required items first
      const uncheckedRequiredItems = getUncheckedRequiredItems(checklistItems);
      if (uncheckedRequiredItems.length > 0) {
        setShowCarePlanValidationError(true);
        const itemLabels = uncheckedRequiredItems.map((item) => item.label).join(', ');
        showToast(
          `${t('newShift.messages.missingRequired')}: ${itemLabels}`,
          'ERROR'
        );
        scrollAnchorIntoView('shift-care-plan-checklist');
        return;
      }

      // Auto-mark unchecked optional items as SKIPPED
      const uncheckedOptionalItems = checklistItems.filter(
        (item) => item.status === 'PENDING' && item.isRequired !== true
      );
      for (const item of uncheckedOptionalItems) {
        await handleItemChange(item.id, {
          status: 'SKIPPED',
          completedAt: new Date().toISOString()
        });
      }

      if (
        areShiftCarePlanItemsIncomplete(
          checklistItems,
          carePlanCategorySettingsByKey,
          getSectionSummaryState()
        )
      ) {
        setShowCarePlanValidationError(true);
        showToast(t('newShift.messages.carePlanIncomplete'), 'ERROR');
        scrollAnchorIntoView('shift-care-plan-checklist');
        return;
      }
    }

    setIsEndShiftProcessing(true);
    try {
      const latitude = getValues('latitude');
      const longitude = getValues('longitude');
      const gpsAccuracy = getValues('gpsAccuracy');
      const {
        lunchIntervals,
        breakIntervals,
        error: pauseBuildError
      } = buildManualPauseIntervalsFromRows(
        timeEntryLunchRows,
        timeEntryBreakRows,
        startedAt,
        endedAt
      );
      if (pauseBuildError) {
        const message = t(`timeEntry.messages.${pauseBuildError}`, {
          defaultValue: 'Enter valid lunch and break times.'
        });
        showToast(message, 'ERROR');
        return;
      }

      const builtLogs = buildTimeEntryShiftLogs({
        startedAt,
        endedAt,
        latitude:
          typeof latitude === 'number'
            ? latitude
            : latitude
              ? Number(latitude)
              : undefined,
        longitude:
          typeof longitude === 'number'
            ? longitude
            : longitude
              ? Number(longitude)
              : undefined,
        gpsAccuracy:
          typeof gpsAccuracy === 'number'
            ? gpsAccuracy
            : gpsAccuracy
              ? Number(gpsAccuracy)
              : undefined,
        lunchIntervals,
        breakIntervals
      });
      shiftLogsRef.current = builtLogs;
      if (visitId) {
        writeSessionShiftLogs(String(visitId), JSON.stringify(builtLogs));
      }
      setEndCoords(
        coordinates
          ? {
              latitude: coordinates.latitude,
              longitude: coordinates.longitude,
              accuracy: coordinates.accuracy
            }
          : endCoords
      );
      setShiftState(shiftStates.ENDED);
      await handleFormSubmit(sanitizeImage(getValues()), shiftStates.ENDED);
      onSaved?.({
        id: visitId,
        status: SHIFT_STATUS.COMPLETED
      });
    } finally {
      setIsEndShiftProcessing(false);
    }
  };

  const confirmClockOut = async () => {
    if (!validateAvailableMiles('submit')) {
      return;
    }
    const syntheticEvent = {
      preventDefault: () => {}
    } as React.MouseEvent<HTMLButtonElement>;
    await handleEndShiftAndSubmit(syntheticEvent, false);
  };

  const handleLowMileageAccept = () => {
    const resolvedVisitId =
      visitId || (params.id && isValidVisitUuid(params.id) ? params.id : null);
    if (resolvedVisitId) {
      lowMileageAcknowledgedVisitRef.current = String(resolvedVisitId);
    }
    setShowLowMileageAckModal(false);
    setValue('hasAdminTime', shiftHasAdminTime, { shouldValidate: false });
    setShowClockOutConfirmModal(true);
  };

  const buildAggregatedChecklistNotes = useCallback(() => {
    const lines = buildChecklistNoteLines(shiftCarePlanItems ?? [], {
      skipped: t('newShift.carePlan.statusSkipped', { defaultValue: 'Skipped' }),
      completed: t('newShift.carePlan.statusCompleted', {
        defaultValue: 'Completed'
      }),
      formatTime: formatTime12Hour
    });

    // "One Summary for Entire Section" categories: one summary line each.
    for (const [category, summary] of Object.entries(
      sectionSummaryState.sectionSummaries ?? {}
    )) {
      const text = String(summary ?? '').trim();
      if (!text) continue;
      if (
        !sectionSummaryState.oneSummaryCategories.includes(
          category.trim().toUpperCase()
        )
      ) {
        continue;
      }
      const categoryLabel =
        (carePlanCategoryLookup ?? []).find(
          (row) =>
            String(row.metadata?.key ?? '')
              .trim()
              .toUpperCase() === category.trim().toUpperCase()
        )?.label ?? category;
      lines.push(`${categoryLabel}: ${text}`);
    }

    const medicationNote = String(
      getValues('medicationReviewedNote') ?? ''
    ).trim();
    const medicationReviewed = Boolean(getValues('medicationReviewed'));
    if (medicationNote) {
      lines.push(
        t('newShift.aiSummaryMedication', {
          note: medicationNote,
          defaultValue: `Medication: ${medicationNote}`
        })
      );
    } else if (medicationReviewed) {
      lines.push(
        t('newShift.aiSummaryMedicationReviewed', {
          defaultValue: 'Medication reviewed during this shift.'
        })
      );
    }

    for (const visit of medicalProfessionalVisits) {
      const typeLabel =
        visit.professionalType === 'OTHER' &&
        visit.otherProfessionalType?.trim()
          ? visit.otherProfessionalType.trim().toLowerCase()
          : visit.professionalType === 'THERAPIST'
            ? 'therapist'
            : visit.professionalType === 'CONSULTANT'
              ? 'consultant'
              : visit.professionalType === 'MEDICAL_PROFESSIONAL'
                ? 'medical professional'
                : 'other';
      const reason = visit.reason.trim();
      const timeLabel = formatTime12Hour(visit.visitedAt).toLowerCase();
      lines.push(
        t('newShift.medicalProfessionalVisits.summaryLine', {
          type: typeLabel,
          time: timeLabel,
          reason,
          defaultValue: `Visited ${typeLabel} today at ${timeLabel} for ${reason}.`
        })
      );
    }

    return lines.join('\n');
  }, [
    getValues,
    shiftCarePlanItems,
    medicalProfessionalVisits,
    sectionSummaryState,
    carePlanCategoryLookup,
    t
  ]);

  const { mutateAsync: generateShiftNote } = useGenerateShiftNote();

  const runAiSuggestedSummary = useCallback(
    async (mode: ShiftNoteGenerateMode): Promise<boolean> => {
      if (isGeneratingAiSummary) return false;
      setIsGeneratingAiSummary(true);
      setPendingAiSummaryMode(mode);
      try {
        const resolvedVisitId = await prepareShiftForNoteGeneration();
        if (!resolvedVisitId) return false;

        const existingNotes = String(getValues('notes') ?? '').trim();
        const result = await generateShiftNote({
          visitId: resolvedVisitId,
          mode,
          existingNotes: mode === 'append' ? existingNotes : undefined
        });
        const generated = String(result?.notes ?? '').trim();

        if (!generated) {
          showToast(
            mode === 'append'
              ? t('newShift.messages.aiSummaryNothingNew', {
                  defaultValue:
                    'Your note already covers everything from this shift. Nothing new to add.'
                })
              : t('newShift.messages.aiSummaryEmptyResult', {
                  defaultValue:
                    'No shift note could be generated. Add more notepad or care supports details and try again.'
                }),
            mode === 'append' ? 'INFO' : 'ERROR'
          );
          return false;
        }

        const nextNotes =
          mode === 'append' && existingNotes
            ? `${existingNotes}\n\n${generated}`
            : generated;

        shiftNotesFieldRef.current?.checkpointBeforeExternalChange();
        setValue('notes', nextNotes, {
          shouldDirty: true,
          shouldValidate: true
        });
        setAiSummaryUsed(true);
        showToast(
          mode === 'append'
            ? t('newShift.messages.aiSummaryAppended', {
                defaultValue:
                  'New details added below your shift note. Review and edit before clock-out.'
              })
            : t('newShift.aiSummaryApplied', {
                defaultValue:
                  'Suggested summary added to shift notes. Review and edit before clock-out.'
              }),
          'SUCCESS'
        );
        return true;
      } catch (error) {
        let message = t('newShift.messages.aiSummaryFailed', {
          defaultValue: 'Failed to generate shift note. Please try again.'
        });
        if (isAxiosError(error)) {
          const data = error.response?.data as
            | { message?: string | string[] }
            | undefined;
          const apiMessage = data?.message;
          if (Array.isArray(apiMessage) && apiMessage[0]) {
            message = String(apiMessage[0]);
          } else if (typeof apiMessage === 'string' && apiMessage.trim()) {
            message = apiMessage;
          } else if (
            error.code === 'ECONNABORTED' ||
            error.message?.includes('timeout') ||
            !error.response
          ) {
            message = t('newShift.messages.aiAssistRequiresInternet', {
              defaultValue: 'AI Assist requires an internet connection.'
            });
          }
        } else if (error instanceof Error && error.message) {
          message = error.message;
        }
        showToast(message, 'ERROR');
        return false;
      } finally {
        setPendingAiSummaryMode(null);
        setIsGeneratingAiSummary(false);
      }
    },
    [
      generateShiftNote,
      getValues,
      isGeneratingAiSummary,
      prepareShiftForNoteGeneration,
      setValue,
      t
    ]
  );

  const handleAiSuggestedSummary = useCallback(async () => {
    if (isGeneratingAiSummary) return;
    await runAiSuggestedSummary('rewrite');
  }, [isGeneratingAiSummary, runAiSuggestedSummary]);

  const { mutateAsync: reviewShiftNote } = useAiNoteReview();
  const [aiNoteReviewStatus, setAiNoteReviewStatus] =
    useState<AiNoteReviewPanelStatus | null>(null);
  const [aiNoteReviewSuggestion, setAiNoteReviewSuggestion] = useState<
    string | null
  >(null);
  const aiNoteReviewRequestRef = useRef(0);

  const handleAiNoteReview = useCallback(async () => {
    if (aiNoteReviewStatus === 'loading') return;
    const resolvedVisitId =
      visitId || (params.id && isValidVisitUuid(params.id) ? params.id : null);
    if (!resolvedVisitId) {
      showToast(t('newShift.messages.aiAssistStartShiftFirst'), 'ERROR');
      return;
    }
    const notes = String(getValues('notes') ?? '');
    if (!notes.trim()) {
      showToast(t('newShift.aiNoteReview.noteRequired'), 'INFO');
      return;
    }
    const requestId = aiNoteReviewRequestRef.current + 1;
    aiNoteReviewRequestRef.current = requestId;
    setAiNoteReviewSuggestion(null);
    if (!navigator.onLine) {
      setAiNoteReviewStatus('error');
      return;
    }
    setAiNoteReviewStatus('loading');
    try {
      const result = await reviewShiftNote({
        visitId: resolvedVisitId,
        notes
      });
      if (aiNoteReviewRequestRef.current !== requestId) return;
      const suggestion = String(result?.suggestion ?? '').trim();
      if (result?.hasSuggestion && suggestion) {
        setAiNoteReviewSuggestion(suggestion);
        setAiNoteReviewStatus('ready');
      } else {
        setAiNoteReviewStatus('empty');
      }
    } catch {
      if (aiNoteReviewRequestRef.current !== requestId) return;
      setAiNoteReviewStatus('error');
    }
  }, [aiNoteReviewStatus, getValues, params.id, reviewShiftNote, t, visitId]);

  const closeAiNoteReview = useCallback(() => {
    aiNoteReviewRequestRef.current += 1;
    setAiNoteReviewStatus(null);
    setAiNoteReviewSuggestion(null);
  }, []);

  const applyAiNoteReviewSuggestion = useCallback(
    (suggestion: string) => {
      shiftNotesFieldRef.current?.checkpointBeforeExternalChange();
      setValue('notes', suggestion, {
        shouldDirty: true,
        shouldValidate: true
      });
      closeAiNoteReview();
      showToast(t('newShift.aiNoteReview.applied'), 'SUCCESS');
    },
    [closeAiNoteReview, setValue, t]
  );

  const closeShortNotesAiPrompt = useCallback(() => {
    if (isGeneratingAiSummary) return;
    setShowShortNotesAiModal(false);
    if (resumeClockOutAfterShortNotesAiRef.current) {
      scrollAnchorIntoView('notes-field');
    }
  }, [isGeneratingAiSummary]);

  const handleShortNotesAiYes = useCallback(async () => {
    const generated = await runAiSuggestedSummary('rewrite');
    setShowShortNotesAiModal(false);
    if (!generated || !resumeClockOutAfterShortNotesAiRef.current) return;
    resumeClockOutAfterShortNotesAiRef.current = false;
    if (hasMinimumShiftSummaryLength(getValues('notes'))) {
      void clockOutPrecheckRef.current?.();
    }
  }, [getValues, runAiSuggestedSummary]);

  useEffect(() => {
    if (!showClockOutConfirmModal || aiSummaryUsed) return;
    const aggregated = buildAggregatedChecklistNotes();
    if (!aggregated) return;
    const existing = String(getValues('notes') ?? '').trim();
    if (existing.includes(aggregated)) return;
    const next = existing ? `${existing}\n\n${aggregated}` : aggregated;
    setValue('notes', next, { shouldDirty: true, shouldValidate: true });
  }, [
    showClockOutConfirmModal,
    aiSummaryUsed,
    buildAggregatedChecklistNotes,
    getValues,
    setValue
  ]);

  const syncBlurFlagsForImages = useCallback(
    async (imageItems: ImageItem[]) => {
      const activeKeys = new Set(imageItems.map((item) => item.key));

      setBlurryImageKeys((prev) => {
        const next = new Set([...prev].filter((key) => activeKeys.has(key)));
        return next.size === prev.size ? prev : next;
      });

      blurCheckedImageKeysRef.current = new Set(
        [...blurCheckedImageKeysRef.current].filter((key) =>
          activeKeys.has(key)
        )
      );

      if (!navigator.onLine) return;

      const uncheckedItems = imageItems.filter(
        (item) => !blurCheckedImageKeysRef.current.has(item.key)
      );

      for (const item of uncheckedItems) {
        blurCheckedImageKeysRef.current.add(item.key);
        try {
          const imageBase64 = await fileToBase64(item.file);
          const result = await blurBlankDetect(imageBase64);
          setBlurryImageKeys((prev) => {
            const next = new Set(prev);
            if (result.is_blurry) {
              next.add(item.key);
            } else {
              next.delete(item.key);
            }
            return next;
          });
        } catch (error) {
          console.warn('Blur detection failed:', error);
        }
      }
    },
    [blurBlankDetect]
  );

  const handleImageChange = async (
    files: string[] | ImageItem[],
    newImageChange: boolean
  ) => {
    if (newImageChange) {
      const imageItems = files as ImageItem[];
      if (imageItems && imageItems.length > 0) {
        const allowedTypes = ['image/jpg', 'image/png', 'image/jpeg'];
        let hasError = false;

        for (const item of imageItems) {
          const file = item.file;
          const sizeMB = file.size / (1024 * 1024);
          if (sizeMB >= 2) {
            setError('image', {
              message: t('newShift.validation.fileSizeTooLarge')
            });
            hasError = true;
            break;
          }
          if (!allowedTypes.includes(file.type)) {
            setError('image', {
              message: t('newShift.validation.unsupportedFileFormat')
            });
            hasError = true;
            break;
          }
        }

        if (!hasError) {
          clearErrors('image');
          setValue('image', imageItems as NewShiftFormSchemaType['image'], {
            shouldDirty: true
          });
          void syncBlurFlagsForImages(imageItems);
        }
      } else {
        setValue('image', null, { shouldDirty: true });
        setBlurryImageKeys(new Set());
        blurCheckedImageKeysRef.current = new Set();
      }
    } else {
      setBlurryImageKeys(new Set());
      blurCheckedImageKeysRef.current = new Set();
      // Server-image deletion path: files = remaining paths after removal
      const remainingPaths = normalizeFilePathsArray(files as string[]);
      const previousPaths = normalizeFilePathsArray(
        getValues('filePaths') as string[] | string | null | undefined
      );

      const justRemoved = previousPaths.filter(
        (prev) => !remainingPaths.some((rem) => filePathsEqual(prev, rem))
      );

      if (justRemoved.length > 0) {
        const existing = toRelativeFilePathsArray(
          getValues('filePathsToDelete') as string[] | string | null | undefined
        );
        const merged = [...existing];
        toRelativeFilePathsArray(justRemoved).forEach((path) => {
          if (!merged.some((p) => filePathsEqual(p, path))) {
            merged.push(path);
          }
        });
        setValue('filePathsToDelete', merged, { shouldDirty: true });
      }

      setValue('filePaths', remainingPaths, { shouldDirty: true });
    }
  };

  const handleFormError = (errors: Record<string, { message?: string }>) => {
    setForceScheduleValidationDisplay(true);
    console.error('❌ FORM VALIDATION FAILED:', errors);
    const fieldKeys = Object.keys(errors) as (keyof NewShiftFormSchemaType)[];
    focusFirstValidationError(
      fieldKeys,
      errors as FieldErrors<NewShiftFormSchemaType>,
      t('newShift.validation.fixHighlightedFields')
    );
  };

  const handleSaveSignature = (signature: string) => {
    setValue('signature', signature, { shouldValidate: true });
  };

  const formImages = (watch('image') as ImageItem[] | null) || [];
  const formFilePaths = normalizeFilePathsArray(
    watch('filePaths') as string[] | string | null | undefined
  );
  const hasServerFilePaths = formFilePaths.length > 0;
  const pickerImages = hasServerFilePaths
    ? formImages.filter((item) => item.isNew)
    : formImages;

  if (isShiftFormLoading) {
    return <ShiftFormPageSkeleton />;
  }

  if (isShiftLocked && visitId && !isModalPresentation) {
    return (
      <div className="flex flex-col gap-5 pb-6">
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-4 text-sm text-amber-900">
          <p className="font-semibold">{t('newShift.shiftLocked')}</p>
          <p className="mt-1">
            {lockExpiresAt
              ? t('newShift.shiftLockedEndedOn', {
                  time: formatTime12Hour(lockExpiresAt.toISOString())
                })
              : t('newShift.shiftLockedEnded')}{' '}
            {t('newShift.shiftLockedNoEdit')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            title={t('newShift.back')}
            onClick={() => Navigate(previousRoute)}
            className="w-full sm:w-auto rounded-10px font-semibold!"
          />
          <Button
            type="button"
            variant="filled"
            title={t('newShift.viewShiftDetails')}
            onClick={() => {
              if (!visitId) return;
              openShift({
                id: visitId,
                status: visitData?.status ?? SHIFT_STATUS.COMPLETED,
                submittedAt: visitData?.submittedAt,
                endedAt: visitData?.endedAt
              });
            }}
            className="w-full sm:w-auto rounded-10px font-semibold!"
          />
        </div>
      </div>
    );
  }

  const isRedirectingToQueued =
    Boolean(visitId) && visitData?.status === SHIFT_STATUS.PENDING_CLOCKIN;
  const shiftStatusBadge = getShiftStatusBadgeProps(
    visitData as NewShiftSchemaType | undefined,
    shiftState,
    t
  );
  const isCreateShiftModal =
    isModalPresentation && !isEditMode && shiftState === shiftStates.FRESH;
  const isScheduledShiftEdit =
    isModalPresentation &&
    isEditMode &&
    visitData?.status === SHIFT_STATUS.SCHEDULED;
  const isAwaitingRunningConfirmation =
    isShiftStartLocationLoading && visitData?.status !== SHIFT_STATUS.RUNNING;
  const showForgottenShiftBanner =
    shiftState === shiftStates.RUNNING &&
    Boolean(visitData) &&
    isShiftPastScheduledEnd(visitData as NewShiftSchemaType);
  const shiftStartOverlayMessage = t(
    'newShift.sections.fetchingLocationDetails'
  );

  // Keep the broad create-shift modal mounted while clock-in resolves location
  // and creates the visit — swapping to a skeleton collapses modal width and
  // feels like a second, smaller popup before Current Shift.
  if (isRedirectingToQueued) {
    return <ShiftStartLocationOverlay />;
  }

  return (
    <div
      className={clsx(
        'relative flex flex-col',
        isModalPresentation
          ? 'min-h-0 flex-1 overflow-hidden'
          : // The layout's scroll area gives its child `min-h-0`; without
            // `shrink-0` the page shrinks to the viewport, the form overflows
            // it and the action footer lands on top of the form fields.
            // Phone padding also lifts the footer clear of the help-chat FAB,
            // which floats just above the DSP bottom nav.
            clsx('shrink-0 gap-5', NEW_SHIFT_PAGE_BOTTOM_CLEARANCE_CLASS)
      )}
    >
      <ShiftSubmittingOverlay
        isActive={isShiftSubmitting || isAwaitingRunningConfirmation}
        message={
          isAwaitingRunningConfirmation
            ? shiftStartOverlayMessage
            : shiftSubmittingMessage
        }
      >
        <div
          className={clsx(
            'flex flex-col gap-5',
            // Clearance so the fixed Clock Out pill does not cover the last field.
            (shiftState === shiftStates.RUNNING || isTimeEntryMode) &&
              (isModalPresentation ? 'pb-20' : 'pb-40 md:pb-28'),
            isModalPresentation &&
              'flex-1 overflow-y-auto px-5 py-5 scrollbar-thin-v',
            (isCurrentShiftPage || isTimeEntryDocumentation) && 'gap-4'
          )}
        >
          {isEditingContext && (
            <div
              className={clsx(
                'rounded-lg border px-4 py-3 sm:px-5 sm:py-3.5 text-sm flex items-center gap-3 flex-wrap',
                isModalPresentation
                  ? 'border-border bg-muted/40 text-foreground dark:bg-background'
                  : 'border-primary/40 bg-primary/10 text-foreground'
              )}
            >
              {!isModalPresentation ? (
                <span className="font-semibold">
                  {t('newShift.editingShift')}
                </span>
              ) : null}
              <span
                className={clsx(
                  'px-2.5 py-0.5 rounded-full text-xs font-medium',
                  shiftStatusBadge.className
                )}
              >
                {shiftStatusBadge.label}
              </span>
              {hasIncompleteItems && actionableCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300">
                  {t('newShift.sections.shiftCarePlanIncomplete')}
                </span>
              )}
              {Boolean(
                (visitData as Record<string, unknown> | undefined)
                  ?.hasTimeOverlap
              ) && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300">
                  {t('newShift.sections.overlapping')}
                </span>
              )}
              <span
                className={clsx(
                  'text-muted-foreground',
                  isModalPresentation && 'dark:text-white/70'
                )}
              >
                {isModalPresentation
                  ? isScheduledShiftEdit
                    ? t('newShift.sections.editingReviewScheduled')
                    : t('newShift.sections.editingUpdateModal')
                  : t('newShift.sections.editingMakeChanges')}
              </span>
            </div>
          )}
          {showForgottenShiftBanner && (
            <div className="rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-foreground">
              <p className="font-semibold">{t('newShift.shiftStillOpen')}</p>
              <p className="mt-1 text-muted-foreground">
                {t('newShift.shiftStillOpenBeforeEndTime')}
                <span className="font-medium text-foreground">
                  {t('newShift.endTime')}
                </span>
                {t('newShift.shiftStillOpenAfterEndTime')}
              </p>
            </div>
          )}
          {showOngoingShiftWorkspace ? (
            <div className="order-0 flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 sm:px-5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-peach-50 text-dsp-link">
                <Icon name="singleuser" className="icon-wrapper h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  {t('currentShift.clientLabel', { defaultValue: 'Client' })}
                </p>
                <p className="truncate text-[17px] font-semibold leading-6 text-foreground sm:text-lg">
                  {selectedClientName ||
                    String(
                      (visitData as { clientName?: string } | undefined)
                        ?.clientName ?? ''
                    ).trim() ||
                    reportIncidentClientName}
                </p>
              </div>
              {!isTimeEntryMode ? (
                <ShiftPauseIntervalsStrip intervals={pauseIntervals} />
              ) : null}
            </div>
          ) : null}
          {!hideHeader && (
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Icon
                  name="backarrow"
                  onClick={() =>
                    isEditMode ? Navigate(previousRoute) : leaveShiftPage()
                  }
                  className="cursor-pointer shrink-0"
                />
                <h4 className="text-base font-semibold leading-5 text-foreground truncate">
                  {isEditingContext
                    ? t('newShift.editingShift')
                    : isModalPresentation
                      ? t('newShift.sections.addNewShift')
                      : t('newShift.sections.createNewShift')}
                </h4>
                <input type="hidden" {...register('draft')} />
              </div>
              <div className="flex shrink-0 items-center gap-3">
                {isCurrentShiftPage &&
                shiftState === shiftStates.RUNNING &&
                previousSessionReview.showHeaderButton ? (
                  <button
                    type="button"
                    onClick={() => previousSessionReview.openPreview()}
                    className="text-sm font-medium text-primary hover:underline whitespace-nowrap"
                  >
                    {t('newShift.previousSessionReview.headerButton')}
                  </button>
                ) : null}
                {shiftHandoff.showAcknowledgedButton ? (
                  <button
                    type="button"
                    onClick={() => void shiftHandoff.openReview()}
                    className="text-sm font-medium text-destructive hover:underline whitespace-nowrap"
                  >
                    {t('newShift.sections.acknowledgedHandoffNote')}
                  </button>
                ) : null}
              </div>
            </div>
          )}
          {hideHeader ? <input type="hidden" {...register('draft')} /> : null}
          {isCurrentShiftPage || isTimeEntryMode ? (
            <input type="hidden" {...register('address')} />
          ) : (
            <div
              className={clsx(
                isModalPresentation
                  ? MODAL_PANEL_CLASS
                  : 'flex flex-col gap-5 bg-card border border-border p-4 sm:p-5 rounded-2xl'
              )}
            >
              <div>
                <h4
                  className={clsx(
                    isModalPresentation
                      ? MODAL_SECTION_TITLE
                      : 'text-13px sm:text-sm font-semibold text-foreground uppercase tracking-wider'
                  )}
                >
                  {isModalPresentation
                    ? t('newShift.sections.clientLocation')
                    : t('newShift.sections.clientLocationLower')}
                </h4>
                {isModalPresentation ? (
                  <p className={clsx('mt-1', MODAL_SECTION_SUBTITLE)}>
                    {isScheduledShiftEdit
                      ? t('newShift.sections.clientLocationScheduledHint')
                      : t('newShift.sections.clientLocationSelectHint')}
                  </p>
                ) : null}
              </div>
              <div
                className={clsx(
                  'flex flex-col gap-5',
                  isModalPresentation && 'md:grid md:grid-cols-2 md:gap-4'
                )}
              >
                <Select
                  options={patientOptions}
                  label={t('newShift.clientLabel')}
                  isRequired={true}
                  labelClassName={
                    isModalPresentation
                      ? 'text-foreground dark:text-white/90'
                      : undefined
                  }
                  isDisabled={
                    isScheduledShiftEdit || shiftState !== shiftStates.FRESH
                  }
                  name="clientId"
                  isMulti={false}
                  isLoading={isPatientOptionsLoading}
                  error={errors.clientId?.message}
                  value={
                    patientOptions?.find(
                      (opt) => opt.value === watch('clientId')
                    ) || null
                  }
                  onChange={(e) => {
                    if (e?.value) {
                      setValue('clientId', e.value, { shouldValidate: true });
                    }
                    if (e?.address && (!isOngoingRoute || isEditMode)) {
                      setValue('address', e.address, { shouldValidate: true });
                    }
                  }}
                />
                <AddressAutocompleteInput
                  label={
                    isOngoingRoute
                      ? t('clockInWizard.addressLabel')
                      : isModalPresentation
                        ? t('newShift.sections.addressAutoFilled')
                        : t('newShift.sections.addressAutofilled')
                  }
                  labelClassName={
                    isModalPresentation
                      ? 'text-foreground dark:text-white/90'
                      : undefined
                  }
                  isDisabled={!isOngoingRoute}
                  value={watch('address') || ''}
                  onChange={(address) =>
                    setValue('address', address, {
                      shouldDirty: true,
                      shouldValidate: true
                    })
                  }
                  placeholder={t('newShift.addressPlaceholder')}
                  error={errors.address?.message}
                />
              </div>
              {canViewGps && !isModalPresentation && (
                <div className="text-end">
                  <p className="text-muted-foreground text-sm font-normal  block leading-5">
                    {t('newShift.sections.accuracy')} :{' '}
                    {liveLocation?.accuracy
                      ? `~${liveLocation?.accuracy.toFixed(2)}m `
                      : t('newShift.sections.useGpsForAccuracy')}
                    {liveLocation?.accuracy
                      ? liveLocation.accuracy <= 50
                        ? t('newShift.sections.accuracyGood')
                        : t('newShift.sections.accuracyBad')
                      : ''}
                  </p>
                  <p className="text-muted-foreground text-sm font-normal  block leading-5">
                    {t('newShift.sections.distance')} : {distance}
                  </p>
                  <p className="text-muted-foreground text-sm font-normal  block leading-5">
                    {t('newShift.sections.liveLocation')} :{' '}
                    {liveLocation?.latitude} {liveLocation?.longitude}
                  </p>
                </div>
              )}
            </div>
          )}
          {isTimeEntryMode ? (
            <TimeEntryTimingSection
              startedAt={watch('startedAt') || ''}
              endedAt={watch('endedAt') || ''}
              onStartedAtChange={(value) =>
                setValue('startedAt', value, {
                  shouldDirty: true,
                  shouldValidate: true
                })
              }
              onEndedAtChange={(value) =>
                setValue('endedAt', value, {
                  shouldDirty: true,
                  shouldValidate: true
                })
              }
              lunchRows={timeEntryLunchRows}
              breakRows={timeEntryBreakRows}
              onLunchRowsChange={setTimeEntryLunchRows}
              onBreakRowsChange={setTimeEntryBreakRows}
              startedAtError={errors.startedAt?.message}
              endedAtError={errors.endedAt?.message}
              disabled={isShiftSubmitting || isShiftLocked}
            />
          ) : null}
          {!isCurrentShiftPage && !isTimeEntryMode ? (
            <div
              className={clsx(
                isModalPresentation
                  ? MODAL_PANEL_CLASS
                  : 'flex flex-col gap-5 bg-card border border-border p-4 sm:p-5 rounded-2xl'
              )}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h4
                    className={clsx(
                      isModalPresentation
                        ? MODAL_SECTION_TITLE
                        : 'text-13px sm:text-sm font-semibold text-foreground uppercase tracking-wider'
                    )}
                  >
                    {isModalPresentation
                      ? t('newShift.sections.timingService')
                      : t('newShift.sections.timingServiceLower')}
                  </h4>
                </div>
                {shiftState === shiftStates.RUNNING && watch('clientId') && (
                  <Button
                    type="button"
                    variant="outline"
                    title={t('newShift.viewRiskPlan')}
                    onClick={() => setIsRiskPlanModalOpen(true)}
                    icon={<Icon name="doc" className="icon-wrapper w-4 h-4" />}
                    isIconFirst
                    className="rounded-10px font-medium! w-full sm:w-auto shrink-0"
                  />
                )}
              </div>
              {/* Scheduled Start/End editable fields temporarily removed for clock-in
                create/ongoing (was gated with `false &&`, which fails eslint).
                Read-only scheduled labels below still render when present. */}

              {/* Keep read-only scheduled labels when a scheduled shift already has them */}
              {!isOngoingRoute &&
                (persistedScheduledStartAt || persistedScheduledEndAt) && (
                  <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-4 pb-4 border-b border-border">
                    {persistedScheduledStartAt && (
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-normal text-muted-foreground">
                          {t('newShift.sections.scheduledStartLabel')}
                        </span>
                        <span className="text-sm font-medium text-foreground">
                          {formatDateTime12Hour(persistedScheduledStartAt)}
                        </span>
                      </div>
                    )}
                    {persistedScheduledEndAt && (
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-normal text-muted-foreground">
                          {t('newShift.sections.scheduledEndLabel')}
                        </span>
                        <span className="text-sm font-medium text-foreground">
                          {formatDateTime12Hour(persistedScheduledEndAt)}
                        </span>
                      </div>
                    )}
                  </div>
                )}

              <div
                className={clsx(
                  'grid grid-cols-1 gap-5 sm:grid-cols-2',
                  !isModalPresentation &&
                    'sm:divide-x sm:divide-border sm:gap-0'
                )}
              >
                <div
                  id="shift-started-field"
                  className={clsx(
                    'flex flex-col gap-2',
                    !isModalPresentation && 'sm:pr-5'
                  )}
                >
                  <span className="text-xs font-medium text-muted-foreground">
                    {isModalPresentation
                      ? t('newShift.sections.shiftStarts')
                      : t('newShift.sections.shiftStarted')}
                  </span>
                  <span
                    className={clsx(
                      isModalPresentation
                        ? 'text-xl font-semibold text-foreground tabular-nums'
                        : 'text-2xl sm:text-3xl font-semibold text-foreground tabular-nums leading-tight',
                      errors.startedAt?.message && 'text-destructive'
                    )}
                  >
                    {formatTime12Hour(watch('startedAt') || '') || '—'}
                  </span>
                  {(shiftState === shiftStates.FRESH ||
                    shiftState === shiftStates.RUNNING ||
                    shiftState === shiftStates.ENDED) && (
                    <Button
                      onClick={handleShiftButton}
                      variant={isModalPresentation ? 'none' : 'outline'}
                      title={
                        isShiftStartLocationLoading
                          ? t('newShift.sections.fetchingLocation')
                          : t('newShift.startTime')
                      }
                      className={clsx(
                        'w-full font-medium! mt-1',
                        isModalPresentation
                          ? shiftState === shiftStates.FRESH
                            ? MODAL_GREEN_BTN_CLASS
                            : MODAL_MUTED_BTN_CLASS
                          : 'sm:w-fit rounded-10px',
                        errors.startedAt?.message &&
                          !isModalPresentation &&
                          'border-destructive!'
                      )}
                      isDisabled={
                        shiftState !== shiftStates.FRESH ||
                        isShiftStartLocationLoading
                      }
                    />
                  )}
                  {errors.startedAt?.message && (
                    <p className="text-red-500 text-xs mt-1">
                      {errors.startedAt.message}
                    </p>
                  )}
                </div>
                <div
                  id="shift-ended-field"
                  className={clsx(
                    'flex flex-col gap-2',
                    isModalPresentation
                      ? ''
                      : 'sm:pl-5 pt-4 border-t border-border sm:border-t-0 sm:pt-0'
                  )}
                >
                  <span className="text-xs font-medium text-muted-foreground">
                    {t('newShift.sections.shiftEnds')}
                  </span>
                  <span
                    className={clsx(
                      isModalPresentation
                        ? 'text-xl font-semibold text-foreground tabular-nums'
                        : 'text-2xl sm:text-3xl font-semibold text-foreground tabular-nums leading-tight',
                      errors.endedAt?.message && 'text-destructive'
                    )}
                  >
                    {shiftState === shiftStates.RUNNING
                      ? '—'
                      : formatTime12Hour(watch('endedAt') || '') || '—'}
                  </span>
                  {(shiftState === shiftStates.FRESH ||
                    shiftState === shiftStates.ENDED) && (
                    <Button
                      onClick={handleShiftButton}
                      variant={isModalPresentation ? 'none' : 'outline'}
                      title={t('newShift.endTime')}
                      className={clsx(
                        'w-full font-medium! mt-1',
                        isModalPresentation
                          ? MODAL_MUTED_BTN_CLASS
                          : 'sm:w-fit rounded-10px',
                        errors.endedAt?.message &&
                          !isModalPresentation &&
                          'border-destructive!'
                      )}
                      isDisabled
                    />
                  )}
                  {errors.endedAt?.message && (
                    <p className="text-red-500 text-xs mt-1">
                      {errors.endedAt.message}
                    </p>
                  )}
                </div>
              </div>

              {/* Start/End location maps — DSP Current Shift + create modal, and admins on page. */}
              {showShiftLocationMaps && (
                <div
                  className={clsx(
                    'grid grid-cols-1 gap-3',
                    isModalPresentation ? 'md:grid-cols-2' : 'md:grid-cols-2'
                  )}
                >
                  <div className="relative rounded-14px overflow-hidden border border-border h-[120px] sm:h-[146px]">
                    {[shiftStates.RUNNING, shiftStates.ENDED].includes(
                      shiftState as typeof shiftStates.RUNNING
                    ) && coordinates ? (
                      <div className="w-full h-full">
                        <span className="absolute right-2 bottom-2 z-10 rounded-md bg-card border border-border text-foreground text-11px font-semibold px-2 py-0.5 shadow-sm pointer-events-none flex items-center gap-1">
                          🟢 {t('newShift.sections.mapStart')}
                        </span>
                        <MapBox
                          lat={coordinates.latitude}
                          long={coordinates.longitude}
                          accuracy={coordinates.accuracy}
                          zoom={13}
                        />
                      </div>
                    ) : (
                      <div className="h-full w-full flex items-center justify-center bg-muted bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-[size:24px_24px] bg-[position:calc(50%-12px)_calc(50%-12px)] text-muted-foreground text-sm relative">
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-primary" />
                        <span className="bg-card/90 px-2 py-1 rounded bg-opacity-70 mt-6 text-xs text-muted-foreground">
                          {t('newShift.sections.gpsUnavailable')}
                        </span>
                        <span className="absolute right-2 bottom-2 z-10 rounded-md bg-card border border-border text-muted-foreground text-11px font-medium px-2 py-0.5 shadow-sm pointer-events-none flex items-center gap-1">
                          ◎ {t('newShift.sections.mapStart')}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="relative rounded-14px overflow-hidden border border-border h-[120px] sm:h-[146px]">
                    {shiftState === shiftStates.ENDED && endCoords ? (
                      <div className="w-full h-full">
                        <span className="absolute right-2 bottom-2 z-10 rounded-md bg-card border border-border text-foreground text-11px font-semibold px-2 py-0.5 shadow-sm pointer-events-none flex items-center gap-1">
                          🔴 {t('newShift.sections.mapEnd')}
                        </span>
                        <MapBox
                          lat={endCoords.latitude}
                          long={endCoords.longitude}
                          accuracy={endCoords.accuracy}
                          zoom={13}
                        />
                      </div>
                    ) : shiftState === shiftStates.ENDED &&
                      !endCoords &&
                      coordinates ? (
                      <div className="w-full h-full">
                        <span className="absolute right-2 bottom-2 z-10 rounded-md bg-card border border-border text-foreground text-11px font-semibold px-2 py-0.5 shadow-sm pointer-events-none flex items-center gap-1">
                          🔴 {t('newShift.sections.mapEnd')}
                        </span>
                        <MapBox
                          lat={coordinates.latitude}
                          long={coordinates.longitude}
                          accuracy={coordinates.accuracy}
                          zoom={13}
                        />
                        <p className="text-11px text-muted-foreground px-2 py-1 bg-card/90 absolute bottom-0 left-0">
                          {t('newShift.sections.clockInLocationFallback')}
                        </p>
                      </div>
                    ) : (
                      <div className="h-full w-full flex items-center justify-center bg-muted bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-[size:24px_24px] bg-[position:calc(50%-12px)_calc(50%-12px)] text-muted-foreground text-sm relative">
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-destructive" />
                        <span className="bg-card/90 px-2 py-1 rounded bg-opacity-70 mt-6 text-xs text-muted-foreground">
                          {t('newShift.sections.gpsUnavailable')}
                        </span>
                        <span className="absolute right-2 bottom-2 z-10 rounded-md bg-card border border-border text-muted-foreground text-11px font-medium px-2 py-0.5 shadow-sm pointer-events-none flex items-center gap-1">
                          ◎ {t('newShift.sections.mapEnd')}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {shiftState !== shiftStates.FRESH &&
                (shiftState === shiftStates.RUNNING ||
                  shiftState === shiftStates.ENDED) && (
                  <div className="flex flex-col gap-3">
                    <ShiftElapsedTimers
                      shiftRunning={shiftState === shiftStates.RUNNING}
                      startedAt={startedAt}
                      endedAt={endedAt}
                      scheduledStartAt={persistedScheduledStartAt}
                      scheduledEndAt={persistedScheduledEndAt}
                      completedLunchSeconds={completedLunchSeconds}
                      completedBreakSeconds={completedBreakSeconds}
                      activeLunchStartedAt={activeLunchStartedAt}
                      activeBreakStartedAt={activeBreakStartedAt}
                    />

                    {shiftState === shiftStates.RUNNING && (
                      <div className="grid grid-cols-2 gap-3">
                        <Button
                          type="button"
                          variant={activeLunchStartedAt ? 'filled' : 'outline'}
                          title={
                            breakActionLoading === 'lunch'
                              ? activeLunchStartedAt
                                ? t('newShift.confirmations.endingLunch')
                                : t('newShift.confirmations.startingLunch')
                              : activeLunchStartedAt
                                ? t('newShift.confirmations.endLunch')
                                : t('newShift.confirmations.lunchButton')
                          }
                          isLoading={breakActionLoading === 'lunch'}
                          isDisabled={
                            breakActionLoading !== null ||
                            Boolean(activeBreakStartedAt)
                          }
                          onClick={handleLunchToggle}
                          className="w-full rounded-xl font-medium! py-2.5!"
                        />
                        <Button
                          type="button"
                          variant={activeBreakStartedAt ? 'filled' : 'outline'}
                          title={
                            breakActionLoading === 'break'
                              ? activeBreakStartedAt
                                ? t('newShift.confirmations.endingBreak')
                                : t('newShift.confirmations.startingBreak')
                              : activeBreakStartedAt
                                ? t('newShift.confirmations.endBreak')
                                : t('newShift.sections.break')
                          }
                          isLoading={breakActionLoading === 'break'}
                          isDisabled={
                            breakActionLoading !== null ||
                            Boolean(activeLunchStartedAt)
                          }
                          onClick={handleBreakToggle}
                          className="w-full rounded-xl font-medium! py-2.5!"
                        />
                        {isAdminOnlyShift ? null : (
                          <Button
                            type="button"
                            variant="none"
                            title={
                              activeAdminStartedAt
                                ? t('headerBar.dsp', { defaultValue: 'DSP' })
                                : t('headerBar.admin', {
                                    defaultValue: 'Admin'
                                  })
                            }
                            isLoading={breakActionLoading === 'admin'}
                            isDisabled={
                              breakActionLoading !== null ||
                              Boolean(activeLunchStartedAt) ||
                              Boolean(activeBreakStartedAt)
                            }
                            onClick={() => void handleAdminToggle()}
                            className={
                              activeAdminStartedAt
                                ? 'col-span-2 w-full rounded-xl border border-emerald-600 bg-emerald-600 py-2.5! font-semibold! text-white hover:bg-emerald-700'
                                : 'col-span-2 w-full rounded-xl border border-violet-400 bg-violet-50 py-2.5! font-semibold! text-violet-900 hover:bg-violet-100 dark:border-violet-500 dark:bg-violet-950/40 dark:text-violet-100 dark:hover:bg-violet-900/50'
                            }
                          />
                        )}
                      </div>
                    )}
                  </div>
                )}

              <div className="flex flex-col gap-4 pt-5 border-t border-border">
                <div
                  id="notes-field"
                  className={clsx(
                    'relative flex flex-col gap-2.5 scroll-mt-24',
                    aiMissingCarePlanLabels.length > 0 &&
                      'rounded-xl ring-2 ring-amber-500/70 ring-offset-2 ring-offset-background'
                  )}
                  data-ai-missing-docs={
                    aiMissingCarePlanLabels.length > 0 ? 'true' : undefined
                  }
                >
                  <VoiceTextField
                    ref={shiftNotesFieldRef}
                    id="new-shift-notes"
                    label={
                      isOngoingRoute
                        ? t('newShift.shiftNotesLabel')
                        : t('newShift.notes')
                    }
                    showStatus
                    showReset
                    placeholder={
                      isOngoingRoute
                        ? t('newShift.shiftSummaryLabel')
                        : t('newShift.visitNotesPlaceholder')
                    }
                    name="notes"
                    error={errors?.notes?.message}
                    value={watch('notes') || ''}
                    onChange={handleShiftNotesChange}
                    onKeyDown={handleShiftNotesKeyDown}
                    endAdornment={shiftNotesAddButton}
                    hint={
                      isOngoingRoute
                        ? t('newShift.shiftSummaryHint')
                        : undefined
                    }
                    fieldClassName="w-full py-3 px-4 border border-solid border-border rounded-14px text-base text-foreground bg-input-background placeholder:text-muted-foreground focus:outline-1 focus:outline-primary transition-all ease-in-out duration-300 min-h-[160px] sm:min-h-[200px]"
                  />
                </div>
              </div>
            </div>
          ) : showOngoingShiftWorkspace ? (
            <div
              id="notes-field"
              className={clsx(
                'relative flex flex-col gap-2.5 scroll-mt-24 rounded-2xl border bg-card p-4 sm:p-5',
                aiMissingCarePlanLabels.length > 0
                  ? 'border-amber-500 ring-2 ring-amber-500/70'
                  : 'border-border'
              )}
              style={
                dspViewFlexOrder
                  ? { order: dspViewFlexOrder.shiftNotes }
                  : undefined
              }
              data-ai-missing-docs={
                aiMissingCarePlanLabels.length > 0 ? 'true' : undefined
              }
            >
              <VoiceTextField
                ref={shiftNotesFieldRef}
                id="new-shift-notes-ongoing"
                label={t('newShift.shiftNotesLabel')}
                showStatus
                showReset
                placeholder={t('newShift.shiftSummaryLabel')}
                name="notes"
                error={errors?.notes?.message}
                value={watch('notes') || ''}
                onChange={handleShiftNotesChange}
                onKeyDown={handleShiftNotesKeyDown}
                endAdornment={shiftNotesAddButton}
                hint={t('newShift.shiftSummaryHint')}
                fieldClassName="w-full py-3 px-4 border border-solid border-border rounded-14px text-base text-foreground bg-input-background placeholder:text-muted-foreground focus:outline-1 focus:outline-primary transition-all ease-in-out duration-300 min-h-[160px] sm:min-h-[200px]"
              />
            </div>
          ) : null}
          <div
            className={clsx(
              isModalPresentation && 'grid grid-cols-1 gap-5 lg:grid-cols-2',
              !isModalPresentation &&
                (isCurrentShiftPage || isTimeEntryDocumentation
                  ? 'flex flex-col gap-4'
                  : 'flex flex-col gap-5')
            )}
            style={
              dspViewFlexOrder ? { order: dspViewFlexOrder.photo } : undefined
            }
          >
            <div
              className={clsx(
                isModalPresentation
                  ? MODAL_PANEL_CLASS
                  : 'flex flex-col gap-5 bg-card border border-border p-4 sm:p-5 rounded-2xl'
              )}
            >
              <div>
                <h4
                  className={clsx(
                    isModalPresentation
                      ? MODAL_SECTION_TITLE
                      : 'text-13px sm:text-sm font-semibold text-foreground uppercase tracking-wider'
                  )}
                >
                  {isModalPresentation
                    ? t('newShift.sections.photoOptional')
                    : t('newShift.sections.photo')}
                </h4>
                {isModalPresentation ? (
                  <p className={clsx('mt-1', MODAL_SECTION_SUBTITLE)}>
                    {t('newShift.sections.photoHint')}
                  </p>
                ) : null}
              </div>
              <ImagePicker
                value={pickerImages.length ? pickerImages : null}
                filePaths={formFilePaths}
                onChange={handleImageChange}
                error={errors.image?.message}
                blurryImageKeys={blurryImageKeys}
                blurWarningMessage={getShiftPhotoBlurWarning()}
              />
            </div>
          </div>
          {peerDocumentation.data &&
            shiftState === shiftStates.RUNNING &&
            (() => {
              const peer = peerDocumentation.data as {
                peerDspName: string;
                carePlanItems: import('@api/types/shiftCarePlan.dto').ShiftCarePlanItemDTO[];
                evidence: import('@api/types/shiftEvidence.dto').ShiftEvidenceDTO[];
              };
              return (
                <div
                  className={clsx(
                    (isCurrentShiftPage || isTimeEntryDocumentation) &&
                      'order-2'
                  )}
                >
                  <PeerDocumentationReadOnly
                    peerDspName={peer.peerDspName}
                    carePlanItems={peer.carePlanItems}
                    evidence={peer.evidence}
                  />
                </div>
              );
            })()}
          {/* Current Shift RUNNING doc order comes from org dspViewBlockOrder. */}
          {selectedClientId &&
            (shiftState !== shiftStates.FRESH || isTimeEntryMode) &&
            actionableCount > 0 && (
              <div
                id="shift-care-plan-checklist"
                style={
                  dspViewFlexOrder
                    ? { order: dspViewFlexOrder.carePlan }
                    : undefined
                }
              >
                <ShiftCarePlanChecklist
                  items={allShiftCarePlanItems}
                  disabled={isShiftLocked || isShiftSubmitting}
                  highlightIncomplete={showCarePlanValidationError}
                  highlightLabels={aiMissingCarePlanLabels}
                  clientId={selectedClientId}
                  documentLinkBySourceKey={carePlanDocumentLinkMap}
                  onItemChange={handleItemChange}
                  oneSummaryCategories={
                    sectionSummaryState.oneSummaryCategories
                  }
                  sectionSummaries={sectionSummaryState.sectionSummaries}
                  onSectionSummaryChange={handleSectionSummaryChange}
                  aiAssist={
                    isTimeEntryMode
                      ? undefined
                      : {
                          onGenerate: carePlanAiAssist.generateSuggestion,
                          onAccept: carePlanAiAssist.acceptSuggestion,
                          onReject: carePlanAiAssist.rejectSuggestion,
                          onCommentEdited: carePlanAiAssist.handleCommentEdited,
                          getDisplayStatus: carePlanAiAssist.getDisplayStatus,
                          getPendingSuggestion:
                            carePlanAiAssist.getPendingSuggestion,
                          clearPendingSuggestion:
                            carePlanAiAssist.clearPendingSuggestion,
                          statusTags: carePlanAiAssist.statusTags,
                          isGeneratingItem: carePlanAiAssist.isGeneratingItem
                        }
                  }
                />
              </div>
            )}
          {visitId && (shiftState !== shiftStates.FRESH || isTimeEntryMode) && (
            <div
              style={
                dspViewFlexOrder
                  ? { order: dspViewFlexOrder.notepad }
                  : undefined
              }
            >
              <ShiftNotepad
                entries={notepadEntries}
                disabled={isShiftLocked || isShiftSubmitting}
                onAdd={addNotepadEntry}
                onUpdate={updateNotepadEntry}
              />
            </div>
          )}
          {showOngoingShiftWorkspace && !isTimeEntryMode && (
            <div
              className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:flex-wrap sm:p-5"
              style={
                dspViewFlexOrder
                  ? { order: dspViewFlexOrder.aiSummary }
                  : undefined
              }
            >
              <Button
                type="button"
                variant="outline"
                title={t('newShift.aiSuggestedSummary', {
                  defaultValue: 'AI Suggested Summary'
                })}
                onClick={() => void handleAiSuggestedSummary()}
                isLoading={isGeneratingAiSummary}
                isDisabled={aiSummaryControls.originalDisabled}
                className="w-full rounded-10px font-medium! sm:w-auto"
              />
              {aiSummaryControls.showFollowUpActions && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    title={t('newShift.aiSummaryMode.append', {
                      defaultValue: 'Add to AI Summary'
                    })}
                    tooltip={t('newShift.aiSummaryMode.appendTooltip', {
                      defaultValue:
                        'Keeps your note and adds only the details you have not written yet.'
                    })}
                    onClick={() => void runAiSuggestedSummary('append')}
                    isLoading={aiSummaryControls.appendLoading}
                    isDisabled={aiSummaryControls.actionsDisabled}
                    className="w-full rounded-10px font-medium! sm:w-auto"
                  />
                  <Button
                    type="button"
                    variant="filled"
                    title={t('newShift.aiSummaryMode.rewrite', {
                      defaultValue: 'Re-write AI Summary'
                    })}
                    tooltip={t('newShift.aiSummaryMode.rewriteTooltip', {
                      defaultValue:
                        'Replaces your whole shift note with a new AI draft.'
                    })}
                    onClick={() => void runAiSuggestedSummary('rewrite')}
                    isLoading={aiSummaryControls.rewriteLoading}
                    isDisabled={aiSummaryControls.actionsDisabled}
                    className="w-full rounded-10px font-medium! sm:w-auto"
                  />
                </>
              )}
              <Button
                type="button"
                variant="outline"
                title={t('newShift.aiNoteReview.action')}
                tooltip={t('newShift.aiNoteReview.actionTooltip')}
                onClick={() => void handleAiNoteReview()}
                isLoading={aiNoteReviewStatus === 'loading'}
                isDisabled={
                  aiNoteReviewStatus === 'loading' ||
                  isGeneratingAiSummary ||
                  isShiftLocked ||
                  !shiftNotesValue.trim()
                }
                className="w-full rounded-10px font-medium! sm:w-auto"
              />
              {aiNoteReviewStatus ? (
                <AiNoteReviewPanel
                  status={aiNoteReviewStatus}
                  suggestion={aiNoteReviewSuggestion}
                  onApply={applyAiNoteReviewSuggestion}
                  onKeepOriginal={closeAiNoteReview}
                  onRetry={() => void handleAiNoteReview()}
                />
              ) : null}
            </div>
          )}
          {selectedClientId && shiftCarePlan && !showOngoingShiftWorkspace && (
            <div
              key={shiftCarePlan.id}
              className="flex flex-col gap-5 bg-card border border-border p-4 sm:p-5 rounded-2xl"
            >
              <h4 className="text-13px sm:text-sm font-semibold text-foreground uppercase tracking-wider">
                {t('newShift.sections.carePlanTitle', {
                  name:
                    shiftCarePlan.template?.name ??
                    t('newShift.sections.carePlanFallback')
                })}
              </h4>
              <p className="text-xs text-muted-foreground -mt-3">
                {t('newShift.sections.carePlanVersion', {
                  version: shiftCarePlan.templateVersion?.version ?? '—'
                })}
              </p>
              {shiftCarePlan.templateVersion?.schema ? (
                <div className="rounded-lg border border-border bg-muted/30 p-3 overflow-y-auto max-h-[50vh]">
                  <FormRenderer
                    schema={shiftCarePlan.templateVersion.schema}
                    mode="preview"
                    initialValues={shiftCarePlan.data}
                  />
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {t('newShift.sections.noCarePlanData')}
                </p>
              )}
            </div>
          )}
          {showOngoingShiftWorkspace && !isTimeEntryMode && visitId ? (
            <div
              style={
                dspViewFlexOrder
                  ? { order: dspViewFlexOrder.medicalProfessionalVisits }
                  : undefined
              }
            >
              <MedicalProfessionalVisitsSection
                entries={medicalProfessionalVisits}
                disabled={isShiftLocked || isShiftSubmitting}
                onAdd={addMedicalProfessionalVisit}
              />
            </div>
          ) : null}
          {showOngoingShiftWorkspace && !isTimeEntryMode && (
            <div
              className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:p-5"
              style={
                dspViewFlexOrder
                  ? { order: dspViewFlexOrder.reviewPlans }
                  : undefined
              }
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Button
                  type="button"
                  variant="outline"
                  title={t('newShift.sections.newBehaviorPresented', {
                    defaultValue: 'New Behavior Presented'
                  })}
                  onClick={() => {
                    if (!visitId) return;
                    setIsNewBehaviorPresentedOpen(true);
                  }}
                  isDisabled={!visitId}
                  className="w-full rounded-10px font-medium! sm:w-auto"
                />
                <Button
                  type="button"
                  variant="outline"
                  title={t('newShift.reviewCarePlan', {
                    defaultValue: 'Review Care Supports'
                  })}
                  onClick={() => setCarePlanReviewMode('choice')}
                  className="w-full rounded-10px font-medium! sm:w-auto"
                />
                <Button
                  type="button"
                  variant="outline"
                  title={t('newShift.reviewRiskPlan', {
                    defaultValue: 'Review Risk Plan'
                  })}
                  onClick={() => setRiskPlanReviewMode('choice')}
                  className="w-full rounded-10px font-medium! sm:w-auto"
                />
              </div>
              {shiftBehaviorReports.length > 0 && (
                <div className="rounded-xl border border-border bg-muted/30 p-3">
                  <p className="mb-2 text-sm font-medium text-foreground">
                    {t('newShift.sections.newBehaviorPresentedSubmitted', {
                      defaultValue: 'New Behavior Presented This Shift'
                    })}
                  </p>
                  <ul className="flex flex-col gap-2">
                    {shiftBehaviorReports.map((report) => (
                      <li
                        key={report.id}
                        className="rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground"
                      >
                        <p className="whitespace-pre-wrap break-words">
                          {report.description}
                        </p>
                        {report.createdAt ? (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {formatTime12Hour(report.createdAt)}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
          {showOngoingShiftWorkspace &&
            !isTimeEntryMode &&
            medicationSupportRequired && (
              <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    className="checkbox_icon mt-1 size-4 appearance-none border-2 border-border rounded-md bg-input-background checked:bg-primary checked:border-primary focus:ring-2 focus:ring-primary/30 cursor-pointer"
                    checked={Boolean(watch('medicationSupportProvided'))}
                    onChange={(e) =>
                      setValue('medicationSupportProvided', e.target.checked, {
                        shouldDirty: true
                      })
                    }
                  />
                  <span>
                    <span className="text-sm font-medium text-foreground block">
                      {t('newShift.medicationSupportProvided')}
                    </span>
                    <span className="text-xs text-muted-foreground block mt-1">
                      {t('newShift.medicationSupportProvidedHint')}
                    </span>
                  </span>
                </label>
                {watch('medicationSupportProvided') && selectedClientId ? (
                  <MedicationSupportShiftPanel
                    patientId={selectedClientId}
                    dspName={defaultAttestationName}
                  />
                ) : null}
              </div>
            )}
          {showOngoingShiftWorkspace && !isTimeEntryMode && visitId && (
            <div
              className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:flex-wrap sm:p-5"
              style={
                dspViewFlexOrder
                  ? { order: dspViewFlexOrder.reportIncident }
                  : undefined
              }
            >
              <Button
                type="button"
                variant="none"
                id="report-incident-field"
                title={t('newShift.sections.reportIncident')}
                icon={
                  <Icon
                    name="alerttriangle"
                    className="icon-wrapper h-4 w-4 text-current"
                  />
                }
                isIconFirst
                onClick={() => {
                  setReportIncidentShowSuccess(false);
                  setIsReportIncidentOpen(true);
                }}
                className="w-full rounded-10px! border-0! bg-dsp-shift-yellow font-medium! text-foreground! hover:opacity-90 sm:w-auto"
              />
              <Button
                type="button"
                variant="none"
                id="report-emergency-field"
                title={t('newShift.sections.reportEmergency')}
                icon={
                  <Icon
                    name="alerttriangle"
                    className="icon-wrapper h-4 w-4 text-current"
                  />
                }
                isIconFirst
                onClick={() => {
                  setIsReportEmergencyOpen(true);
                }}
                className="w-full rounded-10px! border-0! bg-destructive font-medium! text-destructive-foreground! hover:opacity-90 sm:w-auto"
              />
            </div>
          )}
          {(shiftState !== shiftStates.RUNNING || isTimeEntryMode) && (
            <ShiftAcknowledgement
              methods={methods}
              nameReadOnly={false}
              onSignatureChange={handleSaveSignature}
              variant={isModalPresentation ? 'modal' : 'page'}
              sectionId="attestation-section"
            />
          )}
        </div>
      </ShiftSubmittingOverlay>
      {isTimeEntryMode ? (
        <div className={MODAL_FOOTER_CLASS}>
          <Button
            type="button"
            variant="none"
            title={t('common:buttons.cancel')}
            onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
              e.preventDefault();
              onClose?.();
            }}
            isDisabled={isShiftSubmitting}
            className={MODAL_SECONDARY_BTN_CLASS}
          />
          <Button
            type="button"
            variant="none"
            isLoading={isShiftSubmitting || isEndShiftProcessing}
            title={
              isShiftSubmitting || isEndShiftProcessing
                ? t('timeEntry.submitting', { defaultValue: 'Submitting…' })
                : t('timeEntry.submit', { defaultValue: 'Submit' })
            }
            className={clsx(
              'h-10 min-w-[160px] font-medium!',
              MODAL_GREEN_BTN_CLASS
            )}
            isDisabled={
              isShiftSubmitting || isEndShiftProcessing || isShiftLocked
            }
            onClick={(e: React.MouseEvent<HTMLButtonElement>) =>
              void handleTimeEntrySubmit(e)
            }
          />
        </div>
      ) : isCreateShiftModal ? (
        <div className={MODAL_FOOTER_CLASS}>
          <Button
            type="submit"
            variant="none"
            title={t('newShift.saveDraft')}
            isDisabled={isShiftSubmitting || isCreatePending}
            onClick={(e: React.MouseEvent<HTMLButtonElement>) =>
              handleSaveDraft(e)
            }
            className={MODAL_SECONDARY_BTN_CLASS}
          />
          <Button
            type="submit"
            variant="none"
            title={t('common:buttons.cancel')}
            onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
              e.preventDefault();
              leaveShiftPage();
            }}
            isDisabled={isShiftSubmitting}
            className={MODAL_SECONDARY_BTN_CLASS}
          />
          <Button
            type="submit"
            variant="none"
            isLoading={isShiftSubmitting || isCreatePending}
            title={
              isShiftSubmitting || isCreatePending
                ? t('newShift.scheduling')
                : t('newShift.scheduleShift')
            }
            className={clsx(
              'h-10 min-w-[160px] font-medium!',
              MODAL_GREEN_BTN_CLASS
            )}
            isDisabled={isShiftSubmitting || isCreatePending || isShiftLocked}
            onClick={(e: React.MouseEvent<HTMLButtonElement>) =>
              handleSaveScheduledShift(e)
            }
          />
        </div>
      ) : shiftState === shiftStates.RUNNING ? (
        <div
          className={clsx(
            'pointer-events-none z-40 flex justify-center px-4',
            isModalPresentation
              ? 'sticky bottom-0 py-3'
              : // Fixed to the viewport — above mobile bottom nav / desktop HIPAA footer,
                // but centered within the live desktop content area, excluding the sidebar.
                // Mobile nav is ~5.75rem tall (icon rail + labels + safe-area padding).
                'fixed inset-x-0 bottom-[calc(5.75rem+env(safe-area-inset-bottom,0px))] py-2 transition-[left] duration-300 ease-in-out md:bottom-[4.75rem] xl:left-[var(--app-sidebar-offset)]'
          )}
        >
          <ClockOutElapsedButton
            buttonRef={clockOutButtonRef}
            startedAt={startedAt}
            completedLunchSeconds={completedLunchSeconds}
            activeLunchStartedAt={activeLunchStartedAt}
            onClick={() => void openClockOutConfirmModal()}
            isDisabled={
              isShiftSubmitting ||
              isCreatePending ||
              isEndShiftProcessing ||
              isClockOutPrechecking ||
              hasActivePause ||
              isShiftLocked
            }
            className="pointer-events-auto min-h-12 w-full max-w-sm rounded-full bg-destructive px-8 font-semibold! text-destructive-foreground shadow-[0_10px_28px_rgba(0,0,0,0.22)] hover:bg-destructive/90"
            parentClassName="pointer-events-auto w-full max-w-sm"
          />
        </div>
      ) : (
        <div
          className={clsx(
            isModalPresentation ? MODAL_FOOTER_SHELL_CLASS : undefined
          )}
        >
          <div
            className={clsx(
              'grid grid-cols-1 sm:grid-cols-3 gap-5',
              isModalPresentation && 'gap-4'
            )}
          >
            <Button
              type="submit"
              variant="none"
              title={
                shiftState === shiftStates.FRESH
                  ? t('newShift.saveDraft')
                  : t('shared.save')
              }
              isDisabled={isShiftSubmitting || isCreatePending}
              onClick={(e: React.MouseEvent<HTMLButtonElement>) =>
                handleSaveDraft(e)
              }
              className={clsx(
                isModalPresentation
                  ? clsx(MODAL_ACTION_BTN_CLASS, MODAL_SECONDARY_BTN_CLASS)
                  : 'w-full text-muted-foreground rounded-md font-medium! border border-border bg-card'
              )}
            />
            <Button
              type="submit"
              variant={isModalPresentation ? 'none' : 'outline'}
              title={t('common:buttons.cancel')}
              onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
                e.preventDefault();
                leaveShiftPage();
              }}
              isDisabled={isShiftSubmitting}
              className={clsx(
                isModalPresentation
                  ? clsx(MODAL_ACTION_BTN_CLASS, MODAL_SECONDARY_BTN_CLASS)
                  : 'w-full rounded-10px font-medium!'
              )}
            />
            <Button
              type="submit"
              variant={isModalPresentation ? 'none' : 'filled'}
              isLoading={
                isShiftSubmitting || isCreatePending || isEndShiftProcessing
              }
              title={
                isShiftSubmitting || isCreatePending || isEndShiftProcessing
                  ? t('newShift.endShiftAndSubmitting')
                  : t('newShift.endShiftAndSubmit')
              }
              className={clsx(
                isModalPresentation
                  ? clsx(MODAL_ACTION_BTN_CLASS, MODAL_GREEN_BTN_CLASS)
                  : 'w-full rounded-10px font-medium!'
              )}
              parentClassName="w-full"
              isDisabled={
                isShiftSubmitting ||
                isCreatePending ||
                isEndShiftProcessing ||
                shiftState == shiftStates.FRESH ||
                isShiftLocked
              }
              onClick={(e: React.MouseEvent<HTMLButtonElement>) =>
                handleEndShiftAndSubmit(e, false)
              }
            />
          </div>
        </div>
      )}
      <ClockOutConfirmModal
        isOpen={showClockOutConfirmModal}
        mileageAllowed={mileageAllowed}
        remainingMiles={clientMilesBalance?.availableMiles ?? null}
        medicationSupportRequired={medicationSupportRequired}
        clientId={selectedClientId}
        clockInAt={shiftStartedAt}
        totalShiftSeconds={workedSeconds}
        timeChangeRequest={clockOutTimeChangeRequest}
        onTimeChangeRequestChange={setClockOutTimeChangeRequest}
        methods={methods}
        requireAdminReason={shiftHasAdminTime}
        isSubmitting={isEndShiftProcessing || isShiftSubmitting}
        onClose={closeClockOutConfirmModal}
        onConfirm={confirmClockOut}
        onNotesTooShort={() => {
          resumeClockOutAfterShortNotesAiRef.current = false;
          setShowShortNotesAiModal(true);
        }}
        onSignatureChange={handleSaveSignature}
      />
      <ShortNotesAiPromptModal
        isOpen={showShortNotesAiModal}
        isGenerating={isGeneratingAiSummary}
        onYes={() => void handleShortNotesAiYes()}
        onClose={closeShortNotesAiPrompt}
      />
      <LowMileageAcknowledgmentModal
        isOpen={showLowMileageAckModal}
        remainingMiles={clientMilesBalance?.availableMiles ?? 0}
        onAccept={handleLowMileageAccept}
        onClose={() => setShowLowMileageAckModal(false)}
      />
      <Modal
        isOpen={Boolean(blackoutPrompt)}
        onClose={() => setBlackoutPrompt(null)}
        title={t('newShift.blackout.title')}
        width="sm"
        footer={
          <div className="flex w-full justify-between gap-3">
            <Button
              variant="outline"
              title={t('newShift.blackout.cancel')}
              onClick={() => setBlackoutPrompt(null)}
              className="rounded-10px px-5"
            />
            <Button
              variant="filled"
              title={t('newShift.blackout.submit')}
              isLoading={requestBlackoutException.isPending}
              onClick={() => {
                if (!blackoutPrompt) return;
                if (blackoutExplanation.trim().length < 3) {
                  showToast(
                    t('newShift.blackout.explanationRequired'),
                    'ERROR'
                  );
                  return;
                }
                requestBlackoutException
                  .mutateAsync({
                    blackoutId: blackoutPrompt.blackoutId,
                    clientId: blackoutPrompt.clientId,
                    explanation: blackoutExplanation.trim()
                  })
                  .then(() => {
                    showToast(
                      t('newShift.blackout.requestSubmitted'),
                      'SUCCESS'
                    );
                    setBlackoutPrompt(null);
                    setBlackoutExplanation('');
                  })
                  .catch((error: unknown) => {
                    const responseMessage = isAxiosError(error)
                      ? error.response?.data?.message
                      : undefined;
                    const message =
                      typeof responseMessage === 'string'
                        ? responseMessage
                        : responseMessage &&
                            typeof responseMessage === 'object' &&
                            'message' in responseMessage &&
                            typeof responseMessage.message === 'string'
                          ? responseMessage.message
                          : t('newShift.blackout.requestFailed');
                    showToast(message, 'ERROR');
                  });
              }}
              className="rounded-10px px-5"
            />
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-sm text-foreground">
            {t('newShift.blackout.description', {
              reason: blackoutPrompt?.reason
            })}
          </p>
          <TextArea
            name="blackoutExplanation"
            label={t('newShift.blackout.explanationLabel')}
            isRequired
            value={blackoutExplanation}
            onChange={(e) => setBlackoutExplanation(e.target.value)}
            placeholder={t('newShift.blackout.explanationPlaceholder')}
            rows={4}
          />
        </div>
      </Modal>
      <MissingCarePlanDocumentationModal
        isOpen={showMissingCarePlanModal}
        validation={aiValidationResult}
        isForceSubmitting={isEndShiftProcessing}
        onUpdateDocumentation={() => {
          const labels =
            aiValidationResult?.missingCarePlans ?? aiMissingCarePlanLabels;
          setAiMissingCarePlanLabels(labels);
          setShowMissingCarePlanModal(false);
          requestAnimationFrame(() => {
            const checklistMatched = hasAnyAiMissingChecklistMatch(
              labels,
              shiftCarePlanItems.map((item) => item.label)
            );
            if (checklistMatched || actionableCount > 0) {
              scrollAnchorIntoView('shift-care-plan-checklist');
            }
            if (!checklistMatched) {
              scrollAnchorIntoView('notes-field');
            }
          });
        }}
        onForceSubmit={async () => {
          setShowMissingCarePlanModal(false);
          setAiMissingCarePlanLabels([]);
          skipAiValidationRef.current = true;
          forceSubmitRef.current = true;
          const syntheticEvent = {
            preventDefault: () => {}
          } as React.MouseEvent<HTMLButtonElement>;
          await handleEndShiftAndSubmit(syntheticEvent, false);
        }}
      />
      <ShiftAutofillConfirmModal
        isOpen={showAutofillConfirm}
        onClose={handleDeclineAutofill}
        onConfirm={() => void handleConfirmAutofill()}
        isLoading={isApplyingAutofill}
        carePlanItemCount={autofillCandidate?.itemPrefill?.length ?? 0}
      />
      <PreviousSessionReviewPromptModal
        isOpen={previousSessionReview.isPromptOpen}
        onReview={previousSessionReview.onReview}
        onDismiss={previousSessionReview.onDismiss}
      />
      <PreviousSessionReviewPreviewModal
        isOpen={previousSessionReview.isPreviewOpen}
        review={previousSessionReview.review}
        isLoading={previousSessionReview.isLoading}
        isApplying={previousSessionReview.isApplying}
        hasError={previousSessionReview.hasError}
        onClose={previousSessionReview.closePreview}
        onAutoFill={() => void handlePreviousSessionAutoFill()}
        onRetry={() => previousSessionReview.retry()}
      />
      <ConfirmationModal
        isOpen={pendingBreakAction !== null}
        onClose={() => setPendingBreakAction(null)}
        onConfirm={() => void handleConfirmBreakAction()}
        title={
          pendingBreakAction === 'lunch'
            ? t('newShift.confirmations.startLunchTitle')
            : t('newShift.confirmations.startBreakTitle')
        }
        description={
          pendingBreakAction === 'lunch'
            ? t('newShift.confirmations.startLunchDescription')
            : t('newShift.confirmations.startBreakDescription')
        }
        confirmButtonText={
          pendingBreakAction === 'lunch'
            ? t('newShift.confirmations.startLunch')
            : t('newShift.confirmations.startBreak')
        }
        cancelButtonText={t('common:buttons.cancel')}
        isLoading={breakActionLoading === pendingBreakAction}
      />
      <ViewRiskPlanModal
        isOpen={
          isRiskPlanModalOpen ||
          riskPlanReviewMode === 'full' ||
          riskPlanReviewMode === 'summary'
        }
        onClose={() => {
          setIsRiskPlanModalOpen(false);
          setRiskPlanReviewMode(null);
        }}
        onBack={
          riskPlanReviewMode === 'full' || riskPlanReviewMode === 'summary'
            ? () => setRiskPlanReviewMode('choice')
            : undefined
        }
        clientId={watch('clientId')}
        initialMode={
          riskPlanReviewMode === 'full' || riskPlanReviewMode === 'summary'
            ? riskPlanReviewMode
            : null
        }
      />
      <ViewFullCarePlanModal
        isOpen={
          carePlanReviewMode === 'full' || carePlanReviewMode === 'summary'
        }
        onClose={() => setCarePlanReviewMode(null)}
        onBack={() => setCarePlanReviewMode('choice')}
        clientId={watch('clientId')}
        submission={shiftCarePlan ?? null}
        mode={
          carePlanReviewMode === 'summary' || carePlanReviewMode === 'full'
            ? carePlanReviewMode
            : 'full'
        }
        shiftItems={shiftCarePlanItems ?? []}
      />
      <Modal
        isOpen={carePlanReviewMode === 'choice'}
        onClose={() => setCarePlanReviewMode(null)}
        title={t('newShift.reviewCarePlan', {
          defaultValue: 'Review Care Supports'
        })}
        width="sm"
      >
        <div className="flex flex-col gap-3">
          <Button
            type="button"
            variant="outline"
            title={t('newShift.reviewSummary', { defaultValue: 'Summary' })}
            onClick={() => setCarePlanReviewMode('summary')}
            className="w-full"
          />
          <Button
            type="button"
            variant="filled"
            title={t('newShift.reviewFull', { defaultValue: 'Full' })}
            onClick={() => setCarePlanReviewMode('full')}
            className="w-full"
          />
        </div>
      </Modal>
      <Modal
        isOpen={riskPlanReviewMode === 'choice'}
        onClose={() => setRiskPlanReviewMode(null)}
        title={t('newShift.reviewRiskPlan', {
          defaultValue: 'Review Risk Plan'
        })}
        width="sm"
      >
        <div className="flex flex-col gap-3">
          <Button
            type="button"
            variant="outline"
            title={t('newShift.reviewSummary', { defaultValue: 'Summary' })}
            onClick={() => setRiskPlanReviewMode('summary')}
            className="w-full"
          />
          <Button
            type="button"
            variant="filled"
            title={t('newShift.reviewFull', { defaultValue: 'Full' })}
            onClick={() => setRiskPlanReviewMode('full')}
            className="w-full"
          />
        </div>
      </Modal>
      {visitId && isNewBehaviorPresentedOpen && (
        <NewBehaviorPresentedModal
          isOpen
          onClose={() => setIsNewBehaviorPresentedOpen(false)}
          visitId={visitId}
          onRequestIncidentReport={() => {
            setReportIncidentShowSuccess(false);
            setIsReportIncidentOpen(true);
          }}
        />
      )}
      {visitId && (
        <ReportIncidentModal
          isOpen={isReportIncidentOpen}
          showSuccess={reportIncidentShowSuccess}
          onClose={() => {
            setIsReportIncidentOpen(false);
            setReportIncidentShowSuccess(false);
          }}
          visitId={visitId}
          clientName={reportIncidentClientName}
          initialLocation={watch('address') || ''}
          onSubmitted={() => setReportIncidentShowSuccess(true)}
        />
      )}
      {visitId && (
        <ReportEmergencyModal
          isOpen={isReportEmergencyOpen}
          onClose={() => {
            setIsReportEmergencyOpen(false);
          }}
          visitId={visitId}
          clientName={reportIncidentClientName}
        />
      )}
      <ShiftHandoffModal
        isOpen={shiftHandoff.isOpen}
        mode={shiftHandoff.mode}
        recap={shiftHandoff.recap}
        isLoading={shiftHandoff.isLoading}
        isAcknowledging={shiftHandoff.isAcknowledging}
        onClose={shiftHandoff.closeModal}
        onAcknowledge={() => void shiftHandoff.acknowledge()}
        onRetry={() => void shiftHandoff.retry()}
        hasError={shiftHandoff.hasError}
      />
    </div>
  );
};
export default Shift;

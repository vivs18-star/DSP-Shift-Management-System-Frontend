import { useEffect, useMemo, useState } from 'react';

import { visitsQueryKeyMap } from '@api/common/visits.queryKey';
import {
  useFetchAllVisits,
  useGetVisitById,
  useApproveVisit,
  useRejectVisit,
  useApproveMileageClaim,
  useRejectMileageClaim
} from '@api/newShift';
import { useOfflineClockEvents } from '@api/offlineClock';
import { useShiftFormFileNames } from '@api/shiftForm';
import { useGetPendingAdjustmentVisitIds } from '@api/timeCardAdjustment';
import { OFFLINE_CLOCK_EVENT_STATUS } from '@api/types/offlineClock.dto';
import {
  USER_ROLE,
  effectiveAdminPortalRoleSlug
} from '@api/types/user.dto';
import {
  AllVisitsResponse,
  type eXPRESMileageClassification,
  type eXPRESServiceClassification
} from '@api/types/visits.dto';
import { getReverseGeoLocation } from '@api/utils/getReverseGeoLocation';
import { SHIFT_STATUS } from '@constant/index';
import { actionItemQueryKeyMap } from '@features/admin/ActionCenter/api/query-keys';
import { useShiftAlertHighlight } from '@features/admin/ActionCenter/hooks/useShiftAlertHighlight';
import { CareSessionDetail } from '@features/admin/Visits/CareSessionDetail';
import {
  CompletedShiftDocumentation,
  shouldShowFamilyNotesForAdmin
} from '@features/Caregiver/HomeVisits/VisitDetails/CompletedShiftDocumentation';
import { FamilyFreeformNotesAdminSection } from '@features/Caregiver/HomeVisits/VisitDetails/FamilyFreeformNotesAdminSection';
import { ShiftNotepadReadOnly } from '@features/Caregiver/HomeVisits/VisitDetails/ShiftNotepadReadOnly';
import PauseIntervalsPanel from '@features/Caregiver/shared/PauseIntervalsPanel';
import { resolvePauseIntervalsFromVisit } from '@features/Caregiver/shared/resolvePauseIntervalsFromVisit';
import {
  formatDate,
  formatDateISO,
  formatDateTime,
  formatDateTime12Hour,
} from '@helper/dateUtils';
import { resolveShiftGpsCoords } from '@helper/resolveShiftGpsCoords';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import CheckboxField from '@lib/Common/CheckBox';
import ConfirmationModal from '@lib/Common/ConfirmationModal';
import Icon from '@lib/Common/Icon';
import Image from '@lib/Common/Image';
import InputField from '@lib/Common/Input';
import MapBox from '@lib/Common/Map/MapBox';
import Modal from '@lib/Common/Modal';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import SignatureField from '@lib/Common/SignatureCanvas';
import { currentUser } from '@redux/ducks/user';
import { useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

import EditDateOfServiceModal from '../ShiftsManagement/EditDateOfServiceModal';
import OfflineClockBadge from '../ShiftsManagement/OfflineClockBadge';
import { collectPendingOfflineVisitIds } from '../ShiftsManagement/offlineClockDisplay';
import OfflineClockEvidence from '../ShiftsManagement/OfflineClockEvidence';
import {
  APPROVAL_SERVICE_CLASSIFICATION_OPTIONS,
  SHIFT_MANAGEMENT_COLUMNS,
  SHIFT_MANAGEMENT_STATUSES
} from '../ShiftsManagement/shiftManagementShared';

import ShiftFormsFilesSection from './ShiftFormsFilesSection';
import UploadShiftFormsModal from './UploadShiftFormsModal';

import type { ShiftReviewFocus } from '@features/admin/ActionCenter/utils/shiftReviewFocus';

export interface CompletedShiftsModalProps {
  isOpen: boolean;
  onClose: () => void;
  dspId: string;
  dspName: string;
  initialShiftId?: string | null;
  /** When opened from Action Center “Go to the Shift”, highlights existing fields. */
  shiftReviewFocus?: ShiftReviewFocus | null;
}

type ModalView = 'list' | 'detail';

const LIMIT = 10;

const MILEAGE_CLASSIFICATION_OPTIONS: OptionTypeGlobal[] = [
  { value: 'WE', label: 'WE — Community Mileage' },
  { value: 'WD', label: 'WD — To/From Work Mileage' }
];

function getShiftStatusBadge(
  status: string,
  t: (key: string) => string,
  aiReviewEscalatedAt?: string | null
): {
  label: string;
  className: string;
} {
  if (aiReviewEscalatedAt && status === SHIFT_STATUS.COMPLETED) {
    return {
      label: t('modals.completedShifts.status.escalated'),
      className:
        'bg-orange-100 border border-orange-300 text-orange-700 dark:text-orange-400 dark:bg-orange-900/40 dark:border-orange-700'
    };
  }

  switch (status) {
    case SHIFT_STATUS.RUNNING:
      return {
        label: t('modals.completedShifts.status.running'),
        className:
          'bg-sky-100 border border-sky-300 text-sky-700 dark:text-sky-300 dark:bg-sky-900/40 dark:border-sky-700'
      };
    case SHIFT_STATUS.APPROVED:
      return {
        label: t('modals.completedShifts.status.approved'),
        className:
          'bg-blue-100 border border-blue-300 text-blue-700 dark:text-blue-400 dark:bg-blue-900/40 dark:border-blue-700'
      };
    case SHIFT_STATUS.REJECTED:
      return {
        label: t('modals.completedShifts.status.rejected'),
        className:
          'bg-red-100 border border-red-300 text-red-700 dark:text-red-400 dark:bg-red-900/40 dark:border-red-700'
      };
    case SHIFT_STATUS.COMPLETED:
    default:
      return {
        label:
          status === SHIFT_STATUS.COMPLETED
            ? t('modals.completedShifts.status.completed')
            : status,
        className:
          'bg-green-100 border border-green-300 text-green-700 dark:text-green-400 dark:bg-green-900/40 dark:border-green-700'
      };
  }
}

const resolveDateOfServiceDisplay = (shift: Partial<AllVisitsResponse>) => {
  const raw = shift.dateOfService || shift.scheduledStartAt || shift.startedAt;
  return raw ? formatDate(String(raw)) : '-';
};

const resolveDateOfServiceEditValue = (shift: Partial<AllVisitsResponse>) => {
  const raw = shift.dateOfService || shift.scheduledStartAt || shift.startedAt;
  return raw ? formatDateISO(String(raw)) : '';
};

const ShiftListView = ({
  shifts,
  isLoading,
  page,
  totalPages,
  total,
  onPageChange,
  onShiftClick,
  onEditDateClick,
  canEditDateOfService
}: {
  shifts: Partial<AllVisitsResponse>[];
  isLoading: boolean;
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (p: number) => void;
  onShiftClick: (id: string) => void;
  onEditDateClick: (shiftId: string, currentDate: string) => void;
  canEditDateOfService: boolean;
}) => {
  const { t } = useTranslation(['users', 'common']);
  const { data: pendingOfflineEvents } = useOfflineClockEvents({
    status: OFFLINE_CLOCK_EVENT_STATUS.PENDING_REVIEW
  });
  const pendingOfflineVisitIds = collectPendingOfflineVisitIds(
    pendingOfflineEvents
  );

  if (isLoading) {
    return (
      <div className="flex flex-col gap-3 py-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="animate-pulse bg-muted rounded-xl h-20" />
        ))}
      </div>
    );
  }

  if (!shifts.length) {
    return (
      <div className="flex flex-col items-center justify-center py-12 gap-3">
        <Icon name="doc" className="icon-wrapper w-10 h-10 text-Gray-400" />
        <p className="text-sm text-Gray-400">
          {t('modals.completedShifts.noShiftsFound')}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {shifts.map((shift) => {
        const pid = shift.id;
        const clientName = shift.patient
          ? `${shift.patient.firstName || ''} ${shift.patient.lastName || ''}`.trim()
          : '-';
        const shiftStatus =
          shift.status ||
          (shift.draft ? SHIFT_STATUS.DRAFT : SHIFT_STATUS.COMPLETED);
        const statusBadge = getShiftStatusBadge(
          String(shiftStatus),
          t,
          (shift as Record<string, unknown>).aiReviewEscalatedAt as
            | string
            | null
            | undefined
        );
        return (
          <div
            key={pid}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && pid) {
                e.preventDefault();
                onShiftClick(pid);
              }
            }}
            onClick={() => pid && onShiftClick(pid)}
            className="border border-border rounded-xl p-4 cursor-pointer hover:border-primary hover:bg-primary/5 transition-all duration-200"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-col gap-1 min-w-0">
                <p className="text-sm font-semibold text-foreground truncate">
                  {clientName}
                </p>
                <p className="text-xs text-Gray-400">
                  {shift.startedAt ? formatDate(shift.startedAt) : '-'}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {shift.isManualTimeEntry ? (
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-900/30 dark:text-amber-200 dark:border-amber-700">
                    {t('modals.completedShifts.formSubmissionBadge')}
                  </span>
                ) : shift.hadTwoToOneCare ? (
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-violet-100 text-violet-700 border border-violet-300 dark:bg-violet-900/30 dark:text-violet-300 dark:border-violet-700">
                    {t('modals.completedShifts.twoToOneBadge')}
                  </span>
                ) : null}
                {pid && pendingOfflineVisitIds.has(pid) ? (
                  <OfflineClockBadge />
                ) : null}
                <span
                  className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${statusBadge.className}`}
                >
                  {statusBadge.label}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs text-muted-foreground">
              <span>
                {t('modals.completedShifts.start')}:{' '}
                {shift.startedAt ? formatDateTime12Hour(shift.startedAt) : '-'}
              </span>
              <span>
                {t('modals.completedShifts.end')}:{' '}
                {shift.endedAt ? formatDateTime12Hour(shift.endedAt) : '-'}
              </span>
            </div>
            <div className="flex items-end justify-between gap-3 mt-2">
              <div className="flex flex-col gap-1 min-w-0 flex-1">
                {shift.address ? (
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {shift.address}
                  </p>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                <div>
                  <p className="text-xs text-muted-foreground shrink-0 text-right whitespace-nowrap">
                    {t('modals.completedShifts.dateOfService')}:{' '}
                    {resolveDateOfServiceDisplay(shift)}
                  </p>
                </div>
                <div>
                  {canEditDateOfService &&
                  pid &&
                  String(shiftStatus) !== SHIFT_STATUS.RUNNING ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditDateClick(
                          pid,
                          resolveDateOfServiceEditValue(shift)
                        );
                      }}
                      className="p-1.5 rounded-lg hover:bg-muted/80 transition-colors"
                      title={t('modals.completedShifts.editDateOfService')}
                    >
                      <Icon
                        name="edit"
                        className="icon-wrapper w-3.5 h-3.5 text-muted-foreground cursor-pointer"
                      />
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        );
      })}

      {(totalPages > 1 || total > LIMIT) && (
        <div className="flex items-center justify-between pt-3 border-t border-border">
          <p className="text-xs text-Gray-400">
            {t('modals.completedShifts.totalItems', { count: total })}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              title={t('modals.completedShifts.previous')}
              onClick={() => onPageChange(page - 1)}
              isDisabled={page <= 1}
              className="px-3! py-1.5! text-xs rounded-lg"
            />
            <span className="text-xs text-muted-foreground whitespace-nowrap">
              {t('modals.completedShifts.pageOf', {
                page,
                total: Math.max(totalPages, 1)
              })}
            </span>
            <Button
              variant="outline"
              title={t('modals.completedShifts.next')}
              onClick={() => onPageChange(page + 1)}
              isDisabled={page >= totalPages || totalPages === 0}
              className="px-3! py-1.5! text-xs rounded-lg"
            />
          </div>
        </div>
      )}
    </div>
  );
};

function ShiftDetailView({
  shiftId,
  canApprove,
  onApproved,
  onRejected,
  shiftReviewFocus,
  canEditDateOfService,
  onEditDateClick
}: {
  shiftId: string;
  canApprove: boolean;
  onApproved: () => void;
  onRejected: () => void;
  shiftReviewFocus?: ShiftReviewFocus | null;
  canEditDateOfService: boolean;
  onEditDateClick: (shiftId: string, currentDate: string) => void;
}) {
  const { t } = useTranslation(['users', 'common']);
  const IMAGE_BASE_URL = import.meta.env.VITE_BASE_URL;
  const { mutateAsync: approveVisit, isPending: isApproving } =
    useApproveVisit();
  const { mutateAsync: rejectVisit, isPending: isRejecting } = useRejectVisit();
  const { mutateAsync: approveMileageClaim, isPending: isApprovingMileage } =
    useApproveMileageClaim();
  const { mutateAsync: rejectMileageClaim, isPending: isRejectingMileage } =
    useRejectMileageClaim();
  const [startCoords, setStartCoords] = useState<{
    lat: string;
    long: string;
    accuracy?: string;
  } | null>(null);
  const [endCoords, setEndCoords] = useState<{
    lat: string;
    long: string;
    accuracy?: string;
  } | null>(null);
  const [startAddress, setStartAddress] = useState<string>('');
  const [endAddress, setEndAddress] = useState<string>('');
  const [isApproveModalOpen, setIsApproveModalOpen] = useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [isMileageRejectModalOpen, setIsMileageRejectModalOpen] =
    useState(false);
  const [mileageRejectReason, setMileageRejectReason] = useState('');
  const { data: pendingClockOutVisitIds = [] } =
    useGetPendingAdjustmentVisitIds([shiftId], Boolean(shiftId), 'CLOCK_OUT');
  const isClockoutTimeChangePending = pendingClockOutVisitIds.includes(shiftId);

  const {
    data: raw,
    isLoading,
    isError,
    refetch
  } = useGetVisitById(
    {
      id: shiftId,
      columns: [
        'patient',
        'startedAt',
        'endedAt',
        'scheduledStartAt',
        'scheduledEndAt',
        'dateOfService',
        'address',
        'serviceType',
        'status',
        'lunchDurationSeconds',
        'breakDurationSeconds',
        'gpsAccuracy',
        'latitude',
        'longitude',
        'notes',
        'filePaths',
        'clientPresent',
        'clientPresentNote',
        'medicationReviewed',
        'medicationReviewedNote',
        'safetyCheck',
        'safetyCheckNote',
        'followUp',
        'followUpNote',
        'attestation',
        'attestationName',
        'signature',
        'shiftLogHistory',
        'shiftLogs',
        'breakIntervals',
        'rejectionReason',
        'draft',
        'careSessionId',
        'documentationStatus',
        'mileageAmount',
        'mileageDestinations',
        'mileageSupportedNeed',
        'mileageReviewStatus',
        'mileageRejectionReason',
        'eXPRESServiceClassification',
        'eXPRESMileageClassification',
        'endedAtEditedAt',
        'isManualTimeEntry'
      ]
    },
    !!shiftId
  );

  const data = raw as
    | (Partial<AllVisitsResponse> & {
        clientName?: string;
        shiftLogHistory?: unknown;
        shiftLogs?: unknown;
        breakIntervals?: Array<{
          type?: string | null;
          startedAt?: string | Date | null;
          endedAt?: string | Date | null;
        }>;
        lunchDurationSeconds?: number | null;
        breakDurationSeconds?: number | null;
        filePaths?: unknown;
        signature?: unknown;
        rejectionReason?: unknown;
        aiReviewEscalatedAt?: string | null;
        endedAtEditedAt?: string | null;
      })
    | undefined;
  const shiftStatus = String(
    data?.status || (data?.draft ? SHIFT_STATUS.DRAFT : SHIFT_STATUS.COMPLETED)
  );
  const hasMileageClaim =
    data?.mileageAmount != null && Number(data.mileageAmount) > 0;
  const isMileageReviewPending =
    hasMileageClaim && data?.mileageReviewStatus === 'PENDING';
  const isMileageReviewApproved =
    hasMileageClaim && data?.mileageReviewStatus === 'APPROVED';
  const [serviceClassification, setServiceClassification] =
    useState<eXPRESServiceClassification | null>(
      data?.eXPRESServiceClassification ?? null
    );
  const [mileageClassification, setMileageClassification] =
    useState<eXPRESMileageClassification | null>(
      data?.eXPRESMileageClassification ?? null
    );
  const pauseIntervals = useMemo(
    () =>
      resolvePauseIntervalsFromVisit({
        breakIntervals: data?.breakIntervals,
        shiftLogHistory: data?.shiftLogHistory,
        shiftLogs: data?.shiftLogs,
        lunchDurationSeconds: data?.lunchDurationSeconds,
        breakDurationSeconds: data?.breakDurationSeconds
      }),
    [
      data?.breakIntervals,
      data?.shiftLogHistory,
      data?.shiftLogs,
      data?.lunchDurationSeconds,
      data?.breakDurationSeconds
    ]
  );

  useEffect(() => {
    const { startCoords: nextStartCoords, endCoords: nextEndCoords } =
      resolveShiftGpsCoords({
        shiftLogHistory: data?.shiftLogHistory,
        shiftLogs: data?.shiftLogs,
        latitude: data?.latitude,
        longitude: data?.longitude,
        gpsAccuracy: data?.gpsAccuracy
      });

    setStartCoords(nextStartCoords);
    setEndCoords(nextEndCoords);
  }, [data]);

  useEffect(() => {
    const fetchAddrs = async () => {
      if (startCoords && !startAddress) {
        const addr = await getReverseGeoLocation(
          startCoords.lat,
          startCoords.long
        );
        setStartAddress(addr);
      }
      if (endCoords && !endAddress) {
        const addr = await getReverseGeoLocation(endCoords.lat, endCoords.long);
        setEndAddress(addr);
      }
    };
    void fetchAddrs();
  }, [startCoords, endCoords, startAddress, endAddress]);

  useEffect(() => {
    setStartAddress('');
    setEndAddress('');
    setRejectReason('');
  }, [shiftId]);

  useEffect(() => {
    const stored = data?.eXPRESServiceClassification;
    setServiceClassification(
      stored === 'R3' || stored === 'RB' ? stored : null
    );
    setMileageClassification(data?.eXPRESMileageClassification ?? null);
  }, [
    data?.eXPRESMileageClassification,
    data?.eXPRESServiceClassification,
    shiftId
  ]);

  const visitReady =
    !isLoading && !isError && Boolean(data && Object.keys(data).length > 0);

  useShiftAlertHighlight({
    shiftId,
    shiftReviewFocus,
    visitReady,
    visit: visitReady
      ? {
          notes: data?.notes != null ? String(data.notes) : null,
          clientPresentNote:
            data?.clientPresentNote != null
              ? String(data.clientPresentNote)
              : null,
          medicationReviewedNote:
            data?.medicationReviewedNote != null
              ? String(data.medicationReviewedNote)
              : null,
          safetyCheckNote:
            data?.safetyCheckNote != null ? String(data.safetyCheckNote) : null,
          followUpNote:
            data?.followUpNote != null ? String(data.followUpNote) : null
        }
      : undefined
  });

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4 py-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="animate-pulse bg-muted rounded-xl h-24" />
        ))}
      </div>
    );
  }

  if (isError || !data || Object.keys(data).length === 0) {
    return (
      <div className="py-8 text-center text-sm text-Gray-400">
        {t('modals.completedShifts.couldNotLoadDetails')}
      </div>
    );
  }

  const patient = data.patient as
    | { id?: string; firstName?: string; lastName?: string }
    | undefined;
  const clientName = patient
    ? `${patient.firstName || ''} ${patient.lastName || ''}`.trim()
    : String(data.clientName || '-');

  const imageData: string[] =
    Array.isArray(data.filePaths) && data.filePaths.length
      ? (data.filePaths as string[]).map(
          (filePath) => `${IMAGE_BASE_URL}${filePath}`
        )
      : [];

  const attestationChecked = Boolean(data.attestation);

  const careSessionId = data.careSessionId ?? null;
  const hadTwoToOneCare = Boolean(
    (data as Partial<AllVisitsResponse>).hadTwoToOneCare
  );
  const isManualTimeEntry = Boolean(
    (data as Partial<AllVisitsResponse>).isManualTimeEntry
  );
  const isRunning = shiftStatus === SHIFT_STATUS.RUNNING;

  return (
    <div className="flex flex-col gap-4">
      {isRunning ? (
        <div className="bg-sky-50 dark:bg-sky-900/20 border border-sky-200 dark:border-sky-800 rounded-2xl p-4 sm:p-5 flex items-start gap-3">
          <div className="bg-sky-600 w-12 h-12 rounded-full flex items-center justify-center shrink-0">
            <Icon name="clock" className="text-white" />
          </div>
          <div className="flex flex-col gap-1 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h5 className="text-15px sm:text-lg font-semibold leading-6 text-sky-800 dark:text-sky-300">
                {t('modals.completedShifts.shiftInProgressTitle')}
              </h5>
              {isManualTimeEntry ? (
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-900/30 dark:text-amber-200 dark:border-amber-700">
                  {t('modals.completedShifts.formSubmissionBadge')}
                </span>
              ) : hadTwoToOneCare ? (
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-violet-100 text-violet-700 border border-violet-300 dark:bg-violet-900/30 dark:text-violet-300 dark:border-violet-700">
                  {t('modals.completedShifts.twoToOneBadge')}
                </span>
              ) : null}
            </div>
            <p className="text-13px sm:text-sm font-normal leading-5 text-sky-700 dark:text-sky-400">
              {t('modals.completedShifts.shiftInProgressDescription')}
            </p>
          </div>
        </div>
      ) : (
        <div className="bg-greenlightgradient border border-green-300 dark:border-green-700 rounded-2xl p-4 sm:p-5 flex items-start gap-3">
          <div className="bg-greendarkgradient w-12 h-12 rounded-full flex items-center justify-center">
            <Icon name="submitted" className="text-white" />
          </div>
          <div className="flex flex-col gap-1 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h5 className="text-15px sm:text-lg font-semibold leading-6 text-Green-800">
                {t('modals.completedShifts.shiftSubmittedTitle')}
              </h5>
              {isManualTimeEntry ? (
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-900/30 dark:text-amber-200 dark:border-amber-700">
                  {t('modals.completedShifts.formSubmissionBadge')}
                </span>
              ) : hadTwoToOneCare ? (
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-violet-100 text-violet-700 border border-violet-300 dark:bg-violet-900/30 dark:text-violet-300 dark:border-violet-700">
                  {t('modals.completedShifts.twoToOneBadge')}
                </span>
              ) : null}
            </div>
            <p className="text-13px sm:text-sm font-normal leading-5 text-green-700 dark:text-green-400">
              {t('modals.completedShifts.shiftSubmittedDescription')}
            </p>
          </div>
        </div>
      )}

      {data.documentationStatus === 'INCOMPLETE' && (
        <div className="bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-2xl px-4 py-3 flex items-center gap-2.5">
          <span className="w-2 h-2 rounded-full bg-orange-500 shrink-0" />
          <p className="text-sm font-medium text-orange-800 dark:text-orange-300">
            {t('modals.completedShifts.documentationIncomplete')}
          </p>
        </div>
      )}

      {isMileageReviewPending && (
        <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-2xl px-4 py-3 flex items-center gap-2.5">
          <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
          <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
            {t('modals.completedShifts.mileageReviewPending')}
          </p>
        </div>
      )}

      {isClockoutTimeChangePending && (
        <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-2xl px-4 py-3 flex items-center gap-2.5">
          <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
          <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
            {t('modals.completedShifts.clockoutTimeChangePending')}
          </p>
        </div>
      )}

      {!hadTwoToOneCare && shouldShowFamilyNotesForAdmin(shiftStatus) ? (
        <FamilyFreeformNotesAdminSection visitId={shiftId} />
      ) : null}

      {hasMileageClaim && (
        <div className="rounded-2xl border border-border bg-muted/30 px-4 py-3 space-y-2">
          <p className="text-sm font-semibold text-foreground">
            {t('modals.completedShifts.mileageDetailsHeading')}
          </p>
          <p className="text-sm text-muted-foreground">
            {t('modals.completedShifts.mileageAmount', {
              amount: String(data?.mileageAmount ?? '—')
            })}
          </p>
          <p className="text-sm text-muted-foreground">
            {t('modals.completedShifts.mileageDestinations', {
              value: String(data?.mileageDestinations || '—')
            })}
          </p>
          <p className="text-sm text-muted-foreground">
            {t('modals.completedShifts.mileageSupportedNeed', {
              value: String(data?.mileageSupportedNeed || '—')
            })}
          </p>
          <p className="text-sm text-muted-foreground">
            {t('modals.completedShifts.mileageReviewStatus', {
              status: String(data?.mileageReviewStatus ?? 'PENDING')
            })}
          </p>
          {data?.mileageRejectionReason ? (
            <p className="text-sm text-red-700 dark:text-red-400">
              {t('modals.completedShifts.mileageRejectionReason', {
                reason: String(data.mileageRejectionReason)
              })}
            </p>
          ) : null}
          {canApprove &&
            (isMileageReviewPending || isMileageReviewApproved) && (
              <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-end">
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
                  isDisabled={isApprovingMileage || isRejectingMileage}
                  parentClassName="w-full sm:min-w-64 sm:flex-1"
                />
                <Button
                  variant="filled"
                  title={
                    isMileageReviewApproved
                      ? 'Save classification'
                      : t('modals.completedShifts.approveMileage')
                  }
                  onClick={async () => {
                    if (!mileageClassification) return;
                    await approveMileageClaim({
                      id: shiftId,
                      mileageClassification
                    });
                    await refetch();
                  }}
                  isLoading={isApprovingMileage}
                  isDisabled={
                    !mileageClassification ||
                    isApprovingMileage ||
                    isRejectingMileage
                  }
                  className="rounded-lg! px-4! py-2!"
                />
                {isMileageReviewPending && (
                  <Button
                    variant="outline"
                    title={t('modals.completedShifts.rejectMileage')}
                    onClick={() => setIsMileageRejectModalOpen(true)}
                    isDisabled={isApprovingMileage || isRejectingMileage}
                    className="rounded-lg! px-4! py-2! border-red-300! text-red-700! hover:bg-red-50!"
                  />
                )}
              </div>
            )}
        </div>
      )}

      <Modal
        isOpen={isMileageRejectModalOpen}
        onClose={() => {
          setIsMileageRejectModalOpen(false);
          setMileageRejectReason('');
        }}
        title={t('modals.completedShifts.rejectMileageTitle')}
        width="sm"
        footer={
          <div className="flex items-center justify-end gap-3 w-full">
            <Button
              variant="outline"
              title={t('common:buttons.cancel')}
              onClick={() => {
                setIsMileageRejectModalOpen(false);
                setMileageRejectReason('');
              }}
              className="rounded-10px font-semibold! px-6"
            />
            <Button
              variant="filled"
              title={t('modals.completedShifts.rejectMileage')}
              onClick={async () => {
                await rejectMileageClaim({
                  id: shiftId,
                  rejectionReason: mileageRejectReason.trim()
                });
                await refetch();
                setIsMileageRejectModalOpen(false);
                setMileageRejectReason('');
              }}
              isDisabled={!mileageRejectReason.trim() || isRejectingMileage}
              isLoading={isRejectingMileage}
              className="rounded-10px font-semibold! px-6"
            />
          </div>
        }
      >
        <InputField
          id={`reject-mileage-${shiftId}`}
          type="text"
          label={t('modals.completedShifts.rejectionReasonLabel')}
          value={mileageRejectReason}
          onChange={(e) => setMileageRejectReason(e.target.value)}
          placeholder={t('modals.completedShifts.mileageRejectionPlaceholder')}
          parentClassName="w-full"
        />
      </Modal>

      {shiftStatus === SHIFT_STATUS.APPROVED && (
        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-2xl px-4 py-3 flex items-center gap-2.5">
          <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
          <p className="text-sm font-medium text-blue-800 dark:text-blue-300">
            {t('modals.completedShifts.approvedForBilling')}
          </p>
        </div>
      )}

      {shiftStatus === SHIFT_STATUS.REJECTED && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-2xl px-4 py-3 flex flex-col gap-1">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
            <p className="text-sm font-medium text-red-800 dark:text-red-300">
              {t('modals.completedShifts.wasRejected')}
            </p>
          </div>
          {data.rejectionReason ? (
            <p className="text-sm text-red-700 dark:text-red-400 ml-4">
              {t('modals.completedShifts.rejectionReason', {
                reason: String(data.rejectionReason)
              })}
            </p>
          ) : null}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm font-medium text-muted-foreground">
          {t('modals.completedShifts.currentStatus')}{' '}
          <span className="font-semibold text-foreground">{shiftStatus}</span>
        </span>
        {canApprove &&
          (shiftStatus === SHIFT_STATUS.COMPLETED ||
            (shiftStatus === SHIFT_STATUS.APPROVED && !isManualTimeEntry)) && (
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-end">
              <Select
                label="Service classification"
                placeholder="Select service classification"
                options={APPROVAL_SERVICE_CLASSIFICATION_OPTIONS}
                value={
                  APPROVAL_SERVICE_CLASSIFICATION_OPTIONS.find(
                    (option) => option.value === serviceClassification
                  ) ?? null
                }
                onChange={(option) =>
                  setServiceClassification(
                    ((option as OptionTypeGlobal | null)?.value ??
                      null) as eXPRESServiceClassification | null
                  )
                }
                isDisabled={isApproving}
                parentClassName="w-full sm:min-w-64"
              />
              <Button
                variant="filled"
                title={
                  shiftStatus === SHIFT_STATUS.APPROVED
                    ? 'Save classification'
                    : t('modals.completedShifts.approve')
                }
                onClick={() => {
                  if (shiftStatus === SHIFT_STATUS.APPROVED) {
                    if (!serviceClassification) return;
                    void approveVisit({
                      id: shiftId,
                      serviceClassification
                    }).then(async () => {
                      await refetch();
                      onApproved();
                    });
                    return;
                  }
                  setIsApproveModalOpen(true);
                }}
                isDisabled={
                  (shiftStatus === SHIFT_STATUS.APPROVED &&
                    !serviceClassification) ||
                  isApproving ||
                  isMileageReviewPending ||
                  isClockoutTimeChangePending
                }
                isLoading={isApproving}
                className="rounded-lg! px-4! py-2.5!"
              />
              {shiftStatus === SHIFT_STATUS.COMPLETED && (
                <Button
                  variant="outline"
                  title={t('modals.completedShifts.reject')}
                  onClick={() => setIsRejectModalOpen(true)}
                  className="rounded-lg! px-4! py-2.5! border-red-300! text-red-700! hover:bg-red-50!"
                />
              )}
              <ConfirmationModal
                isOpen={isApproveModalOpen}
                onClose={() => setIsApproveModalOpen(false)}
                onConfirm={async () => {
                  await approveVisit({
                    id: shiftId,
                    ...(serviceClassification
                      ? { serviceClassification }
                      : {})
                  });
                  await refetch();
                  onApproved();
                  setIsApproveModalOpen(false);
                }}
                isLoading={isApproving}
                title={t('modals.completedShifts.approveShiftTitle')}
                description={t(
                  'modals.completedShifts.approveShiftDescription'
                )}
                confirmButtonText={t('modals.completedShifts.approve')}
              />
              <Modal
                isOpen={isRejectModalOpen}
                onClose={() => {
                  setIsRejectModalOpen(false);
                  setRejectReason('');
                }}
                title={t('modals.completedShifts.rejectShiftTitle')}
                width="sm"
                footer={
                  <div className="flex items-center justify-end gap-3 w-full">
                    <Button
                      variant="outline"
                      title={t('common:buttons.cancel')}
                      onClick={() => {
                        setIsRejectModalOpen(false);
                        setRejectReason('');
                      }}
                      className="rounded-10px font-semibold! px-6"
                    />
                    <Button
                      variant="filled"
                      title={t('modals.completedShifts.rejectShiftConfirm')}
                      onClick={async () => {
                        await rejectVisit({
                          id: shiftId,
                          reason: rejectReason.trim()
                        });
                        await refetch();
                        onRejected();
                        setIsRejectModalOpen(false);
                        setRejectReason('');
                      }}
                      isDisabled={!rejectReason.trim() || isRejecting}
                      isLoading={isRejecting}
                      className="rounded-10px font-semibold! px-6"
                    />
                  </div>
                }
              >
                <div className="flex flex-col gap-3">
                  <p className="text-sm text-muted-foreground">
                    {t('modals.completedShifts.rejectShiftDescription')}
                  </p>
                  <InputField
                    id={`reject-shift-${shiftId}`}
                    type="text"
                    label={t('modals.completedShifts.rejectionReasonLabel')}
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder={t(
                      'modals.completedShifts.rejectionReasonPlaceholder'
                    )}
                    parentClassName="w-full"
                  />
                </div>
              </Modal>
            </div>
          )}
      </div>

      <OfflineClockEvidence visitId={shiftId} />

      <div className="bg-card border border-border rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
        <h5 className="text-13px sm:text-sm font-semibold text-foreground uppercase tracking-0.5px">
          {t('modals.completedShifts.sections.shiftLocation')}
        </h5>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="flex flex-col gap-1.5">
            <p className="text-13px sm:text-sm font-normal leading-18px text-Gray-400">
              {t('modals.completedShifts.patientIdName')}
            </p>
            <p className="text-15px sm:text-base font-medium leading-5 text-foreground">
              {clientName}
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <p className="text-13px sm:text-sm font-normal leading-18px text-Gray-400">
              {t('modals.completedShifts.addressAutofilled')}
            </p>
            <div className="flex items-start justify-between gap-2 flex-col sm:flex-row">
              {data.address ? (
                <div className="flex items-start gap-2 flex-1">
                  <Icon
                    name="location"
                    className="icon-wrapper w-4 h-4 text-primary mt-0.5"
                  />
                  <p className="text-15px sm:text-base font-medium leading-5 text-foreground flex-1">
                    {String(data.address)}
                  </p>
                </div>
              ) : (
                '-'
              )}
              <p className="text-xs font-normal leading-4 text-muted-foreground">
                {t('modals.completedShifts.accuracy', {
                  value: data.gpsAccuracy
                    ? Number(data.gpsAccuracy as string)?.toFixed(2)
                    : '0 '
                })}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-card border border-border rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
        <h5 className="text-13px sm:text-sm font-semibold text-foreground uppercase tracking-0.5px">
          {t('modals.completedShifts.sections.timingService')}
        </h5>
        {(data.scheduledStartAt || data.scheduledEndAt) && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 bg-muted border border-border rounded-xl p-3 sm:p-4">
            {data.scheduledStartAt && (
              <div className="flex flex-col gap-1">
                <p className="text-11px sm:text-xs font-normal text-Gray-400 uppercase tracking-wider">
                  {t('modals.completedShifts.scheduledStart')}
                </p>
                <div className="flex items-center gap-2">
                  <Icon
                    name="timer"
                    className="icon-wrapper w-3.5 h-3.5 text-Gray-400"
                  />
                  <p className="text-13px sm:text-sm font-medium text-foreground">
                    {formatDateTime12Hour(String(data.scheduledStartAt))}
                  </p>
                </div>
              </div>
            )}
            {data.scheduledEndAt && (
              <div className="flex flex-col gap-1">
                <p className="text-11px sm:text-xs font-normal text-Gray-400 uppercase tracking-wider">
                  {t('modals.completedShifts.scheduledEnd')}
                </p>
                <div className="flex items-center gap-2">
                  <Icon
                    name="timer"
                    className="icon-wrapper w-3.5 h-3.5 text-Gray-400"
                  />
                  <p className="text-13px sm:text-sm font-medium text-foreground">
                    {formatDateTime12Hour(String(data.scheduledEndAt))}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          <p className="text-13px sm:text-sm font-normal leading-18px text-Gray-400">
            {t('modals.completedShifts.dateOfService')}
          </p>
          <div className="mb-2 flex items-center gap-2">
            <Icon
              name="calendar"
              className="icon-wrapper h-4 w-4 text-primary"
            />
            <p className="text-15px sm:text-base font-medium leading-5 text-foreground">
              {resolveDateOfServiceDisplay(data as Partial<AllVisitsResponse>)}
            </p>
            {canEditDateOfService &&
            shiftId &&
            shiftStatus !== SHIFT_STATUS.RUNNING ? (
              <button
                type="button"
                onClick={() =>
                  onEditDateClick(
                    shiftId,
                    resolveDateOfServiceEditValue(
                      data as Partial<AllVisitsResponse>
                    )
                  )
                }
                className="rounded-lg p-1.5 transition-colors hover:bg-muted/80"
                title={t('modals.completedShifts.editDateOfService')}
              >
                <Icon
                  name="edit"
                  className="icon-wrapper h-3.5 w-3.5 cursor-pointer text-muted-foreground"
                />
              </button>
            ) : null}
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="flex flex-col gap-1.5">
            <p className="text-13px sm:text-sm font-normal leading-18px text-Gray-400">
              {t('modals.completedShifts.startTime')}
            </p>
            {formatDateTime(data.startedAt as string) ? (
              <div className="flex items-center gap-2 mb-2">
                <Icon
                  name="timer"
                  className="icon-wrapper w-4 h-4 text-primary"
                />
                <p className="text-15px sm:text-base font-medium leading-5 text-foreground">
                  {formatDateTime12Hour(data.startedAt as string)}
                </p>
              </div>
            ) : (
              <span className="mb-2">-</span>
            )}
            {startCoords ? (
              <div className="relative rounded-14px overflow-hidden border border-border h-[146px]">
                <div className="w-full h-full">
                  <span className="absolute right-2 bottom-2 z-[500] rounded-md bg-card border border-border text-foreground text-11px font-semibold px-2 py-0.5 shadow-sm pointer-events-none flex items-center gap-1">
                    {t('modals.completedShifts.mapStart')}
                  </span>
                  <MapBox
                    lat={Number(startCoords.lat)}
                    long={Number(startCoords.long)}
                    accuracy={Number(startCoords.accuracy || 0)}
                    zoom={13}
                  />
                </div>
              </div>
            ) : (
              <div className="relative rounded-14px h-[146px] overflow-hidden border border-border bg-muted bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-[size:24px_24px] bg-[position:calc(50%-12px)_calc(50%-12px)]">
                <span className="absolute top-1/2 left-1/2 -translate-x-1/2 translate-y-[8px] bg-card/90 px-2 py-0.5 rounded text-11px text-muted-foreground whitespace-nowrap shadow-sm border border-border">
                  {t('modals.completedShifts.noGpsDetails')}
                </span>
              </div>
            )}
            {startAddress ? (
              <p className="text-11px sm:text-xs text-Gray-400 mt-1">
                <span className="font-semibold text-foreground">
                  {t('modals.completedShifts.address')}{' '}
                </span>
                {startAddress}
              </p>
            ) : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <p className="text-13px sm:text-sm font-normal leading-18px text-Gray-400">
              {t('modals.completedShifts.endTime')}
            </p>
            {formatDateTime(data.endedAt as string) ? (
              <div className="flex items-center gap-2 mb-2">
                <Icon
                  name="timer"
                  className="icon-wrapper w-4 h-4 text-primary"
                />
                <span className="text-15px sm:text-base font-medium leading-5 text-foreground">
                  {formatDateTime12Hour(data.endedAt as string)}
                </span>
                {data.endedAtEditedAt ? (
                  <span className="rounded-md bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border border-amber-300 dark:border-amber-700 px-2 py-0.5 text-11px font-semibold">
                    {t('modals.completedShifts.edited', {
                      defaultValue: 'Edited'
                    })}
                  </span>
                ) : null}
              </div>
            ) : (
              <span className="mb-2">-</span>
            )}
            {endCoords ? (
              <div className="relative rounded-14px overflow-hidden border border-border h-[146px]">
                <div className="w-full h-full">
                  <span className="absolute right-2 bottom-2 z-[500] rounded-md bg-card border border-border text-foreground text-11px font-semibold px-2 py-0.5 shadow-sm pointer-events-none flex items-center gap-1">
                    {t('modals.completedShifts.mapEnd')}
                  </span>
                  <MapBox
                    lat={Number(endCoords.lat)}
                    long={Number(endCoords.long)}
                    accuracy={Number(endCoords.accuracy || 0)}
                    zoom={13}
                  />
                </div>
              </div>
            ) : (
              <div className="relative rounded-14px h-[146px] overflow-hidden border border-border bg-muted bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-[size:24px_24px] bg-[position:calc(50%-12px)_calc(50%-12px)]">
                <span className="absolute top-1/2 left-1/2 -translate-x-1/2 translate-y-[8px] bg-card/90 px-2 py-0.5 rounded text-11px text-muted-foreground whitespace-nowrap shadow-sm border border-border">
                  {t('modals.completedShifts.noGpsDetails')}
                </span>
              </div>
            )}
            {endAddress ? (
              <p className="text-11px sm:text-xs text-Gray-400 mt-1">
                <span className="font-semibold text-foreground">
                  {t('modals.completedShifts.address')}{' '}
                </span>
                {endAddress}
              </p>
            ) : null}
          </div>
        </div>
        <div data-shift-highlight="notepad">
          <ShiftNotepadReadOnly
            visitId={shiftId}
            viewerRole="admin"
            layout="inline"
            hideWhenEmpty
          />
        </div>
        <div
          className="flex flex-col gap-1.5"
          data-shift-highlight="shift-summary"
        >
          <p className="text-13px sm:text-sm font-normal leading-18px text-Gray-400">
            {t('modals.completedShifts.shiftSummary')}
          </p>
          <div className="bg-muted break-all border border-border rounded-xl p-3 sm:p-4 text-13px sm:text-sm text-muted-foreground">
            {data.notes ? String(data.notes) : '-'}
          </div>
        </div>
        <PauseIntervalsPanel
          intervals={pauseIntervals}
          legacyLunchSeconds={
            data.lunchDurationSeconds as number | null | undefined
          }
          legacyBreakSeconds={
            data.breakDurationSeconds as number | null | undefined
          }
        />
      </div>

      <div className="bg-card border border-border rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
        <h5 className="text-13px sm:text-sm font-semibold text-foreground uppercase tracking-0.5px">
          {t('modals.completedShifts.sections.photoOptional')}
        </h5>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
          {imageData.map((url: string, index: number) => (
            <Image
              className="relative aspect-square rounded-14px overflow-hidden border border-border bg-black"
              imageClassName="object-cover"
              key={`photo-${index}`}
              imgPath={url}
            />
          ))}
          {!imageData.length && (
            <p className="text-13px sm:text-sm font-normal leading-5 text-Gray-400">
              {t('modals.completedShifts.noPhotoCaptured')}
            </p>
          )}
        </div>
      </div>

      {hadTwoToOneCare && careSessionId ? (
        <div className="bg-card border border-border rounded-2xl p-4 sm:p-5">
          <CareSessionDetail sessionId={careSessionId} focusVisitId={shiftId} />
        </div>
      ) : (
        <div data-shift-highlight="documentation">
          <CompletedShiftDocumentation
            visitId={shiftId}
            clientId={patient?.id}
            shiftStartedAt={(data.startedAt as string | undefined) ?? null}
            shiftStatus={shiftStatus}
            viewerRole="admin"
            hideFamilyNotes
            hideNotepad
          />
        </div>
      )}

      <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-4">
        <h5 className="text-13px sm:text-sm font-semibold text-foreground uppercase tracking-0.5px">
          {t('modals.completedShifts.sections.attestation')}
        </h5>
        <div className="bg-muted border border-border rounded-xl p-3 sm:p-4 inline-flex">
          <CheckboxField
            id={`dsp-shift-${shiftId}-attest`}
            label={t('modals.completedShifts.attestationText')}
            isChecked={attestationChecked}
            labelClass={clsx(
              'cursor-auto! text-13px! sm:text-sm! leading-5',
              attestationChecked ? '' : 'text-muted-foreground'
            )}
            className={clsx(
              'cursor-auto!',
              attestationChecked ? '' : 'border-border!'
            )}
            parentClassName="items-start"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <p className="text-13px sm:text-sm font-normal leading-18px text-Gray-400">
            {t('modals.completedShifts.yourNameToSign')}
          </p>
          <p className="text-15px sm:text-base font-medium leading-5 text-foreground">
            {data.attestationName ? String(data.attestationName) : '-'}
          </p>
        </div>
        <div className="flex flex-col items-center gap-2">
          {typeof data.signature === 'string' && data.signature ? (
            <SignatureField value={data.signature as string} previewOnly />
          ) : (
            <div className="bg-card border border-border rounded-14px w-full px-5 py-10 flex flex-col items-center gap-2">
              <p className="text-13px sm:text-sm font-normal leading-18px text-Gray-400 text-center">
                {t('modals.completedShifts.signatureBox')}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const CompletedShiftsModal = ({
  isOpen,
  onClose,
  dspId,
  dspName,
  initialShiftId = null,
  shiftReviewFocus = null
}: CompletedShiftsModalProps) => {
  const { t } = useTranslation(['users', 'common']);
  const reportPerm = usePermission('REPORTS');
  const filesPerm = usePermission('FILES');
  const workPerm = usePermission('WORK');
  const authUser = useSelector(currentUser);
  const userRole = authUser?.role?.slug;
  const effectiveRole = effectiveAdminPortalRoleSlug(userRole);
  const canEditDateOfService =
    effectiveRole === USER_ROLE.ADMIN ||
    effectiveRole === USER_ROLE.SUPERADMIN;

  const [view, setView] = useState<ModalView>('list');
  const [selectedShiftId, setSelectedShiftId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [isEditDateModalOpen, setIsEditDateModalOpen] = useState(false);
  const [editingShiftId, setEditingShiftId] = useState<string | null>(null);
  const [editingDate, setEditingDate] = useState('');
  const [isUploadShiftFormsOpen, setIsUploadShiftFormsOpen] = useState(false);

  const queryClient = useQueryClient();

  useEffect(() => {
    if (isOpen) {
      if (initialShiftId) {
        setView('detail');
        setSelectedShiftId(initialShiftId);
      } else {
        setView('list');
        setSelectedShiftId(null);
      }
      setPage(1);
    }
  }, [isOpen, dspId, initialShiftId]);

  const { data: listPayload, isLoading: isListLoading } = useFetchAllVisits(
    Boolean(isOpen && dspId),
    {
      'dspId[]': [dspId],
      'status[]': [...SHIFT_MANAGEMENT_STATUSES],
      includeFormSubmissions: true,
      page,
      limit: LIMIT,
      sortColumn: 'createdAt',
      sortOrder: 'DESC',
      columns: [...SHIFT_MANAGEMENT_COLUMNS]
    }
  );

  const rows =
    (listPayload as { rows?: Partial<AllVisitsResponse>[] } | undefined)
      ?.rows ?? [];
  const total = (listPayload as { total?: number } | undefined)?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  const { data: shiftFormsData, isLoading: isShiftFormsLoading } =
    useShiftFormFileNames(dspId, Boolean(isOpen && view === 'list'));
  const shiftFormFiles = shiftFormsData?.files ?? [];

  const handleShiftClick = (shiftId: string) => {
    setSelectedShiftId(shiftId);
    setView('detail');
  };

  const handleBack = () => {
    setView('list');
    setSelectedShiftId(null);
    void queryClient.invalidateQueries({
      queryKey: visitsQueryKeyMap.allVisits()
    });
  };

  const handleShiftReviewComplete = () => {
    void queryClient.invalidateQueries({
      queryKey: visitsQueryKeyMap.allVisits()
    });
    void queryClient.invalidateQueries({
      queryKey: [actionItemQueryKeyMap.list()[0]]
    });
  };

  const handleEditDateClick = (shiftId: string, currentDate: string) => {
    setEditingShiftId(shiftId);
    setEditingDate(currentDate);
    setIsEditDateModalOpen(true);
  };

  const handleCloseEditModal = () => {
    setIsEditDateModalOpen(false);
    setEditingShiftId(null);
    setEditingDate('');
  };

  const handleClose = () => {
    setView('list');
    setSelectedShiftId(null);
    setPage(1);
    onClose();
  };

  return (
    <>
      <Modal
        id="completed-shifts-modal"
        isOpen={isOpen}
        onClose={handleClose}
        title={
          view === 'list'
            ? t('modals.completedShifts.title', { dspName })
            : undefined
        }
        width="lg"
        contentClassName="max-h-[75vh] overflow-y-auto scrollbar-thin-v pr-1.5"
      >
        <div id="completed-shifts-modal-body">
          {view === 'detail' && (
            <div className="flex items-center gap-2 mb-4">
              <Button
                variant="none"
                onClick={handleBack}
                aria-label={t('modals.completedShifts.backToListAria')}
                parentClassName="-ml-1"
                className="cursor-pointer p-1! rounded-md! hover:bg-muted/30"
              >
                <Icon name="backarrow" className="icon-wrapper w-5 h-5" />
              </Button>
              <h4 className="text-base font-semibold leading-5 text-foreground">
                {t('modals.completedShifts.shiftDetails')}
              </h4>
            </div>
          )}
          {view === 'list' ? (
            <>
              {filesPerm.canCreate ? (
                <div className="flex justify-end mb-4">
                  <Button
                    variant="filled"
                    title={t('modals.completedShifts.uploadShiftForms')}
                    onClick={() => setIsUploadShiftFormsOpen(true)}
                    className="rounded-10px font-semibold! px-4"
                  />
                </div>
              ) : null}

              <ShiftFormsFilesSection
                files={shiftFormFiles}
                isLoading={isShiftFormsLoading}
              />

              <ShiftListView
                shifts={rows}
                isLoading={Boolean(isListLoading)}
                page={page}
                totalPages={totalPages}
                total={total}
                onPageChange={setPage}
                onShiftClick={handleShiftClick}
                onEditDateClick={handleEditDateClick}
                canEditDateOfService={canEditDateOfService}
              />
            </>
          ) : selectedShiftId ? (
            <ShiftDetailView
              shiftId={selectedShiftId}
              canApprove={reportPerm.canEdit}
              onApproved={handleShiftReviewComplete}
              onRejected={handleShiftReviewComplete}
              shiftReviewFocus={shiftReviewFocus}
              canEditDateOfService={canEditDateOfService}
              onEditDateClick={handleEditDateClick}
            />
          ) : null}
        </div>
      </Modal>

      <UploadShiftFormsModal
        isOpen={isUploadShiftFormsOpen}
        onClose={() => setIsUploadShiftFormsOpen(false)}
        dspId={dspId}
        canExtract={filesPerm.canView}
        canCreateShift={workPerm.canCreate}
        onUploaded={() => {
          setPage(1);
          void queryClient.invalidateQueries({
            queryKey: visitsQueryKeyMap.allVisits()
          });
          void queryClient.invalidateQueries({
            queryKey: [actionItemQueryKeyMap.list()[0]]
          });
        }}
      />

      <EditDateOfServiceModal
        isOpen={isEditDateModalOpen}
        shiftId={editingShiftId}
        initialDateIso={editingDate}
        onClose={handleCloseEditModal}
      />
    </>
  );
};

export default CompletedShiftsModal;

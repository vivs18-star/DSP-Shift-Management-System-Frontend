import { useEffect, useMemo, useState } from 'react';

import { useGetLocalVisitById, useGetVisitById } from '@api/newShift';
import { useGetOrganizationSettings } from '@api/organization';
import { USER_ROLE } from '@api/types/user.dto';
import { getReverseGeoLocation } from '@api/utils/getReverseGeoLocation';
import { SHIFT_STATUS } from '@constant/index';
import { ROUTES } from '@constant/routesPath';
import { useDspShiftModal } from '@features/Caregiver/shared/DspShiftModalProvider';
import PauseIntervalsPanel from '@features/Caregiver/shared/PauseIntervalsPanel';
import { resolvePauseIntervalsFromVisit } from '@features/Caregiver/shared/resolvePauseIntervalsFromVisit';
import {
  isCompletedShiftLocked,
  type CompletedShiftsLockSettings
} from '@helper/completedShiftLock';
import { formatDateTime, formatDateTime12Hour } from '@helper/dateUtils';
import { resolveShiftGpsCoords } from '@helper/resolveShiftGpsCoords';
import Button from '@lib/Common/Button';
import CheckboxField from '@lib/Common/CheckBox';
import Icon from '@lib/Common/Icon';
import Image from '@lib/Common/Image';
import MapBox from '@lib/Common/Map/MapBox';
import SignatureField from '@lib/Common/SignatureCanvas';
import { DashboardActionCardSkeleton } from '@lib/Common/Skeleton';
import { currentUser, UserState } from '@redux/ducks/user';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';

import type { ImageItem, NewShiftSchemaType } from '@/types';

import ClientVisitList from '../ClientVisitList';

import {
  CompletedShiftDocumentation,
  shouldShowFamilyNotesForAdmin
} from './CompletedShiftDocumentation';
import { FamilyFreeformNotesAdminSection } from './FamilyFreeformNotesAdminSection';

import type { AllVisitsResponse } from '@api/types/visits.dto';

type ShiftLogEntry = {
  status?: string;
  latitude?: number;
  longitude?: number;
  accuracy?: number;
  timestamp?: string;
};

type ChecklistFlag = boolean | string | null | undefined;

type VisitDetailsData = Partial<
  Omit<
    AllVisitsResponse,
    | 'image'
    | 'clientPresent'
    | 'medicationReviewed'
    | 'safetyCheck'
    | 'followUp'
    | 'attestation'
    | 'patient'
  >
> &
  Partial<
    Pick<
      NewShiftSchemaType,
      'clientId' | 'clientName' | 'signature' | 'synced' | 'draft' | 'orgName'
    >
  > & {
    clientName?: string;
    clientId?: string;
    signature?: string;
    filePaths?: string[];
    image?: ImageItem[] | string | File | null;
    shiftLogHistory?: ShiftLogEntry[];
    shiftLogs?: string | ShiftLogEntry[];
    breakIntervals?: Array<{
      type?: string | null;
      startedAt?: string | Date | null;
      endedAt?: string | Date | null;
    }>;
    lunchDurationSeconds?: number | null;
    breakDurationSeconds?: number | null;
    gpsAccuracy?: string | number | null;
    patient?: AllVisitsResponse['patient'] | NewShiftSchemaType['patient'];
    attestation?: ChecklistFlag;
  };

const isChecklistChecked = (value: ChecklistFlag): boolean =>
  value === true || value === 'true';

const toLockSettings = (
  value: unknown
): CompletedShiftsLockSettings | null | undefined => {
  if (value == null) return value;
  if (typeof value !== 'object') return null;
  return value as CompletedShiftsLockSettings;
};

type VisitDetailsProps = {
  presentation?: 'page' | 'modal';
  visitId?: string;
  hideHeader?: boolean;
  onClose?: () => void;
};

export default function VisitDetails({
  presentation = 'page',
  visitId: visitIdProp,
  hideHeader = false,
  onClose
}: VisitDetailsProps = {}) {
  const { t } = useTranslation('dsp');
  const navigate = useNavigate();
  const params = useParams();
  const { openShift } = useDspShiftModal();
  const isModalPresentation = presentation === 'modal';
  const showPageHeader = !hideHeader && !isModalPresentation;

  const [, setShowLocalData] = useState(false);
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
  const IMAGE_BASE_URL = import.meta.env.VITE_BASE_URL;

  const { id: routeId } = params;
  const id = visitIdProp ?? routeId;
  const user: UserState = useSelector(currentUser);

  useEffect(() => {
    if (isModalPresentation) return;
    document
      .getElementById('visit-details-top')
      ?.scrollIntoView({ behavior: 'smooth' });
  }, [id, isModalPresentation]);

  useEffect(() => {
    if (user.role?.slug === USER_ROLE.ADMIN) {
      setShowLocalData(false);
    } else {
      setShowLocalData(true);
    }
  }, []);

  let data: VisitDetailsData | undefined;
  let imageData: string[] = [];
  const canFetchOnline = true; // For completed VisitDetails, all roles should hit the BE

  const { data: shiftDataOnline } = useGetVisitById(
    {
      id,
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
        'notes',
        'filePaths',
        'attestation',
        'attestationName',
        'signature',
        'shiftLogHistory',
        'shiftLogs',
        'breakIntervals',
        'latitude',
        'longitude',
        'submittedAt'
      ]
    },
    canFetchOnline
  );
  const { data: shiftDataOffline } = useGetLocalVisitById(id!, Boolean(id));
  const { data: systemSettings } = useGetOrganizationSettings();

  // Fallback to local DB if shift isn't synced yet or offline
  if (shiftDataOnline && Object.keys(shiftDataOnline).length > 0) {
    data = shiftDataOnline as VisitDetailsData;
  } else if (shiftDataOffline) {
    data = shiftDataOffline as VisitDetailsData;
  }

  // Derive clientName from patient relation for all roles (backend returns patient object, not clientName)
  if (data?.patient) {
    data.clientName = `${data?.patient?.firstName || ''} ${data?.patient?.lastName || ''}`;
  }

  const canEditCompletedShift =
    user.role?.slug === USER_ROLE.DSP &&
    data?.status === SHIFT_STATUS.COMPLETED &&
    !isCompletedShiftLocked(
      data?.submittedAt ?? data?.endedAt,
      toLockSettings(systemSettings)
    );
  const canViewGps = user.role?.slug !== USER_ROLE.DSP;
  const offlineVisit = shiftDataOffline as VisitDetailsData | undefined;
  const pauseIntervals = useMemo(
    () =>
      resolvePauseIntervalsFromVisit({
        breakIntervals: data?.breakIntervals ?? offlineVisit?.breakIntervals,
        shiftLogHistory: data?.shiftLogHistory ?? offlineVisit?.shiftLogHistory,
        shiftLogs: data?.shiftLogs ?? offlineVisit?.shiftLogs,
        lunchDurationSeconds:
          data?.lunchDurationSeconds ?? offlineVisit?.lunchDurationSeconds,
        breakDurationSeconds:
          data?.breakDurationSeconds ?? offlineVisit?.breakDurationSeconds
      }),
    [
      data?.breakIntervals,
      data?.shiftLogHistory,
      data?.shiftLogs,
      data?.lunchDurationSeconds,
      data?.breakDurationSeconds,
      offlineVisit?.breakIntervals,
      offlineVisit?.shiftLogHistory,
      offlineVisit?.shiftLogs,
      offlineVisit?.lunchDurationSeconds,
      offlineVisit?.breakDurationSeconds
    ]
  );

  if (
    data?.filePaths &&
    Array.isArray(data.filePaths) &&
    data.filePaths.length > 0
  ) {
    imageData = data.filePaths.map(
      (filePath: string) => `${IMAGE_BASE_URL}${filePath}`
    );
  } else if (data?.image && Array.isArray(data.image)) {
    imageData = data.image.map((image) => URL.createObjectURL(image.file));
  }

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
    setStartAddress('');
    setEndAddress('');
  }, [data]);

  useEffect(() => {
    if (!canViewGps) return;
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
    fetchAddrs();
  }, [startCoords, endCoords, canViewGps]);

  if (!data) {
    return (
      <div
        className={clsx(
          'flex min-h-[320px] items-center justify-center',
          isModalPresentation && 'px-5 py-5'
        )}
      >
        <DashboardActionCardSkeleton />
      </div>
    );
  }

  return (
    <div
      className={clsx(
        'flex flex-col gap-5',
        isModalPresentation &&
          'min-h-0 flex-1 overflow-y-auto px-5 py-5 scrollbar-thin-v'
      )}
      id="visit-details-top"
    >
      {showPageHeader ? (
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-foreground">
            <div onClick={() => navigate(-1)} className="cursor-pointer">
              <Icon name="backarrow" />
            </div>
            <h4 className="text-base font-semibold leading-5 text-foreground">
              {t('visitDetails.shiftDetails')}
            </h4>
          </div>
          {canEditCompletedShift && id && (
            <Button
              type="button"
              variant="outline"
              title={t('visitDetails.editShift')}
              onClick={() => navigate(ROUTES.EDIT_VISIT.navigatePath!(id))}
              className="rounded-10px font-medium! px-4!"
            />
          )}
        </div>
      ) : null}
      {!showPageHeader && canEditCompletedShift && id ? (
        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            title={t('visitDetails.editShift')}
            onClick={() => {
              if (isModalPresentation) {
                onClose?.();
                openShift({
                  id,
                  status: SHIFT_STATUS.COMPLETED,
                  submittedAt: data?.submittedAt,
                  endedAt: data?.endedAt
                });
                return;
              }
              navigate(ROUTES.EDIT_VISIT.navigatePath!(id));
            }}
            className="rounded-10px font-medium! px-4!"
          />
        </div>
      ) : null}
      {(data as Record<string, unknown> | undefined)?.documentationStatus ===
        'INCOMPLETE' && (
        <div className="bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-2xl px-4 py-3 flex items-center gap-2.5">
          <span className="w-2 h-2 rounded-full bg-orange-500 shrink-0" />
          <p className="text-sm font-medium text-orange-800 dark:text-orange-300">
            {t('visitDetails.carePlanIncomplete')}
          </p>
        </div>
      )}
      {Boolean(
        (data as Record<string, unknown> | undefined)?.hasTimeOverlap
      ) && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-2xl px-4 py-3 flex items-center gap-2.5">
          <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
          <p className="text-sm font-medium text-red-800 dark:text-red-300">
            {t('visitDetails.overlapping')}
          </p>
        </div>
      )}
      {user.role?.slug !== USER_ROLE.DSP &&
      id &&
      shouldShowFamilyNotesForAdmin(data?.status) ? (
        <FamilyFreeformNotesAdminSection visitId={id} />
      ) : null}
      {/* Success Banner */}
      <div className="bg-greenlightgradient border border-green-300 dark:border-green-700 rounded-2xl p-4 sm:p-5 flex items-start gap-3">
        <div className="bg-greendarkgradient w-12 h-12 rounded-full flex items-center justify-center">
          <Icon name="submitted" className="text-white" />
        </div>
        <div className="flex flex-col gap-1 flex-1">
          <h5 className="text-15px sm:text-lg font-semibold leading-6 text-Green-800">
            {t('visitDetails.submittedSuccess')}
          </h5>
          <p className="text-13px sm:text-sm font-normal leading-5 text-green-700 dark:text-green-400">
            {t('visitDetails.submittedDescription')}
          </p>
        </div>
      </div>
      {/* VISIT & LOCATION */}
      <div className="bg-card border border-border rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
        <h5 className="text-13px sm:text-sm font-semibold text-foreground uppercase tracking-0.5px">
          {t('visitDetails.shiftAndLocation')}
        </h5>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="flex flex-col gap-1.5">
            <p className="text-13px sm:text-sm font-normal leading-18px text-Gray-400">
              {t('visitDetails.patientIdName')}
            </p>
            <p className="text-15px sm:text-base font-medium leading-5 text-foreground">{`${data?.clientName || ''}`}</p>
          </div>
          <div className="flex flex-col gap-1.5">
            <p className="text-13px sm:text-sm font-normal leading-18px text-Gray-400">
              {t('visitDetails.addressAutofilled')}
            </p>
            <div className="flex items-start justify-between gap-2 flex-col sm:flex-row">
              {data?.address ? (
                <div className="flex items-start gap-2 flex-1">
                  <Icon
                    name="location"
                    className="icon-wrapper w-4 h-4 text-primary mt-0.5"
                  />
                  <p className="text-15px sm:text-base font-medium leading-5 text-foreground flex-1">
                    {data?.address}
                  </p>
                </div>
              ) : (
                '-'
              )}
              <p className="text-xs font-normal leading-4 text-muted-foreground">
                {t('visitDetails.accuracy', {
                  value: data?.gpsAccuracy
                    ? Number(data.gpsAccuracy)?.toFixed(2)
                    : '0 '
                })}
              </p>
            </div>
          </div>
        </div>
      </div>
      {/* Timing & Service */}
      <div className="bg-card border border-border rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
        <h5 className="text-13px sm:text-sm font-semibold text-foreground uppercase tracking-0.5px">
          {t('visitDetails.timingAndService')}
        </h5>
        {(data?.scheduledStartAt || data?.scheduledEndAt) && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 bg-muted border border-border rounded-xl p-3 sm:p-4">
            {data?.scheduledStartAt && (
              <div className="flex flex-col gap-1">
                <p className="text-11px sm:text-xs font-normal text-Gray-400 uppercase tracking-wider">
                  {t('visitDetails.scheduledStart')}
                </p>
                <div className="flex items-center gap-2">
                  <Icon
                    name="timer"
                    className="icon-wrapper w-3.5 h-3.5 text-Gray-400"
                  />
                  <p className="text-13px sm:text-sm font-medium text-foreground">
                    {formatDateTime12Hour(data.scheduledStartAt)}
                  </p>
                </div>
              </div>
            )}
            {data?.scheduledEndAt && (
              <div className="flex flex-col gap-1">
                <p className="text-11px sm:text-xs font-normal text-Gray-400 uppercase tracking-wider">
                  {t('visitDetails.scheduledEnd')}
                </p>
                <div className="flex items-center gap-2">
                  <Icon
                    name="timer"
                    className="icon-wrapper w-3.5 h-3.5 text-Gray-400"
                  />
                  <p className="text-13px sm:text-sm font-medium text-foreground">
                    {formatDateTime12Hour(data.scheduledEndAt)}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="flex flex-col gap-1.5">
            <p className="text-13px sm:text-sm font-normal leading-18px text-Gray-400">
              {t('visitDetails.startTime')}
            </p>
            {data?.startedAt && formatDateTime(data.startedAt) ? (
              <div className="flex items-center gap-2 mb-2">
                <Icon
                  name="timer"
                  className="icon-wrapper w-4 h-4 text-primary"
                />
                <p className="text-15px sm:text-base font-medium leading-5 text-foreground">
                  {formatDateTime12Hour(data.startedAt)}
                </p>
              </div>
            ) : (
              <span className="mb-2">-</span>
            )}
            {canViewGps && startCoords ? (
              <div className="relative rounded-14px overflow-hidden border border-border h-[146px]">
                <div className="w-full h-full">
                  <span className="absolute right-2 bottom-2 z-[500] rounded-md bg-card border border-border text-foreground text-11px font-semibold px-2 py-0.5 shadow-sm pointer-events-none flex items-center gap-1">
                    🟢 {t('visitDetails.gpsStart')}
                  </span>
                  <MapBox
                    lat={Number(startCoords.lat)}
                    long={Number(startCoords.long)}
                    accuracy={Number(startCoords.accuracy || 0)}
                    zoom={13}
                  />
                </div>
              </div>
            ) : canViewGps ? (
              <div className="relative rounded-14px h-[146px] overflow-hidden border border-border bg-muted bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-[size:24px_24px] bg-[position:calc(50%-12px)_calc(50%-12px)]">
                <span className="absolute top-1/2 left-1/2 -translate-x-1/2 translate-y-[8px] bg-card/90 px-2 py-0.5 rounded text-11px text-muted-foreground whitespace-nowrap shadow-sm border border-border">
                  {t('visitDetails.noGpsDetails')}
                </span>
                <span className="absolute right-2 bottom-2 z-[500] rounded-md bg-card border border-border text-muted-foreground text-11px font-medium px-2 py-0.5 shadow-sm pointer-events-none flex items-center gap-1">
                  ◎ {t('visitDetails.gpsStart')}
                </span>
              </div>
            ) : null}
            {canViewGps && startAddress && (
              <p className="text-11px sm:text-xs text-Gray-400 mt-1">
                <span className="font-semibold text-foreground">
                  {t('visitDetails.address')}{' '}
                </span>
                {startAddress}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <p className="text-13px sm:text-sm font-normal leading-18px text-Gray-400">
              {t('visitDetails.endTime')}
            </p>
            {data?.endedAt && formatDateTime(data.endedAt) ? (
              <div className="flex items-center gap-2 mb-2">
                <Icon
                  name="timer"
                  className="icon-wrapper w-4 h-4 text-primary"
                />
                <span className="text-15px sm:text-base font-medium leading-5 text-foreground">
                  {formatDateTime12Hour(data.endedAt)}
                </span>
                {data.endedAtEditedAt ? (
                  <span className="rounded-md bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border border-amber-300 dark:border-amber-700 px-2 py-0.5 text-11px font-semibold">
                    {t('visitDetails.editedEndTimeBadge', {
                      defaultValue: 'Edited'
                    })}
                  </span>
                ) : null}
              </div>
            ) : (
              <span className="mb-2">-</span>
            )}
            {canViewGps && endCoords ? (
              <div className="relative rounded-14px overflow-hidden border border-border h-[146px]">
                <div className="w-full h-full">
                  <span className="absolute right-2 bottom-2 z-[500] rounded-md bg-card border border-border text-foreground text-11px font-semibold px-2 py-0.5 shadow-sm pointer-events-none flex items-center gap-1">
                    🔴 {t('visitDetails.gpsEnd')}
                  </span>
                  <MapBox
                    lat={Number(endCoords.lat)}
                    long={Number(endCoords.long)}
                    accuracy={Number(endCoords.accuracy || 0)}
                    zoom={13}
                  />
                </div>
              </div>
            ) : canViewGps ? (
              <div className="relative rounded-14px h-[146px] overflow-hidden border border-border bg-muted bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-[size:24px_24px] bg-[position:calc(50%-12px)_calc(50%-12px)]">
                <span className="absolute top-1/2 left-1/2 -translate-x-1/2 translate-y-[8px] bg-card/90 px-2 py-0.5 rounded text-11px text-muted-foreground whitespace-nowrap shadow-sm border border-border">
                  {t('visitDetails.noGpsDetails')}
                </span>
                <span className="absolute right-2 bottom-2 z-[500] rounded-md bg-card border border-border text-muted-foreground text-11px font-medium px-2 py-0.5 shadow-sm pointer-events-none flex items-center gap-1">
                  ◎ {t('visitDetails.gpsEnd')}
                </span>
              </div>
            ) : null}
            {canViewGps && endAddress && (
              <p className="text-11px sm:text-xs text-Gray-400 mt-1">
                <span className="font-semibold text-foreground">
                  {t('visitDetails.address')}{' '}
                </span>
                {endAddress}
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <p className="text-13px sm:text-sm font-normal leading-18px text-Gray-400">
            {t('visitDetails.notes')}
          </p>
          <div className="bg-muted break-all border border-border rounded-xl p-3 sm:p-4 text-13px sm:text-sm text-muted-foreground">
            {data?.notes ? data?.notes : '-'}
          </div>
        </div>
        <PauseIntervalsPanel
          intervals={pauseIntervals}
          legacyLunchSeconds={data?.lunchDurationSeconds}
          legacyBreakSeconds={data?.breakDurationSeconds}
        />
      </div>
      {/* Photo */}
      <div className="bg-card border border-border rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
        <h5 className="text-13px sm:text-sm font-semibold text-foreground uppercase tracking-0.5px">
          {t('visitDetails.photoOptional')}
        </h5>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-5">
          {imageData &&
            Array.isArray(imageData) &&
            imageData.map((url: string, index: number) => {
              return (
                <Image
                  className="relative aspect-square rounded-14px overflow-hidden border border-border bg-black"
                  imageClassName="object-cover"
                  key={`local-${index}`}
                  imgPath={url}
                />
              );
            })}
          {!data?.filePaths?.length &&
            (!data?.image ||
              !Array.isArray(data.image) ||
              data.image.length === 0) && (
              <p className="text-13px sm:text-sm font-normal leading-5 text-Gray-400">
                {t('visitDetails.noPhotoCaptured')}
              </p>
            )}
        </div>
        <p className="text-13px sm:text-sm font-medium leading-5 text-primary">
          {t('visitDetails.shiftPhotoCaptured')}
        </p>
      </div>
      {/* Completed Shift Documentation */}
      {id && (
        <CompletedShiftDocumentation
          visitId={id}
          clientId={data?.patient?.id}
          shiftStartedAt={data?.startedAt}
          shiftStatus={data?.status}
          viewerRole={user.role?.slug === USER_ROLE.DSP ? 'dsp' : 'admin'}
          hideFamilyNotes={user.role?.slug !== USER_ROLE.DSP}
        />
      )}

      {/* Attestation */}
      <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-4">
        <h5 className="text-13px sm:text-sm font-semibold text-foreground uppercase tracking-0.5px">
          {t('visitDetails.attestation')}
        </h5>
        <div className="bg-muted border border-border rounded-xl p-3 sm:p-4 inline-flex">
          <CheckboxField
            id="followUp"
            label={t('visitDetails.attestationText')}
            isChecked={isChecklistChecked(data?.attestation)}
            labelClass={clsx(
              'cursor-auto! text-13px! sm:text-sm! leading-5',
              isChecklistChecked(data?.attestation)
                ? ''
                : 'text-muted-foreground'
            )}
            className={clsx(
              'cursor-auto!',
              isChecklistChecked(data?.attestation) ? '' : 'border-border!'
            )}
            parentClassName="items-start"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <p className="text-13px sm:text-sm font-normal leading-18px text-Gray-400">
            {t('visitDetails.yourName')}
          </p>
          <p className="text-15px sm:text-base font-medium leading-5 text-foreground">
            {data?.attestationName ? data?.attestationName : '-'}
          </p>
        </div>

        <div className="flex flex-col items-center gap-2">
          {data?.signature ? (
            <SignatureField value={data?.signature} previewOnly />
          ) : (
            <div className="bg-card border border-border rounded-14px w-full px-5 py-10 flex flex-col items-center gap-2">
              <p className="text-13px sm:text-sm font-normal leading-18px text-Gray-400 text-center">
                {t('visitDetails.signatureBox')}
              </p>
              <p className="text-11px sm:text-xs font-normal text-muted-foreground leading-4 text-center">
                {t('visitDetails.signedAt', {
                  time: data?.submittedAt
                    ? formatDateTime12Hour(data.submittedAt)
                    : ''
                })}
              </p>
            </div>
          )}
        </div>
      </div>
      {user.role?.slug === USER_ROLE.ADMIN && (
        <ClientVisitList
          activeShiftId={id}
          clientId={data?.clientId ?? data?.patient?.id ?? ''}
        />
      )}
    </div>
  );
}

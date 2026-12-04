import { useMemo } from 'react';

import { useDspCareAvailability } from '@api/user';
import SectionLoader from '@lib/Common/Loader/Spinner';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import {
  CARE_WEEKDAYS,
  type CareAvailabilityCategory,
  type CareAvailabilityDTO,
  type CareSelectionDTO,
  type CareWeekday
} from './careAvailabilityTypes';

const sectionTitleClass = 'text-base font-semibold text-primary font-outfit';

const panelShellClass =
  'rounded-xl border border-border bg-card p-5 sm:p-6 flex flex-col gap-4 h-auto';

const careTagClass =
  'inline-flex items-center rounded-md border border-[#E8D4C8] bg-[#F5E6DC] px-2.5 py-1 text-xs font-normal text-[#3D3D3D] dark:bg-primary/15 dark:border-primary/25 dark:text-foreground';

const subCardShellClass =
  'rounded-lg border border-[#E8E4DE] bg-[#FAFAF8] dark:bg-muted/20 dark:border-border overflow-hidden';

const subCardHeaderClass =
  'px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground border-b border-[#E8E4DE] dark:border-border bg-[#FBF9F6] dark:bg-muted/40';

const WEEKDAY_SHORT: Record<CareWeekday, string> = {
  MONDAY: 'Mon',
  TUESDAY: 'Tue',
  WEDNESDAY: 'Wed',
  THURSDAY: 'Thu',
  FRIDAY: 'Fri',
  SATURDAY: 'Sat',
  SUNDAY: 'Sun'
};

function unwrapCareProfile(value: unknown): CareAvailabilityDTO | undefined {
  if (
    value &&
    typeof value === 'object' &&
    'data' in value &&
    value.data &&
    typeof value.data === 'object' &&
    'acceptingNewClients' in value.data
  ) {
    return value.data as CareAvailabilityDTO;
  }
  if (value && typeof value === 'object' && 'acceptingNewClients' in value) {
    return value as CareAvailabilityDTO;
  }
  return undefined;
}

function selectionLabel(selection: CareSelectionDTO): string {
  if (selection.explanation?.trim()) {
    return `${selection.label} (${selection.explanation.trim()})`;
  }
  return selection.label;
}

function selectionsForCategory(
  profile: CareAvailabilityDTO,
  category: CareAvailabilityCategory
): CareSelectionDTO[] {
  return (profile.selections ?? []).filter(
    (s) => s.category === category && !s.retired
  );
}

function weekdayTimeSelections(
  profile: CareAvailabilityDTO,
  weekday: CareWeekday
): CareSelectionDTO[] {
  return (profile.selections ?? []).filter(
    (s) =>
      s.category === 'CARE_TIME_RANGE' && s.weekday === weekday && !s.retired
  );
}

function isCareProfileEmpty(profile: CareAvailabilityDTO): boolean {
  if (profile.aboutMe?.trim()) return false;
  if ((profile.selections ?? []).some((s) => !s.retired)) return false;
  return !(
    profile.emergencyShiftCoverage ||
    profile.ableToTransport ||
    profile.hasOwnVehicle ||
    profile.medicationManagement ||
    profile.medicalEquipment ||
    profile.pbspSupport ||
    profile.oisCertification
  );
}

const SubCard = ({
  title,
  children,
  className
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) => (
  <div className={clsx(subCardShellClass, className)}>
    <p className={subCardHeaderClass}>{title}</p>
    <div className="p-4 bg-card">{children}</div>
  </div>
);

const ViewField = ({
  label,
  value
}: {
  label: string;
  value: React.ReactNode;
}) => (
  <div className="flex flex-col gap-1 min-w-0">
    <span className="text-xs font-medium text-muted-foreground">{label}</span>
    <span className="text-sm font-semibold text-foreground break-words">
      {value ?? '—'}
    </span>
  </div>
);

const YesNoBadge = ({ value }: { value: boolean }) => {
  const { t } = useTranslation('users');
  return (
    <span
      className={clsx(
        'inline-flex rounded px-2 py-0.5 text-xs font-semibold',
        value
          ? 'bg-green-500/10 text-green-700 border border-green-500/40 dark:text-green-400'
          : 'bg-red-500/10 text-red-700 border border-red-500/40 dark:text-red-400'
      )}
    >
      {value ? t('detail.yes') : t('detail.no')}
    </span>
  );
};

const TagList = ({ items }: { items: CareSelectionDTO[] }) => {
  const { t } = useTranslation('users');
  if (items.length === 0) {
    return (
      <span className="text-sm font-semibold text-muted-foreground">
        {t('detail.notSet')}
      </span>
    );
  }
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => (
        <span
          key={`${item.systemConfigId}-${item.weekday ?? ''}`}
          className={careTagClass}
        >
          {selectionLabel(item)}
        </span>
      ))}
    </div>
  );
};

const joinLabels = (items: CareSelectionDTO[], fallback: string) => {
  if (!items.length) return fallback;
  return items.map(selectionLabel).join(', ');
};

type Props = {
  dspId: string;
  enabled?: boolean;
};

const DspCareAvailabilityView = ({ dspId, enabled = true }: Props) => {
  const { t } = useTranslation('users');
  const {
    data: rawProfile,
    isFetching,
    isError
  } = useDspCareAvailability(dspId, enabled && Boolean(dspId));

  const profile = useMemo(() => unwrapCareProfile(rawProfile), [rawProfile]);

  const employment = profile
    ? selectionsForCategory(profile, 'CARE_EMPLOYMENT_TYPE')
    : [];
  const miles = profile ? selectionsForCategory(profile, 'CARE_MILES') : [];
  const emergencyDistance = profile
    ? selectionsForCategory(profile, 'CARE_EMERGENCY_DISTANCE')
    : [];
  const notWilling = profile
    ? selectionsForCategory(profile, 'CARE_NOT_WILLING')
    : [];
  const nurseSkills = profile
    ? selectionsForCategory(profile, 'CARE_NURSE_SKILL')
    : [];
  const oisLevel = profile
    ? selectionsForCategory(profile, 'CARE_OIS_LEVEL')
    : [];
  const languages = profile
    ? selectionsForCategory(profile, 'CARE_LANGUAGE')
    : [];
  const specializations = profile
    ? selectionsForCategory(profile, 'CARE_SPECIALIZATION')
    : [];

  const notSet = t('detail.notSet');

  return (
    <div className={panelShellClass}>
      <div>
        <h3 className={sectionTitleClass}>
          {t('detail.sections.updateCareAvailability')}
        </h3>
      </div>

      {isFetching && !profile ? (
        <div className="relative min-h-[200px] rounded-lg border border-border bg-card">
          <SectionLoader className="bg-card/90 rounded-lg" />
        </div>
      ) : isError ? (
        <div className="rounded-lg bg-[#F7F5F2] dark:bg-muted/20 px-5 py-8 text-center">
          <p className="text-sm text-muted-foreground">
            {t('detail.careAvailability.loadError')}
          </p>
        </div>
      ) : !profile || isCareProfileEmpty(profile) ? (
        <div className="rounded-lg bg-[#F7F5F2] dark:bg-muted/20 px-5 py-8 text-center">
          <p className="text-sm text-muted-foreground">
            {t('detail.noCareProfile')}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <SubCard title={t('detail.careAvailability.employmentCoverage')}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
              <ViewField
                label={t('detail.careAvailability.employmentType')}
                value={joinLabels(employment, notSet)}
              />
              <ViewField
                label={t('detail.careFlags.emergencyShiftCoverage')}
                value={
                  profile.emergencyShiftCoverage
                    ? t('detail.yes')
                    : t('detail.no')
                }
              />
              <ViewField
                label={t('detail.careFlags.ableToTransport')}
                value={
                  profile.ableToTransport ? t('detail.yes') : t('detail.no')
                }
              />
              <ViewField
                label={t('detail.careFlags.hasOwnVehicle')}
                value={profile.hasOwnVehicle ? t('detail.yes') : t('detail.no')}
              />
              <ViewField
                label={t('detail.careAvailability.preferredTravelDistance')}
                value={joinLabels(miles, notSet)}
              />
              <ViewField
                label={t('detail.careAvailability.emergencyDistance')}
                value={joinLabels(emergencyDistance, notSet)}
              />
            </div>
          </SubCard>

          <SubCard title={t('detail.careAvailability.weeklyAvailability')}>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              {CARE_WEEKDAYS.map((weekday) => {
                const slots = weekdayTimeSelections(profile, weekday);
                const available = slots.length > 0;
                return (
                  <div
                    key={weekday}
                    className="flex flex-col gap-2 min-w-0 text-center sm:text-left"
                  >
                    <span className="text-xs font-semibold text-muted-foreground">
                      {WEEKDAY_SHORT[weekday]}
                    </span>
                    <span
                      className={clsx(
                        'rounded-lg px-2 py-2 text-xs font-medium leading-snug',
                        available
                          ? 'bg-green-500/10 text-green-800 border border-green-500/30 dark:text-green-400'
                          : 'bg-muted/60 text-muted-foreground border border-border'
                      )}
                    >
                      {available
                        ? slots.map(selectionLabel).join(', ')
                        : t('detail.careAvailability.unavailable')}
                    </span>
                  </div>
                );
              })}
            </div>
          </SubCard>

          <SubCard title={t('detail.careAvailability.workPreference')}>
            <p className="text-xs font-medium text-muted-foreground mb-2">
              {t('detail.careAvailability.notWillingPrefix')}
            </p>
            <TagList items={notWilling} />
          </SubCard>

          <SubCard title={t('detail.careAvailability.nursingSkills')}>
            <TagList items={nurseSkills} />
          </SubCard>

          <SubCard
            title={t('detail.careAvailability.additionalQualifications')}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
              <ViewField
                label={t('detail.careFlags.medicationManagement')}
                value={<YesNoBadge value={profile.medicationManagement} />}
              />
              <ViewField
                label={t('detail.careFlags.medicalEquipment')}
                value={<YesNoBadge value={profile.medicalEquipment} />}
              />
              <ViewField
                label={t('detail.careFlags.pbspSupport')}
                value={<YesNoBadge value={profile.pbspSupport} />}
              />
              <ViewField
                label={t('detail.careFlags.oisCertification')}
                value={<YesNoBadge value={profile.oisCertification} />}
              />
            </div>
            {profile.oisCertification && oisLevel.length > 0 ? (
              <div className="mt-4 pt-4 border-t border-border">
                <p className="text-xs font-medium text-muted-foreground mb-2">
                  {t('detail.careAvailability.oisLevel')}
                </p>
                <TagList items={oisLevel} />
              </div>
            ) : null}
          </SubCard>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <SubCard title={t('detail.careAvailability.languages')}>
              <TagList items={languages} />
            </SubCard>
            <SubCard title={t('detail.careAvailability.specializations')}>
              <TagList items={specializations} />
            </SubCard>
          </div>

          <SubCard title={t('detail.aboutMe')}>
            <p className="text-sm text-foreground whitespace-pre-wrap break-words">
              {profile.aboutMe?.trim() || '—'}
            </p>
          </SubCard>
        </div>
      )}
    </div>
  );
};

export default DspCareAvailabilityView;

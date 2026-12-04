import React, { useMemo } from 'react';

import { useGetPatientList } from '@api/patient';
import { useGetTagAssignments } from '@api/tags';
import { USER_ROLE, UserDTO } from '@api/types/user.dto';
import { useGetUserById } from '@api/user';
import { formatPhoneNumber } from '@helper/index';
import Modal from '@lib/Common/Modal';
import { useTranslation } from 'react-i18next';

import {
  AssignedClientPills,
  resolveViewUserCountyItems,
  resolveViewUserStateItems,
  TruncatedDetailListField,
  UserDetailField,
  UserModalSectionHeading,
  UserViewOnlyFooter,
  ViewUserModalTitle
} from './userModalShared';

function displayOrNotProvided(
  raw: string | null | undefined,
  notProvided: string
): { text: string; muted: boolean } {
  const trimmed = raw?.trim();
  if (!trimmed) {
    return { text: notProvided, muted: true };
  }
  return { text: trimmed, muted: false };
}

interface ViewUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string | null;
}

const ViewUserModal: React.FC<ViewUserModalProps> = ({
  isOpen,
  onClose,
  userId
}) => {
  const { t } = useTranslation(['allUsers', 'common']);

  const { data: userData, isLoading: isUserLoading } = useGetUserById(
    { id: userId ?? '' },
    !!userId && isOpen
  );

  const { data: dspData } = useGetPatientList({ optionsOnly: true });
  const clientLabelById = useMemo(() => {
    const map = new Map<string, string>();
    for (const dsp of dspData ?? []) {
      if (!dsp?.id) continue;
      const label = `${dsp.firstName || ''} ${dsp.lastName || ''}`.trim();
      map.set(dsp.id, label || '—');
    }
    return map;
  }, [dspData]);

  const user = userData as UserDTO | undefined;
  const roleSlug = user?.role?.slug?.toUpperCase() ?? '';
  const isDspRole = roleSlug === USER_ROLE.DSP;
  const isFamilyRole = roleSlug === USER_ROLE.FAMILY;
  const isResponsiblePartyRole = roleSlug === USER_ROLE.RESPONSIBLE_PARTY;
  const showsAddressFields = roleSlug !== USER_ROLE.SUPERADMIN;
  const showsClientAssignment =
    isDspRole || isFamilyRole || isResponsiblePartyRole;

  const { data: assignmentRows = [] } = useGetTagAssignments(
    'user',
    userId,
    Boolean(userId) && isOpen
  );

  const tagLabels = useMemo(
    () =>
      assignmentRows
        .map((row) => row.label?.trim())
        .filter((label): label is string => Boolean(label)),
    [assignmentRows]
  );

  const statusLabel =
    user?.status === 'ACTIVE'
      ? t('statusActive')
      : user?.status === 'INACTIVE'
        ? t('statusInactive')
        : user?.status === 'INVITED'
          ? t('statusInvited')
          : (user?.status ?? '—');

  const notProvided = t('viewModal.notProvided');
  const clientIds = user?.clientIds ?? [];

  const hasClockOutOverride =
    user?.clockOutReminderDistanceValue != null ||
    user?.clockOutReminderDistanceUnit != null ||
    user?.clockOutReminderHours != null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <ViewUserModalTitle
          title={t('viewModal.title')}
          badgeLabel={t('viewModal.viewOnlyBadge')}
        />
      }
      width="sm"
      className="rounded-lg shadow-xl"
      modalBodyRGClassName="max-h-[min(70dvh,560px)]"
    >
      {isUserLoading ? (
        <div className="flex flex-col gap-5 animate-pulse">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-12 bg-muted rounded-lg" />
          ))}
        </div>
      ) : !user ? (
        <p className="text-sm text-muted-foreground">
          {t('viewModal.notFound')}
        </p>
      ) : (
        <div className="flex flex-col gap-6 pb-1">
          <section className="flex flex-col gap-4">
            <UserModalSectionHeading
              title={t('formSections.personalInformation')}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
              <UserDetailField
                label={t('editModal.firstName')}
                value={user.firstName}
              />
              <UserDetailField
                label={t('editModal.lastName')}
                value={user.lastName}
              />
              <UserDetailField
                label={t('editModal.phone')}
                value={formatPhoneNumber(user.phone)}
              />
              <UserDetailField
                label={t('editModal.email')}
                value={user.email}
              />
            </div>
          </section>

          {showsAddressFields ? (
            <section className="flex flex-col gap-4">
              <UserModalSectionHeading title={t('formSections.address')} />
              {(() => {
                const address = displayOrNotProvided(user.address, notProvided);
                const zip = displayOrNotProvided(user.zipCode, notProvided);
                const city = displayOrNotProvided(user.city, notProvided);
                const stateItems = resolveViewUserStateItems(user);
                const countyItems = resolveViewUserCountyItems(user);
                return (
                  <>
                    <UserDetailField
                      label={t('editModal.address')}
                      value={address.text}
                      muted={address.muted}
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
                      <UserDetailField
                        label={t('editModal.zipCode')}
                        value={zip.text}
                        muted={zip.muted}
                      />
                      <UserDetailField
                        label={t('editModal.city')}
                        value={city.text}
                        muted={city.muted}
                      />
                      <TruncatedDetailListField
                        label={t('editModal.state')}
                        items={stateItems}
                        emptyLabel={notProvided}
                      />
                      <TruncatedDetailListField
                        label={t('editModal.county')}
                        items={countyItems}
                        emptyLabel={notProvided}
                      />
                    </div>
                  </>
                );
              })()}
            </section>
          ) : null}

          <section className="flex flex-col gap-4">
            <UserModalSectionHeading title={t('formSections.roleAndAccess')} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
              <UserDetailField
                label={t('editModal.role')}
                value={user.role?.name ?? '—'}
              />
              <UserDetailField
                label={t('editModal.status')}
                value={statusLabel}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
              {showsClientAssignment ? (
                <div className="flex flex-col gap-1 min-w-0">
                  <span className="text-xs font-medium text-muted-foreground">
                    {isFamilyRole
                      ? t('editModal.assignClientRequired')
                      : t('editModal.assignClients')}
                  </span>
                  {clientIds.length > 0 ? (
                    <AssignedClientPills
                      clientIds={clientIds}
                      labelById={clientLabelById}
                    />
                  ) : (
                    <span className="text-sm font-medium text-muted-foreground">
                      {notProvided}
                    </span>
                  )}
                </div>
              ) : null}
              <div
                className={showsClientAssignment ? 'min-w-0' : 'sm:col-span-2'}
              >
                <TruncatedDetailListField
                  label={t('editModal.tagsOptional')}
                  items={tagLabels}
                  emptyLabel="—"
                />
              </div>
            </div>
          </section>

          {isDspRole ? (
            <section className="flex flex-col gap-4">
              <UserModalSectionHeading
                title={t('editModal.clockOutReminder.title')}
              />
              <p className="text-xs text-muted-foreground -mt-2">
                {t('editModal.clockOutReminder.description')}
              </p>
              <UserDetailField
                label={t('editModal.clockOutReminder.useCompanyDefaults')}
                value={
                  !hasClockOutOverride ? t('viewModal.yes') : t('viewModal.no')
                }
              />
              {hasClockOutOverride ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
                  <UserDetailField
                    label={t('editModal.clockOutReminder.distanceValue')}
                    value={user.clockOutReminderDistanceValue}
                  />
                  <UserDetailField
                    label={t('editModal.clockOutReminder.distanceUnit')}
                    value={
                      user.clockOutReminderDistanceUnit
                        ? t(
                            `editModal.clockOutReminder.distanceUnits.${user.clockOutReminderDistanceUnit}`
                          )
                        : notProvided
                    }
                    muted={!user.clockOutReminderDistanceUnit}
                  />
                  <UserDetailField
                    label={t('editModal.clockOutReminder.hours')}
                    value={user.clockOutReminderHours}
                  />
                </div>
              ) : null}
            </section>
          ) : null}

          <UserViewOnlyFooter message={t('viewModal.viewOnlyFooter')} />
        </div>
      )}
    </Modal>
  );
};

export default ViewUserModal;

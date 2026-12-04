import { useGetClientShiftHistory, useLocalVisits } from '@api/newShift';
import { USER_ROLE } from '@api/types/user.dto';
import { AllVisitsResponse } from '@api/types/visits.dto';
import { useDspShiftModal } from '@features/Caregiver/shared/DspShiftModalProvider';
import { formatDateTime12Hour } from '@helper/dateUtils';
import { sortShiftsForDisplay } from '@helper/sortShifts';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import { currentUser } from '@redux/ducks/user';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

import { NewShiftSchemaType } from '@/types';

interface ClientVisitListProps {
  activeShiftId: string | undefined;
  clientId: string;
}

type ClientHistoryShift = NewShiftSchemaType & {
  dsp?: AllVisitsResponse['dsp'];
};

const ClientVisitList = ({ activeShiftId, clientId }: ClientVisitListProps) => {
  const { t } = useTranslation('dsp');
  const user = useSelector(currentUser);
  const { openShift } = useDspShiftModal();

  let data: ClientHistoryShift[] | undefined;
  if (user.role?.slug === USER_ROLE.ADMIN) {
    const columns = [
      'id',
      'serviceType',
      'startedAt',
      'endedAt',
      'notes',
      'createdAt',
      'updatedAt'
    ];
    const { data: shiftData } = useGetClientShiftHistory(
      { clientId, columns },
      true
    ) as {
      data: { rows: (AllVisitsResponse & { clientName?: string })[] };
    };
    if (shiftData?.rows) {
      shiftData.rows.forEach((shift) => {
        shift.clientName = `${shift?.patient?.firstName || ''} ${shift?.patient?.lastName || ''}`;
      });
    }
    data = shiftData?.rows.map(
      (shift): ClientHistoryShift => ({
        id: shift.id,
        clientName: shift.clientName,
        createdAt: shift.createdAt,
        updatedAt: shift.updatedAt,
        startedAt: shift.startedAt,
        endedAt: shift.endedAt,
        submittedAt: shift.submittedAt,
        draft: shift.draft,
        status: shift.status,
        serviceType: shift.serviceType,
        orgName: '',
        synced: 1,
        dsp: shift.dsp
      })
    );
  } else {
    const { data: shiftData } = useLocalVisits();
    data = shiftData ?? undefined;
  }

  const clientVisitHistory = sortShiftsForDisplay(
    data?.filter((shift) => {
      if (user.role?.slug === USER_ROLE.ADMIN) {
        return true;
      }
      return shift.clientId === clientId;
    }) || []
  );
  const handleViewDetails = (shift: ClientHistoryShift) => {
    const shiftId = String(shift.id ?? '');
    if (!shiftId) return;
    if (user.role?.slug === USER_ROLE.ADMIN) {
      openShift({
        id: shiftId,
        adminCard: true,
        status: shift.status
      });
      return;
    }
    openShift(shift);
  };

  return (
    <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-4">
      <h4 className="text-13px sm:text-sm font-semibold text-foreground uppercase tracking-0.5px">
        {t('shifts.clientHistory.title')}
      </h4>
      <div className="flex flex-col gap-4">
        {clientVisitHistory.length > 0 ? (
          clientVisitHistory.map((shift, index) => {
            const clientName =
              shift.clientName || t('shifts.clientHistory.unknownClient');
            const caregiverName =
              user.role?.slug === USER_ROLE.DSP
                ? t('shifts.clientHistory.you')
                : `${shift.dsp?.firstName || ''} ${shift.dsp?.lastName?.[0] || ''}.`;
            const visitDate = shift.createdAt
              ? formatDateTime12Hour(shift.createdAt)
              : t('shifts.clientHistory.notAvailable');
            const shiftId = shift.id;

            return (
              <div
                key={shiftId || index}
                className={clsx(
                  'flex items-center justify-between p-3 sm:p-3.5 bg-muted border border-border rounded-14px gap-3',
                  activeShiftId === shiftId && 'border border-primary'
                )}
              >
                <div className="flex items-start gap-1.5 sm:gap-2.5 flex-col sm:flex-row">
                  <span className="text-13px sm:text-sm font-normal leading-18px text-muted-foreground min-w-24">
                    {visitDate}
                  </span>
                  <span className="text-13px sm:text-sm font-medium leading-5 text-muted-foreground flex-1">
                    {t('shifts.clientHistory.visited', {
                      caregiver: caregiverName,
                      client: clientName
                    })}
                  </span>
                </div>
                <Button
                  variant="none"
                  onClick={() => shiftId && handleViewDetails(shift)}
                  icon={
                    <Icon
                      name="passwordvisible"
                      className="icon-wrapper w-5 h-5 text-foreground cursor-pointer"
                    />
                  }
                  parentClassName="h-5"
                  className="p-0!"
                />
              </div>
            );
          })
        ) : (
          <div className="text-center text-muted-foreground">
            {t('shifts.clientHistory.empty')}
          </div>
        )}
      </div>
    </div>
  );
};

export default ClientVisitList;

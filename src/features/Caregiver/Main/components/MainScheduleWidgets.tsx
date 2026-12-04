import { ROUTES } from '@constant/routesPath';
import ShiftHandoverWidget from '@features/Caregiver/Dashboard/components/ShiftHandoverWidget';
import Button from '@lib/Common/Button';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { DashboardCard } from '../../MyShift/components/MyShiftPrimitives';

/** Upcoming Shift Handover + View Full Schedule — shared by DSP Main. */
export default function MainScheduleWidgets() {
  const { t } = useTranslation('dsp');
  const navigate = useNavigate();

  const viewFullSchedule = () => {
    navigate(ROUTES.DSP_SHIFT_LIST.path);
  };

  const viewCalendar = () => {
    navigate(ROUTES.DSP_FULL_SCHEDULE.path);
  };

  return (
    <div className="grid grid-cols-1 gap-[10px] lg:grid-cols-2 lg:gap-[20px]">
      <ShiftHandoverWidget viewShiftsPath={ROUTES.DSP_SHIFT_LIST.path} />

      <DashboardCard className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h3 className="text-lg font-semibold leading-7 text-grey500">
            {t('main.viewFullScheduleTitle')}
          </h3>
          <p className="mt-1 text-[13px] text-grey400">
            {t('main.viewFullScheduleSubtitle')}
          </p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto">
          <Button
            type="button"
            variant="none"
            title={t('myShift.viewFullSchedule')}
            onClick={viewFullSchedule}
            parentClassName="w-full"
            className="h-[40px] w-full rounded-lg border border-mediumDarkBorder bg-card px-4 text-[12px]! font-medium! text-foreground hover:bg-card/80 dark:bg-base500"
          />
          <Button
            type="button"
            variant="none"
            title={t('myShift.viewCalendar')}
            onClick={viewCalendar}
            parentClassName="w-full"
            className="h-[40px] w-full rounded-lg border border-mediumDarkBorder bg-card px-4 text-[12px]! font-medium! text-foreground hover:bg-card/80 dark:bg-base500"
          />
        </div>
      </DashboardCard>
    </div>
  );
}

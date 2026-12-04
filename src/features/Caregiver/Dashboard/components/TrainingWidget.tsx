import { useEffect, useState } from 'react';

import { useDspTrainingModal } from '@features/Training/DspTrainingModalProvider';
import {
  getTrainingSelectionAudioText,
  markTrainingAudioUnlocked,
  speakTrainingNarration
} from '@features/Training/dspTrainingShared';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { dspDashboardTokens } from '../utils/dashboardTokens';
import {
  readTrainingProgress,
  TRAINING_PROGRESS_EVENT,
  type TrainingProgress
} from '../utils/trainingProgress';

import DashboardCard from './DashboardCard';
import DspPrimaryButton from './DspPrimaryButton';

const ProgressRow = ({
  title,
  description,
  percent,
  label,
  highlightLabel
}: {
  title: string;
  description: string;
  percent: number;
  label: string;
  highlightLabel?: boolean;
}) => (
  <div className="flex min-w-0 flex-1 items-start gap-[10px]">
    {/* <div className={dspDashboardTokens.trainingProgressIconTile}>
      <Icon name="clock" className={dspDashboardTokens.trainingProgressIcon} />
    </div> */}
    <div className="size-[24px]">
      <Icon
        name="clock"
        className="icon-wrapper size-full stroke-base500 dark:stroke-[#ffffff]"
      />
    </div>
    <div className="min-w-0 flex-1">
      <p className="text-[14px] font-semibold text-base500 dark:text-[#ffffff]">
        {title}
      </p>
      <p className="mt-[1px] text-[12px] leading-relaxed text-base500 dark:text-[#ffffff]">
        {description}
      </p>
      <div className="mt-[10px] flex items-center gap-2">
        <div className="h-1 max-w-[120px] flex-1 overflow-hidden rounded-full bg-muted dark:bg-[#ffffff]">
          <div
            className="h-full rounded-full bg-dsp-link transition-[width]"
            style={{ width: `${Math.min(100, percent)}%` }}
          />
        </div>
        <span
          className={clsx(
            'whitespace-nowrap text-[10px] font-medium',
            highlightLabel
              ? 'text-dsp-link'
              : 'text-base500 dark:text-[#ffffff]'
          )}
        >
          {label}
        </span>
      </div>
    </div>
  </div>
);

const TrainingWidget = () => {
  const { t } = useTranslation(['dsp', 'common']);
  const { openTrainingModal } = useDspTrainingModal();

  const openGuidedTraining = () => {
    markTrainingAudioUnlocked();
    speakTrainingNarration(getTrainingSelectionAudioText(t));
    openTrainingModal();
  };
  const [progress, setProgress] =
    useState<TrainingProgress>(readTrainingProgress);

  useEffect(() => {
    const refresh = () => setProgress(readTrainingProgress());
    refresh();
    window.addEventListener(TRAINING_PROGRESS_EVENT, refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.removeEventListener(TRAINING_PROGRESS_EVENT, refresh);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  const fullPercent = progress.fullCompleted ? 100 : 0;
  const modulePercent = progress.modulesTotal
    ? Math.round((progress.modulesCompleted / progress.modulesTotal) * 100)
    : 0;

  return (
    <DashboardCard className="flex flex-col gap-5 lg:flex-row lg:items-end">
      <div className="flex min-w-0 flex-1 flex-col gap-[14px]">
        <div className="flex items-start justify-between gap-x-4 gap-y-2">
          <div className="flex min-w-0 items-start gap-3.5 sm:gap-4">
            <div
              className={clsx(
                dspDashboardTokens.widgetIconTile,
                dspDashboardTokens.widgetIconTileTraining
              )}
            >
              <Icon
                name="graduationcap"
                strokeWidth="1"
                className={dspDashboardTokens.widgetIconTraining}
              />
            </div>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-base500 dark:text-[#ffffff]">
                {t('dashboard.training.learnFullSystem')}
              </p>
              <p className="mt-[1px] text-[12px] leading-relaxed text-base500 dark:text-[#ffffff]">
                {t('dashboard.training.learnFullSystemDesc')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={openGuidedTraining}
            className="shrink-0 cursor-pointer whitespace-nowrap text-xs font-medium text-dsp-link hover:underline"
          >
            {t('dashboard.training.viewAllTraining')}
          </button>
        </div>

        <div className="grid gap-[15px] grid-cols-2 pl-[56px]">
          <ProgressRow
            title={t('dashboard.training.fullCourse')}
            description={t('dashboard.training.fullCourseDesc')}
            percent={fullPercent}
            label={
              progress.fullCompleted
                ? t('dashboard.training.completedPercent')
                : t('dashboard.training.notStarted')
            }
            highlightLabel={progress.fullCompleted}
          />
          <ProgressRow
            title={t('dashboard.training.learnByModule')}
            description={t('dashboard.training.learnByModuleDesc')}
            percent={modulePercent}
            label={t('dashboard.training.modulesCompleted', {
              completed: progress.modulesCompleted,
              total: progress.modulesTotal
            })}
            highlightLabel={progress.modulesCompleted > 0}
          />
        </div>
      </div>

      <DspPrimaryButton
        onClick={openGuidedTraining}
        icon={
          <Icon
            name="circleplay"
            strokeWidth="2"
            className="icon-wrapper h-5 w-5 stroke-dsp-link group-hover:stroke-[#ffffff]"
          />
        }
        className="shrink-0 min-w-[212px] bg-transparent border border-mediumDarkBorder !text-grey500 hover:!text-[#ffffff] dark:border-base200"
      >
        {t('dashboard.training.continueLearning')}
      </DspPrimaryButton>
    </DashboardCard>
  );
};

export default TrainingWidget;

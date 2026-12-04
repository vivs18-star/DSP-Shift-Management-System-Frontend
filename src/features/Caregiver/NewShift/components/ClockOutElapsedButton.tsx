import { formatElapsedSeconds } from '@helper/dateUtils';
import Button from '@lib/Common/Button';
import { useTranslation } from 'react-i18next';

import { computeElapsedSeconds } from './ElapsedTimer';
import { useNowTick } from './useNowTick';

type ClockOutElapsedButtonProps = {
  buttonRef?: React.LegacyRef<HTMLButtonElement>;
  startedAt: string | null | undefined;
  completedLunchSeconds: number;
  activeLunchStartedAt: string | null;
  className?: string;
  parentClassName?: string;
  isDisabled?: boolean;
  onClick: () => void;
};

function lunchSecondsAt(
  completed: number,
  activeStartedAt: string | null,
  nowMs: number
): number {
  if (!activeStartedAt) return completed;
  const start = new Date(activeStartedAt).getTime();
  if (Number.isNaN(start)) return completed;
  return completed + Math.max(0, Math.floor((nowMs - start) / 1000));
}

/** Clock-out FAB with a live elapsed suffix; ticks without re-rendering New Shift. */
const ClockOutElapsedButton = ({
  buttonRef,
  startedAt,
  completedLunchSeconds,
  activeLunchStartedAt,
  className,
  parentClassName,
  isDisabled,
  onClick
}: ClockOutElapsedButtonProps) => {
  const { t } = useTranslation('dsp');
  const now = useNowTick(true);
  const worked = computeElapsedSeconds({
    startedAt,
    deductSeconds: lunchSecondsAt(
      completedLunchSeconds,
      activeLunchStartedAt,
      now
    ),
    nowMs: now
  });

  return (
    <Button
      buttonRef={buttonRef}
      type="button"
      variant="none"
      title={`${t('myShift.clockOut')} · ${formatElapsedSeconds(worked)}`}
      onClick={onClick}
      isDisabled={isDisabled}
      className={className}
      parentClassName={parentClassName}
    />
  );
};

export default ClockOutElapsedButton;

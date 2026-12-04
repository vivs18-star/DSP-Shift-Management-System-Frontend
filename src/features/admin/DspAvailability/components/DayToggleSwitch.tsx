import clsx from 'clsx';

import { dspAvailabilityTokens } from '../utils/dspAvailabilityTokens';

type Props = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
};

export default function DayToggleSwitch({ checked, onChange, label }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={clsx(
        dspAvailabilityTokens.switchTrack,
        checked
          ? dspAvailabilityTokens.switchTrackOn
          : dspAvailabilityTokens.switchTrackOff
      )}
    >
      <span
        className={clsx(
          dspAvailabilityTokens.switchThumb,
          checked
            ? dspAvailabilityTokens.switchThumbOn
            : dspAvailabilityTokens.switchThumbOff
        )}
      />
    </button>
  );
}

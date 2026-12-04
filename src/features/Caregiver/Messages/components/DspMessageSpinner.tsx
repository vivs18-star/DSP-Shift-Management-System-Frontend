import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import {
  dspMessageSpinnerSizes,
  dspMessagesTokens
} from '../utils/dspMessagesTokens';

export type DspMessageSpinnerSize = keyof typeof dspMessageSpinnerSizes;

type DspMessageSpinnerProps = {
  size?: DspMessageSpinnerSize;
  className?: string;
};

const DspMessageSpinner = ({
  size = 'lg',
  className
}: DspMessageSpinnerProps) => {
  const { t } = useTranslation('dsp');

  return (
    <div
      role="status"
      aria-label={t('shared.loading')}
      className={clsx(
        'shrink-0',
        dspMessagesTokens.loaderSpinner,
        dspMessageSpinnerSizes[size],
        className
      )}
    />
  );
};

export default DspMessageSpinner;

import { ROUTES } from '@constant/routesPath';
import Icon from '@lib/Common/Icon';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

export default function DspShiftHubBack() {
  const navigate = useNavigate();
  const { t } = useTranslation('dsp');

  return (
    <button
      type="button"
      onClick={() => navigate(ROUTES.DSP_MAIN.path)}
      className="flex items-center justify-center relative text-center w-full text-[14px] font-semibold text-grey500 mb-5 md:justify-start md:pl-[30px] lg:text-[18px] lg:pl-[34px]"
    >
      <Icon
        name="arrowLeft"
        stroke="2"
        className="absolute top-[50%] translate-y-[-50%] left-0 size-[24px] stroke-grey500 lg:size-[26px]"
      />
      <span className="inline-block">{t('currentShift.backToMain')}</span>
    </button>
  );
}

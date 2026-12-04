import { SYSTEM_CONFIG_CATEGORY } from '@constant/index';
import { useTranslation } from 'react-i18next';

import ConfigListTab from './ConfigListTab';

const CARE_LISTS = [
  SYSTEM_CONFIG_CATEGORY.CARE_EMPLOYMENT_TYPE,
  SYSTEM_CONFIG_CATEGORY.CARE_MILES,
  SYSTEM_CONFIG_CATEGORY.CARE_EMERGENCY_DISTANCE,
  SYSTEM_CONFIG_CATEGORY.CARE_TIME_RANGE,
  SYSTEM_CONFIG_CATEGORY.CARE_NOT_WILLING,
  SYSTEM_CONFIG_CATEGORY.CARE_NURSE_SKILL,
  SYSTEM_CONFIG_CATEGORY.CARE_OIS_LEVEL,
  SYSTEM_CONFIG_CATEGORY.CARE_LANGUAGE,
  SYSTEM_CONFIG_CATEGORY.CARE_SPECIALIZATION
] as const;

const CareAvailabilitySettingsTab = () => {
  const { t } = useTranslation('systemSettings');

  return (
    <div className="flex flex-col gap-8">
      <p className="text-muted-foreground text-sm leading-5">
        {t('tabs.UPDATE_CARE_AVAILABILITY.description')}
      </p>
      {CARE_LISTS.map((key) => (
        <section
          key={key}
          className="flex flex-col gap-3 border-b border-border pb-8 last:border-b-0 last:pb-0"
        >
          <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground">
            {t(`tabs.${key}.label`)}
          </h3>
          <ConfigListTab
            category={key}
            description={t(`tabs.${key}.description`)}
            inputPlaceholder={t(`tabs.${key}.inputPlaceholder`)}
            allowRename
            layout="table"
            seededEditOnly
          />
        </section>
      ))}
    </div>
  );
};

export default CareAvailabilitySettingsTab;

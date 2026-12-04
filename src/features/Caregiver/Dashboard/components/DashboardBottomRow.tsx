import { useMemo, useState } from 'react';

import { ROUTES } from '@constant/routesPath';
import { useResponsiveLayout } from '@hooks/useResponsiveLayout';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { dspDashboardTokens } from '../utils/dashboardTokens';

import DashboardBottomRowCard from './DashboardBottomRowCard';
import DashboardClientList from './DashboardClientList';
import DashboardRecentShifts from './DashboardRecentShifts';
import DspQuickActions from './DspQuickActions';
import UnderlineTabs from './UnderlineTabs';

const TAB_CLIENTS = 'clients';
const TAB_SHIFTS = 'shifts';

const footerLinkClass =
  'w-full cursor-pointer text-center text-sm text-dsp-link hover:underline inline-flex items-center justify-center gap-0.5';

const DashboardBottomRow = () => {
  const { t } = useTranslation(['dsp', 'common', 'auth']);
  const navigate = useNavigate();
  const { isPhoneLayout } = useResponsiveLayout();
  const [activeTab, setActiveTab] = useState(TAB_CLIENTS);

  const clientShiftTabs = useMemo(
    () => [
      { id: TAB_CLIENTS, label: t('dashboard.myClients') },
      { id: TAB_SHIFTS, label: t('dashboard.recentShifts') }
    ],
    [t]
  );

  const showClients = activeTab === TAB_CLIENTS;

  return (
    <div
      className={clsx(
        dspDashboardTokens.bottomRowGrid,
        'items-start',
        isPhoneLayout
          ? dspDashboardTokens.sectionGapMobile
          : dspDashboardTokens.sectionGapDesktop
      )}
    >
      <DashboardBottomRowCard
        compact={isPhoneLayout}
        header={
          isPhoneLayout ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[16px] font-semibold text-foreground dark:text-[#ffffff]">
                  {t('dashboard.myShifts')}
                </h3>
                <button className="h-[38px] px-[14px] text-[12px] font-medium border-[1px] border-dsp-cta rounded-[8px] inline-flex items-center justify-center bg-dsp-cta text-on-brand">
                  <Icon
                    name="plus"
                    strokeWidth="2"
                    className="icon-wrapper size-[16px] mr-[5px] stroke-[#ffffff]"
                  />
                  <span className="inline-block">
                    {t('auth:visual.phone.addNewClient')}
                  </span>
                </button>
              </div>
              <UnderlineTabs
                className="w-full mb-[10px] [&_button]:min-w-0 [&_button]:flex-1 [&_button]:text-xs"
                tabs={clientShiftTabs}
                activeId={activeTab}
                onChange={setActiveTab}
              />
            </div>
          ) : (
            <UnderlineTabs
              tabs={clientShiftTabs}
              activeId={activeTab}
              onChange={setActiveTab}
            />
          )
        }
        footer={
          showClients ? (
            <button
              type="button"
              onClick={() => navigate(ROUTES.CLIENTS.path)}
              className={footerLinkClass}
            >
              {t('dashboard.viewAllClientDetails')}
              <Icon name="nextarrow" className="icon-wrapper w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate(ROUTES.DSP_SHIFT_LIST.path)}
              className={footerLinkClass}
            >
              {t('dashboard.viewAllVisits')}
              <Icon name="nextarrow" className="icon-wrapper w-3.5 h-3.5" />
            </button>
          )
        }
      >
        {showClients ? (
          <DashboardClientList
            limit={
              isPhoneLayout
                ? dspDashboardTokens.bottomRowMobileClientLimit
                : dspDashboardTokens.bottomRowPreviewLimit
            }
          />
        ) : (
          <DashboardRecentShifts
            limit={
              isPhoneLayout
                ? dspDashboardTokens.bottomRowMobileClientLimit
                : dspDashboardTokens.bottomRowPreviewLimit
            }
          />
        )}
      </DashboardBottomRowCard>

      <DspQuickActions />
    </div>
  );
};

export default DashboardBottomRow;

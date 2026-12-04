import { useEffect, useMemo, useState } from 'react';

import { useGetDashboardLayout } from '@api/dashboard';
import { USER_ROLE } from '@api/types/user.dto';
import Button from '@lib/Common/Button';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';

import { useDashboardCustomize } from '../context/DashboardCustomizeContext';
import {
  packWidgetsIntoRows,
  reindexWidgets,
  sortWidgetsByOrder
} from '../utils/dashboardGridLayout';

import DashboardCustomizeStudio from './DashboardCustomizeStudio';
import {
  renderGridRow,
  type DashboardGridRenderOptions
} from './dashboardGridRender';
import ViewCurrentDashboardsScreen, {
  type DashboardManageSelection
} from './ViewCurrentDashboardsScreen';

const CustomizableAdminDashboard = () => {
  const { t } = useTranslation('dashboard');
  const location = useLocation();
  const user = useAppSelector(currentUser);
  const isSuperadmin =
    user?.role?.slug?.toUpperCase() === USER_ROLE.SUPERADMIN ||
    Boolean(user?.isSeededSuperAdmin);
  const { data: layoutData, isLoading } = useGetDashboardLayout();
  const {
    isCustomizeMode,
    enterCustomizeMode,
    exitCustomizeMode,
    enterManageCustomize
  } = useDashboardCustomize();
  const [showCurrentDashboards, setShowCurrentDashboards] = useState(false);
  const [manageSelection, setManageSelection] =
    useState<DashboardManageSelection | null>(null);

  useEffect(() => {
    if (!location.pathname.includes('/admin/dashboard')) {
      exitCustomizeMode();
      setShowCurrentDashboards(false);
      setManageSelection(null);
    }
  }, [exitCustomizeMode, location.pathname]);

  const viewWidgets = useMemo(
    () => reindexWidgets(sortWidgetsByOrder(layoutData?.widgets ?? [])),
    [layoutData?.widgets]
  );

  const viewRows = useMemo(
    () => packWidgetsIntoRows(viewWidgets),
    [viewWidgets]
  );

  const viewRenderOptions: DashboardGridRenderOptions = useMemo(
    () => ({
      isEditing: false,
      activeOverId: null,
      widgetLabels: {} as DashboardGridRenderOptions['widgetLabels'],
      onRemove: () => undefined,
      onToggleWidth: () => undefined,
      halfSlotLabel: '',
      fullSlotLabel: '',
      isDragSession: false
    }),
    []
  );

  if (isCustomizeMode) {
    return <DashboardCustomizeStudio />;
  }

  if (showCurrentDashboards && isSuperadmin) {
    return (
      <ViewCurrentDashboardsScreen
        selection={manageSelection}
        onSelectionChange={setManageSelection}
        onReturn={() => {
          setShowCurrentDashboards(false);
          setManageSelection(null);
        }}
        onCustomize={(layout) => {
          enterManageCustomize(layout);
        }}
      />
    );
  }

  if (isLoading) {
    return (
      <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
        {t('loading')}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-foreground">
            {t('layoutEditor.title')}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t(`layoutEditor.source.${layoutData?.source ?? 'SYSTEM_DEFAULT'}`)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isSuperadmin ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowCurrentDashboards(true)}
            >
              {t('viewCurrentDashboards.openButton')}
            </Button>
          ) : null}
          <Button type="button" variant="filled" onClick={enterCustomizeMode}>
            {t('layoutEditor.customize')}
          </Button>
        </div>
      </div>

      {viewWidgets.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
          {t('layoutEditor.emptyView')}
        </div>
      ) : (
        <div className={clsx('flex flex-col gap-6 lg:gap-8')}>
          {viewRows.map((row) => renderGridRow(row, viewRenderOptions))}
        </div>
      )}
    </div>
  );
};

export default CustomizableAdminDashboard;

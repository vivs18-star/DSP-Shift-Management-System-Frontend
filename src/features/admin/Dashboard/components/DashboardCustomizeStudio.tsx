import { useEffect, useMemo, useState } from 'react';

import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { useDashboardCustomize } from '../context/DashboardCustomizeContext';
import {
  buildEditSections,
  fullDropId,
  packWidgetsIntoRows,
  reindexWidgets
} from '../utils/dashboardGridLayout';

import {
  renderEditSection,
  renderGridRow,
  type DashboardGridRenderOptions
} from './dashboardGridRender';
import DashboardWidgetPalette from './DashboardWidgetPalette';

import type { AdminDashboardWidgetKey } from '@api/types/dashboard.dto';

const DashboardCustomizeStudio = () => {
  const { t } = useTranslation('dashboard');
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const {
    draftWidgets,
    catalogWidgets,
    activeDragId,
    overDragId,
    isDragSession,
    isSaving,
    canManageOrgDefault,
    manageTarget,
    layoutSource,
    widgetLabels,
    activeWidgetKeys,
    exitCustomizeMode,
    saveUserLayout,
    saveOrgDefaultLayout,
    saveManagedLayout,
    resetUserLayout,
    resetManagedUserLayout,
    removeWidget,
    toggleWidgetWidth
  } = useDashboardCustomize();

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  const activeWidgets = useMemo(
    () => reindexWidgets(draftWidgets),
    [draftWidgets]
  );

  const editSections = useMemo(
    () =>
      buildEditSections(
        activeWidgets,
        activeDragId as AdminDashboardWidgetKey | null
      ),
    [activeDragId, activeWidgets]
  );

  const gridRenderOptions: DashboardGridRenderOptions = {
    isEditing: true,
    activeOverId: overDragId,
    widgetLabels,
    onRemove: removeWidget,
    onToggleWidth: toggleWidgetWidth,
    halfSlotLabel: t('layoutEditor.dropHalfRight'),
    fullSlotLabel: t('layoutEditor.dropFullRow'),
    isDragSession
  };

  const canvas = (
    <div
      className={clsx(
        'flex flex-col',
        activeWidgets.length === 0 ? 'min-h-[420px]' : '',
        isDragSession ? 'gap-5 lg:gap-6' : 'gap-6 lg:gap-8'
      )}
    >
      {activeWidgets.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 bg-background/80 px-6 py-20 text-center">
          {isDragSession ? (
            <div className="w-full max-w-2xl">
              {renderEditSection(
                {
                  kind: 'full-insert',
                  dropId: fullDropId(0),
                  insertAtOrder: 0
                },
                gridRenderOptions
              )}
            </div>
          ) : (
            <>
              <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-dashed border-primary/30 bg-primary/5 text-primary">
                <Icon name="plus" className="h-8 w-8" />
              </span>
              <p className="text-lg font-medium text-foreground">
                {t('layoutEditor.emptyCanvasTitle')}
              </p>
              <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                {t('layoutEditor.emptyCanvasHint')}
              </p>
            </>
          )}
        </div>
      ) : isDragSession ? (
        editSections.map((section) =>
          renderEditSection(section, gridRenderOptions)
        )
      ) : (
        packWidgetsIntoRows(activeWidgets).map((row) =>
          renderGridRow(row, gridRenderOptions)
        )
      )}
    </div>
  );

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#EEF2F6] dark:bg-base500">
      <header className="shrink-0 border-b border-border/70 bg-background/95 backdrop-blur-md">
        <div className="flex flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="min-w-0">
            <h1 className="text-lg font-semibold text-foreground sm:text-xl">
              {manageTarget
                ? t('viewCurrentDashboards.customizeTargetTitle', {
                    label: manageTarget.label
                  })
                : t('layoutEditor.customizeTitle')}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {manageTarget
                ? t('viewCurrentDashboards.customizeTargetSubtitle')
                : t('layoutEditor.customizeSubtitle')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:justify-end">
            <Button
              type="button"
              variant="outline"
              className="lg:hidden!"
              onClick={() => setIsPaletteOpen(true)}
            >
              {t('layoutEditor.openWidgetLibrary')}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={exitCustomizeMode}
              isDisabled={isSaving}
            >
              {t('layoutEditor.cancel')}
            </Button>
            {manageTarget ? (
              <>
                {manageTarget.kind === 'user' &&
                manageTarget.source === 'USER_OVERRIDE' ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={resetManagedUserLayout}
                    isDisabled={isSaving}
                  >
                    {t('viewCurrentDashboards.resetUserOverride', {
                      label: manageTarget.label
                    })}
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="filled"
                  onClick={saveManagedLayout}
                  isDisabled={isSaving || activeWidgets.length === 0}
                >
                  {manageTarget.kind === 'role'
                    ? t('viewCurrentDashboards.saveForRole', {
                        label: manageTarget.label
                      })
                    : t('viewCurrentDashboards.saveForUser', {
                        label: manageTarget.label
                      })}
                </Button>
              </>
            ) : (
              <>
                {layoutSource === 'USER_OVERRIDE' ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={resetUserLayout}
                    isDisabled={isSaving}
                  >
                    {t('layoutEditor.resetMine')}
                  </Button>
                ) : null}
                {canManageOrgDefault ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={saveOrgDefaultLayout}
                    isDisabled={isSaving || activeWidgets.length === 0}
                  >
                    {t('layoutEditor.saveForRole')}
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="filled"
                  onClick={saveUserLayout}
                  isDisabled={isSaving || activeWidgets.length === 0}
                >
                  {t('layoutEditor.saveMine')}
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1">
        <aside className="hidden w-72 shrink-0 border-r border-border/70 bg-background lg:flex lg:flex-col xl:w-80">
          <DashboardWidgetPalette
            catalogWidgets={catalogWidgets}
            widgetLabels={widgetLabels}
            activeWidgetKeys={activeWidgetKeys}
          />
        </aside>

        <main className="min-h-0 flex-1 overflow-y-auto">
          <div className="w-full px-4 py-6 sm:px-6 sm:py-8 lg:px-8 xl:px-10">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  {t('layoutEditor.previewLabel')}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t('layoutEditor.previewHint')}
                </p>
              </div>
              <span className="hidden rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-muted-foreground sm:inline">
                {t(`layoutEditor.source.${layoutSource}`)}
              </span>
            </div>

            <div className="w-full rounded-[1.25rem] border border-border/70 bg-background p-4 shadow-[0_20px_60px_rgba(15,23,42,0.08)] sm:p-6 lg:p-8">
              {canvas}
            </div>
          </div>
        </main>

        {isPaletteOpen ? (
          <>
            <button
              type="button"
              aria-label={t('layoutEditor.closeWidgetLibrary')}
              className="fixed inset-0 z-40 bg-black/40 lg:hidden"
              onClick={() => setIsPaletteOpen(false)}
            />
            <aside className="fixed inset-y-0 left-0 z-50 flex w-full max-w-xs flex-col border-r border-border bg-background shadow-2xl sm:max-w-sm lg:hidden">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <h2 className="text-sm font-semibold text-foreground">
                  {t('layoutEditor.paletteTitle')}
                </h2>
                <button
                  type="button"
                  onClick={() => setIsPaletteOpen(false)}
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg hover:bg-muted"
                  aria-label={t('layoutEditor.closeWidgetLibrary')}
                >
                  <Icon name="close" className="h-4 w-4" />
                </button>
              </div>
              <DashboardWidgetPalette
                catalogWidgets={catalogWidgets}
                widgetLabels={widgetLabels}
                activeWidgetKeys={activeWidgetKeys}
              />
            </aside>
          </>
        ) : null}
      </div>
    </div>
  );
};

export default DashboardCustomizeStudio;

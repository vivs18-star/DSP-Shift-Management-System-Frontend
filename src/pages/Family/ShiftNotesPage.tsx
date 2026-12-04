import { useEffect, useState } from 'react';

import {
  useFamilyPortalSettings,
  useFamilyPreviousShifts
} from '@api/familyPortal';
import FamilyClientMonthlyUsage from '@features/Family/components/FamilyClientMonthlyUsage';
import { useFamilyReportNote } from '@features/Family/components/FamilyReportNoteProvider';
import FamilyShiftDetailView from '@features/Family/components/FamilyShiftDetailView';
import FamilyShiftGridView from '@features/Family/components/FamilyShiftGridView';
import FamilyShiftListView from '@features/Family/components/FamilyShiftListView';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import { ServerListPagination } from '@lib/Common/ServerListPagination';
import ViewModeToggle from '@lib/Common/ViewModeToggle';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

type PageView = 'list' | 'detail';
type ShiftTab = 'current' | 'previous';

export default function FamilyShiftNotesPage() {
  const { t } = useTranslation(['layout', 'users']);
  const { openReportNote } = useFamilyReportNote();
  const [view, setView] = useState<PageView>('list');
  const [selectedVisitId, setSelectedVisitId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [activeTab, setActiveTab] = useState<ShiftTab>('current');
  const [isListView, setIsListView] = useState(true);

  const { data: portalSettings, isLoading: settingsLoading } =
    useFamilyPortalSettings();

  const canViewCurrent = portalSettings?.familyCurrentShiftNotesVisible ?? true;
  const canViewPrevious =
    portalSettings?.familyPreviousShiftNotesVisible ?? true;

  useEffect(() => {
    if (!settingsLoading) {
      if (!canViewCurrent && canViewPrevious) {
        setActiveTab('previous');
      } else {
        setActiveTab('current');
      }
    }
  }, [settingsLoading, canViewCurrent, canViewPrevious]);

  const shiftType = activeTab === 'current' ? 'current' : 'previous';

  const { data, isLoading } = useFamilyPreviousShifts(
    page,
    pageSize,
    shiftType
  );

  const shifts = data?.shifts ?? [];
  const total = data?.total ?? 0;
  const loading = isLoading || settingsLoading;

  const handleShiftClick = (visitId: string) => {
    setSelectedVisitId(visitId);
    setView('detail');
  };

  const handleBack = () => {
    setView('list');
    setSelectedVisitId(null);
  };

  const handleTabChange = (tab: ShiftTab) => {
    setActiveTab(tab);
    setPage(1);
  };

  const handlePageSizeChange = (size: number) => {
    setPageSize(size);
    setPage(1);
  };

  const showTabs = canViewCurrent || canViewPrevious;

  return (
    <div className="page-stack">
      <header className="flex flex-col gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            {t('layout:family.shiftNotesTitle')}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t('layout:family.shiftNotesDescription')}
          </p>
        </div>

        {view === 'list' ? <FamilyClientMonthlyUsage /> : null}
      </header>

      {view === 'detail' && selectedVisitId ? (
        <>
          <div className="flex items-center gap-2">
            <Button
              variant="none"
              onClick={handleBack}
              aria-label={t('users:modals.completedShifts.backToListAria')}
              parentClassName="-ml-1"
              className="cursor-pointer p-1! rounded-md! hover:bg-muted/30"
            >
              <Icon name="backarrow" className="icon-wrapper w-5 h-5" />
            </Button>
            <h2 className="text-base font-semibold leading-5 text-foreground">
              {t('users:modals.completedShifts.shiftDetails')}
            </h2>
          </div>
          <FamilyShiftDetailView
            visitId={selectedVisitId}
            onReportNote={(visitId) => openReportNote(visitId)}
          />
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            {showTabs ? (
              <div className="flex gap-1 rounded-xl bg-muted p-1 w-fit">
                {canViewCurrent && (
                  <button
                    type="button"
                    onClick={() => handleTabChange('current')}
                    className={clsx(
                      'px-4 py-1.5 rounded-lg text-sm font-medium transition-all duration-150 cursor-pointer',
                      activeTab === 'current'
                        ? 'bg-background text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {t('layout:family.currentShift')}
                  </button>
                )}
                {canViewPrevious && (
                  <button
                    type="button"
                    onClick={() => handleTabChange('previous')}
                    className={clsx(
                      'px-4 py-1.5 rounded-lg text-sm font-medium transition-all duration-150 cursor-pointer',
                      activeTab === 'previous'
                        ? 'bg-background text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {t('layout:family.previousShifts')}
                  </button>
                )}
              </div>
            ) : (
              <span />
            )}

            {(canViewCurrent || canViewPrevious) && (
              <ViewModeToggle
                isListView={isListView}
                onSelectGrid={() => setIsListView(false)}
                onSelectList={() => setIsListView(true)}
              />
            )}
          </div>

          {!canViewCurrent && !canViewPrevious ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <Icon
                name="doc"
                className="icon-wrapper w-10 h-10 text-Gray-400"
              />
              <p className="text-sm text-Gray-400 text-center">
                {t('layout:family.noAccessToShiftNotes', {
                  defaultValue: 'Shift notes are not available at this time.'
                })}
              </p>
            </div>
          ) : isListView ? (
            <FamilyShiftListView
              shifts={shifts}
              isLoading={loading}
              totalCount={total}
              onShiftClick={handleShiftClick}
            />
          ) : (
            <FamilyShiftGridView
              shifts={shifts}
              isLoading={loading}
              totalCount={total}
              onShiftClick={handleShiftClick}
            />
          )}

          {(canViewCurrent || canViewPrevious) && (
            <ServerListPagination
              pageIndex={page}
              pageSize={pageSize}
              totalCount={total}
              onPageChange={setPage}
              onPageSizeChange={handlePageSizeChange}
            />
          )}
        </>
      )}
    </div>
  );
}

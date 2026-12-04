import { useEffect, useMemo, useRef, useState } from 'react';

import { userQueryKeyMap } from '@api/common/user.queryKey';
import { UserDTO } from '@api/types/user.dto';
import { useDeleteUser } from '@api/user';
import BulkImportButton from '@components/BulkImport/BulkImportButton';
import { SHIFT_STATUS } from '@constant/index';
import { ROUTES } from '@constant/routesPath';
import PotentialDspButton from '@features/dsp-application/PotentialDspButton';
import PotentialDspModal from '@features/dsp-application/PotentialDspModal';
import { handleAxiosError } from '@helper/index';
import usePermission from '@hooks/usePermission';
import { useResponsiveLayout } from '@hooks/useResponsiveLayout';
import { useRouteHeaderTitle } from '@hooks/useRouteHeaderTitle';
import Button from '@lib/Common/Button';
import ConfirmationModal from '@lib/Common/ConfirmationModal';
import DeleteModal from '@lib/Common/DeleteModal';
import DataNotFound from '@lib/Common/ErrorBoundary/DataNotFound';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import { ServerListPagination } from '@lib/Common/ServerListPagination';
import Table from '@lib/Common/Table';
import ViewModeToggle from '@lib/Common/ViewModeToggle';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  matchPath,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams
} from 'react-router-dom';

interface ShiftApprovalDeepLinkState {
  openShiftApproval?: boolean;
  dspId?: string;
  visitId?: string;
  dspName?: string;
}

import AddDSPModal from './AddDSPModal';
import AssignClientModal from './AssignClientModal';
import CountyDisplayToggle, {
  type CountyDisplayMode
} from './components/CountyDisplayToggle';
import DspManagementFilterPanel from './components/DspManagementFilterPanel';
import {
  countActiveDspManagementFilters,
  dspFiltersToQueryParams,
  EMPTY_DSP_MANAGEMENT_FILTERS,
  type DspManagementFilterValues
} from './components/DspManagementFilters';
import DspManagementViewToggle, {
  type DspManagementViewMode
} from './components/DspManagementViewToggle';
import OregonCountyList from './components/OregonCountyList';
import OregonCountyMap from './components/OregonCountyMap';
import useDspCountyCounts from './hooks/useDspCountyCounts';
import useUserManagement from './hooks/useGetCaregiverColumns';
import UserGridView from './UserGridView';
import {
  applyDspManagementUrlState,
  hasDspManagementUrlState,
  parseDspManagementUrlState,
  type DspManagementUrlState
} from './utils/dspManagementUrlState';

const DSP_MANAGEMENT_STATE_STORAGE_KEY = 'dspManagement.listState';

function readStoredListSearch(): string {
  try {
    return window.sessionStorage.getItem(DSP_MANAGEMENT_STATE_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

function storeListSearch(value: string) {
  try {
    window.sessionStorage.setItem(DSP_MANAGEMENT_STATE_STORAGE_KEY, value);
  } catch {
    // sessionStorage unavailable (private mode): URL params still persist.
  }
}

function resolveInitialListState(
  searchParams: URLSearchParams,
  isDashboard: boolean
): DspManagementUrlState {
  if (isDashboard) return parseDspManagementUrlState(new URLSearchParams());
  if (hasDspManagementUrlState(searchParams)) {
    return parseDspManagementUrlState(searchParams);
  }
  // No list params in the URL (e.g. back from a DSP form): restore the session's last state.
  return parseDspManagementUrlState(
    new URLSearchParams(readStoredListSearch())
  );
}

const UserManagement = ({ isDashboard = false }: { isDashboard?: boolean }) => {
  const { t } = useTranslation(['users', 'common']);
  const pageTitle = useRouteHeaderTitle();
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isToggleStatusModalOpen, setIsToggleStatusModalOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<string | null>(null);
  const [userToToggle, setUserToToggle] = useState<UserDTO | null>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { id: routeDspId } = useParams<{ id?: string }>();
  const { mutateAsync: deleteUser, isPending: isDeletePending } =
    useDeleteUser();
  const queryClient = useQueryClient();
  const perm = usePermission('DSP_MANAGEMENT');
  const availabilityPerm = usePermission('DSP_AVAILABILITY');
  const [isPotentialDspOpen, setIsPotentialDspOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const [initialListState] = useState(() =>
    resolveInitialListState(searchParams, isDashboard)
  );
  const [managementView, setManagementView] = useState<DspManagementViewMode>(
    initialListState.managementView
  );
  const [selectedCounty, setSelectedCounty] = useState<string | null>(
    initialListState.selectedCounty
  );
  const [countyDisplayMode, setCountyDisplayMode] =
    useState<CountyDisplayMode>('list');
  const [managementFilters, setManagementFilters] =
    useState<DspManagementFilterValues>(initialListState.filters);
  const [filterDraft, setFilterDraft] = useState<DspManagementFilterValues>(
    initialListState.filters
  );
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const filterButtonRef = useRef<HTMLButtonElement>(null);

  const activeFilterCount = useMemo(
    () =>
      countActiveDspManagementFilters(managementFilters, {
        includeCounty: managementView === 'all'
      }),
    [managementFilters, managementView]
  );

  const listFilterQuery = useMemo(
    () =>
      dspFiltersToQueryParams(managementFilters, {
        managementView,
        selectedCounty: selectedCounty ?? undefined
      }),
    [managementFilters, managementView, selectedCounty]
  );

  const dspListEnabled =
    isDashboard || managementView === 'all' || Boolean(selectedCounty?.trim());

  useEffect(() => {
    const state = location.state as ShiftApprovalDeepLinkState | null;
    if (state?.openShiftApproval && state.dspId && state.visitId) {
      navigate(ROUTES.ADMIN_VISITS.path, {
        replace: true,
        state: {
          openShiftDetail: true,
          dspId: state.dspId,
          visitId: state.visitId,
          dspName: state.dspName
        }
      });
    }
  }, [location.state, navigate]);

  const handleDeleteClick = (id: string) => {
    setUserToDelete(id);
    setIsDeleteModalOpen(true);
  };

  const handleToggleStatusClick = (user: UserDTO) => {
    setUserToToggle(user);
    setIsToggleStatusModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (userToDelete) {
      try {
        await deleteUser(userToDelete);
        setIsDeleteModalOpen(false);
        setUserToDelete(null);

        queryClient.invalidateQueries({
          queryKey: userQueryKeyMap.userList({})
        });
      } catch (error) {
        handleAxiosError(error);
        console.error('Failed to delete user', error);
      }
    }
  };

  const toggleFormModal = (id?: string) => {
    if (id) {
      navigate(
        ROUTES.ADMIN_UPDATE_USER.navigatePath?.(id) ??
          ROUTES.ADMIN_CAREGIVER_MANAGEMENT.path
      );
      return;
    }
    navigate(ROUTES.ADMIN_CREATE_USER.path);
  };

  const handleAvailabilityClick = (id: string) => {
    if (ROUTES.ADMIN_DSP_AVAILABILITY.navigatePath) {
      navigate(ROUTES.ADMIN_DSP_AVAILABILITY.navigatePath(id));
    }
  };

  const handleViewDetailsClick = (id: string) => {
    if (ROUTES.ADMIN_DSP_DETAIL.navigatePath) {
      navigate(ROUTES.ADMIN_DSP_DETAIL.navigatePath(id));
    }
  };

  const {
    columns,
    data,
    handleSearchChange,
    isLoading,
    onSortingChange,
    pageIndex,
    pageSize,
    searchQuery,
    setPageSize,
    setSorting,
    sorting,
    total,
    setPageIndex,
    assignClientId,
    toggleAssignClientModal,
    handleToggleStatus,
    debouncedSearchQuery
  } = useUserManagement({
    isDashboard,
    onDeleteClick: perm.canDelete ? handleDeleteClick : undefined,
    onEditClick: perm.canEdit ? toggleFormModal : undefined,
    onViewDetailsClick: perm.canView ? handleViewDetailsClick : undefined,
    onToggleStatusClick: perm.canEdit ? handleToggleStatusClick : undefined,
    onAvailabilityClick: availabilityPerm.canView
      ? handleAvailabilityClick
      : undefined,
    listFilters: isDashboard ? {} : listFilterQuery,
    listEnabled: dspListEnabled,
    initialSearchQuery: initialListState.search
  });

  const { counts: countyCounts } = useDspCountyCounts({
    filters: listFilterQuery,
    search: debouncedSearchQuery,
    enabled: !isDashboard && managementView === 'county'
  });

  const isListRoute = Boolean(
    matchPath(ROUTES.ADMIN_CAREGIVER_MANAGEMENT.path, location.pathname)
  );

  // Persist view / county / filters / search in the URL (shareable, survives
  // refresh) and in sessionStorage (restored when coming back to the list).
  useEffect(() => {
    if (isDashboard || !isListRoute) return;
    const deepLink = location.state as ShiftApprovalDeepLinkState | null;
    // The shift-approval deep link redirects away; do not override that navigation.
    if (deepLink?.openShiftApproval) return;
    const state: DspManagementUrlState = {
      managementView,
      selectedCounty,
      filters: managementFilters,
      search: debouncedSearchQuery
    };
    const next = applyDspManagementUrlState(searchParams, state);
    const nextString = next.toString();
    storeListSearch(
      applyDspManagementUrlState(new URLSearchParams(), state).toString()
    );
    if (nextString !== searchParams.toString()) {
      setSearchParams(next, { replace: true, state: location.state });
    }
  }, [
    isDashboard,
    isListRoute,
    managementView,
    selectedCounty,
    managementFilters,
    debouncedSearchQuery,
    searchParams,
    setSearchParams,
    location.state
  ]);

  useEffect(() => {
    if (isDashboard) return;
    setPageIndex(1);
  }, [
    isDashboard,
    managementView,
    selectedCounty,
    listFilterQuery,
    setPageIndex
  ]);

  const isCreateDspRoute = Boolean(
    matchPath(ROUTES.ADMIN_CREATE_USER.path, location.pathname)
  );
  const isEditDspRoute = Boolean(
    matchPath(ROUTES.ADMIN_UPDATE_USER.path, location.pathname)
  );
  const isDspFormRoute = isCreateDspRoute || isEditDspRoute;
  const formDspId = isEditDspRoute ? (routeDspId ?? null) : null;

  const closeFormModal = () => {
    navigate(ROUTES.ADMIN_CAREGIVER_MANAGEMENT.path, { replace: true });
  };

  const [isListView, setIsListView] = useState(isDashboard ? true : false);

  const { isMobileLayout } = useResponsiveLayout();

  const listModals = (
    <>
      {assignClientId && (
        <AssignClientModal
          onClose={() => toggleAssignClientModal()}
          isOpen={!!assignClientId}
          dspId={assignClientId}
        />
      )}
      <DeleteModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
        title={t('deleteTitle')}
        description={t('deleteDescription')}
        isLoading={isDeletePending}
      />

      <ConfirmationModal
        isOpen={isToggleStatusModalOpen}
        onClose={() => {
          setIsToggleStatusModalOpen(false);
          setUserToToggle(null);
        }}
        onConfirm={async () => {
          if (userToToggle) {
            await handleToggleStatus(userToToggle);
          }
          setIsToggleStatusModalOpen(false);
          setUserToToggle(null);
        }}
        title={t('toggleStatusTitle')}
        description={t('toggleStatusDescription')}
        confirmButtonText={t('common:buttons.confirm')}
      />
    </>
  );

  if (
    isDspFormRoute &&
    !isDashboard &&
    ((isCreateDspRoute && perm.canCreate) || (isEditDspRoute && perm.canEdit))
  ) {
    return (
      <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden">
        <AddDSPModal
          isOpen
          onClose={closeFormModal}
          editId={formDspId ?? undefined}
        />
      </div>
    );
  }

  return (
    <div className="page-stack pb-28 md:pb-0">
      {isMobileLayout && !isDashboard && (
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Icon
              name="backarrow"
              onClick={() => navigate(ROUTES.ADMIN_DASHBOARD.path)}
              className="icon-wrapper w-4 h-4"
            />
            <h1 className="text-base sm:text-lg font-semibold leading-7 text-foreground">
              {pageTitle}
            </h1>
          </div>
        </div>
      )}
      {!isDashboard && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <DspManagementViewToggle
            value={managementView}
            onChange={(mode) => {
              setManagementView(mode);
              if (mode === 'all') {
                setSelectedCounty(null);
              }
            }}
          />
          {perm.canView && (
            <div className="flex shrink-0 sm:ml-auto">
              <PotentialDspButton
                onClick={() => setIsPotentialDspOpen(true)}
              />
            </div>
          )}
        </div>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
        <InputField
          type="Search"
          placeholder={t('searchByName')}
          icon="search"
          iconFirst
          iconClassName="text-muted-foreground"
          onChange={handleSearchChange}
          value={searchQuery}
          parentClassName="w-full sm:flex-1 min-w-0 sm:min-w-[200px]"
        />
        {!isDashboard && managementView === 'county' && (
          <CountyDisplayToggle
            value={countyDisplayMode}
            onChange={setCountyDisplayMode}
          />
        )}
        <div className="flex w-full shrink-0 items-center gap-3 sm:w-auto">
          {!isDashboard && (
            <ViewModeToggle
              isListView={isListView}
              onSelectGrid={() => setIsListView(false)}
              onSelectList={() => setIsListView(true)}
            />
          )}
          {!isDashboard && perm.canView && (
            <div className="relative">
              <Button
                buttonRef={filterButtonRef}
                variant="outline"
                title={t('filters.filter')}
                icon={<Icon name="filter" className="icon-wrapper h-4 w-4" />}
                isIconFirst
                onClick={() => {
                  setFilterDraft(managementFilters);
                  setIsFilterOpen((open) => !open);
                }}
                className="rounded-lg border-primary text-primary"
              />
              {activeFilterCount > 0 ? (
                <span className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-semibold text-white">
                  {activeFilterCount}
                </span>
              ) : null}
              <DspManagementFilterPanel
                isOpen={isFilterOpen}
                onClose={() => setIsFilterOpen(false)}
                managementView={managementView}
                draft={filterDraft}
                onDraftChange={setFilterDraft}
                onApply={() => {
                  setManagementFilters(filterDraft);
                  setPageIndex(1);
                  setIsFilterOpen(false);
                }}
                onClear={() => {
                  const cleared = { ...EMPTY_DSP_MANAGEMENT_FILTERS };
                  setFilterDraft(cleared);
                  setManagementFilters(cleared);
                  setPageIndex(1);
                  setIsFilterOpen(false);
                }}
                anchorRef={filterButtonRef}
              />
            </div>
          )}
          {!isDashboard && (
            <BulkImportButton entity="dsp" canCreate={perm.canCreate} />
          )}
          {perm.canCreate && (
            <Button
              title={t('addDsp')}
              variant="filled"
              onClick={() => toggleFormModal()}
              icon={<Icon name="plus" />}
              isIconFirst
              className="rounded-xl"
              parentClassName="shrink-0 ml-auto sm:ml-0"
            />
          )}
        </div>
      </div>
      {!isDashboard && managementView === 'county' && (
        <div className="flex flex-col gap-4">
          {countyDisplayMode === 'map' ? (
            <OregonCountyMap
              selectedCounty={selectedCounty}
              onSelectCounty={setSelectedCounty}
            />
          ) : (
            <OregonCountyList
              selectedCounty={selectedCounty}
              onSelect={setSelectedCounty}
              counts={countyCounts}
            />
          )}
        </div>
      )}
      {!isDashboard && managementView === 'county' && !selectedCounty ? (
        <div className="flex min-h-[min(40vh,360px)] w-full flex-col items-center justify-center rounded-10px border border-border bg-card px-6">
          <DataNotFound
            parentClassName="!py-0 text-center max-w-md"
            title={t('countyMap.pickCountyTitle')}
            description={t('countyMap.pickCountyDescription')}
          />
        </div>
      ) : isListView ? (
        <>
          <Table
            data={data}
            columns={columns}
            className="w-full"
            getRowClassName={(user) =>
              user.currentVisit?.status === SHIFT_STATUS.PENDING_CLOCKIN
                ? 'bg-[#FFFBEB] border-l-[3px] border-l-[#F2A65A] hover:bg-amber-100 border-b border-border last:border-b-0 transition-colors'
                : undefined
            }
            onRowClick={
              !isDashboard && perm.canView
                ? (user) => {
                    if (user.id) handleViewDetailsClick(user.id);
                  }
                : undefined
            }
            onPageChange={setPageIndex}
            onPageSizeChange={setPageSize}
            pageIndex={pageIndex}
            pageSize={pageSize}
            totalCount={total}
            onSortingChange={onSortingChange}
            sorting={sorting}
            setSorting={setSorting}
            isLoading={isLoading}
            pagination={!isDashboard}
          />
        </>
      ) : (
        <>
          <UserGridView
            data={data}
            isLoading={isLoading}
            totalCount={total}
            onEditClick={perm.canEdit ? toggleFormModal : undefined}
            onViewDetailsClick={
              perm.canView ? handleViewDetailsClick : undefined
            }
            onDeleteClick={perm.canDelete ? handleDeleteClick : undefined}
            onAssignClientClick={(id: string) => toggleAssignClientModal(id)}
            onToggleStatusClick={
              perm.canEdit ? handleToggleStatusClick : undefined
            }
            onAvailabilityClick={
              availabilityPerm.canView ? handleAvailabilityClick : undefined
            }
          />
          <ServerListPagination
            enabled={!isDashboard}
            isLoading={isLoading}
            totalCount={total}
            pageIndex={pageIndex}
            pageSize={pageSize}
            onPageChange={setPageIndex}
            onPageSizeChange={setPageSize}
          />
        </>
      )}
      {listModals}
      <PotentialDspModal
        isOpen={isPotentialDspOpen}
        onClose={() => setIsPotentialDspOpen(false)}
      />
    </div>
  );
};

export default UserManagement;

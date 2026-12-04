import { useEffect, useState, useMemo } from 'react';

import { userQueryKeyMap } from '@api/common/user.queryKey';
import { USER_ROLE, UserDTO } from '@api/types/user.dto';
import { useDeleteUser, useGetUserList, useReinviteUser } from '@api/user';
import BulkImportButton from '@components/BulkImport/BulkImportButton';
import { handleAxiosError, showToast } from '@helper/index';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import DeleteModal from '@lib/Common/DeleteModal';
import Icon from '@lib/Common/Icon';
import { OptionTypeGlobal } from '@lib/Common/Select';
import { ServerListPagination } from '@lib/Common/ServerListPagination';
import Table from '@lib/Common/Table';
import ViewModeToggle from '@lib/Common/ViewModeToggle';
import { currentUser } from '@redux/ducks/user';
import { useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { useNavigate, useSearchParams } from 'react-router-dom';

import AddUserModal from './components/AddUserModal';
import AllUsersFilters from './components/AllUsersFilters';
import AllUsersGridView from './components/AllUsersGridView';
import EditUserModal from './components/EditUserModal';
import ViewUserModal from './components/ViewUserModal';
import useAllUsersManagement from './hooks/useAllUsersManagement';

const REINVITE_COOLDOWN_MS = 5 * 60 * 1000;

function formatCooldown(ms: number) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

const AllUsersFeature = ({
  isDashboard = false,
  lockedRole
}: {
  isDashboard?: boolean;
  /** When set, list is scoped to this role and Add opens locked to it. */
  lockedRole?: string;
}) => {
  const { t } = useTranslation('allUsers');
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const createRoleParam = searchParams.get('createRole') ?? '';
  const returnToParam = searchParams.get('returnTo') ?? '';
  const isResponsiblePartyPage =
    lockedRole?.toUpperCase() === USER_ROLE.RESPONSIBLE_PARTY;
  const [roleFilter, setRoleFilter] = useState(lockedRole ?? '');
  const [statusFilter, setStatusFilter] = useState('');
  const [dspFilter, setDspFilter] = useState('');
  const [isListView, setIsListView] = useState(false);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isAddUserModalOpen, setIsAddUserModalOpen] = useState(false);
  const [addUserInitialRole, setAddUserInitialRole] = useState<
    string | undefined
  >(lockedRole);
  const [userToEdit, setUserToEdit] = useState<string | null>(null);
  const [userToView, setUserToView] = useState<string | null>(null);
  const [userToDelete, setUserToDelete] = useState<string | null>(null);
  const [userToReinvite, setUserToReinvite] = useState<string | null>(null);
  const [reinviteReadyAt, setReinviteReadyAt] = useState<
    Record<string, number>
  >({});
  const [cooldownNow, setCooldownNow] = useState(() => Date.now());
  const reinviteRemainingMs = userToReinvite
    ? Math.max(0, (reinviteReadyAt[userToReinvite] ?? 0) - cooldownNow)
    : 0;

  useEffect(() => {
    if (!userToReinvite || reinviteRemainingMs <= 0) return;
    const timer = window.setInterval(() => setCooldownNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [userToReinvite, reinviteRemainingMs]);
  const { mutateAsync: deleteUser, isPending: isDeletePending } =
    useDeleteUser();
  const { mutateAsync: reinviteUser, isPending: isReinvitePending } =
    useReinviteUser();
  const queryClient = useQueryClient();
  const perm = usePermission('USERS');

  // Fetch DSPs (DSP role users) for filter dropdown
  const { data: dspData } = useGetUserList({
    userType: USER_ROLE.DSP,
    optionsOnly: 'true'
  });

  // Build DSP filter options from API
  // Note: optionsOnly returns raw array directly, not { data: { rows: [...] } }
  const dspFilterOptions = useMemo(() => {
    const users = Array.isArray(dspData) ? dspData : [];
    return [
      { label: t('allDsps'), value: '' },
      ...users.map((dsp: UserDTO) => ({
        label: `${dsp?.firstName || ''} ${dsp?.lastName || ''}`.trim(),
        value: dsp?.id || ''
      }))
    ];
  }, [dspData, t]);

  const handleDeleteClick = (id: string) => {
    setUserToDelete(id);
    setIsDeleteModalOpen(true);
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

  const handleEditClick = (id: string) => {
    setUserToEdit(id);
  };

  const handleViewClick = (id: string) => {
    setUserToView(id);
  };

  const handleReinviteClick = (id: string) => {
    setUserToReinvite(id);
  };

  const handleConfirmReinvite = async () => {
    if (!userToReinvite) return;
    try {
      await reinviteUser(userToReinvite);
      setReinviteReadyAt((prev) => {
        const next = { ...prev };
        delete next[userToReinvite];
        return next;
      });
      setUserToReinvite(null);
      showToast(t('reinviteSent'), 'SUCCESS');
      queryClient.invalidateQueries({
        queryKey: userQueryKeyMap.userList({})
      });
    } catch (error) {
      const body = (error as AxiosError<{ code?: string; retryAt?: string }>)
        .response?.data;
      if (body?.code === 'REINVITE_COOLDOWN') {
        const parsed = body.retryAt ? Date.parse(body.retryAt) : NaN;
        setReinviteReadyAt((prev) => ({
          ...prev,
          [userToReinvite]: Number.isNaN(parsed)
            ? Date.now() + REINVITE_COOLDOWN_MS
            : parsed
        }));
        setCooldownNow(Date.now());
        return;
      }
      setUserToReinvite(null);
      handleAxiosError(error);
    }
  };

  const handleAddClick = () => {
    setAddUserInitialRole(lockedRole ?? undefined);
    setIsAddUserModalOpen(true);
  };

  useEffect(() => {
    if (lockedRole) {
      setRoleFilter(lockedRole);
    }
  }, [lockedRole]);

  useEffect(() => {
    if (!createRoleParam) return;
    const normalized = createRoleParam.toUpperCase();
    if (normalized === USER_ROLE.RESPONSIBLE_PARTY) {
      if (!lockedRole) {
        setRoleFilter(USER_ROLE.RESPONSIBLE_PARTY);
      }
      setAddUserInitialRole(USER_ROLE.RESPONSIBLE_PARTY);
      setIsAddUserModalOpen(true);
    }
  }, [createRoleParam, lockedRole]);

  const clearCreateRoleQuery = () => {
    if (!searchParams.has('createRole') && !searchParams.has('returnTo')) {
      return;
    }
    const next = new URLSearchParams(searchParams);
    next.delete('createRole');
    next.delete('returnTo');
    setSearchParams(next, { replace: true });
  };

  const user = useSelector(currentUser);
  const currentUserRole = user?.role?.slug || '';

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
    setPageIndex
  } = useAllUsersManagement({
    isDashboard,
    role: roleFilter,
    status: statusFilter,
    dspId: dspFilter,
    onViewClick: perm.canView ? handleViewClick : undefined,
    onEditClick: perm.canEdit ? handleEditClick : undefined,
    onDeleteClick: perm.canDelete ? handleDeleteClick : undefined,
    onReinviteClick: perm.canCreate ? handleReinviteClick : undefined,
    currentUserRole
  });

  return (
    <div className="flex flex-col gap-6 pb-28 md:pb-0">
      {/* Header - No Toggle as per Figma Image 1 */}

      {/* Filters and Search Bar */}
      <div className="flex items-center flex-wrap gap-3 bg-card p-4 rounded-20px shadow-sm">
        <div className="flex-1">
          <AllUsersFilters
            searchQuery={searchQuery}
            onSearchChange={handleSearchChange}
            roleFilter={roleFilter}
            onRoleChange={(val: OptionTypeGlobal | null) => {
              if (lockedRole) return;
              const newRole = val?.value || '';
              setRoleFilter(newRole);
              setDspFilter(''); // Reset DSP filter when role changes
            }}
            statusFilter={statusFilter}
            onStatusChange={(val: { value: string } | null) =>
              setStatusFilter(val?.value || '')
            }
            dspFilter={dspFilter}
            onDspChange={(val: { value: string } | null) =>
              setDspFilter(val?.value || '')
            }
            dspOptions={dspFilterOptions}
            hideRoleFilter={Boolean(lockedRole)}
          />
        </div>
        <div className="flex items-center gap-2">
          {!isDashboard && (
            <ViewModeToggle
              appearance="segmented"
              isListView={isListView}
              onSelectGrid={() => setIsListView(false)}
              onSelectList={() => setIsListView(true)}
            />
          )}
          {isResponsiblePartyPage && !isDashboard && (
            <BulkImportButton
              entity="responsible-party"
              canCreate={perm.canCreate}
            />
          )}
          {perm.canCreate && (
            <Button
              title={
                isResponsiblePartyPage ? t('addResponsibleParty') : t('addUser')
              }
              variant="filled"
              onClick={handleAddClick}
              icon={<Icon name="plus" className="w-4 h-4" />}
              isIconFirst
              className="rounded-xl h-[48px] px-6!"
            />
          )}
        </div>
      </div>

      {/* Content Area */}
      <div className="min-h-[400px]">
        {isListView ? (
          <div className="bg-card p-5 rounded-20px shadow-sm">
            <Table
              data={data}
              columns={columns}
              className="w-full"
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
          </div>
        ) : (
          <>
            <AllUsersGridView
              data={data}
              isLoading={isLoading}
              onViewClick={perm.canView ? handleViewClick : undefined}
              onEditClick={perm.canEdit ? handleEditClick : undefined}
              onDeleteClick={perm.canDelete ? handleDeleteClick : undefined}
              onReinviteClick={perm.canCreate ? handleReinviteClick : undefined}
              currentUserRole={currentUserRole}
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
      </div>

      <DeleteModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
        title={t('deleteTitle')}
        description={t('deleteDescription')}
        isLoading={isDeletePending}
      />

      <DeleteModal
        isOpen={!!userToReinvite}
        onClose={() => setUserToReinvite(null)}
        onConfirm={handleConfirmReinvite}
        title={t('reinviteTitle')}
        description={
          reinviteRemainingMs > 0
            ? t('reinviteWaitTimer', {
                time: formatCooldown(reinviteRemainingMs)
              })
            : t('reinviteDescription')
        }
        isLoading={isReinvitePending}
        isConfirmDisabled={reinviteRemainingMs > 0}
        confirmButtonText={t('resendInvite')}
        iconName="reset"
        iconContainerClassName="bg-amber-50 dark:bg-amber-900/40"
        iconClassName="text-amber-600 dark:text-amber-400 w-6 h-6"
        confirmButtonVariant="filled"
        confirmButtonClassName="!bg-amber-600 !border-amber-600 hover:!bg-amber-700 hover:!border-amber-700"
      />

      <AddUserModal
        isOpen={isAddUserModalOpen}
        initialRole={addUserInitialRole}
        onClose={() => {
          setIsAddUserModalOpen(false);
          setAddUserInitialRole(undefined);
          clearCreateRoleQuery();
        }}
        onCreated={() => {
          if (
            returnToParam.startsWith('/admin/') &&
            !returnToParam.startsWith('//')
          ) {
            navigate(returnToParam);
          }
        }}
      />

      <EditUserModal
        isOpen={!!userToEdit}
        onClose={() => setUserToEdit(null)}
        userId={userToEdit}
      />

      <ViewUserModal
        isOpen={!!userToView}
        onClose={() => setUserToView(null)}
        userId={userToView}
      />
    </div>
  );
};

export default AllUsersFeature;

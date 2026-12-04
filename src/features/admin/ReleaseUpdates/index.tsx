import { useMemo, useState } from 'react';

import {
  useDeleteReleaseAdmin,
  useGetReleaseUpdatesAdmin
} from '@api/release-updates';
import { useGetRoles } from '@api/roles';
import { formatRoleDisplayName } from '@helper/index';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import ConfirmationModal from '@lib/Common/ConfirmationModal';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import Table from '@lib/Common/Table';
import { format } from 'date-fns';

import ReleaseUpdateModal from './ReleaseUpdateModal';

import type { RoleDto } from '@api/repositories/roles';
import type {
  ReleaseAdminDTO,
  ReleaseUpdateCategory
} from '@api/types/release-update.dto';
import type { ColumnDef, SortingState } from '@tanstack/react-table';

const CATEGORY_OPTIONS: OptionTypeGlobal[] = [
  { label: 'All categories', value: '' },
  { label: 'New Feature', value: 'New Feature' },
  { label: 'Enhancement', value: 'Enhancement' },
  { label: 'Bug Fix', value: 'Bug Fix' },
  { label: 'Important Update', value: 'Important Update' }
];

const ReleaseUpdatesAdmin = () => {
  const permission = usePermission('RELEASE_UPDATES');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<ReleaseUpdateCategory | ''>('');
  const [sorting, setSorting] = useState<SortingState>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ReleaseAdminDTO | null>(
    null
  );

  const { data, isLoading } = useGetReleaseUpdatesAdmin({
    page,
    limit: pageSize,
    search: search || undefined,
    category: category || undefined
  });
  const { mutateAsync: deleteRelease, isPending: isDeleting } =
    useDeleteReleaseAdmin();
  const { data: rolesData } = useGetRoles();
  const roleNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const role of (rolesData?.data ?? []) as RoleDto[]) {
      map.set(role.id, formatRoleDisplayName(role.name, role.slug));
    }
    return map;
  }, [rolesData]);

  const columns = useMemo<ColumnDef<ReleaseAdminDTO>[]>(
    () => [
      {
        accessorKey: 'title',
        header: 'Release',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="min-w-52">
            <p className="font-medium text-foreground">
              {row.original.title || 'Untitled release'}
            </p>
            <p className="text-xs text-muted-foreground">
              v{row.original.version}
            </p>
          </div>
        )
      },
      {
        id: 'itemCount',
        header: 'Updates',
        enableSorting: false,
        cell: ({ row }) => (
          <span>
            {row.original.updates.length}{' '}
            {row.original.updates.length === 1 ? 'item' : 'items'}
          </span>
        )
      },
      {
        accessorKey: 'releasedAt',
        header: 'Release date',
        enableSorting: false,
        cell: ({ row }) =>
          format(new Date(row.original.releasedAt), 'MMM d, yyyy')
      },
      {
        id: 'audience',
        header: 'Audience',
        enableSorting: false,
        cell: ({ row }) => {
          if (row.original.targetAllUsers) return 'All users';
          const names = row.original.roleIds
            .map((id) => roleNameById.get(id) ?? 'Role')
            .filter(Boolean);
          return names.length > 0 ? names.join(', ') : 'Specific roles';
        }
      },
      {
        id: 'actions',
        header: '',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center justify-end gap-2">
            {permission.canEdit && (
              <Button
                variant="none"
                onClick={() => {
                  setEditingId(row.original.id);
                  setIsModalOpen(true);
                }}
                icon={<Icon name="edit" className="size-4" />}
                className="size-9 rounded-lg border border-border p-2!"
              />
            )}
            {permission.canDelete && (
              <Button
                variant="none"
                onClick={() => setPendingDelete(row.original)}
                icon={<Icon name="delete" className="size-4" />}
                className="size-9 rounded-lg border border-border p-2! text-red-500"
              />
            )}
          </div>
        )
      }
    ],
    [permission.canDelete, permission.canEdit, roleNameById]
  );

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    try {
      await deleteRelease(pendingDelete.id);
      setPendingDelete(null);
    } catch {
      // Mutation hooks display the API's safe error message.
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3 rounded-20px bg-card p-4 shadow-sm">
        <div className="min-w-64 flex-1">
          <InputField
            type="search"
            placeholder="Search releases"
            icon="search"
            iconFirst
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            parentClassName="w-full"
          />
        </div>
        <div className="w-52">
          <Select
            options={CATEGORY_OPTIONS}
            value={CATEGORY_OPTIONS.find((option) => option.value === category)}
            onChange={(option) => {
              setCategory(
                ((option as OptionTypeGlobal | null)?.value ?? '') as
                  | ReleaseUpdateCategory
                  | ''
              );
              setPage(1);
            }}
            parentClassName="!gap-0"
          />
        </div>
        {permission.canCreate && (
          <Button
            variant="filled"
            title="Create release"
            icon={<Icon name="plus" className="size-4" />}
            isIconFirst
            onClick={() => {
              setEditingId(null);
              setIsModalOpen(true);
            }}
            className="h-12 rounded-xl px-5!"
          />
        )}
      </div>

      <div className="min-h-100 rounded-20px bg-card p-5 shadow-sm">
        <Table
          data={data?.rows ?? []}
          columns={columns}
          totalCount={data?.total ?? 0}
          pageIndex={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(next) => {
            setPageSize(next);
            setPage(1);
          }}
          sorting={sorting}
          setSorting={setSorting}
          isLoading={isLoading}
        />
      </div>

      <ReleaseUpdateModal
        isOpen={isModalOpen}
        releaseId={editingId}
        onClose={() => {
          setIsModalOpen(false);
          setEditingId(null);
        }}
      />

      <ConfirmationModal
        isOpen={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => void confirmDelete()}
        title="Delete release?"
        description="This permanently deletes the release and all of its updates."
        isLoading={isDeleting}
        confirmButtonText="Delete"
        confirmButtonVariant="danger"
        iconName="delete"
      />
    </div>
  );
};

export default ReleaseUpdatesAdmin;

import { useCallback, useMemo, useState } from 'react';

import { USER_ROLE } from '@api/types/user.dto';
import { ROUTES } from '@constant/routesPath';
import Button from '@lib/Common/Button';
import CustomDatePicker from '@lib/Common/CustomDatePicker';
import InputField from '@lib/Common/Input';
import Select from '@lib/Common/Select';
import Table from '@lib/Common/Table';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import useAuditLogsManager, {
  type AuditListRow
} from './hooks/useAuditLogsManager';

const AuditLogs = () => {
  const { t } = useTranslation('auditLogs');
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDate, setSelectedDate] = useState<Date | string>('');
  const [role, setRole] = useState<{ label: string; value: string } | null>(
    null
  );
  const [status, setStatus] = useState<{ label: string; value: string } | null>(
    null
  );

  const roleOptions = useMemo(
    () => [
      { label: t('allRoles'), value: 'all' },
      { label: t('roleAdmin'), value: USER_ROLE.ADMIN },
      { label: t('roleDsp'), value: USER_ROLE.DSP },
      { label: t('roleSystem'), value: 'SYSTEM' }
    ],
    [t]
  );

  const statusOptions = useMemo(
    () => [
      { label: t('allStatus'), value: 'all' },
      { label: t('statusSuccess'), value: 'success' },
      { label: t('statusFailed'), value: 'failed' }
    ],
    [t]
  );

  const selectedRole = role ?? roleOptions[0];
  const selectedStatus = status ?? statusOptions[0];
  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
    selectedDate ||
    (role && role.value !== 'all') ||
    (status && status.value !== 'all')
  );

  const openDetails = useCallback(
    (row: AuditListRow) => {
      if (!row.id) return;
      const detailsPath =
        ROUTES.ADMIN_AUDIT_LOG_DETAILS.navigatePath?.(row.id) ??
        `/admin/audit-logs/${row.id}`;
      if (row.source === 'http') {
        navigate(detailsPath);
        return;
      }
      navigate(`${detailsPath}?source=activity`, {
        state: { activityLog: row.activity }
      });
    },
    [navigate]
  );

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
  };

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedDate('');
    setRole(null);
    setStatus(null);
  };

  const {
    columns,
    data,
    isLoading,
    onSortingChange,
    pageIndex,
    pageSize,
    setPageSize,
    setSorting,
    sorting,
    total,
    setPageIndex
  } = useAuditLogsManager({
    searchQuery,
    selectedDate,
    role: selectedRole,
    status: selectedStatus,
    onView: openDetails
  });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-5">
        <Button
          variant="outline"
          className="w-full sm:w-auto"
          onClick={clearFilters}
          isDisabled={!hasActiveFilters}
        >
          {t('clearFilters')}
        </Button>
        <InputField
          type="Search"
          placeholder={t('search')}
          icon="search"
          iconFirst
          iconClassName="text-muted-foreground"
          onChange={handleSearchChange}
          value={searchQuery}
          parentClassName="w-full lg:flex-1"
        />
        <CustomDatePicker
          selected={selectedDate}
          onChange={(date) => setSelectedDate(date)}
          placeholderText={t('datePlaceholder')}
          parentClassName="w-full sm:!w-48"
          isClearable
        />
        <Select
          options={roleOptions}
          value={selectedRole}
          onChange={(val: unknown) => {
            if (val) setRole(val as { label: string; value: string });
          }}
          parentClassName="w-full sm:w-40"
          placeholder={t('allRoles')}
        />
        <Select
          options={statusOptions}
          value={selectedStatus}
          onChange={(val: unknown) => {
            if (val) setStatus(val as { label: string; value: string });
          }}
          parentClassName="w-full sm:w-40"
          placeholder={t('allStatus')}
        />
      </div>
      <Table
        data={data}
        columns={columns}
        className="w-full"
        tdClassName="cursor-pointer"
        onPageChange={setPageIndex}
        onPageSizeChange={setPageSize}
        pageIndex={pageIndex}
        pageSize={pageSize}
        totalCount={total}
        onSortingChange={onSortingChange}
        sorting={sorting}
        setSorting={setSorting}
        isLoading={isLoading}
        pagination={true}
        onRowClick={openDetails}
      />
    </div>
  );
};

export default AuditLogs;

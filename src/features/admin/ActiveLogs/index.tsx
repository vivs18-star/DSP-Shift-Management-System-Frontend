import { useMemo, useState } from 'react';

import { USER_ROLE } from '@api/types/user.dto';
import CustomDatePicker from '@lib/Common/CustomDatePicker';
import InputField from '@lib/Common/Input';
import Select from '@lib/Common/Select';
import Table from '@lib/Common/Table';
import { useTranslation } from 'react-i18next';

import useActiveLogsManager from './hooks/useActiveLogsManager';

const ActiveLogs = () => {
  const { t } = useTranslation('activeLogs');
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
      { label: t('roleDsp'), value: USER_ROLE.DSP },
      { label: t('roleAdmin'), value: USER_ROLE.ADMIN },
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

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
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
  } = useActiveLogsManager({
    searchQuery,
    selectedDate,
    role: selectedRole,
    status: selectedStatus
  });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-5">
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
          parentClassName="sm:!w-48"
          isClearable
        />
        <Select
          options={roleOptions}
          value={selectedRole}
          onChange={(val) =>
            setRole(Array.isArray(val) ? (val[0] ?? null) : val)
          }
          parentClassName="w-full sm:w-40"
          placeholder={t('allRoles')}
        />
        <Select
          options={statusOptions}
          value={selectedStatus}
          onChange={(val) =>
            setStatus(Array.isArray(val) ? (val[0] ?? null) : val)
          }
          parentClassName="w-full sm:w-40"
          placeholder={t('allStatus')}
        />
      </div>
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
        pagination={true}
      />
    </div>
  );
};

export default ActiveLogs;

import { useState } from 'react';

import useVisitsManager from '@features/admin/Visits/hooks/getVisitsColumns';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import Table from '@lib/Common/Table';
import { useTranslation } from 'react-i18next';

import { CareSessionDetail } from './CareSessionDetail';

const Visits = ({ isDashboard }: { isDashboard: boolean }) => {
  const { t } = useTranslation('visits');
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(
    null
  );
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
  } = useVisitsManager(isDashboard, setSelectedSessionId);

  return (
    <div className="flex flex-col gap-5">
      {!isDashboard && (
        <InputField
          type="Search"
          placeholder={t('search')}
          icon="search"
          iconFirst
          iconClassName="text-muted-foreground"
          onChange={handleSearchChange}
          value={searchQuery}
          parentClassName="flex-1"
        />
      )}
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

      <Modal
        isOpen={!!selectedSessionId}
        onClose={() => setSelectedSessionId(null)}
        title="Care Session Detail"
        width="xl"
      >
        {selectedSessionId && (
          <CareSessionDetail sessionId={selectedSessionId} />
        )}
      </Modal>
    </div>
  );
};

export default Visits;

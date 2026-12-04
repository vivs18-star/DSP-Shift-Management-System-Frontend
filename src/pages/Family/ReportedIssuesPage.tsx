import { useState } from 'react';

import { useFamilyReportedIssues } from '@api/familyPortal';
import FamilyReportedIssuesGrid from '@features/Family/components/FamilyReportedIssuesGrid';
import { ServerListPagination } from '@lib/Common/ServerListPagination';
import { useTranslation } from 'react-i18next';

export default function FamilyReportedIssuesPage() {
  const { t } = useTranslation('layout');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const { data, isLoading } = useFamilyReportedIssues(page, pageSize);

  const issues = data?.issues ?? [];
  const total = data?.total ?? 0;

  const handlePageSizeChange = (size: number) => {
    setPageSize(size);
    setPage(1);
  };

  return (
    <div className="page-stack">
      <header>
        <h1 className="text-2xl font-bold text-foreground">
          {t('family.reportedIssues.title')}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t('family.reportedIssues.description')}
        </p>
      </header>

      <FamilyReportedIssuesGrid
        issues={issues}
        isLoading={isLoading}
        totalCount={total}
      />

      <ServerListPagination
        pageIndex={page}
        pageSize={pageSize}
        totalCount={total}
        onPageChange={setPage}
        onPageSizeChange={handlePageSizeChange}
      />
    </div>
  );
}

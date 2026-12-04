import { useMemo, useState, type ReactNode } from 'react';

import { useGetRoles } from '@api/roles';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import Pagination from '@lib/Common/Pagination';
import Select, { type SelectOption } from '@lib/Common/Select';
import { useTranslation } from 'react-i18next';

import {
  formatDate as formatPreferredDate,
  formatDateTime12Hour as formatPreferredDateTime
} from '@/helper/dateUtils';
import { formatRoleDisplayName } from '@/helper/roleDisplayName';

import { useFormSubmissions } from '../api/submission-hooks';
import FormRenderer from '../PreviewPage/components/FormRenderer';
import { getTemplateAudienceLabel } from '../utils/templateAudienceLabel';

import type { ListFormSubmissionsFilters } from '../api/submission-repository';
import type { FormSubmissionDTO, FormSubmissionStatus } from '../api/types';
import type { RoleDto } from '@api/repositories/roles';

const PAGE_SIZE = 20;

interface SubmissionListProps {
  templateId: string;
  templateName: string;
  onBack: () => void;
}

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  return formatPreferredDate(iso) || '—';
}

function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  return formatPreferredDateTime(iso) || '—';
}

function statusBadgeClass(status: FormSubmissionStatus): string {
  switch (status) {
    case 'SUBMITTED':
      return 'bg-green-100 text-green-800 dark:text-green-300';
    case 'DRAFT':
      return 'bg-yellow-100 text-yellow-800';
    default:
      return 'bg-muted text-foreground';
  }
}

function formatVersion(submission: FormSubmissionDTO): string {
  if (submission.templateVersion?.version) {
    return `v${submission.templateVersion.version}`;
  }
  return submission.templateVersionId
    ? `${submission.templateVersionId.slice(0, 8)}...`
    : '—';
}

function SummaryItem({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <div className="mt-1 text-sm font-semibold text-foreground break-words">
        {value}
      </div>
    </div>
  );
}

const SubmissionList = ({
  templateId,
  templateName,
  onBack
}: SubmissionListProps) => {
  const { t } = useTranslation('formBuilder');
  const [page, setPage] = useState(1);
  const [selectedSubmission, setSelectedSubmission] =
    useState<FormSubmissionDTO | null>(null);
  const [statusFilter, setStatusFilter] = useState<FormSubmissionStatus | ''>(
    ''
  );

  const submissionStatusOptions = useMemo<SelectOption[]>(
    () => [
      { label: t('submissions.allStatuses'), value: '' },
      { label: t('submissions.statusSubmitted'), value: 'SUBMITTED' },
      { label: t('submissions.statusDraft'), value: 'DRAFT' }
    ],
    [t]
  );

  const formatSubmissionStatus = (status: FormSubmissionStatus) => {
    switch (status) {
      case 'SUBMITTED':
        return t('submissions.statusSubmitted');
      case 'DRAFT':
        return t('submissions.statusDraft');
      default:
        return status;
    }
  };

  const formatSubmittedBy = (submission: FormSubmissionDTO): string => {
    if (!submission.submittedBy) {
      return t('submissions.publicLink');
    }
    if (typeof submission.submittedBy === 'string') {
      return submission.submittedBy;
    }
    return `${submission.submittedBy.firstName} ${submission.submittedBy.lastName}`;
  };

  const filters: ListFormSubmissionsFilters = {
    page,
    limit: PAGE_SIZE,
    templateId,
    ...(statusFilter ? { status: statusFilter } : {})
  };

  const { data: rolesData } = useGetRoles();
  const { data: paginatedData, isLoading } = useFormSubmissions(filters);
  const submissions = paginatedData?.data ?? [];
  const total = paginatedData?.total ?? 0;
  const hasMore = paginatedData?.hasMore ?? false;

  const roleNameById = useMemo(() => {
    return new Map(
      (rolesData?.data ?? []).map((role: RoleDto) => [
        role.id,
        formatRoleDisplayName(role.name, role.slug)
      ])
    );
  }, [rolesData]);

  const formatAudience = (submission: FormSubmissionDTO): string => {
    const template = submission.template;
    if (!template) return '—';
    return getTemplateAudienceLabel(template, roleNameById);
  };

  const handleFilterChange = () => {
    setPage(1);
  };

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto w-full">
      <div className="flex items-center gap-3">
        <Button
          variant="none"
          onClick={onBack}
          className="p-1.5! rounded-md! hover:bg-muted transition-colors"
        >
          <Icon name="backarrow" className="icon-wrapper w-4 h-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            {t('submissions.title')}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {t('submissions.subtitle', { name: templateName })}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="w-44">
          <Select
            options={submissionStatusOptions}
            value={
              submissionStatusOptions.find(
                (option) => option.value === statusFilter
              ) ?? null
            }
            onChange={(option) => {
              setStatusFilter(
                String((option as SelectOption | null)?.value ?? '') as
                  | FormSubmissionStatus
                  | ''
              );
              handleFilterChange();
            }}
            placeholder={t('submissions.allStatuses')}
            parentClassName="!gap-0"
            portalRootId
          />
        </div>
      </div>

      <div className="border border-border rounded-lg overflow-hidden bg-card">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/50">
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                  {t('submissions.columns.template')}
                </th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                  {t('submissions.columns.targetAudience')}
                </th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                  {t('submissions.columns.version')}
                </th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                  {t('submissions.columns.status')}
                </th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                  {t('submissions.columns.submittedAt')}
                </th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">
                  {t('submissions.columns.createdAt')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-4 py-3">
                      <div className="h-4 w-32 bg-muted rounded" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-4 w-20 bg-muted rounded" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-4 w-24 bg-muted rounded" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-4 w-14 bg-muted rounded" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-5 w-16 bg-muted rounded" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="h-4 w-24 bg-muted rounded" />
                    </td>
                  </tr>
                ))
              ) : submissions.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-12 text-center text-muted-foreground"
                  >
                    {t('submissions.noSubmissions')}
                  </td>
                </tr>
              ) : (
                submissions.map((sub) => (
                  <tr
                    key={sub.id}
                    onClick={() => setSelectedSubmission(sub)}
                    className="hover:bg-muted/20 transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-3 font-medium text-foreground">
                      {sub.template?.name ?? `${sub.templateId.slice(0, 8)}...`}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {formatAudience(sub)}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {formatVersion(sub)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${statusBadgeClass(sub.status)}`}
                      >
                        {formatSubmissionStatus(sub.status)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {formatDate(sub.submittedAt)}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {formatDate(sub.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {!isLoading && total > 0 && (
        <Pagination
          page={page}
          total={total}
          limit={PAGE_SIZE}
          hasMore={hasMore}
          onPageChange={setPage}
          isLoading={isLoading}
        />
      )}

      <Modal
        isOpen={!!selectedSubmission}
        onClose={() => setSelectedSubmission(null)}
        title={t('submissions.submissionDetails')}
        width="lg"
        contentClassName="bg-muted/20"
      >
        {selectedSubmission && (
          <div className="flex flex-col gap-5">
            <div className="rounded-xl border border-border bg-card p-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {t('submissions.columns.template')}
                  </p>
                  <h3 className="mt-1 text-lg font-semibold text-foreground">
                    {selectedSubmission.template?.name ??
                      selectedSubmission.templateId}
                  </h3>
                </div>
                <span
                  className={`inline-flex w-fit px-2.5 py-1 rounded-full text-xs font-medium ${statusBadgeClass(selectedSubmission.status)}`}
                >
                  {formatSubmissionStatus(selectedSubmission.status)}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <SummaryItem
                  label={t('submissions.columns.submittedBy')}
                  value={formatSubmittedBy(selectedSubmission)}
                />
                <SummaryItem
                  label={t('submissions.columns.submittedAt')}
                  value={formatDateTime(selectedSubmission.submittedAt)}
                />
                <SummaryItem
                  label={t('submissions.columns.createdAt')}
                  value={formatDateTime(selectedSubmission.createdAt)}
                />
                <SummaryItem
                  label={t('submissions.columns.targetAudience')}
                  value={formatAudience(selectedSubmission)}
                />
                <SummaryItem
                  label={t('submissions.columns.entityId')}
                  value={selectedSubmission.entityId}
                />
                <SummaryItem
                  label={t('submissions.columns.templateVersion')}
                  value={formatVersion(selectedSubmission)}
                />
              </div>
            </div>

            {selectedSubmission.templateVersion?.schema ? (
              <div className="border border-border rounded-xl bg-card p-5">
                <div className="mb-4 flex items-center gap-2">
                  <Icon name="doc" className="icon-wrapper h-4 w-4" />
                  <h4 className="text-base font-semibold text-foreground">
                    {t('submissions.submittedAnswers')}
                  </h4>
                </div>
                <FormRenderer
                  schema={selectedSubmission.templateVersion.schema}
                  initialValues={selectedSubmission.data}
                />
              </div>
            ) : (
              <pre className="bg-muted/40 rounded-lg p-4 text-xs overflow-auto">
                {JSON.stringify(selectedSubmission.data, null, 2)}
              </pre>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

export default SubmissionList;

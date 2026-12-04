import { lazy, Suspense, useState } from 'react';

import { WORKFLOW_KEYS_LIST } from '@api/common/workflow.query.key';
import { useDeleteWorkflow } from '@api/workflow';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import DeleteModal from '@lib/Common/DeleteModal';
import Icon from '@lib/Common/Icon';
import { OptionTypeGlobal } from '@lib/Common/Select';
import Table from '@lib/Common/Table';
import { toast } from '@lib/Common/Toast/toast';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import WorkflowFilters from './components/WorkflowFilters';
import WorkflowLogsModal from './components/WorkflowLogsModal';
import useWorkflowsManagement from './hooks/useWorkflowsManagement';

const WorkflowBuilder = lazy(() => import('./components/WorkflowBuilder'));

const Workflows = () => {
  const { t } = useTranslation(['workflows', 'common']);
  const [statusFilter, setStatusFilter] = useState('');
  const [targetFilter, setTargetFilter] = useState('');
  const [triggerFilter, setTriggerFilter] = useState('');
  const [editingId, setEditingId] = useState<string | 'new' | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [workflowToDelete, setWorkflowToDelete] = useState<string | null>(null);
  const [logsModal, setLogsModal] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const queryClient = useQueryClient();
  const { mutateAsync: deleteWorkflow, isPending: isDeletePending } =
    useDeleteWorkflow();
  const perm = usePermission('WORKFLOWS');

  const {
    columns,
    data,
    total,
    isLoading,
    handleSearchChange,
    searchQuery,
    pageIndex,
    pageSize,
    setPageIndex,
    setPageSize,
    onSortingChange,
    sorting,
    setSorting
  } = useWorkflowsManagement({
    status: statusFilter || undefined,
    targetObject: targetFilter || undefined,
    triggerType: triggerFilter || undefined,
    onEditClick: perm.canEdit ? (id: string) => setEditingId(id) : undefined,
    onDeleteClick: perm.canDelete
      ? (id: string) => {
          setWorkflowToDelete(id);
          setIsDeleteModalOpen(true);
        }
      : undefined,
    onLogsClick: perm.canView
      ? (id: string, name: string) => setLogsModal({ id, name })
      : undefined
  });

  const handleConfirmDelete = async () => {
    if (workflowToDelete) {
      try {
        await deleteWorkflow(workflowToDelete);
        setIsDeleteModalOpen(false);
        setWorkflowToDelete(null);
        queryClient.invalidateQueries({
          queryKey: [WORKFLOW_KEYS_LIST.WORKFLOW_LIST]
        });
      } catch {
        toast.error(t('deleteFailed'));
      }
    }
  };

  const invalidateList = () => {
    queryClient.invalidateQueries({
      queryKey: [WORKFLOW_KEYS_LIST.WORKFLOW_LIST]
    });
  };

  if (editingId) {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-96 items-center justify-center text-sm text-muted-foreground">
            {t('loadingBuilder')}
          </div>
        }
      >
        <WorkflowBuilder
          workflowId={editingId}
          onClose={() => setEditingId(null)}
          invalidateWorkflowList={invalidateList}
          onSaved={(id) => {
            invalidateList();
            setEditingId(id);
          }}
        />
      </Suspense>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center flex-wrap gap-3 bg-card p-4 rounded-20px shadow-sm">
        <div className="flex-1">
          <WorkflowFilters
            searchQuery={searchQuery}
            onSearchChange={handleSearchChange}
            statusFilter={statusFilter}
            onStatusChange={(val: OptionTypeGlobal | null) =>
              setStatusFilter(val?.value?.toString() || '')
            }
            targetFilter={targetFilter}
            onTargetChange={(val: OptionTypeGlobal | null) =>
              setTargetFilter(val?.value?.toString() || '')
            }
            triggerFilter={triggerFilter}
            onTriggerChange={(val: OptionTypeGlobal | null) =>
              setTriggerFilter(val?.value?.toString() || '')
            }
          />
        </div>
        {perm.canCreate && (
          <Button
            variant="filled"
            isIconFirst
            icon={<Icon name="plus" className="w-4 h-4" />}
            onClick={() => setEditingId('new')}
            className="rounded-lg!"
            title={t('createFlow')}
          />
        )}
      </div>

      <div className="bg-card p-5 rounded-20px shadow-sm">
        {!isLoading && data.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
            <Icon name="workflow" className="w-12 h-12 text-Graymedium" />
            <p className="text-base font-semibold text-muted-foreground">
              {t('empty.title')}
            </p>
            <p className="text-sm text-muted-foreground max-w-xs">
              {t('empty.description')}
            </p>
            {perm.canCreate && (
              <Button
                variant="filled"
                isIconFirst
                icon={<Icon name="plus" className="w-4 h-4" />}
                onClick={() => setEditingId('new')}
                className="mt-2 rounded-lg!"
                title={t('createFlow')}
              />
            )}
          </div>
        ) : (
          <Table
            className="w-full"
            data={data}
            columns={columns}
            totalCount={total}
            pageIndex={pageIndex}
            pageSize={pageSize}
            sorting={sorting}
            onSortingChange={onSortingChange}
            isLoading={isLoading}
            setSorting={setSorting}
            onPageChange={setPageIndex}
            onPageSizeChange={setPageSize}
          />
        )}
      </div>

      <DeleteModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={() => void handleConfirmDelete()}
        isLoading={isDeletePending}
        title={t('deleteTitle')}
        description={t('deleteDescription')}
      />

      <WorkflowLogsModal
        workflowId={logsModal?.id ?? null}
        workflowName={logsModal?.name ?? ''}
        isOpen={Boolean(logsModal)}
        onClose={() => setLogsModal(null)}
        canRetry={perm.canEdit}
      />
    </div>
  );
};

export default Workflows;

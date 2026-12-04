import { useEffect, useState } from 'react';

import { WorkflowLogDTO } from '@api/types/workflow.dto';
import { useRetryWorkflow } from '@api/workflow';
import DeleteModal from '@lib/Common/DeleteModal';
import Modal from '@lib/Common/Modal';
import { useTranslation } from 'react-i18next';

import { useWorkflowLogs } from '../hooks/useWorkflowLogs';

import WorkflowLogDetail from './WorkflowLogDetail';
import WorkflowLogList from './WorkflowLogList';

type Props = {
  workflowId: string | null;
  workflowName: string;
  isOpen: boolean;
  onClose: () => void;
  canRetry: boolean;
};

const WorkflowLogsModal = ({
  workflowId,
  workflowName,
  isOpen,
  onClose,
  canRetry
}: Props) => {
  const { t } = useTranslation(['workflows', 'common']);
  const [selectedLog, setSelectedLog] = useState<WorkflowLogDTO | null>(null);
  const [retryLog, setRetryLog] = useState<WorkflowLogDTO | null>(null);

  const logs = useWorkflowLogs(workflowId, isOpen);
  const { mutateAsync: retryWorkflow, isPending: retrying } =
    useRetryWorkflow();

  useEffect(() => {
    if (!isOpen) {
      setSelectedLog(null);
      setRetryLog(null);
    }
  }, [isOpen]);

  const handleRetryConfirm = async () => {
    if (!retryLog || !workflowId) return;
    try {
      await retryWorkflow({ workflowId, logId: retryLog.id });
      setRetryLog(null);
      setSelectedLog(null);
    } catch {
      /* toast from mutation */
    }
  };

  const skippedStepCount = retryLog?.stepResults?.length ?? 0;
  const retryDescription =
    skippedStepCount > 0
      ? t('logs.retrySkipSteps', { count: skippedStepCount })
      : t('logs.retryFullRun');

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        width="xl"
        className="h-[min(70vh,720px)]"
        title={
          <span>
            {t('logs.executionHistory')}
            {workflowName ? (
              <span className="text-muted-foreground font-normal">
                {' '}
                — {workflowName}
              </span>
            ) : null}
          </span>
        }
        contentClassName="min-h-0 flex flex-col overflow-hidden"
      >
        {selectedLog ? (
          <WorkflowLogDetail
            log={selectedLog}
            workflowId={workflowId ?? selectedLog.workflowId}
            onBack={() => setSelectedLog(null)}
            onRetryClick={() => setRetryLog(selectedLog)}
            canRetry={canRetry}
          />
        ) : (
          <WorkflowLogList
            rows={logs.rows}
            total={logs.total}
            page={logs.page}
            pageSize={logs.pageSize}
            setPage={logs.setPage}
            statusFilter={logs.statusFilter}
            setStatusFilter={logs.setStatusFilter}
            isLoading={logs.isLoading || logs.isFetching}
            onSelectLog={setSelectedLog}
            onRetryRow={(log) => setRetryLog(log)}
            canRetry={canRetry}
          />
        )}
      </Modal>

      <DeleteModal
        isOpen={Boolean(retryLog)}
        onClose={() => setRetryLog(null)}
        onConfirm={() => void handleRetryConfirm()}
        title={t('logs.retryTitle')}
        description={retryDescription}
        confirmButtonText={t('logs.retry')}
        cancelButtonText={t('buttons.cancel', { ns: 'common' })}
        confirmButtonVariant="filled"
        iconName="reset"
        iconContainerClassName="bg-primary/10"
        iconClassName="text-primarylight"
        isLoading={retrying}
        parentClassName="z-[60]"
      />
    </>
  );
};

export default WorkflowLogsModal;

import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  useAcceptAiSuggestion,
  useAcknowledgeIncident,
  useAiAssistQueue,
  useAiAssistStats,
  useAiSuggestionDetail,
  useDismissIncident,
  useEditAcceptAiSuggestion,
  useEscalateAiSuggestion,
  useRejectAiSuggestion,
  useReviewIncident
} from '@api/aiAssist';
import { ROUTES } from '@constant/routesPath';
import CompletedShiftsModal from '@features/admin/Users/CompletedShiftsModal';
import { Icon } from '@lib/Common/Icon';
import { Table } from '@lib/Common/Table';
import { showCustomToast } from '@lib/Common/Toast';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { htmlToPlainText } from '@/helper/htmlContent';

import { AISuggestionDetailDrawer, DismissIncidentModal } from '../components';
import { AssignSuggestionModal } from '../components/AssignSuggestionModal';
import { EditSuggestionModal } from '../components/EditSuggestionModal';

import { IncidentQueueFilters } from './components/IncidentQueueFilters';
import { QueueFilters } from './components/QueueFilters';
import { useDocumentationQueueColumns } from './components/QueueTable';
import { useIncidentQueueColumns } from './components/useIncidentQueueColumns';

import type { QueueItem } from '../types';
import type { OptionTypeGlobal } from '@lib/Common/Select';
import type { SortingState } from '@tanstack/react-table';

type QueueTab = 'documentation' | 'incidents';

export const AIAssistQueue = () => {
  const { t } = useTranslation('aiAssist');
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab: QueueTab =
    searchParams.get('tab') === 'incidents' ? 'incidents' : 'documentation';
  const isIncidentTab = activeTab === 'incidents';

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<OptionTypeGlobal | null>(
    null
  );
  const [confidenceFilter, setConfidenceFilter] =
    useState<OptionTypeGlobal | null>(null);
  const [severityFilter, setSeverityFilter] = useState<OptionTypeGlobal | null>(
    null
  );
  const [dspFilter, setDspFilter] = useState<OptionTypeGlobal | null>(null);
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<QueueItem | null>(null);
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assignTargetId, setAssignTargetId] = useState('');
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [dismissModalOpen, setDismissModalOpen] = useState(false);
  const [shiftModalDsp, setShiftModalDsp] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [initialShiftId, setInitialShiftId] = useState<string | null>(null);

  const setActiveTab = useCallback(
    (tab: QueueTab) => {
      const next = new URLSearchParams(searchParams);
      if (tab === 'incidents') {
        next.set('tab', 'incidents');
      } else {
        next.delete('tab');
      }
      setSearchParams(next, { replace: true });
      setPageIndex(1);
    },
    [searchParams, setSearchParams]
  );

  const queueParams = useMemo(
    () => ({
      search: searchQuery || undefined,
      status: statusFilter?.value as string,
      confidence: isIncidentTab
        ? undefined
        : (confidenceFilter?.value as string),
      severity: isIncidentTab ? (severityFilter?.value as string) : undefined,
      dspId: dspFilter?.value as string,
      suggestionType: isIncidentTab ? 'INCIDENT_DETECTION' : undefined,
      page: pageIndex,
      limit: pageSize
    }),
    [
      searchQuery,
      statusFilter?.value,
      confidenceFilter?.value,
      severityFilter?.value,
      dspFilter?.value,
      isIncidentTab,
      pageIndex,
      pageSize
    ]
  );

  useEffect(() => {
    setPageIndex(1);
  }, [
    searchQuery,
    statusFilter?.value,
    confidenceFilter?.value,
    severityFilter?.value,
    dspFilter?.value,
    activeTab
  ]);

  const handlePageSizeChange = useCallback((nextPageSize: number) => {
    setPageSize(nextPageSize);
    setPageIndex(1);
  }, []);

  const { data: stats } = useAiAssistStats();
  const { data: queueData, isLoading } = useAiAssistQueue(queueParams);
  const { data: suggestionDetail } = useAiSuggestionDetail(
    selectedItem?.id ?? null,
    drawerOpen
  );

  const acceptMutation = useAcceptAiSuggestion();
  const editAcceptMutation = useEditAcceptAiSuggestion();
  const rejectMutation = useRejectAiSuggestion();
  const escalateMutation = useEscalateAiSuggestion();
  const acknowledgeMutation = useAcknowledgeIncident();
  const reviewMutation = useReviewIncident();
  const dismissMutation = useDismissIncident();

  const [stableTotalCount, setStableTotalCount] = useState(0);

  const queueItems = queueData?.items ?? [];
  const totalCount = queueData?.total ?? stableTotalCount;

  useEffect(() => {
    if (queueData?.total != null) {
      setStableTotalCount(queueData.total);
    }
  }, [queueData?.total]);

  // Only clamp page when we have a settled response — while the next page is
  // loading, queueData is briefly undefined and totalCount would be 0, which
  // incorrectly reset pageIndex back to 1 on the first "Next" click.
  useEffect(() => {
    if (!queueData) return;

    const totalPages = Math.max(1, Math.ceil(queueData.total / pageSize));
    if (pageIndex > totalPages) {
      setPageIndex(totalPages);
    }
  }, [queueData, pageIndex, pageSize]);

  const handleViewItem = useCallback((item: QueueItem) => {
    setSelectedItem(item);
    setDrawerOpen(true);
  }, []);

  const handleCloseDrawer = useCallback(() => {
    setDrawerOpen(false);
    setSelectedItem(null);
  }, []);

  const handleAssignItem = useCallback((item: QueueItem) => {
    setAssignTargetId(item.id);
    setAssignModalOpen(true);
  }, []);

  const handleEscalateItem = useCallback(
    async (item: QueueItem) => {
      try {
        await escalateMutation.mutateAsync(item.id);
        showCustomToast(t('queue.toastEscalated'), 'SUCCESS');
      } catch {
        showCustomToast(t('queue.toastEscalationFailed'), 'ERROR');
      }
    },
    [escalateMutation, t]
  );

  const handleViewShiftDetails = useCallback(
    (item: QueueItem) => {
      const dspId = item.dspId;
      if (!dspId) {
        showCustomToast(t('queue.toastShiftMissing'), 'ERROR');
        return;
      }
      setShiftModalDsp({ id: dspId, name: item.dsp });
      setInitialShiftId(item.visitId ?? item.shiftId);
    },
    [t]
  );

  useEffect(() => {
    const suggestionId = searchParams.get('suggestionId');
    if (suggestionId && queueItems.length > 0) {
      const found = queueItems.find((i) => i.id === suggestionId);
      if (found) {
        handleViewItem(found);
        const next = new URLSearchParams(searchParams);
        next.delete('suggestionId');
        setSearchParams(next, { replace: true });
      }
    }
  }, [searchParams, queueItems, handleViewItem, setSearchParams]);

  const documentationColumns = useDocumentationQueueColumns(
    handleViewItem,
    handleAssignItem,
    handleEscalateItem
  );

  const incidentColumns = useIncidentQueueColumns(handleViewItem);

  const columns = isIncidentTab ? incidentColumns : documentationColumns;

  const runAction = async (
    action: () => Promise<unknown>,
    successMessage: string
  ) => {
    try {
      await action();
      showCustomToast(successMessage, 'SUCCESS');
      handleCloseDrawer();
    } catch {
      showCustomToast(t('queue.toastActionFailed'), 'ERROR');
    }
  };

  const awaitingReviewCount = queueItems.filter(
    (i) => i.suggestionStatus === 'Awaiting Review'
  ).length;
  const inReviewCount = queueItems.filter(
    (i) => i.suggestionStatus === 'In Review'
  ).length;
  const unresolvedCount = queueItems.filter(
    (i) => i.suggestionStatus === 'Unresolved'
  ).length;
  const highConfidenceCount = queueItems.filter(
    (i) => i.confidence === 'High'
  ).length;
  const criticalCount = queueItems.filter((i) => {
    const sev = (i.incidentSeverity ?? '').toString().toUpperCase();
    return sev === 'CRITICAL' || sev === 'HIGH';
  }).length;

  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <div className="mb-2 flex items-center gap-2">
          <div
            onClick={() => navigate(ROUTES.ADMIN_AI_ASSIST.path)}
            className="cursor-pointer"
          >
            <Icon name="backarrow" />
          </div>
          <Icon name="aiassist" className="h-6 w-6 text-cyan-600" />
          <h2 className="text-2xl text-foreground">{t('queue.title')}</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          {isIncidentTab
            ? t('queue.subtitleIncidents')
            : t('queue.subtitleDocumentation')}
        </p>
      </div>

      <div className="flex gap-2 border-b border-border">
        <button
          type="button"
          onClick={() => setActiveTab('documentation')}
          className={clsx(
            'border-b-2 px-4 py-2 text-sm font-medium transition-colors',
            activeTab === 'documentation'
              ? 'border-cyan-600 text-cyan-700'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          )}
        >
          {t('queue.tabDocumentation')}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('incidents')}
          className={clsx(
            'border-b-2 px-4 py-2 text-sm font-medium transition-colors',
            activeTab === 'incidents'
              ? 'border-orange-600 text-orange-700'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          )}
        >
          {t('queue.tabIncidents')}
        </button>
      </div>

      <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-100">
            <span className="text-xs text-blue-800">i</span>
          </div>
          <div>
            <h4 className="mb-1 text-sm text-blue-900">
              {isIncidentTab
                ? t('queue.infoIncidentReview')
                : t('queue.infoAdminVisibility')}
            </h4>
            <p className="text-xs text-blue-800">
              {isIncidentTab
                ? t('queue.infoIncidentsText')
                : t('queue.infoDocumentationText')}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-lg border border-border bg-card p-4">
          <div className="mb-1 text-2xl text-foreground">
            {stats?.queueSize ?? totalCount}
          </div>
          <div className="text-xs text-muted-foreground">
            {t('queue.totalInQueue')}
          </div>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <div className="mb-1 text-2xl text-orange-600">
            {awaitingReviewCount}
          </div>
          <div className="text-xs text-muted-foreground">
            {t('queue.awaitingReview')}
          </div>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <div
            className={clsx(
              'mb-1 text-2xl',
              isIncidentTab ? 'text-blue-600' : 'text-red-600'
            )}
          >
            {isIncidentTab ? inReviewCount : unresolvedCount}
          </div>
          <div className="text-xs text-muted-foreground">
            {isIncidentTab ? t('queue.inReview') : t('queue.unresolved')}
          </div>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <div
            className={clsx(
              'mb-1 text-2xl',
              isIncidentTab ? 'text-red-600' : 'text-green-600'
            )}
          >
            {isIncidentTab ? criticalCount : highConfidenceCount}
          </div>
          <div className="text-xs text-muted-foreground">
            {isIncidentTab
              ? t('queue.criticalHigh')
              : t('queue.highConfidence')}
          </div>
        </div>
      </div>

      {isIncidentTab ? (
        <IncidentQueueFilters
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          severityFilter={severityFilter}
          onSeverityChange={setSeverityFilter}
          statusFilter={statusFilter}
          onStatusChange={setStatusFilter}
          dspFilter={dspFilter}
          onDspChange={setDspFilter}
        />
      ) : (
        <QueueFilters
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          statusFilter={statusFilter}
          onStatusChange={setStatusFilter}
          confidenceFilter={confidenceFilter}
          onConfidenceChange={setConfidenceFilter}
          dspFilter={dspFilter}
          onDspChange={setDspFilter}
        />
      )}

      <Table
        data={queueItems}
        columns={columns}
        totalCount={totalCount}
        pageIndex={pageIndex}
        pageSize={pageSize}
        sorting={sorting}
        setSorting={setSorting}
        onPageChange={setPageIndex}
        onPageSizeChange={handlePageSizeChange}
        isLoading={isLoading}
        pagination
        theadClassName="sticky top-0 z-10 bg-muted"
      />

      <AISuggestionDetailDrawer
        isOpen={drawerOpen}
        onClose={handleCloseDrawer}
        item={selectedItem}
        detail={suggestionDetail}
        onAccept={() =>
          selectedItem &&
          runAction(
            () => acceptMutation.mutateAsync(selectedItem.id),
            t('queue.toastAccepted')
          )
        }
        onEdit={() => {
          if (!selectedItem) return;
          setEditModalOpen(true);
        }}
        onReject={() =>
          selectedItem &&
          runAction(
            () => rejectMutation.mutateAsync({ id: selectedItem.id }),
            t('queue.toastRejected')
          )
        }
        onOpenShift={() => {
          const visitId = selectedItem?.visitId ?? selectedItem?.shiftId;
          const navigatePath = ROUTES.VISIT_DETAILS.navigatePath;
          if (visitId && navigatePath) navigate(navigatePath(visitId));
        }}
        onAcknowledge={() =>
          selectedItem &&
          runAction(
            () => acknowledgeMutation.mutateAsync(selectedItem.id),
            t('queue.toastAcknowledged')
          )
        }
        onReview={() =>
          selectedItem &&
          runAction(
            () => reviewMutation.mutateAsync(selectedItem.id),
            t('queue.toastReviewed')
          )
        }
        onDismiss={() => setDismissModalOpen(true)}
        onViewShiftDetails={() => {
          if (selectedItem) handleViewShiftDetails(selectedItem);
        }}
      />

      <AssignSuggestionModal
        isOpen={assignModalOpen}
        onClose={() => {
          setAssignModalOpen(false);
          setAssignTargetId('');
        }}
        suggestionId={assignTargetId}
      />

      {selectedItem && (
        <EditSuggestionModal
          isOpen={editModalOpen}
          onClose={() => setEditModalOpen(false)}
          initialText={htmlToPlainText(selectedItem.aiSuggestion)}
          isSubmitting={editAcceptMutation.isPending}
          onSubmit={(editedText) => {
            void runAction(
              () =>
                editAcceptMutation.mutateAsync({
                  id: selectedItem.id,
                  editedText
                }),
              t('queue.toastEditedAccepted')
            ).then(() => setEditModalOpen(false));
          }}
        />
      )}

      <DismissIncidentModal
        isOpen={dismissModalOpen}
        onClose={() => setDismissModalOpen(false)}
        isSubmitting={dismissMutation.isPending}
        onSubmit={(reason) => {
          if (!selectedItem) return;
          void runAction(
            () => dismissMutation.mutateAsync({ id: selectedItem.id, reason }),
            t('queue.toastDismissed')
          ).then(() => setDismissModalOpen(false));
        }}
      />

      {shiftModalDsp && (
        <CompletedShiftsModal
          isOpen={!!shiftModalDsp}
          onClose={() => {
            setShiftModalDsp(null);
            setInitialShiftId(null);
          }}
          dspId={shiftModalDsp.id}
          dspName={shiftModalDsp.name}
          initialShiftId={initialShiftId}
        />
      )}
    </div>
  );
};

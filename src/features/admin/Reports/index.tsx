import { useEffect, useMemo, useState } from 'react';

import {
  useCreateReportFolder,
  useCreateSavedReport,
  useDeleteReportFolder,
  useDeleteSavedReport,
  useExportSavedReport,
  usePreviewSavedReport,
  useReportCatalog,
  useReportFolders,
  useSavedReport,
  useSavedReports,
  useShareSavedReport,
  useUpdateSavedReport
} from '@api/savedReports';
import { USER_ROLE } from '@api/types/user.dto';
import { ROUTES } from '@constant/routesPath';
import { downloadTabularData } from '@helper/exportHelper';
import usePermission from '@hooks/usePermission';
import { useResponsiveLayout } from '@hooks/useResponsiveLayout';
import Button from '@lib/Common/Button';
import ConfirmationModal from '@lib/Common/ConfirmationModal';
import Icon from '@lib/Common/Icon';
import { toast } from '@lib/Common/Toast/toast';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';

import PendingHoursWidget from '../Dashboard/components/PendingHoursWidget';

import FolderGrid from './components/FolderGrid';
import ReportBuilder from './components/ReportBuilder';
import ReportList from './components/ReportList';
import ShareReportModal from './components/ShareReportModal';
import {
  buildExportTable,
  defaultDefinitionForSource,
  definitionSignature,
  sanitizeDashboardColumnKeys
} from './reportDefinition';
import { hasRequiredReportFilters } from './reportFilters';

import type {
  ReportDefinition,
  ReportPreviewDTO,
  ReportRunColumnDTO,
  SavedReportDTO
} from '@api/types/savedReport.dto';

const Reports = () => {
  const { t } = useTranslation(['reports', 'common']);
  const perm = usePermission('REPORTS');
  const user = useAppSelector(currentUser);
  const navigate = useNavigate();
  const { isMobileLayout } = useResponsiveLayout();
  const [searchParams, setSearchParams] = useSearchParams();

  const canShare =
    user.role?.slug === USER_ROLE.ADMIN ||
    user.role?.slug === USER_ROLE.SUPERADMIN;

  const { data: folders = [] } = useReportFolders(perm.canView);
  const { data: catalogPayload } = useReportCatalog(perm.canView);
  const catalog = catalogPayload?.sources ?? [];

  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [saveFolderId, setSaveFolderId] = useState<string | null>(null);
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [pendingDiscard, setPendingDiscard] = useState<'new' | 'close' | null>(
    null
  );
  const [reportName, setReportName] = useState('');
  const [definition, setDefinition] = useState<ReportDefinition>(() =>
    defaultDefinitionForSource()
  );
  /** Signature of the stored definition, to know if the export endpoint matches. */
  const [savedSignature, setSavedSignature] = useState<string | null>(null);
  const [showOnDashboard, setShowOnDashboard] = useState(false);
  const [dashboardColumnKeys, setDashboardColumnKeys] = useState<string[]>([]);
  const [preview, setPreview] = useState<ReportPreviewDTO | null>(null);
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [shareReport, setShareReport] = useState<SavedReportDTO | null>(null);
  const [pendingDelete, setPendingDelete] = useState<
    | { type: 'folder'; id: string }
    | { type: 'report'; report: SavedReportDTO }
    | null
  >(null);

  const { data: reports = [] } = useSavedReports(
    selectedFolderId ?? undefined,
    perm.canView && Boolean(selectedFolderId)
  );
  const linkedReportId = searchParams.get('reportId');
  const { data: linkedReport } = useSavedReport(
    perm.canView ? linkedReportId : null
  );

  const createFolder = useCreateReportFolder();
  const deleteFolder = useDeleteReportFolder();
  const createReport = useCreateSavedReport();
  const updateReport = useUpdateSavedReport();
  const deleteReport = useDeleteSavedReport();
  const shareSavedReport = useShareSavedReport();
  const previewReport = usePreviewSavedReport();
  const exportSaved = useExportSavedReport();

  useEffect(() => {
    if (!selectedFolderId && folders.length > 0) {
      setSelectedFolderId(folders[0].id);
    }
  }, [folders, selectedFolderId]);

  const loadReportIntoBuilder = (report: SavedReportDTO) => {
    setSelectedReportId(report.id);
    setSelectedFolderId(report.folderId);
    setSaveFolderId(report.folderId);
    setReportName(report.name);
    setDefinition(report.definition);
    setSavedSignature(definitionSignature(report.definition));
    setShowOnDashboard(Boolean(report.showOnDashboard));
    setDashboardColumnKeys(report.dashboardColumnKeys ?? []);
    setBuilderOpen(true);
    setPreview(null);
    setPageIndex(1);
  };

  useEffect(() => {
    const reportId = searchParams.get('reportId');
    if (!reportId || selectedReportId === reportId) return;
    const match = reports.find((report) => report.id === reportId);
    if (match) {
      loadReportIntoBuilder(match);
    } else if (linkedReport && linkedReport.id === reportId) {
      loadReportIntoBuilder(linkedReport);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reports, linkedReport, searchParams, selectedReportId]);

  const openReport = (report: SavedReportDTO) => {
    loadReportIntoBuilder(report);
    if (searchParams.get('reportId') !== report.id) {
      setSearchParams({ reportId: report.id });
    }
  };

  const resetBuilderToNew = () => {
    if (!selectedFolderId) {
      toast.error(t('errors.folderRequired'));
      return;
    }
    setSelectedReportId(null);
    setSaveFolderId(selectedFolderId);
    setReportName('');
    setDefinition(defaultDefinitionForSource(undefined, catalog));
    setSavedSignature(null);
    setShowOnDashboard(false);
    setDashboardColumnKeys([]);
    setPreview(null);
    setPageIndex(1);
    setBuilderOpen(true);
    if (searchParams.get('reportId')) setSearchParams({});
  };

  const startNewReport = () => {
    if (!perm.canCreate) {
      toast.error(t('errors.noCreatePermission'));
      return;
    }
    if (!selectedFolderId) {
      toast.error(t('errors.folderRequired'));
      return;
    }
    if (builderOpen) {
      setPendingDiscard('new');
      return;
    }
    resetBuilderToNew();
  };

  const closeBuilder = () => {
    if (builderOpen) {
      setPendingDiscard('close');
      return;
    }
    setBuilderOpen(false);
  };

  const confirmDiscard = () => {
    if (pendingDiscard === 'new') {
      resetBuilderToNew();
    } else {
      setBuilderOpen(false);
    }
    setPendingDiscard(null);
  };

  const assertRequiredFilters = () => {
    const required = hasRequiredReportFilters(definition);
    if (!required.dsp) {
      toast.error(t('errors.dspRequired'));
      return false;
    }
    if (!required.client) {
      toast.error(t('errors.clientRequired'));
      return false;
    }
    return true;
  };

  const runPreview = async (page = pageIndex, limit = pageSize) => {
    if (!perm.canView) {
      toast.error(t('errors.noViewPermission'));
      return;
    }
    if (definition.columns.length === 0) {
      toast.error(t('errors.columnsRequired'));
      return;
    }
    if (!assertRequiredFilters()) return;
    const result = await previewReport.mutateAsync({
      definition,
      page,
      limit
    });
    setPreview(result.data);
  };

  const downloadRows = (
    rows: Record<string, string>[],
    columns: ReportRunColumnDTO[],
    filename: string,
    format: 'csv' | 'excel'
  ) => {
    if (rows.length === 0) {
      toast.error(t('errors.noDataFound'));
      return;
    }
    const table = buildExportTable(rows, columns);
    downloadTabularData(
      table.data,
      filename.trim().replace(/\s+/g, '_') || t('export.fileNamePrefix'),
      table.headers,
      format === 'csv' ? 'csv' : 'xls'
    );
  };

  const handleExport = async (format: 'csv' | 'excel') => {
    if (definition.columns.length === 0) {
      toast.error(t('errors.columnsRequired'));
      return;
    }
    if (!assertRequiredFilters()) return;
    // The export endpoint runs the stored definition; use it only when the
    // builder has no unsaved column/filter changes, else export what is shown.
    const isUnchangedSavedReport =
      Boolean(selectedReportId) &&
      savedSignature === definitionSignature(definition);
    if (selectedReportId && isUnchangedSavedReport) {
      const result = await exportSaved.mutateAsync(selectedReportId);
      downloadRows(
        result.data.rows,
        result.data.columns,
        result.data.name || reportName || t('export.fileNamePrefix'),
        format
      );
      return;
    }
    const result = await previewReport.mutateAsync({
      definition,
      page: 1,
      limit: 10000,
      all: true
    });
    downloadRows(
      result.data.rows,
      result.data.columns,
      reportName || t('export.fileNamePrefix'),
      format
    );
  };

  const handleSave = async () => {
    if (!perm.canCreate && !selectedReportId) {
      toast.error(t('errors.noCreatePermission'));
      return;
    }
    if (!saveFolderId) {
      toast.error(t('errors.folderRequired'));
      return;
    }
    if (!reportName.trim()) {
      toast.error(t('errors.nameRequired'));
      return;
    }
    if (definition.columns.length === 0) {
      toast.error(t('errors.columnsRequired'));
      return;
    }
    if (!assertRequiredFilters()) return;
    const dashboardKeys = showOnDashboard
      ? sanitizeDashboardColumnKeys(dashboardColumnKeys, definition)
      : [];
    if (showOnDashboard && dashboardKeys.length === 0) {
      toast.error(t('errors.dashboardColumnsRequired'));
      return;
    }
    const payload = {
      folderId: saveFolderId,
      name: reportName.trim(),
      definition,
      showOnDashboard,
      dashboardColumnKeys: dashboardKeys
    };
    const result = selectedReportId
      ? await updateReport.mutateAsync({ id: selectedReportId, payload })
      : await createReport.mutateAsync(payload);
    const saved = result.data;
    setSelectedReportId(saved.id);
    setSelectedFolderId(saved.folderId ?? saveFolderId);
    setSaveFolderId(saved.folderId ?? saveFolderId);
    if (saved.definition) {
      setDefinition(saved.definition);
      setSavedSignature(definitionSignature(saved.definition));
    } else {
      setSavedSignature(definitionSignature(definition));
    }
    setShowOnDashboard(Boolean(saved.showOnDashboard));
    setDashboardColumnKeys(saved.dashboardColumnKeys ?? dashboardKeys);
    if (searchParams.get('reportId') !== saved.id) {
      setSearchParams({ reportId: saved.id });
    }
  };

  const handleShowOnDashboardChange = (checked: boolean) => {
    setShowOnDashboard(checked);
    if (checked && dashboardColumnKeys.length === 0) {
      setDashboardColumnKeys(definition.columns.map((column) => column.key));
    }
  };

  const handleDefinitionChange = (next: ReportDefinition) => {
    setDefinition(next);
    setDashboardColumnKeys((keys) => sanitizeDashboardColumnKeys(keys, next));
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    if (pendingDelete.type === 'folder') {
      await deleteFolder.mutateAsync(pendingDelete.id);
      if (selectedFolderId === pendingDelete.id) {
        setSelectedFolderId(null);
      }
      if (saveFolderId === pendingDelete.id) {
        setSaveFolderId(null);
        setBuilderOpen(false);
      }
    } else {
      await deleteReport.mutateAsync(pendingDelete.report.id);
      if (selectedReportId === pendingDelete.report.id) {
        setSelectedReportId(null);
        setSavedSignature(null);
        setBuilderOpen(false);
        if (searchParams.get('reportId')) setSearchParams({});
      }
    }
    setPendingDelete(null);
  };

  const folderName = useMemo(
    () => folders.find((folder) => folder.id === selectedFolderId)?.name,
    [folders, selectedFolderId]
  );

  return (
    <div className="page-stack">
      {isMobileLayout && (
        <div className="flex items-center gap-2.5">
          <Icon
            name="backarrow"
            onClick={() => navigate(ROUTES.ADMIN_DASHBOARD.path)}
            className="icon-wrapper w-4 h-4 cursor-pointer"
          />
          <h1 className="text-base sm:text-lg font-semibold leading-7 text-foreground">
            {t('title')}
          </h1>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
        {perm.canCreate ? (
          <Button
            variant="filled"
            title={t('builder.create')}
            icon={<Icon name="plus" className="icon-wrapper w-4 h-4" />}
            isIconFirst
            className="rounded-lg! px-4! py-2.5!"
            onClick={startNewReport}
          />
        ) : null}
      </div>

      <FolderGrid
        folders={folders}
        selectedFolderId={selectedFolderId}
        canCreate={perm.canCreate}
        canDelete={perm.canDelete}
        isCreating={createFolder.isPending}
        onSelect={(folderId) => {
          setSelectedFolderId(folderId);
        }}
        onCreate={async (name) => {
          const result = await createFolder.mutateAsync(name);
          setSelectedFolderId(result.data.id);
        }}
        onDelete={(folderId) =>
          setPendingDelete({ type: 'folder', id: folderId })
        }
      />

      <div className="bg-card rounded-14px p-5 border border-border">
        <h2 className="text-base font-semibold leading-5 text-foreground mb-4">
          {folderName
            ? `${t('library.title')} — ${folderName}`
            : t('library.title')}
        </h2>
        {!selectedFolderId ? (
          <p className="text-sm text-muted-foreground">
            {t('library.selectFolder')}
          </p>
        ) : (
          <ReportList
            reports={reports}
            canShare={canShare}
            canDelete={perm.canDelete}
            selectedReportId={selectedReportId}
            onOpen={openReport}
            onDelete={(report) => setPendingDelete({ type: 'report', report })}
            onShare={setShareReport}
            onToggleDashboard={(report, checked) => {
              const keys = checked
                ? report.dashboardColumnKeys.length
                  ? report.dashboardColumnKeys
                  : report.definition.columns.map((column) => column.key)
                : [];
              if (selectedReportId === report.id) {
                setShowOnDashboard(checked);
                setDashboardColumnKeys(keys);
              }
              void updateReport.mutateAsync({
                id: report.id,
                payload: {
                  showOnDashboard: checked,
                  dashboardColumnKeys: keys
                }
              });
            }}
            onDashboardColumnsChange={(report, keys) => {
              if (selectedReportId === report.id) {
                setShowOnDashboard(true);
                setDashboardColumnKeys(keys);
              }
              void updateReport.mutateAsync({
                id: report.id,
                payload: {
                  showOnDashboard: true,
                  dashboardColumnKeys: keys
                }
              });
            }}
          />
        )}
      </div>

      {builderOpen ? (
        <ReportBuilder
          name={reportName}
          onNameChange={setReportName}
          folders={folders}
          folderId={saveFolderId}
          onFolderChange={setSaveFolderId}
          onClose={closeBuilder}
          catalog={catalog}
          definition={definition}
          onDefinitionChange={handleDefinitionChange}
          showOnDashboard={showOnDashboard}
          dashboardColumnKeys={dashboardColumnKeys}
          onShowOnDashboardChange={handleShowOnDashboardChange}
          onDashboardColumnsChange={setDashboardColumnKeys}
          preview={preview}
          isRunning={previewReport.isPending}
          isSaving={createReport.isPending || updateReport.isPending}
          isExporting={exportSaved.isPending || previewReport.isPending}
          canSave={perm.canCreate || perm.canEdit}
          pageIndex={pageIndex}
          pageSize={pageSize}
          onPageChange={(page) => {
            setPageIndex(page);
            void runPreview(page, pageSize);
          }}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPageIndex(1);
            void runPreview(1, size);
          }}
          onRun={() => void runPreview(1, pageSize)}
          onSave={() => void handleSave()}
          onExport={(format) => void handleExport(format)}
        />
      ) : null}

      <PendingHoursWidget />

      <ShareReportModal
        report={shareReport}
        isOpen={Boolean(shareReport)}
        isSaving={shareSavedReport.isPending}
        onClose={() => setShareReport(null)}
        onSave={(userIds, roleIds) => {
          if (!shareReport) return;
          void shareSavedReport.mutateAsync({
            id: shareReport.id,
            payload: { userIds, roleIds }
          });
          setShareReport(null);
        }}
      />

      <ConfirmationModal
        isOpen={Boolean(pendingDiscard)}
        onClose={() => setPendingDiscard(null)}
        onConfirm={confirmDiscard}
        title={t('builder.discardTitle')}
        description={t('builder.discardConfirm')}
        confirmButtonVariant="danger"
        confirmButtonText={t('builder.discard')}
      />

      <ConfirmationModal
        isOpen={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => void confirmDelete()}
        title={
          pendingDelete?.type === 'folder'
            ? t('folders.delete')
            : t('library.delete')
        }
        description={
          pendingDelete?.type === 'folder'
            ? t('folders.deleteConfirm')
            : t('library.deleteConfirm')
        }
        confirmButtonVariant="danger"
        isLoading={deleteFolder.isPending || deleteReport.isPending}
      />
    </div>
  );
};

export default Reports;

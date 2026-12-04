import Button from '@lib/Common/Button';
import CheckboxField from '@lib/Common/CheckBox';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import { useTranslation } from 'react-i18next';

import type { SavedReportDTO } from '@api/types/savedReport.dto';

type ReportListProps = {
  reports: SavedReportDTO[];
  canShare: boolean;
  canDelete: boolean;
  selectedReportId?: string | null;
  onOpen: (report: SavedReportDTO) => void;
  onDelete: (report: SavedReportDTO) => void;
  onShare: (report: SavedReportDTO) => void;
  onToggleDashboard: (report: SavedReportDTO, checked: boolean) => void;
  onDashboardColumnsChange: (report: SavedReportDTO, keys: string[]) => void;
};

const ReportList = ({
  reports,
  canShare,
  canDelete,
  selectedReportId,
  onOpen,
  onDelete,
  onShare,
  onToggleDashboard,
  onDashboardColumnsChange
}: ReportListProps) => {
  const { t } = useTranslation('reports');

  if (reports.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">{t('library.empty')}</p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {reports.map((report) => {
        const columnOptions: OptionTypeGlobal[] = (
          report.definition.columns ?? []
        ).map((column) => ({
          value: column.key,
          label: column.label || column.key
        }));
        return (
          <div
            key={report.id}
            className={`rounded-xl border p-4 ${
              selectedReportId === report.id
                ? 'border-primary bg-primary/5'
                : 'border-border bg-card'
            }`}
          >
            <div className="flex flex-col lg:flex-row lg:items-center gap-3">
              <button
                type="button"
                className="text-left flex-1"
                onClick={() => onOpen(report)}
              >
                <div className="font-medium text-foreground">{report.name}</div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  {(report.definition.columns ?? [])
                    .map((column) => column.label || column.key)
                    .join(', ')}
                </div>
              </button>
              <div className="flex flex-wrap items-center gap-2">
                {canShare ? (
                  <Button
                    variant="outline"
                    title={t('library.share')}
                    className="rounded-lg! px-3! py-2!"
                    onClick={() => onShare(report)}
                  />
                ) : null}
                <Button
                  variant="outline"
                  title={t('library.open')}
                  className="rounded-lg! px-3! py-2!"
                  onClick={() => onOpen(report)}
                />
                {canDelete ? (
                  <Button
                    variant="danger"
                    title={t('library.delete')}
                    className="rounded-lg! px-3! py-2!"
                    onClick={() => onDelete(report)}
                  />
                ) : null}
              </div>
            </div>
            <div className="mt-3 flex flex-col gap-3">
              <CheckboxField
                id={`dash-${report.id}`}
                label={t('library.showOnDashboard')}
                isChecked={report.showOnDashboard}
                onChange={(event) =>
                  onToggleDashboard(report, event.target.checked)
                }
              />
              {report.showOnDashboard ? (
                <Select
                  label={t('library.dashboardColumns')}
                  isMulti
                  options={columnOptions}
                  value={columnOptions.filter((option) =>
                    report.dashboardColumnKeys.includes(option.value)
                  )}
                  onChange={(value) =>
                    onDashboardColumnsChange(
                      report,
                      ((value as OptionTypeGlobal[]) ?? []).map(
                        (option) => option.value
                      )
                    )
                  }
                />
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default ReportList;

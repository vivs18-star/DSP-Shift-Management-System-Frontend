import { useMemo, useState } from 'react';

import { rowHasIssues } from '@api/utils/bulkImport';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import type {
  BulkImportReport,
  BulkImportRowStatus
} from '@api/types/bulkImport.dto';

const STATUS_CLASSES: Record<BulkImportRowStatus, string> = {
  valid:
    'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  created:
    'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  skipped:
    'bg-amber-50 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  error: 'bg-red-50 text-red-700 dark:bg-red-900/40 dark:text-red-300'
};

interface BulkImportReportViewProps {
  report: BulkImportReport;
}

/** Per-row validation / import report returned by `POST /bulk-import/:entity`. */
const BulkImportReportView = ({ report }: BulkImportReportViewProps) => {
  const { t } = useTranslation('common');
  const [onlyIssues, setOnlyIssues] = useState(false);

  const rows = useMemo(
    () =>
      onlyIssues
        ? report.rows.filter((row) => row.status === 'error' || rowHasIssues(row))
        : report.rows,
    [onlyIssues, report.rows]
  );

  const stats: { key: string; label: string; value: number }[] = [
    {
      key: 'totalRows',
      label: t('bulkImport.report.totalRows'),
      value: report.totalRows
    },
    report.dryRun
      ? {
          key: 'valid',
          label: t('bulkImport.report.valid'),
          value: report.valid
        }
      : {
          key: 'created',
          label: t('bulkImport.report.created'),
          value: report.created
        },
    {
      key: 'skipped',
      label: t('bulkImport.report.skipped'),
      value: report.skipped
    },
    {
      key: 'failed',
      label: t('bulkImport.report.failed'),
      value: report.failed
    }
  ];

  return (
    <section
      className="flex flex-col gap-3"
      aria-label={
        report.dryRun
          ? t('bulkImport.report.dryRunTitle')
          : t('bulkImport.report.importTitle')
      }
    >
      <h4 className="text-sm font-semibold text-foreground">
        {report.dryRun
          ? t('bulkImport.report.dryRunTitle')
          : t('bulkImport.report.importTitle')}
      </h4>

      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.key}
            className="rounded-lg border border-border bg-card px-3 py-2"
            data-testid={`bulk-import-stat-${stat.key}`}
          >
            <dt className="text-xs text-muted-foreground">{stat.label}</dt>
            <dd className="text-lg font-semibold text-foreground">
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>

      {report.dryRun ? (
        <p className="text-sm text-muted-foreground">
          {report.valid > 0
            ? t('bulkImport.report.readyToImport', { number: report.valid })
            : t('bulkImport.report.nothingToImport')}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          {t('bulkImport.report.done')}
        </p>
      )}

      {report.warnings.length > 0 && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-700 dark:bg-amber-900/30 dark:text-amber-200">
          <p className="font-semibold">{t('bulkImport.report.fileWarnings')}</p>
          <ul className="list-disc pl-5">
            {report.warnings.map((warning, index) => (
              <li key={index}>{warning}</li>
            ))}
          </ul>
        </div>
      )}

      <label className="flex items-center gap-2 text-sm text-foreground">
        <input
          type="checkbox"
          checked={onlyIssues}
          onChange={(event) => setOnlyIssues(event.target.checked)}
        />
        {t('bulkImport.report.onlyIssues')}
      </label>

      <div className="max-h-80 overflow-auto rounded-lg border border-border">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 bg-muted text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-3 py-2">{t('bulkImport.report.row')}</th>
              <th className="px-3 py-2">
                {t('bulkImport.report.identifier')}
              </th>
              <th className="px-3 py-2">{t('bulkImport.report.status')}</th>
              <th className="px-3 py-2">{t('bulkImport.report.details')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="px-3 py-4 text-center text-muted-foreground"
                >
                  {t('bulkImport.report.noRows')}
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr
                  key={row.row}
                  className="border-t border-border align-top"
                  data-testid={`bulk-import-row-${row.row}`}
                >
                  <td className="px-3 py-2 font-medium">{row.row}</td>
                  <td className="px-3 py-2 break-all">
                    {row.identifier ?? '—'}
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={clsx(
                        'inline-flex rounded-full px-2 py-0.5 text-xs font-semibold',
                        STATUS_CLASSES[row.status]
                      )}
                    >
                      {t(`bulkImport.report.statuses.${row.status}`, {
                        defaultValue: row.status
                      })}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    {row.errors.length > 0 && (
                      <ul className="list-disc pl-4 text-red-700 dark:text-red-300">
                        {row.errors.map((message, index) => (
                          <li key={`e-${index}`}>{message}</li>
                        ))}
                      </ul>
                    )}
                    {row.warnings.length > 0 && (
                      <ul className="list-disc pl-4 text-amber-700 dark:text-amber-300">
                        {row.warnings.map((message, index) => (
                          <li key={`w-${index}`}>{message}</li>
                        ))}
                      </ul>
                    )}
                    {typeof row.documentsAttached === 'number' &&
                      row.documentsAttached > 0 && (
                        <p className="text-xs text-muted-foreground">
                          {t('bulkImport.report.documentsAttached', {
                            number: row.documentsAttached
                          })}
                        </p>
                      )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};

export default BulkImportReportView;

import { useRef, useState } from 'react';

import { downloadBulkImportTemplate, useRunBulkImport } from '@api/bulkImport';
import {
  BULK_IMPORT_MAX_DOCUMENTS,
  BULK_IMPORT_MAX_ROWS,
  type BulkImportEntity,
  type BulkImportReport
} from '@api/types/bulkImport.dto';
import {
  canCommitBulkImport,
  supportsBulkImportInvites,
  validateBulkImportFiles
} from '@api/utils/bulkImport';
import { handleAxiosError, showToast } from '@helper/index';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import { useTranslation } from 'react-i18next';

import BulkImportReportView from './BulkImportReportView';

export interface BulkImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  entity: BulkImportEntity;
}

/**
 * Bulk CSV import: download template → pick CSV (+ documents) → validate
 * (`dryRun=true`) → review the per-row report → import. Mount it only while
 * open (see BulkImportButton) so every opening starts from a clean state.
 */
const BulkImportModal = ({ isOpen, onClose, entity }: BulkImportModalProps) => {
  const { t } = useTranslation('common');
  const [file, setFile] = useState<File | null>(null);
  const [documents, setDocuments] = useState<File[]>([]);
  const [sendInvites, setSendInvites] = useState(false);
  const [report, setReport] = useState<BulkImportReport | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [downloading, setDownloading] = useState<'blank' | 'example' | null>(
    null
  );
  const csvInputRef = useRef<HTMLInputElement>(null);
  const docsInputRef = useRef<HTMLInputElement>(null);

  const { mutateAsync: runImport, isPending } = useRunBulkImport((percent) =>
    setProgress(percent)
  );

  const entityLabel = t(`bulkImport.entities.${entity}`);
  const showInvites = supportsBulkImportInvites(entity);

  const handleDownload = async (example: boolean) => {
    setDownloading(example ? 'example' : 'blank');
    try {
      await downloadBulkImportTemplate(entity, example);
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setDownloading(null);
    }
  };

  const handleRun = async (dryRun: boolean) => {
    const problem = validateBulkImportFiles(file, documents);
    if (problem || !file) {
      showToast(
        t(`bulkImport.errors.${problem ?? 'csvRequired'}`, {
          number: BULK_IMPORT_MAX_DOCUMENTS
        }),
        'ERROR'
      );
      return;
    }
    setProgress(0);
    try {
      const response = await runImport({
        entity,
        file,
        documents,
        dryRun,
        sendInvites: showInvites && sendInvites
      });
      setReport(response?.data ?? null);
    } catch {
      /* toast handled by the mutation wrapper */
    } finally {
      setProgress(null);
    }
  };

  const resetFiles = () => {
    setFile(null);
    setDocuments([]);
    setReport(null);
    if (csvInputRef.current) csvInputRef.current.value = '';
    if (docsInputRef.current) docsInputRef.current.value = '';
  };

  const committed = report !== null && !report.dryRun;

  const footer = (
    <div className="flex w-full flex-wrap items-center justify-end gap-3">
      <Button
        variant="outline"
        title={committed ? t('buttons.close') : t('buttons.cancel')}
        onClick={onClose}
        isDisabled={isPending}
        className="rounded-xl"
      />
      {committed ? (
        <Button
          variant="filled"
          title={t('bulkImport.importAnother')}
          onClick={resetFiles}
          className="rounded-xl"
        />
      ) : (
        <>
          <Button
            variant="outline"
            title={t('bulkImport.validate')}
            onClick={() => void handleRun(true)}
            isLoading={isPending}
            isDisabled={!file}
            className="rounded-xl"
          />
          <Button
            variant="filled"
            title={t('bulkImport.import')}
            onClick={() => void handleRun(false)}
            isLoading={isPending}
            isDisabled={!canCommitBulkImport(report)}
            tooltip={
              canCommitBulkImport(report)
                ? undefined
                : t('bulkImport.validateFirst')
            }
            className="rounded-xl"
          />
        </>
      )}
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={isPending ? () => undefined : onClose}
      title={t('bulkImport.title', { entity: entityLabel })}
      width="lg"
      footer={footer}
    >
      <div className="flex flex-col gap-5">
        <section className="flex flex-col gap-2">
          <h4 className="text-sm font-semibold text-foreground">
            {t('bulkImport.step1')}
          </h4>
          <p className="text-sm text-muted-foreground">
            {t('bulkImport.templateHint', { number: BULK_IMPORT_MAX_ROWS })}
          </p>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              title={t('bulkImport.downloadTemplate')}
              icon={<Icon name="download" className="h-4 w-4" />}
              isIconFirst
              isLoading={downloading === 'blank'}
              onClick={() => void handleDownload(false)}
              className="rounded-xl"
            />
            <Button
              variant="outline"
              title={t('bulkImport.downloadExample')}
              icon={<Icon name="download" className="h-4 w-4" />}
              isIconFirst
              isLoading={downloading === 'example'}
              onClick={() => void handleDownload(true)}
              className="rounded-xl"
            />
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <h4 className="text-sm font-semibold text-foreground">
            {t('bulkImport.step2')}
          </h4>
          <label className="flex flex-col gap-1 text-sm text-foreground">
            <span>{t('bulkImport.csvFile')}</span>
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              aria-label={t('bulkImport.csvFile')}
              disabled={isPending}
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
                setReport(null);
              }}
              className="text-sm"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm text-foreground">
            <span>{t('bulkImport.documents')}</span>
            <input
              ref={docsInputRef}
              type="file"
              multiple
              aria-label={t('bulkImport.documents')}
              disabled={isPending}
              onChange={(event) => {
                setDocuments(Array.from(event.target.files ?? []));
                setReport(null);
              }}
              className="text-sm"
            />
            <span className="text-xs text-muted-foreground">
              {t('bulkImport.documentsHint', {
                number: BULK_IMPORT_MAX_DOCUMENTS
              })}
            </span>
          </label>
          {showInvites && (
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={sendInvites}
                disabled={isPending}
                onChange={(event) => setSendInvites(event.target.checked)}
              />
              {t('bulkImport.sendInvites')}
            </label>
          )}
        </section>

        <section className="flex flex-col gap-2">
          <h4 className="text-sm font-semibold text-foreground">
            {t('bulkImport.step3')}
          </h4>
          <p className="text-sm text-muted-foreground">
            {t('bulkImport.step3Hint')}
          </p>
          {progress !== null && (
            <div className="flex flex-col gap-1" role="status">
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-primary transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <span className="text-xs text-muted-foreground">
                {progress < 100
                  ? t('bulkImport.uploading', { number: progress })
                  : t('bulkImport.processing')}
              </span>
            </div>
          )}
        </section>

        {report && <BulkImportReportView report={report} />}
      </div>
    </Modal>
  );
};

export default BulkImportModal;

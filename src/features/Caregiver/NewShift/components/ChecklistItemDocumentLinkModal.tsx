import { useEffect, useRef, useState } from 'react';

import {
  fetchPatientCarePlanDocumentBlob,
  fetchPatientRiskPlanBlob
} from '@api/patient';
import { filesRepository } from '@api/repositories/files';
import { useDspClientCarePlanSubmissions } from '@features/admin/FormBuilder/api/submission-hooks';
import FormRenderer from '@features/admin/FormBuilder/PreviewPage/components/FormRenderer';
import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import { PdfHighlightViewer } from '@lib/Common/PdfHighlightViewer';
import { useTranslation } from 'react-i18next';

import type { CarePlanDocumentLink } from '@api/types/carePlanDocumentLink.dto';
import type { FormSubmissionDTO } from '@features/admin/FormBuilder/api/types';

type Props = {
  isOpen: boolean;
  onClose: () => void;
  clientId: string;
  itemLabel: string;
  documentLink: CarePlanDocumentLink;
};

function isPdfDocumentLink(link: CarePlanDocumentLink): boolean {
  return Boolean(link.fileId && link.anchor);
}

export function ChecklistItemDocumentLinkModal({
  isOpen,
  onClose,
  clientId,
  itemLabel,
  documentLink
}: Props) {
  const { t } = useTranslation(['dsp', 'common']);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const pdfObjectUrlRef = useRef<string | null>(null);

  const isPdfLink = isPdfDocumentLink(documentLink);
  const isLegacyFormLink =
    documentLink.type === 'CARE_PLAN' && !documentLink.fileId;

  const { data: carePlansResponse } = useDspClientCarePlanSubmissions(
    clientId,
    isOpen && isLegacyFormLink
  );
  const carePlanSubmissions: FormSubmissionDTO[] = Array.isArray(
    carePlansResponse
  )
    ? carePlansResponse
    : ((carePlansResponse as { data?: FormSubmissionDTO[] } | undefined)
        ?.data ?? []);
  const linkedSubmission = carePlanSubmissions.find(
    (row) => row.id === documentLink.formSubmissionId
  );

  useEffect(() => {
    if (!isOpen) {
      if (pdfObjectUrlRef.current) {
        URL.revokeObjectURL(pdfObjectUrlRef.current);
        pdfObjectUrlRef.current = null;
      }
      setPdfPreviewUrl(null);
      setLoadError(false);
      return;
    }

    if (!isPdfLink || !documentLink.fileId) return;

    let cancelled = false;
    setLoading(true);
    setLoadError(false);

    const loadPdf = async () => {
      try {
        let blob: Blob;
        try {
          const result =
            documentLink.type === 'CARE_PLAN'
              ? await fetchPatientCarePlanDocumentBlob(
                  clientId,
                  documentLink.fileId!
                )
              : await fetchPatientRiskPlanBlob(clientId, documentLink.fileId!);
          blob = result.blob;
        } catch {
          const fallback = await filesRepository.downloadToBlob(
            documentLink.fileId!
          );
          blob = fallback.blob;
        }
        if (cancelled) return;
        const typed =
          blob.type !== 'application/pdf'
            ? new Blob([blob], { type: 'application/pdf' })
            : blob;
        const url = URL.createObjectURL(typed);
        if (pdfObjectUrlRef.current) {
          URL.revokeObjectURL(pdfObjectUrlRef.current);
        }
        pdfObjectUrlRef.current = url;
        setPdfPreviewUrl(url);
        setLoading(false);
      } catch {
        if (!cancelled) {
          setLoadError(true);
          setLoading(false);
        }
      }
    };

    void loadPdf();

    return () => {
      cancelled = true;
    };
  }, [isOpen, clientId, documentLink, isPdfLink]);

  const title =
    documentLink.type === 'RISK_PLAN'
      ? t('newShift.carePlan.linkedRiskPlanSection', {
          defaultValue: 'Risk Plan Section'
        })
      : t('newShift.carePlan.linkedCarePlanSection', {
          defaultValue: 'Care Supports Section'
        });

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      width="lg"
      parentClassName="z-[80]"
      footer={
        <div className="flex w-full justify-end">
          <Button
            type="button"
            variant="filled"
            title={t('common:close', { defaultValue: 'Close' })}
            onClick={onClose}
          />
        </div>
      }
    >
      <div className="space-y-3">
        <div className="rounded-lg border border-border bg-muted/40 px-4 py-3">
          <p className="text-base font-bold leading-snug text-foreground">
            {t('newShift.carePlan.linkedItemContext', {
              defaultValue: 'Reference for checklist item:'
            })}{' '}
            <span className="text-lg font-extrabold text-primary">
              {itemLabel}
            </span>
          </p>
          {documentLink.documentTitle ? (
            <p className="mt-1.5 text-sm font-semibold text-muted-foreground">
              {documentLink.documentTitle}
            </p>
          ) : null}
        </div>
        {documentLink.adminNotes ? (
          <div className="rounded-lg border border-border bg-muted/40 px-4 py-3">
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              {t('newShift.carePlan.linkedSectionNotes', {
                defaultValue: 'Notes for caregivers'
              })}
            </p>
            <p className="mt-1.5 text-base font-bold leading-snug text-foreground">
              {documentLink.adminNotes}
            </p>
          </div>
        ) : null}

        {isPdfLink ? (
          <>
            {loading ? (
              <p className="text-sm text-muted-foreground py-8 text-center">
                {t('newShift.riskPlan.loadingPreview', {
                  defaultValue: 'Loading document…'
                })}
              </p>
            ) : null}
            {loadError ? (
              <p className="text-sm text-destructive py-8 text-center">
                {t('newShift.riskPlan.previewLoadFailed')}
              </p>
            ) : null}
            {!loading && !loadError ? (
              <PdfHighlightViewer
                pdfUrl={pdfPreviewUrl}
                anchor={documentLink.anchor ?? null}
                mode="view"
              />
            ) : null}
          </>
        ) : null}

        {isLegacyFormLink && linkedSubmission?.templateVersion?.schema ? (
          <div className="max-h-[min(75vh,820px)] overflow-y-auto rounded-lg border border-border bg-muted/20 p-3">
            <FormRenderer
              schema={linkedSubmission.templateVersion.schema}
              mode="preview"
              initialValues={linkedSubmission.data}
              highlightFieldId={documentLink.formFieldId ?? null}
            />
          </div>
        ) : null}

        {isLegacyFormLink && !linkedSubmission ? (
          <p className="text-sm text-muted-foreground py-6 text-center">
            {t('newShift.carePlan.linkedSectionUnavailable', {
              defaultValue: 'Care supports section is unavailable.'
            })}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

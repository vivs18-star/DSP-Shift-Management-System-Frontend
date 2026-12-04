import { useEffect, useMemo, useRef, useState } from 'react';

import { filesRepository } from '@api/repositories/files';
import { ViewChecklistDocumentLinkModal } from '@features/admin/Clients/components/ViewChecklistDocumentLinkModal';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import { PdfHighlightViewer } from '@lib/Common/PdfHighlightViewer';

import type {
  CarePlanDocumentAnchor,
  CarePlanDocumentLinkType
} from '@api/types/carePlanDocumentLink.dto';
import type { FileListRowDTO } from '@api/types/file.dto';
import type { CarePlanItemFormRow } from '@features/admin/Clients/components/CarePlanFrequencyEditor';

type WizardStep = 'select-item' | 'select-document' | 'configure';
type DocumentCategory = 'RISK_PLAN' | 'CARE_PLAN';
type ActiveCarePlanKind = 'document' | 'form' | 'none';

type ViewLinkedDocument = {
  itemLabel: string;
  documentLink: NonNullable<CarePlanItemFormRow['documentLink']>;
};

type LinkablePdf = FileListRowDTO & {
  linkType: DocumentCategory;
  categoryLabel: string;
};

type Props = {
  isOpen: boolean;
  onClose: () => void;
  clientId: string | null;
  carePlanItems: CarePlanItemFormRow[];
  riskPlanFiles: FileListRowDTO[];
  fileCategoryNameById?: Map<string, string>;
  /** Which care supports source is currently active for this client. */
  activeCarePlanKind?: ActiveCarePlanKind;
  /** File id of the active care supports PDF when kind is `document`. */
  activeCarePlanDocumentId?: string | null;
  onSaveItemLink: (
    itemId: string,
    link: CarePlanItemFormRow['documentLink']
  ) => void | Promise<void>;
};

function resolveCategoryName(
  file: FileListRowDTO,
  categoryNameById: Map<string, string>
): string {
  return (
    (file.clientFileTypeId
      ? categoryNameById.get(file.clientFileTypeId)
      : null) ??
    file.documentType ??
    ''
  );
}

function isPdfFile(file: FileListRowDTO): boolean {
  const mime = (file.mimeType ?? '').toLowerCase();
  if (mime.includes('pdf')) return true;
  return (file.originalFilename ?? '').toLowerCase().endsWith('.pdf');
}

function linkSummary(item: CarePlanItemFormRow): string {
  if (!item.documentLink) return 'Not linked';
  const link = item.documentLink;
  if (link.type === 'CARE_PLAN' && link.fileId) {
    return `Linked to ${link.documentTitle ?? 'care supports PDF'}`;
  }
  if (link.type === 'CARE_PLAN') {
    return 'Linked to care supports form (legacy)';
  }
  return `Linked to ${link.documentTitle ?? 'risk plan PDF'}`;
}

function isPdfDocumentLink(
  link: CarePlanItemFormRow['documentLink']
): link is NonNullable<CarePlanItemFormRow['documentLink']> & {
  fileId: string;
} {
  return Boolean(
    link?.fileId && (link.type === 'RISK_PLAN' || link.type === 'CARE_PLAN')
  );
}

export function LinkChecklistItemsModal({
  isOpen,
  onClose,
  clientId,
  carePlanItems,
  riskPlanFiles,
  fileCategoryNameById,
  activeCarePlanKind = 'none',
  activeCarePlanDocumentId = null,
  onSaveItemLink
}: Props) {
  const [step, setStep] = useState<WizardStep>('select-item');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] =
    useState<DocumentCategory>('RISK_PLAN');
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);
  const [draftAnchor, setDraftAnchor] = useState<CarePlanDocumentAnchor | null>(
    null
  );
  const [adminNotes, setAdminNotes] = useState('');
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfLoadError, setPdfLoadError] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [viewLinkedDocument, setViewLinkedDocument] =
    useState<ViewLinkedDocument | null>(null);
  const pdfObjectUrlRef = useRef<string | null>(null);

  const categoryNameById = fileCategoryNameById ?? new Map<string, string>();

  const linkablePdfs = useMemo((): LinkablePdf[] => {
    const rows: LinkablePdf[] = [];
    for (const file of riskPlanFiles) {
      if (!isPdfFile(file)) continue;
      const categoryName = resolveCategoryName(file, categoryNameById)
        .trim()
        .toLowerCase();
      if (categoryName === 'risk plan') {
        rows.push({
          ...file,
          linkType: 'RISK_PLAN',
          categoryLabel: 'Risk Plan'
        });
      } else if (categoryName === 'care plan') {
        rows.push({
          ...file,
          linkType: 'CARE_PLAN',
          categoryLabel: 'Care Supports'
        });
      }
    }
    return rows;
  }, [riskPlanFiles, categoryNameById]);

  const riskPlanPdfs = useMemo(
    () => linkablePdfs.filter((file) => file.linkType === 'RISK_PLAN'),
    [linkablePdfs]
  );

  const activeCarePlanPdf = useMemo(() => {
    if (activeCarePlanKind !== 'document' || !activeCarePlanDocumentId) {
      return null;
    }
    return (
      linkablePdfs.find(
        (file) =>
          file.linkType === 'CARE_PLAN' && file.id === activeCarePlanDocumentId
      ) ?? null
    );
  }, [linkablePdfs, activeCarePlanKind, activeCarePlanDocumentId]);

  const filteredByCategory = useMemo(() => {
    if (selectedCategory === 'RISK_PLAN') return riskPlanPdfs;
    return activeCarePlanPdf ? [activeCarePlanPdf] : [];
  }, [selectedCategory, riskPlanPdfs, activeCarePlanPdf]);

  const selectedItem = carePlanItems.find((item) => item.id === selectedItemId);
  const selectedFile = linkablePdfs.find((file) => file.id === selectedFileId);
  const hasRiskPlanPdfs = riskPlanPdfs.length > 0;
  const canLinkCarePlanPdf = Boolean(activeCarePlanPdf);
  const carePlanIsFormOnly = activeCarePlanKind === 'form';
  const carePlanHasNoActiveSource = activeCarePlanKind === 'none';

  useEffect(() => {
    if (!isOpen) {
      setStep('select-item');
      setSelectedItemId(null);
      setSelectedCategory('RISK_PLAN');
      setSelectedFileId(null);
      setDraftAnchor(null);
      setAdminNotes('');
      setIsRemoving(false);
      setViewLinkedDocument(null);
      setPdfLoadError(false);
      if (pdfObjectUrlRef.current) {
        URL.revokeObjectURL(pdfObjectUrlRef.current);
        pdfObjectUrlRef.current = null;
      }
      setPdfPreviewUrl(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !selectedFileId) {
      if (pdfObjectUrlRef.current) {
        URL.revokeObjectURL(pdfObjectUrlRef.current);
        pdfObjectUrlRef.current = null;
      }
      setPdfPreviewUrl(null);
      setPdfLoadError(false);
      setPdfLoading(false);
      return;
    }

    let cancelled = false;
    setPdfLoading(true);
    setPdfLoadError(false);
    void filesRepository
      .downloadToBlob(selectedFileId)
      .then(({ blob }) => {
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
        setPdfLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setPdfLoadError(true);
        setPdfLoading(false);
        setPdfPreviewUrl(null);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, selectedFileId]);

  const startLinkForItem = (item: CarePlanItemFormRow) => {
    setSelectedItemId(item.id);
    const link = item.documentLink;
    if (isPdfDocumentLink(link)) {
      const matched = linkablePdfs.find((file) => file.id === link.fileId);
      const nextCategory = matched?.linkType ?? link.type;
      setSelectedCategory(nextCategory);
      if (
        nextCategory === 'CARE_PLAN' &&
        activeCarePlanPdf &&
        link.fileId === activeCarePlanPdf.id
      ) {
        setSelectedFileId(link.fileId);
        setDraftAnchor(link.anchor ?? null);
        setAdminNotes(link.adminNotes ?? '');
      } else if (nextCategory === 'CARE_PLAN' && activeCarePlanPdf) {
        setSelectedFileId(activeCarePlanPdf.id);
        setDraftAnchor(null);
        setAdminNotes(link.adminNotes ?? '');
      } else if (nextCategory === 'RISK_PLAN') {
        setSelectedFileId(matched ? link.fileId : null);
        setDraftAnchor(matched ? (link.anchor ?? null) : null);
        setAdminNotes(link.adminNotes ?? '');
      } else {
        setSelectedFileId(null);
        setDraftAnchor(null);
        setAdminNotes(link.adminNotes ?? '');
      }
    } else {
      const defaultCategory =
        canLinkCarePlanPdf && !hasRiskPlanPdfs ? 'CARE_PLAN' : 'RISK_PLAN';
      setSelectedCategory(defaultCategory);
      setSelectedFileId(
        defaultCategory === 'CARE_PLAN' && activeCarePlanPdf
          ? activeCarePlanPdf.id
          : null
      );
      setDraftAnchor(null);
      setAdminNotes('');
    }
    setStep('select-document');
  };

  const handleSave = async () => {
    if (!selectedItemId || !selectedFileId || !draftAnchor || !selectedFile) {
      return;
    }
    if (
      !draftAnchor.rect ||
      draftAnchor.rect.width <= 0 ||
      draftAnchor.rect.height <= 0
    ) {
      return;
    }
    const linkType: CarePlanDocumentLinkType = selectedFile.linkType;
    await onSaveItemLink(selectedItemId, {
      type: linkType,
      fileId: selectedFileId,
      anchor: draftAnchor,
      adminNotes: adminNotes.trim() || undefined,
      documentTitle:
        selectedFile.originalFilename ??
        (linkType === 'CARE_PLAN' ? 'Care Supports' : 'Risk Plan')
    });
    onClose();
  };

  const handleRemoveLink = async (itemId?: string) => {
    const targetId = itemId ?? selectedItemId;
    if (!targetId) return;
    setIsRemoving(true);
    try {
      await onSaveItemLink(targetId, null);
      // Stay in the modal; return to the item list so the user can keep linking.
      setStep('select-item');
      setSelectedItemId(null);
      setSelectedFileId(null);
      setDraftAnchor(null);
      setAdminNotes('');
      if (pdfObjectUrlRef.current) {
        URL.revokeObjectURL(pdfObjectUrlRef.current);
        pdfObjectUrlRef.current = null;
      }
      setPdfPreviewUrl(null);
    } finally {
      setIsRemoving(false);
    }
  };

  const canSave = Boolean(
    selectedFileId &&
    selectedFile &&
    draftAnchor?.rect &&
    draftAnchor.rect.width > 0 &&
    draftAnchor.rect.height > 0
  );

  const title =
    step === 'select-item'
      ? 'Link Checklist Items'
      : step === 'select-document'
        ? 'Select Document'
        : 'Highlight Section';

  const carePlanFilePickerMessage = (() => {
    if (carePlanIsFormOnly) {
      return 'Active care supports is form not document.';
    }
    if (carePlanHasNoActiveSource) {
      return 'No active care supports PDF. Upload a Care Supports PDF (or the form is active instead).';
    }
    if (!activeCarePlanPdf) {
      return 'Active care supports PDF is unavailable. Upload a Care Supports PDF first.';
    }
    return null;
  })();

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={title}
        width={step === 'configure' || step === 'select-document' ? 'xl' : 'lg'}
        parentClassName="z-[110]"
        id="link-checklist-items-modal"
        onBack={
          step !== 'select-item'
            ? () => {
                if (step === 'configure') {
                  setStep('select-document');
                  return;
                }
                setStep('select-item');
              }
            : undefined
        }
        footer={
          step === 'configure' ? (
            <div className="flex w-full flex-wrap justify-end gap-2">
              {selectedItem?.documentLink ? (
                <Button
                  type="button"
                  variant="outline"
                  title="Remove link"
                  isDisabled={isRemoving || !clientId}
                  isLoading={isRemoving}
                  onClick={() => void handleRemoveLink()}
                />
              ) : null}
              <Button
                type="button"
                variant="filled"
                title="Save link"
                isDisabled={!canSave || !clientId || isRemoving}
                onClick={handleSave}
              />
            </div>
          ) : step === 'select-document' && selectedItem?.documentLink ? (
            <div className="flex w-full flex-wrap justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                title="Remove link"
                isDisabled={isRemoving || !clientId}
                isLoading={isRemoving}
                onClick={() => void handleRemoveLink()}
              />
              <Button
                type="button"
                variant="filled"
                title="Continue"
                isDisabled={!selectedFileId || isRemoving}
                onClick={() => setStep('configure')}
              />
            </div>
          ) : undefined
        }
      >
        {!clientId ? (
          <p className="text-sm text-muted-foreground">
            Save the client first, then link checklist items to a care supports
            or risk plan PDF.
          </p>
        ) : null}

        {step === 'select-item' && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Choose a checklist item to link to a highlighted section in a care
              plan or risk plan PDF.
            </p>
            {carePlanItems.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">
                No checklist items configured yet.
              </p>
            ) : (
              <ul className="divide-y divide-border rounded-lg border border-border overflow-hidden">
                {carePlanItems.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 bg-card px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="inline-flex max-w-full items-center gap-1.5 text-sm font-medium text-foreground">
                        {item.documentLink ? (
                          <Icon
                            name="link"
                            className="icon-wrapper h-3.5 w-3.5 shrink-0 text-primary"
                          />
                        ) : null}
                        <span className="truncate">{item.label}</span>
                      </p>
                      <p
                        className={
                          item.documentLink
                            ? 'text-xs text-primary mt-0.5'
                            : 'text-xs text-muted-foreground mt-0.5'
                        }
                      >
                        {linkSummary(item)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      {item.documentLink &&
                      isPdfDocumentLink(item.documentLink) ? (
                        <Button
                          type="button"
                          variant="none"
                          className="p-1.5! min-w-0"
                          isDisabled={!clientId || isRemoving}
                          onClick={() =>
                            setViewLinkedDocument({
                              itemLabel: item.label,
                              documentLink: item.documentLink!
                            })
                          }
                          icon={
                            <Icon
                              name="eye"
                              className="icon-wrapper h-4 w-4 text-primary"
                            />
                          }
                          aria-label={`View linked document for ${item.label}`}
                          tooltip="View linked section"
                        />
                      ) : null}
                      {item.documentLink ? (
                        <Button
                          type="button"
                          variant="none"
                          className="p-1.5! min-w-0"
                          isDisabled={!clientId || isRemoving}
                          onClick={() => void handleRemoveLink(item.id)}
                          icon={
                            <Icon
                              name="delete"
                              className="icon-wrapper h-4 w-4 text-red"
                            />
                          }
                          aria-label={`Remove link for ${item.label}`}
                          tooltip="Remove link"
                        />
                      ) : null}
                      <Button
                        type="button"
                        variant="none"
                        className="p-1.5! min-w-0"
                        onClick={() => startLinkForItem(item)}
                        isDisabled={!clientId || isRemoving}
                        icon={
                          <Icon
                            name={item.documentLink ? 'edit' : 'link'}
                            className="icon-wrapper h-4 w-4 text-primary"
                          />
                        }
                        aria-label={
                          item.documentLink
                            ? `Edit link for ${item.label}`
                            : `Link ${item.label}`
                        }
                        tooltip={item.documentLink ? 'Edit link' : 'Link'}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {step === 'select-document' && selectedItem && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Linking:{' '}
              <span className="font-medium text-foreground">
                {selectedItem.label}
              </span>
            </p>
            {selectedItem.documentLink?.type === 'CARE_PLAN' &&
            !selectedItem.documentLink.fileId ? (
              <p className="text-sm text-amber-800 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
                This item has an older care-plan form link. Select a care
                supports or risk plan PDF below to replace it.
              </p>
            ) : null}

            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">
                Document type
              </label>
              <select
                className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm"
                value={selectedCategory}
                onChange={(event) => {
                  const next = event.target.value as DocumentCategory;
                  setSelectedCategory(next);
                  setDraftAnchor(null);
                  if (next === 'CARE_PLAN' && activeCarePlanPdf) {
                    setSelectedFileId(activeCarePlanPdf.id);
                  } else {
                    setSelectedFileId(null);
                  }
                }}
              >
                <option value="RISK_PLAN" disabled={!hasRiskPlanPdfs}>
                  Risk Plan PDF
                  {!hasRiskPlanPdfs ? ' (none uploaded)' : ''}
                </option>
                <option value="CARE_PLAN">Care Supports PDF</option>
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">
                {selectedCategory === 'CARE_PLAN'
                  ? 'Care supports PDF'
                  : 'Risk plan PDF'}
              </label>
              {selectedCategory === 'CARE_PLAN' && carePlanFilePickerMessage ? (
                <p className="text-sm text-amber-900 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
                  {carePlanFilePickerMessage}
                </p>
              ) : filteredByCategory.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No risk plan PDFs uploaded for this client. Upload one under
                  Files first.
                </p>
              ) : selectedCategory === 'CARE_PLAN' && activeCarePlanPdf ? (
                <div className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground">
                  {activeCarePlanPdf.originalFilename}
                  <p className="mt-1 text-xs text-muted-foreground">
                    Active care supports document
                  </p>
                </div>
              ) : (
                <select
                  className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm"
                  value={selectedFileId ?? ''}
                  onChange={(event) =>
                    setSelectedFileId(event.target.value || null)
                  }
                >
                  <option value="">Select a file…</option>
                  {filteredByCategory.map((file) => (
                    <option key={file.id} value={file.id}>
                      {file.originalFilename}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {selectedFileId ? (
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">
                  Document preview
                </p>
                {pdfLoading ? (
                  <p className="text-sm text-muted-foreground py-6 text-center">
                    Loading PDF…
                  </p>
                ) : pdfLoadError ? (
                  <p className="text-sm text-destructive py-4 text-center">
                    Failed to load document preview.
                  </p>
                ) : (
                  <PdfHighlightViewer
                    pdfUrl={pdfPreviewUrl}
                    anchor={null}
                    mode="view"
                  />
                )}
              </div>
            ) : null}

            {!(step === 'select-document' && selectedItem?.documentLink) ? (
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="filled"
                  title="Continue"
                  isDisabled={!selectedFileId || isRemoving}
                  onClick={() => setStep('configure')}
                />
              </div>
            ) : null}
          </div>
        )}

        {step === 'configure' && selectedItem && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Highlight the section that applies to{' '}
              <span className="font-medium text-foreground">
                {selectedItem.label}
              </span>
              .
            </p>
            {pdfLoading ? (
              <p className="text-sm text-muted-foreground py-8 text-center">
                Loading PDF…
              </p>
            ) : pdfLoadError ? (
              <p className="text-sm text-destructive py-6 text-center">
                Failed to load document preview.
              </p>
            ) : (
              <PdfHighlightViewer
                pdfUrl={pdfPreviewUrl}
                anchor={draftAnchor}
                mode="edit"
                onAnchorChange={setDraftAnchor}
              />
            )}
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-muted-foreground">
                Notes for caregivers (optional)
              </span>
              <textarea
                className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm min-h-[80px]"
                value={adminNotes}
                onChange={(event) => setAdminNotes(event.target.value)}
                maxLength={500}
                placeholder="Additional context about this section…"
              />
            </label>
          </div>
        )}
      </Modal>

      <ViewChecklistDocumentLinkModal
        isOpen={Boolean(viewLinkedDocument)}
        onClose={() => setViewLinkedDocument(null)}
        itemLabel={viewLinkedDocument?.itemLabel ?? ''}
        documentLink={viewLinkedDocument?.documentLink ?? null}
      />
    </>
  );
}

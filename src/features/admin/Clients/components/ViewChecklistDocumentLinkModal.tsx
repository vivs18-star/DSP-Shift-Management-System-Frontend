import { useEffect, useRef, useState } from 'react';

import { filesRepository } from '@api/repositories/files';
import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import { PdfHighlightViewer } from '@lib/Common/PdfHighlightViewer';

import type { CarePlanDocumentLink } from '@api/types/carePlanDocumentLink.dto';

type Props = {
  isOpen: boolean;
  onClose: () => void;
  itemLabel: string;
  documentLink: CarePlanDocumentLink | null;
};

export function ViewChecklistDocumentLinkModal({
  isOpen,
  onClose,
  itemLabel,
  documentLink
}: Props) {
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isOpen || !documentLink?.fileId) {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
      setPdfUrl(null);
      setLoading(false);
      setError(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(false);

    void filesRepository
      .downloadToBlob(documentLink.fileId)
      .then(({ blob }) => {
        if (cancelled) return;
        const typed =
          blob.type !== 'application/pdf'
            ? new Blob([blob], { type: 'application/pdf' })
            : blob;
        const url = URL.createObjectURL(typed);
        if (objectUrlRef.current) {
          URL.revokeObjectURL(objectUrlRef.current);
        }
        objectUrlRef.current = url;
        setPdfUrl(url);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setError(true);
        setLoading(false);
        setPdfUrl(null);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, documentLink?.fileId]);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Linked Document Section"
      width="xl"
      parentClassName="z-[120]"
      id="view-checklist-document-link-modal"
      footer={
        <div className="flex w-full justify-end">
          <Button
            type="button"
            variant="filled"
            title="Close"
            onClick={onClose}
          />
        </div>
      }
    >
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Linked section for{' '}
          <span className="font-medium text-foreground">{itemLabel}</span>
        </p>
        {documentLink?.documentTitle ? (
          <p className="text-xs text-muted-foreground">
            {documentLink.documentTitle}
          </p>
        ) : null}
        {documentLink?.adminNotes ? (
          <div className="rounded-lg border border-border bg-muted/30 px-3 py-2 text-sm text-foreground">
            {documentLink.adminNotes}
          </div>
        ) : null}
        {loading ? (
          <p className="text-sm text-muted-foreground py-8 text-center">
            Loading PDF…
          </p>
        ) : null}
        {error ? (
          <p className="text-sm text-destructive py-6 text-center">
            Failed to load linked document.
          </p>
        ) : null}
        {!loading && !error ? (
          <PdfHighlightViewer
            pdfUrl={pdfUrl}
            anchor={documentLink?.anchor ?? null}
            mode="view"
          />
        ) : null}
      </div>
    </Modal>
  );
}

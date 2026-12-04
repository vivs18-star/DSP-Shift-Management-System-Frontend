import { useEffect, useState } from 'react';

import { filesRepository } from '@api/repositories/files';
import { useShiftEvidenceList } from '@api/shiftEvidence';
import { formatDateTime12Hour } from '@helper/dateUtils';
import Image from '@lib/Common/Image';
import { DetailSectionSkeleton, Skeleton } from '@lib/Common/Skeleton';
import { useTranslation } from 'react-i18next';

import type { ShiftEvidenceDTO } from '@api/types/shiftEvidence.dto';

type Props = {
  visitId: string;
};

type FilePreviewProps = {
  fileId: string | null;
  type: 'IMAGE' | 'VOICE';
};

const byNewestFirst = (a: ShiftEvidenceDTO, b: ShiftEvidenceDTO) =>
  new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();

function EvidenceFilePreview({ fileId, type }: FilePreviewProps) {
  const { t } = useTranslation('dsp');
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!fileId) {
      setUrl(null);
      setFailed(false);
      return;
    }

    let objectUrl: string | null = null;
    let cancelled = false;

    void (async () => {
      try {
        const { blob } = await filesRepository.downloadToBlob(fileId);
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
        setFailed(false);
      } catch {
        if (!cancelled) {
          setFailed(true);
          setUrl(null);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [fileId]);

  if (!fileId) {
    return (
      <p className="text-13px sm:text-sm text-muted-foreground">
        {t('visitDetails.documentation.noFileAttached')}
      </p>
    );
  }

  if (failed) {
    return (
      <p className="text-13px sm:text-sm text-muted-foreground">
        {t('visitDetails.documentation.unableToLoadEvidence')}
      </p>
    );
  }

  if (!url) {
    return <Skeleton className="h-24 w-full max-w-64 rounded-lg" />;
  }

  if (type === 'VOICE') {
    return (
      <audio
        controls
        src={url}
        className="w-full"
        aria-label={t('visitDetails.documentation.voiceEvidenceAria')}
      />
    );
  }

  return (
    <Image
      className="relative aspect-square max-w-64 rounded-14px overflow-hidden border border-border bg-black"
      imageClassName="object-cover"
      imgPath={url}
      alt={t('visitDetails.documentation.imageEvidenceAlt')}
    />
  );
}

export function ShiftEvidenceReadOnly({ visitId }: Props) {
  const { t } = useTranslation('dsp');
  const { data, isLoading } = useShiftEvidenceList(visitId, Boolean(visitId));
  const evidenceLabels = {
    IMAGE: t('visitDetails.documentation.evidenceImage'),
    VOICE: t('visitDetails.documentation.evidenceVoice'),
    NOTE: t('visitDetails.documentation.evidenceNote')
  } as const;
  const entries = (data ?? [])
    .filter(
      (
        entry
      ): entry is ShiftEvidenceDTO & { type: 'IMAGE' | 'VOICE' | 'NOTE' } =>
        entry.type === 'IMAGE' ||
        entry.type === 'VOICE' ||
        entry.type === 'NOTE'
    )
    .sort(byNewestFirst);

  if (isLoading) {
    return <DetailSectionSkeleton titleWidth="w-32" contentHeight="h-24" />;
  }

  return (
    <div className="flex flex-col gap-4 bg-card border border-border p-4 sm:p-5 rounded-2xl">
      <h4 className="text-13px sm:text-sm font-semibold text-foreground uppercase tracking-wider">
        {t('visitDetails.documentation.shiftEvidenceTitle')}
      </h4>

      {entries.length > 0 ? (
        <div className="flex flex-col gap-3">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="rounded-xl border border-border bg-muted/20 p-3 sm:p-4"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full border border-border bg-card px-2.5 py-0.5 text-10px font-semibold uppercase tracking-wide text-foreground">
                  {evidenceLabels[entry.type]}
                </span>
                <span className="text-xs text-muted-foreground">
                  {formatDateTime12Hour(entry.createdAt)}
                  {' — '}
                  {entry.createdByName ||
                    t('visitDetails.documentation.unknownAuthor')}
                </span>
              </div>

              {entry.type === 'NOTE' ? (
                <p className="text-13px sm:text-sm text-foreground break-words">
                  {entry.content}
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  <EvidenceFilePreview
                    fileId={entry.fileId}
                    type={entry.type}
                  />
                  {entry.transcriptText && (
                    <p className="rounded-lg border border-border bg-card px-3 py-2 text-13px sm:text-sm text-muted-foreground break-words">
                      {entry.transcriptText}
                    </p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-border bg-muted/30 px-4 py-5 text-13px sm:text-sm text-muted-foreground">
          {t('visitDetails.documentation.noShiftEvidence')}
        </p>
      )}
    </div>
  );
}

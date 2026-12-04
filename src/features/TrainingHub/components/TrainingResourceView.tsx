import { useTranslation } from 'react-i18next';

import { formatDate } from '@/helper/dateUtils';

import { TrainingBackToHub } from './TrainingVideoView';

import type {
  TrainingContentDTO,
  TrainingMediaDTO
} from '@api/types/trainingHub.dto';

type Props = {
  data: TrainingContentDTO;
  media?: TrainingMediaDTO | null;
  preview?: boolean;
};

/** Learner resource (SOP / quick resource) layout, shared with the admin preview. */
const TrainingResourceView = ({ data, media, preview }: Props) => {
  const { t } = useTranslation(['trainingHubLearner', 'trainingHub']);
  const viewUrl = media?.url || data.mediaUrl || data.externalUrl;
  const downloadUrl =
    data.allowDownload && (media?.downloadUrl || data.downloadUrl || viewUrl);
  const isPdf =
    (media?.mimeType || data.mediaMimeType || '').includes('pdf') ||
    (viewUrl || '').toLowerCase().includes('.pdf');

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 p-4 sm:p-6">
      <TrainingBackToHub preview={preview} />
      <h1 className="text-2xl font-semibold text-foreground">{data.title}</h1>
      <p className="text-sm text-muted-foreground">{data.shortDescription}</p>
      <p className="text-xs text-muted-foreground">
        {t('meta.owner')}: {data.ownerName} · {t('meta.updated')}:{' '}
        {formatDate(data.contentUpdatedAt.slice(0, 10))} · {t('meta.category')}:{' '}
        {t(`trainingHub:categories.${data.category}`)}
      </p>
      <div className="flex flex-wrap gap-2">
        {viewUrl ? (
          <a
            href={viewUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 cursor-pointer items-center rounded-lg bg-primarybtn px-4 text-sm font-semibold text-white"
          >
            {t('actions.open')}
          </a>
        ) : null}
        {downloadUrl ? (
          <a
            href={downloadUrl}
            download={media?.filename || data.mediaFilename || true}
            className="inline-flex h-10 cursor-pointer items-center rounded-lg border border-border px-4 text-sm font-semibold text-foreground"
          >
            {t('actions.download')}
          </a>
        ) : null}
      </div>
      {viewUrl && isPdf ? (
        <iframe
          title={data.title}
          src={viewUrl}
          className="min-h-[70vh] w-full rounded-xl border border-border bg-card"
        />
      ) : null}
    </div>
  );
};

export default TrainingResourceView;

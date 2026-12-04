import { useEffect, useState } from 'react';

import TrainingHubUpdatedCard from '@features/TrainingHub/components/TrainingHubUpdatedCard';
import TrainingResourceView from '@features/TrainingHub/components/TrainingResourceView';
import TrainingVideoView from '@features/TrainingHub/components/TrainingVideoView';
import Modal from '@lib/Common/Modal';
import { useTranslation } from 'react-i18next';

import { trainingPreviewCtaKey } from '../utils/trainingPreview';

import type {
  TrainingContentDTO,
  TrainingMediaDTO
} from '@api/types/trainingHub.dto';

type Props = {
  isOpen: boolean;
  /** Closes the preview; the form underneath stays mounted with its edits. */
  onBack: () => void;
  item: TrainingContentDTO;
  media: TrainingMediaDTO | null;
  isMediaLoading: boolean;
};

/**
 * Full-screen learner preview stacked over the admin form. It renders the
 * real learner components in preview mode: no navigation, no watch-progress
 * tracking and no learner API calls, so nothing is published or recorded.
 */
const TrainingPreviewOverlay = ({
  isOpen,
  onBack,
  item,
  media,
  isMediaLoading
}: Props) => {
  const { t } = useTranslation(['trainingHub', 'trainingHubLearner']);
  const [view, setView] = useState<'card' | 'page'>('card');
  const hasPage =
    item.contentType === 'VIDEO' ||
    item.contentType === 'SOP_GUIDE' ||
    item.contentType === 'QUICK_RESOURCE';

  useEffect(() => {
    if (!isOpen) setView('card');
  }, [isOpen]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onBack}
      onBack={view === 'page' ? () => setView('card') : onBack}
      backAriaLabel={
        view === 'page' ? t('preview.backToCard') : t('preview.backToForm')
      }
      hideCloseButton
      width="xl"
      parentClassName="z-[110]"
      modalBodyRGClassName="max-h-[calc(100vh-10rem)] overflow-y-auto"
      title={t('preview.title', {
        title: item.title || t('preview.untitled')
      })}
    >
      <div className="flex flex-col gap-4" data-testid="training-preview">
        <p
          role="status"
          className="rounded-lg border border-amber-300/60 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900 dark:border-amber-700/40 dark:bg-amber-950/40 dark:text-amber-200"
        >
          {t('preview.banner')}
        </p>

        {view === 'card' ? (
          <section className="flex flex-col gap-2">
            <h4 className="text-sm font-semibold text-muted-foreground">
              {t('preview.cardSection')}
            </h4>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <TrainingHubUpdatedCard
                item={item}
                ctaLabel={t(
                  `trainingHubLearner:${trainingPreviewCtaKey(item.contentType)}`
                )}
                preview
                previewMedia={media}
                onPreviewOpen={hasPage ? () => setView('page') : undefined}
              />
            </div>
            {hasPage ? (
              <p className="text-xs text-muted-foreground">
                {t('preview.openPageHint')}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                {t('preview.selfGuidedHint', {
                  path: item.launchPath || '/training/dsp?mode=full'
                })}
              </p>
            )}
          </section>
        ) : (
          <section className="flex flex-col gap-2">
            <h4 className="text-sm font-semibold text-muted-foreground">
              {t('preview.pageSection')}
            </h4>
            {isMediaLoading ? (
              <p className="text-sm text-muted-foreground">
                {t('preview.loadingMedia')}
              </p>
            ) : (
              <>
                {!media?.url ? (
                  <p className="text-sm text-muted-foreground">
                    {t('preview.noMedia')}
                  </p>
                ) : null}
                <div className="rounded-xl border border-border bg-background">
                  {item.contentType === 'VIDEO' ? (
                    <TrainingVideoView data={item} media={media} preview />
                  ) : (
                    <TrainingResourceView data={item} media={media} preview />
                  )}
                </div>
              </>
            )}
          </section>
        )}
      </div>
    </Modal>
  );
};

export default TrainingPreviewOverlay;

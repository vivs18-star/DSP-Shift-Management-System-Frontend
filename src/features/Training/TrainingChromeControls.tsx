import { useEffect, useState } from 'react';

import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/providers/ThemeProvider';

import {
  getTrainingVoiceGender,
  isTrainingNarrationUnavailable,
  setTrainingVoiceGender,
  speakTrainingNarration,
  subscribeTrainingNarrationUnavailable,
  subscribeTrainingSpeaking,
  subscribeTrainingVoiceGender,
  trainingUiTokens,
  type TrainingVoiceGender
} from './dspTrainingShared';

export const TrainingAudioSwitch = ({
  audioEnabled,
  audioUnlocked,
  onToggle,
  className,
  variant = 'round'
}: {
  audioEnabled: boolean;
  audioUnlocked: boolean;
  onToggle: () => void;
  className?: string;
  variant?: 'round' | 'square';
}) => {
  const { t } = useTranslation('dsp');

  return (
    <button
      type="button"
      aria-pressed={audioEnabled}
      aria-label={
        audioEnabled
          ? t('training.chrome.audioOnAria')
          : t('training.chrome.audioOffAria')
      }
      className={clsx(
        'group relative inline-flex h-10 w-10 cursor-pointer items-center justify-center border text-xs font-semibold shadow-sm transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        variant === 'square'
          ? clsx(
              trainingUiTokens.trainingHeaderControl,
              audioEnabled && 'border-dsp-link/40 bg-dsp-link/5 text-dsp-link'
            )
          : clsx(
              'rounded-full hover:-translate-y-0.5 hover:shadow-md',
              audioEnabled
                ? trainingUiTokens.audioOn
                : trainingUiTokens.audioOff
            ),
        className
      )}
      onClick={onToggle}
    >
      <span
        className={clsx(
          'flex items-center justify-center transition-colors',
          variant === 'square'
            ? 'h-6 w-6 text-foreground'
            : clsx(
                'h-7 w-7 rounded-full',
                audioEnabled
                  ? 'bg-dsp-cta text-on-brand'
                  : 'bg-muted text-foreground group-hover:bg-dsp-link/15 group-hover:text-dsp-link dark:group-hover:text-dsp-cta'
              )
        )}
      >
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="M4 9v6h4l5 4V5L8 9H4Z" />
          {audioEnabled ? (
            <>
              <path d="M16 9.5a4 4 0 0 1 0 5" />
              <path d="M18.5 7a7 7 0 0 1 0 10" />
            </>
          ) : (
            <path d="M18 9l-4 4m0-4 4 4" />
          )}
        </svg>
      </span>
      <span className={trainingUiTokens.audioTooltip}>
        {audioEnabled
          ? audioUnlocked
            ? t('training.chrome.audioOnTooltip')
            : t('training.chrome.audioReadyTooltip')
          : t('training.chrome.audioOffTooltip')}
        <span className={trainingUiTokens.audioTooltipArrow} />
      </span>
    </button>
  );
};

export const TrainingThemeToggle = ({
  className,
  variant = 'round'
}: {
  className?: string;
  variant?: 'round' | 'square';
}) => {
  const { isDark, toggle } = useTheme();
  const { t } = useTranslation('dsp');

  return (
    <button
      type="button"
      aria-label={
        isDark
          ? t('training.chrome.lightModeAria')
          : t('training.chrome.darkModeAria')
      }
      className={clsx(
        variant === 'square'
          ? trainingUiTokens.trainingHeaderControl
          : trainingUiTokens.themeToggle,
        className
      )}
      onClick={toggle}
    >
      <Icon name={isDark ? 'sun' : 'moon'} className="h-5 w-5" />
    </button>
  );
};

export const TrainingVoiceGenderSwitch = ({
  speakPreview = false,
  className
}: {
  speakPreview?: boolean;
  className?: string;
}) => {
  const { t } = useTranslation('dsp');
  const [gender, setGender] = useState<TrainingVoiceGender>(
    getTrainingVoiceGender
  );

  useEffect(() => subscribeTrainingVoiceGender(setGender), []);

  const selectGender = (next: TrainingVoiceGender) => {
    if (next === gender) return;
    setTrainingVoiceGender(next);
    setGender(next);
    if (speakPreview) {
      speakTrainingNarration(
        t(
          next === 'female'
            ? 'training.chrome.femaleVoicePreview'
            : 'training.chrome.maleVoicePreview'
        )
      );
    }
  };

  return (
    <div
      className={clsx(
        'inline-flex h-9 items-center rounded-[6px] border border-mediumDarkBorder bg-dsp-hub-panel p-[3px] dark:border-base200',
        className
      )}
      role="group"
      aria-label={t('training.chrome.voiceGenderAria')}
    >
      {(['female', 'male'] as const).map((option) => {
        const selected = gender === option;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={selected}
            onClick={() => selectGender(option)}
            className={clsx(
              'h-full rounded-[4px] px-2.5 text-[11px] font-semibold transition-colors',
              selected
                ? 'bg-success500 text-white'
                : 'text-grey500 hover:bg-dsp-link/10'
            )}
          >
            {option === 'female'
              ? t('training.chrome.femaleVoice')
              : t('training.chrome.maleVoice')}
          </button>
        );
      })}
    </div>
  );
};

export const TrainingVoiceGuideChip = ({
  audioEnabled,
  audioUnlocked,
  onActivate
}: {
  audioEnabled: boolean;
  audioUnlocked: boolean;
  onActivate: () => void;
}) => {
  const { t } = useTranslation('dsp');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isUnavailable, setIsUnavailable] = useState(
    isTrainingNarrationUnavailable
  );

  useEffect(() => subscribeTrainingSpeaking(setIsSpeaking), []);
  useEffect(
    () => subscribeTrainingNarrationUnavailable(setIsUnavailable),
    []
  );

  if (!audioEnabled) {
    return (
      <button
        type="button"
        onClick={onActivate}
        className="inline-flex h-9 max-w-full items-center gap-2 rounded-full border border-mediumDarkBorder bg-dsp-hub-panel px-3 text-[11px] font-semibold text-grey500 dark:border-base200"
      >
        <Icon
          name="volumeOff"
          className="icon-wrapper size-3.5 stroke-grey500"
        />
        {t('training.chrome.guideOff')}
      </button>
    );
  }

  if (!audioUnlocked) {
    return (
      <button
        type="button"
        onClick={onActivate}
        className="inline-flex h-9 max-w-full items-center gap-2 rounded-full border border-dsp-shift-yellow bg-dsp-shift-yellow px-3 text-[11px] font-semibold text-[#111827]"
      >
        <Icon
          name="volume"
          className="icon-wrapper size-3.5 stroke-[#111827]"
        />
        {t('training.chrome.guideTapToHear')}
      </button>
    );
  }

  if (isUnavailable && !isSpeaking) {
    return (
      <span
        role="status"
        title={t('training.chrome.guideUnavailableHint')}
        className="inline-flex h-9 max-w-full items-center gap-2 rounded-full border border-warning/40 bg-warning/10 px-3 text-[11px] font-semibold text-warning"
      >
        <Icon
          name="volumeOff"
          className="icon-wrapper size-3.5 stroke-warning"
        />
        {t('training.chrome.guideUnavailable')}
      </span>
    );
  }

  return (
    <span
      role="status"
      data-speaking={isSpeaking ? 'true' : 'false'}
      className={clsx(
        'inline-flex h-9 max-w-full items-center gap-2 rounded-full border px-3 text-[11px] font-semibold',
        isSpeaking
          ? 'border-dsp-cta/40 bg-dsp-cta/10 text-dsp-cta'
          : 'border-mediumDarkBorder bg-dsp-hub-panel text-grey500 dark:border-base200'
      )}
    >
      <span
        className={clsx(
          'size-1.5 rounded-full',
          isSpeaking ? 'animate-pulse bg-dsp-cta' : 'bg-success500'
        )}
      />
      {isSpeaking
        ? t('training.chrome.guideSpeaking')
        : t('training.chrome.guideOn')}
    </span>
  );
};

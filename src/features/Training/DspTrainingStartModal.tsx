import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

import {
  cancelTrainingNarration,
  getFullTrainingDescriptionText,
  getModuleItems,
  getModuleTrainingAudioText,
  getTrainingSelectionAudioText,
  hasTrainingAudioHandoff,
  isTrainingAudioUnlocked,
  isTrainingNarrationActive,
  markTrainingAudioUnlocked,
  speakTrainingNarration,
  trainingUiTokens,
  type TrainingModule
} from './dspTrainingShared';
import { TrainingVoiceGenderSwitch } from './TrainingChromeControls';

type DspTrainingStartModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onStartFull: () => void;
  onStartModule: (module: TrainingModule) => void;
  fullTrainingCompleted: boolean;
  completedModuleCount: number;
  modulesTotal: number;
};

const DspTrainingStartModal = ({
  isOpen,
  onClose,
  onStartFull,
  onStartModule,
  fullTrainingCompleted,
  completedModuleCount,
  modulesTotal
}: DspTrainingStartModalProps) => {
  const { t } = useTranslation('dsp');
  const moduleItems = useMemo(() => getModuleItems(t), [t]);
  const trainingSelectionAudioText = useMemo(
    () => getTrainingSelectionAudioText(t),
    [t]
  );
  const fullTrainingDescriptionText = useMemo(
    () => getFullTrainingDescriptionText(t),
    [t]
  );
  const [showModulePicker, setShowModulePicker] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [audioUnlocked, setAudioUnlocked] = useState(isTrainingAudioUnlocked);
  const lastAudioTextRef = useRef('');

  const resetModalSession = useCallback((keepVoice = false) => {
    if (!keepVoice) {
      cancelTrainingNarration();
    }
    lastAudioTextRef.current = '';
    setShowModulePicker(false);
    if (!keepVoice) {
      setAudioUnlocked(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) {
      resetModalSession(hasTrainingAudioHandoff());
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;

      if (showModulePicker) {
        setShowModulePicker(false);
        cancelTrainingNarration();
        return;
      }

      resetModalSession();
      onClose();
    };
    window.addEventListener('keydown', handleEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleEscape);
      if (!hasTrainingAudioHandoff()) {
        cancelTrainingNarration();
      }
    };
  }, [isOpen, onClose, resetModalSession, showModulePicker]);

  const speakIfAudioEnabled = useCallback(
    (text: string, force = false) => {
      if (!audioEnabled) return;
      if (!audioUnlocked) {
        if (!force) return;
        setAudioUnlocked(true);
      }
      if (!force && isTrainingNarrationActive()) {
        return;
      }
      if (!force && lastAudioTextRef.current === text) return;
      lastAudioTextRef.current = text;
      speakTrainingNarration(text);
    },
    [audioEnabled, audioUnlocked]
  );

  const toggleAudio = () => {
    if (audioEnabled && !audioUnlocked) {
      markTrainingAudioUnlocked();
      setAudioUnlocked(true);
      speakTrainingNarration(trainingSelectionAudioText);
      return;
    }

    const nextAudioState = !audioEnabled;
    setAudioEnabled(nextAudioState);
    if (nextAudioState) {
      markTrainingAudioUnlocked();
      setAudioUnlocked(true);
      speakTrainingNarration(trainingSelectionAudioText);
      return;
    }

    cancelTrainingNarration();
  };

  const handleClose = () => {
    resetModalSession();
    onClose();
  };

  const renderAudioSwitch = (className?: string) => (
    <button
      type="button"
      onClick={toggleAudio}
      aria-pressed={audioEnabled}
      aria-label={
        audioEnabled
          ? t('training.chrome.audioOnAria')
          : t('training.chrome.audioOffAria')
      }
      className={clsx(
        'group relative cursor-pointer size-[26px] p-[2px] inline-flex items-center justify-center rounded-[4px] border border-mediumDarkBorder hover:border-grey500 hover:bg-grey500 md:size-[40px] dark:bg-base500 dark:border-base200 dark:hover:bg-base200',
        className
      )}
    >
      <Icon
        name={audioEnabled ? 'volume' : 'volumeOff'}
        strokeWidth="1"
        className="size-full stroke-grey500 group-hover:stroke-white"
      />
      <span className="pointer-events-none absolute right-0 top-full z-50 mt-2 w-56 rounded-xl border border-border bg-grey500 px-3 py-2 text-left text-xs font-medium leading-5 text-white opacity-0 shadow-xl transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 dark:bg-base500 dark:border-base200">
        {audioEnabled
          ? audioUnlocked
            ? t('training.chrome.audioOnTooltip')
            : t('training.chrome.audioReadyTooltip')
          : t('training.chrome.audioOffTooltip')}
        <span className="absolute -top-1 right-4 h-2 w-2 rotate-45 bg-grey500 dark:bg-base500" />
      </span>
    </button>
  );

  if (!isOpen) return null;

  return createPortal(
    <div
      className={trainingUiTokens.trainingOverlayBackdrop}
      onClick={handleClose}
    >
      <div
        className={clsx(
          trainingUiTokens.trainingOverlayPanel,
          'w-[836px] max-w-full'
        )}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dsp-training-start-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modalHeaderRG px-[10px] md:px-[20px]">
          <div className="modalHeaderInnerRG flex items-center justify-between gap-[10px] py-[10px] md:gap-[20px] md:py-[20px]">
            <div className="inline-flex items-center gap-[8px]">
              <Icon
                name="graduationcap"
                strokeWidth="2"
                className="size-[30px] stroke-success600 md:size-[40px]"
              />
              <span className="inline-block text-[16px] font-semibold text-success600 md:text-[20px]">
                {t('training.title')}
              </span>
            </div>
            <div className="inline-flex items-center gap-[8px]">
              <TrainingVoiceGenderSwitch
                speakPreview={audioEnabled && audioUnlocked}
              />
              {renderAudioSwitch('shrink-0')}
              <button
                type="button"
                aria-label={t('training.startModal.closeAria')}
                onClick={handleClose}
                className="group inline-flex size-[26px] cursor-pointer items-center justify-center rounded-[4px] border border-mediumDarkBorder p-[1px] hover:border-grey500 hover:bg-grey500 md:size-[40px] dark:bg-base500 dark:border-base200 dark:hover:bg-base200"
              >
                <Icon
                  name="x"
                  strokeWidth="1"
                  className="size-full stroke-grey500 group-hover:stroke-white"
                />
              </button>
            </div>
          </div>
        </div>

        <div className="modalBodyRG max-h-[calc(100vh_-_140px)] overflow-y-auto px-[10px] pb-[10px] md:max-h-[calc(100vh_-_200px)] md:px-[20px] md:pb-[20px]">
          {showModulePicker ? (
            <div>
              <div className="mb-[15px] w-full md:mb-[20px]">
                <h3 className="relative text-[18px] font-semibold text-grey500 md:text-[20px]">
                  {t('training.startModal.chooseModule')}
                </h3>
                <p className="text-[12px] text-grey500 md:text-[14px]">
                  {t('training.startModal.trainByModuleDesc')}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-[12px] md:grid-cols-3">
                {moduleItems.map((item) => {
                  const isCompleted = fullTrainingCompleted;

                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        markTrainingAudioUnlocked();
                        speakIfAudioEnabled(
                          `${t('training.startModal.moduleSelectedAudio', {
                            module: item.label
                          })} ${getModuleTrainingAudioText(t, item.key)}`,
                          true
                        );
                        onStartModule(item.key);
                      }}
                      onFocus={() =>
                        speakIfAudioEnabled(
                          getModuleTrainingAudioText(t, item.key),
                          false
                        )
                      }
                      onPointerEnter={() =>
                        speakIfAudioEnabled(
                          getModuleTrainingAudioText(t, item.key),
                          false
                        )
                      }
                      className={clsx(
                        'cursor-pointer rounded-[8px] border border-mediumDarkBorder p-[12px] dark:border-transparent dark:bg-base500'
                        // isCompleted ? '' : trainingUiTokens.moduleCard
                      )}
                    >
                      <div className="mb-4 flex items-start justify-between">
                        <Icon
                          name={item.icon}
                          strokeWidth="1"
                          className={clsx(
                            isCompleted
                              ? 'size-[40px] rounded-full border border-transparent bg-peach-50 p-[6px] stroke-success500'
                              : 'size-[40px] rounded-full border border-mediumDarkBorder p-[6px] stroke-success500'
                          )}
                        />
                        {isCompleted ? (
                          <Icon
                            name="circlecheckmark"
                            strokeWidth="1"
                            className="size-[18px] stroke-success500"
                          />
                        ) : (
                          <span className="inline-block size-[18px] rounded-full border-[2px] border-mediumDarkBorder" />
                        )}
                      </div>
                      <div className="mb-6">
                        <h4 className="mb-1 text-left text-[16px] font-semibold text-grey500">
                          {item.label}
                        </h4>
                        <p className="text-left text-[12px] text-grey500">
                          {getModuleTrainingAudioText(t, item.key)}
                        </p>
                      </div>
                      <div className="flex justify-start">
                        <div
                          className={clsx(
                            'inline-flex items-center justify-center rounded-[4px] px-[8px] py-[5px]',
                            isCompleted
                              ? 'bg-peach-50 text-success700 dark:bg-dsp-hub-accent-surface'
                              : 'bg-grey100 text-grey500 dark:bg-base200'
                          )}
                        >
                          <span className="inline-block text-[12px] font-semibold leading-[12px]">
                            {isCompleted
                              ? t('training.actions.retrainThisFlow')
                              : t('training.startModal.startModuleTraining', {
                                  module: item.label
                                })}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div>
              <div className="mb-[10px] md:mb-[20px]">
                <h2
                  id="dsp-training-start-title"
                  className="mb-2 text-[20px] font-semibold leading-[22px] text-grey500"
                >
                  {t('training.startModal.choosePracticeTitle')}
                </h2>
                <p className="w-[448px] max-w-full text-[12px] text-grey500">
                  {t('training.startModal.choosePracticeDesc')}
                </p>
              </div>

              <div className="relative mb-[10px] grid grid-cols-1 gap-[10px] md:mb-[20px] md:grid md:grid-cols-2 md:gap-[32px] md:rounded-[12px] md:border md:border-mediumDarkBorder md:p-[20px] md:before:absolute md:before:top-[20px] md:before:left-[50%] md:before:h-[calc(100%_-_40px)] md:before:w-[1px] md:before:translate-x-[-50%] md:before:bg-mediumDarkBorder dark:md:before:bg-base200 md:before:content-[''] dark:border-transparent dark:bg-base500">
                <div className="flex min-h-[58px] items-center gap-[10px] rounded-[6px] border border-mediumDarkBorder p-[10px] md:border-none md:p-0">
                  <div className="inline-flex size-[30px] shrink-0 items-center justify-center rounded-full border border-success500 md:size-[50px] md:border-[2px]">
                    <span className="text-[12px] font-semibold text-success500 md:text-[16px]">
                      {completedModuleCount}/{modulesTotal}
                    </span>
                  </div>
                  <div className="w-full">
                    <p className="text-[14px] font-semibold text-grey500 md:text-[16px]">
                      {t('training.startModal.modulesCompleted')}
                    </p>
                    <p className="text-[10px] text-grey500 md:text-[12px]">
                      {t('training.startModal.modulesCompletedEncouragement')}
                    </p>
                  </div>
                </div>
                {audioEnabled && !audioUnlocked ? (
                  <div className="flex min-h-[58px] items-center gap-[10px] rounded-[6px] border border-mediumDarkBorder p-[10px] md:border-none md:p-0">
                    <Icon
                      name="audioLines"
                      strokeWidth="2"
                      className="icon-wrapper size-[30px] shrink-0 rounded-full border border-mediumDarkBorder p-[4px] stroke-success500 md:size-[50px] md:border-[2px] md:p-[8px] dark:border-transparent dark:bg-dsp-hub-accent-surface"
                    />
                    <div className="w-full">
                      <p className="text-[10px] text-grey500 md:text-[12px]">
                        {t('training.startModal.voiceTapActivate')}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex min-h-[58px] flex-col justify-center gap-2 rounded-[6px] border border-mediumDarkBorder p-[10px] md:border-none md:p-0">
                    <p className="text-[14px] font-semibold text-grey500 md:text-[16px]">
                      {t('training.chrome.voiceGenderAria')}
                    </p>
                    <TrainingVoiceGenderSwitch
                      speakPreview={audioEnabled && audioUnlocked}
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-[10px] md:grid-cols-2 md:gap-[20px]">
                <div className="grid grid-cols-1 gap-[10px] rounded-[6px] border border-mediumDarkBorder p-[10px] dark:border-transparent dark:bg-base500">
                  <div className="flex items-start gap-[10px]">
                    <Icon
                      name="layoutDashboard"
                      strokeWidth="1"
                      className="icon-wrapper size-[40px] shrink-0 rounded-full bg-peach-50 p-[6px] stroke-success500 md:size-[64px] md:p-[12px] dark:bg-dsp-hub-accent-surface"
                    />
                    <div className="w-full">
                      <h3 className="relative mb-[14px] pb-[10px] text-[18px] font-semibold text-grey500 before:absolute before:bottom-0 before:left-0 before:h-[3px] before:w-[60px] before:rounded-[10px] before:bg-success500 before:content-[''] md:text-[20px]">
                        {fullTrainingCompleted
                          ? t('training.startModal.fullCompletedTitle')
                          : t('training.startModal.fullIncompleteTitle')}
                      </h3>
                      <p className="text-[12px] text-grey500">
                        {fullTrainingDescriptionText}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-[10px]">
                    <div className="mt-[15px] grid grid-cols-2 gap-[10px] border-t-[1px] border-t-mediumDarkBorder pt-[15px] md:grid-cols-3 dark:border-t-border">
                      <div className="flex items-center gap-[8px]">
                        <Icon
                          name="laptopMinimal"
                          strokeWidth="1"
                          className="size-[34px] shrink-0 rounded-[6px] border border-mediumDarkBorder p-[3px] stroke-grey300 md:size-[28px] md:p-[2px] dark:border-border dark:stroke-brand100"
                        />
                        <p className="w-full text-[12px] text-grey500 md:text-[10px]">
                          {t('training.startModal.whatYouPractice')}
                        </p>
                      </div>
                      <div className="flex items-center gap-[8px]">
                        <Icon
                          name="circlecheckmark"
                          strokeWidth="1"
                          className="size-[34px] shrink-0 rounded-[6px] border border-mediumDarkBorder p-[3px] stroke-grey300 md:size-[28px] md:p-[2px] dark:border-border dark:stroke-brand100"
                        />
                        <p className="w-full text-[12px] text-grey500 md:text-[10px]">
                          {t('training.walkthrough.trainingStepBadge')}
                        </p>
                      </div>
                      <div className="flex items-center gap-[8px]">
                        <Icon
                          name="chartline"
                          strokeWidth="1"
                          className="size-[34px] shrink-0 rounded-[6px] border border-mediumDarkBorder p-[3px] stroke-grey300 md:size-[28px] md:p-[2px] dark:border-border dark:stroke-brand100"
                        />
                        <p className="w-full text-[12px] text-grey500 md:text-[10px]">
                          {t('training.walkthrough.practiceProgress')}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      className={trainingUiTokens.moduleStartChip}
                      onClick={() => {
                        markTrainingAudioUnlocked();
                        onStartFull();
                      }}
                      onFocus={() =>
                        speakIfAudioEnabled(
                          t('training.startModal.fullHoverAudio'),
                          false
                        )
                      }
                      onPointerEnter={() =>
                        speakIfAudioEnabled(
                          t('training.startModal.fullHoverAudio'),
                          false
                        )
                      }
                    >
                      <span className="inline-block">
                        {fullTrainingCompleted
                          ? t('training.startModal.retrainFullCta')
                          : t('training.startModal.startFullCta')}
                      </span>
                      <Icon
                        name="chevronRight"
                        strokeWidth="2"
                        className="icon-wrapper ml-[5px] size-[18px] stroke-[#ffffff]"
                      />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-[10px] rounded-[6px] border border-mediumDarkBorder p-[10px] dark:border-transparent dark:bg-base500">
                  <div className="flex items-start gap-[10px]">
                    <Icon
                      name="layoutDashboard"
                      strokeWidth="1"
                      className="icon-wrapper size-[40px] shrink-0 rounded-full bg-[#F2F8FD] p-[6px] stroke-[#51A2FF] md:size-[64px] md:p-[12px] dark:bg-surface"
                    />
                    <div className="w-full">
                      <h3 className="relative mb-[10px] pb-[10px] text-[18px] font-semibold text-grey500 before:absolute before:bottom-0 before:left-0 before:h-[3px] before:w-[60px] before:rounded-[10px] before:bg-success500 before:content-[''] md:text-[20px]">
                        {t('training.startModal.trainByModule')}
                      </h3>
                      <p className="text-[12px] text-grey500">
                        {t('training.startModal.trainByModuleDesc')}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-[10px]">
                    <div className="mt-[15px] border-t-[1px] border-t-mediumDarkBorder pt-[15px] dark:border-t-border">
                      <h3 className="mb-[10px] text-[16px] font-semibold text-grey500">
                        {t('training.startModal.focusOnNeed')}
                      </h3>
                      <div className="mb-[10px] flex flex-wrap gap-x-[15px] gap-y-[8px]">
                        {moduleItems.map((item) => (
                          <div
                            key={item.key}
                            className="inline-flex items-center gap-[5px]"
                          >
                            <Icon
                              name={item.icon}
                              strokeWidth="2"
                              className="size-[18px] stroke-grey500"
                            />
                            <span className="inline-block text-[14px] text-grey500">
                              {item.label}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        speakIfAudioEnabled(
                          t('training.startModal.moduleCtaNoSelection'),
                          true
                        );
                        setShowModulePicker(true);
                      }}
                      onFocus={() =>
                        speakIfAudioEnabled(
                          t('training.startModal.moduleHoverAudio'),
                          false
                        )
                      }
                      onPointerEnter={() =>
                        speakIfAudioEnabled(
                          t('training.startModal.moduleHoverAudio'),
                          false
                        )
                      }
                      className="flex h-[36px] w-full cursor-pointer items-center justify-center rounded-[6px] border-[1px] border-mediumDarkBorder px-[14px] text-[12px] font-medium text-grey500 dark:bg-base400 dark:border-transparent"
                    >
                      <span className="inline-block">
                        {t('training.startModal.chooseModule')}
                      </span>
                      <Icon
                        name="chevronRight"
                        strokeWidth="2"
                        className="icon-wrapper ml-[5px] size-[18px] stroke-grey500"
                      />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="modalFooterRG px-[10px] md:px-[20px]">
          <div className="modalFooterInnerRG flex items-center justify-center py-[10px] md:justify-end md:border-t-[1px] md:border-t-mediumDarkBorder md:py-[20px]">
            <Button
              type="button"
              variant="none"
              onClick={handleClose}
              className="group !h-auto gap-[5px] px-[16px]! py-0! !text-[12px] !font-medium text-error600 md:!h-[38px] md:border md:border-mediumDarkBorder md:hover:!bg-error600 md:hover:text-[#ffffff] dark:bg-base500 dark:border-transparent"
            >
              <Icon
                name="logout"
                strokeWidth="2"
                className="size-[16px] stroke-error600 md:group-hover:stroke-[#ffffff]"
              />
              <span className="inline-block">
                {t('training.actions.exitTraining')}
              </span>
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default DspTrainingStartModal;

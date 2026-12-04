import {
  forwardRef,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  useSyncExternalStore
} from 'react';

import Icon from '@lib/Common/Icon';
import { useAppSelector } from '@redux/hooks';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import SpeechRecognition, {
  useSpeechRecognition
} from 'react-speech-recognition';

import { normalizePreferredLanguage } from '@/constants/preferredLanguage';

import { speechLanguageFromPreferred } from './cloudSpeechLanguage';
import { useCloudSpeechAvailable } from './useCloudSpeechAvailable';
import { useCloudSpeechRecognition } from './useCloudSpeechRecognition';
import { useTextFieldHistory } from './useTextFieldHistory';
import {
  appendCloudTranscript,
  appendFinalSpeechChunk,
  composeVoiceFieldValue,
  ensureTerminalPunctuation
} from './voiceTranscriptPunctuation';

function startBrowserSpeechListening(languageCode: string) {
  return SpeechRecognition.startListening({
    continuous: true,
    interimResults: true,
    language: languageCode
  });
}

// The Web Speech API only supports one active recognition session at a
// time, so every VoiceTextField on the page shares this tiny store to know
// which field currently "owns" the microphone. Fields that aren't active
// ignore transcript updates entirely.
let activeVoiceFieldId: string | null = null;
const activeFieldListeners = new Set<() => void>();

function setActiveVoiceFieldId(id: string | null) {
  activeVoiceFieldId = id;
  activeFieldListeners.forEach((listener) => listener());
}

function subscribeActiveVoiceField(listener: () => void) {
  activeFieldListeners.add(listener);
  return () => activeFieldListeners.delete(listener);
}

function useActiveVoiceFieldId() {
  return useSyncExternalStore(
    subscribeActiveVoiceField,
    () => activeVoiceFieldId,
    () => null
  );
}

const DEFAULT_FIELD_CLASSNAME =
  'w-full py-3 px-4 border border-solid border-border rounded-14px text-base text-foreground bg-input-background placeholder:text-muted-foreground focus:outline-1 focus:outline-primary transition-all ease-in-out duration-300';

export type VoiceTextFieldHandle = {
  /** Snapshot current text before an external replace (AI summary, autofill). */
  checkpointBeforeExternalChange: () => void;
};

export type VoiceTextFieldProps = {
  /** Stable unique id used to coordinate mic ownership across fields. */
  id?: string;
  label?: React.ReactNode;
  hint?: React.ReactNode;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  onKeyDown?: (
    e: React.KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>
  ) => void;
  name?: string;
  /** Full className applied to the underlying textarea/input. */
  fieldClassName?: string;
  parentClassName?: string;
  rows?: number;
  isDisabled?: boolean;
  isRequired?: boolean;
  error?: string;
  /** Renders a <textarea> when true (default), otherwise a single-line <input>. */
  multiline?: boolean;
  /**
   * Multiline only: grow the textarea height with content (wraps visibly while
   * typing / dictating). Caps at autoGrowMaxRows then scrolls.
   */
  autoGrow?: boolean;
  /** Max rows when autoGrow is on (default 8). */
  autoGrowMaxRows?: number;
  /** Shows the listening/stopped status pill next to the mic button. */
  showStatus?: boolean;
  /**
   * Shows a secondary button that clears the field and any pending transcript.
   * Defaults to true so every voice-enabled field ships with reset next to the mic.
   */
  showReset?: boolean;
  /** Shows undo/redo controls for text changes (including AI summary replaces). */
  showUndoRedo?: boolean;
  /**
   * Single-line: put mic (+ optional endAdornment) inside the input on the right.
   * Multiline always keeps mic inside the textarea. `below` aliases `inside`.
   */
  micPlacement?: 'beside' | 'below' | 'inside';
  /**
   * Extra control (e.g. Notepad +). Rendered beside the mic inside the field
   * when mic is inset (single-line inside/below, or any multiline).
   */
  endAdornment?: React.ReactNode;
};

const VoiceTextField = forwardRef<VoiceTextFieldHandle, VoiceTextFieldProps>(
  function VoiceTextField(
    {
      id,
      label,
      hint,
      placeholder,
      value,
      onChange,
      onBlur,
      onKeyDown,
      name,
      fieldClassName,
      parentClassName,
      rows = 4,
      isDisabled,
      isRequired,
      error,
      multiline = true,
      autoGrow = false,
      autoGrowMaxRows = 8,
      showStatus = false,
      showReset = true,
      showUndoRedo = true,
      micPlacement = 'beside',
      endAdornment
    },
    ref
  ) {
    const { t } = useTranslation('dsp');
    const generatedId = useId();
    const fieldId = id ?? generatedId;
    const textareaRef = useRef<HTMLTextAreaElement | null>(null);
    const preferredLanguage = normalizePreferredLanguage(
      useAppSelector((state) => state.user.preferredLanguage)
    );
    const speechLanguageCode = speechLanguageFromPreferred(preferredLanguage);

    const { cloudSpeechAvailable } = useCloudSpeechAvailable();
    const cloudSpeech = useCloudSpeechRecognition({
      languageCode: speechLanguageCode
    });

    const {
      transcript: browserTranscript,
      interimTranscript: browserInterimTranscript,
      finalTranscript: browserFinalTranscript,
      listening: browserListening,
      resetTranscript: resetBrowserTranscript,
      browserSupportsSpeechRecognition: browserSpeechSupported
    } = useSpeechRecognition();

    const preferCloudSpeech =
      typeof navigator !== 'undefined' &&
      navigator.onLine &&
      cloudSpeechAvailable &&
      cloudSpeech.browserSupportsSpeechRecognition;

    const [speechEngine, setSpeechEngine] = useState<'cloud' | 'browser'>(
      'browser'
    );

    const transcript =
      speechEngine === 'cloud' ? cloudSpeech.transcript : browserTranscript;
    const interimTranscript =
      speechEngine === 'cloud'
        ? cloudSpeech.interimTranscript
        : browserInterimTranscript;
    const finalTranscript =
      speechEngine === 'cloud'
        ? cloudSpeech.finalTranscript
        : browserFinalTranscript;
    const listening =
      speechEngine === 'cloud' ? cloudSpeech.listening : browserListening;

    const activeFieldId = useActiveVoiceFieldId();
    /** This field owns the mic session (stays armed through browser pause/end). */
    const ownsMicrophone = activeFieldId === fieldId;
    /** Actively receiving speech right now. */
    const isListeningHere = ownsMicrophone && listening;

    useEffect(() => {
      if (
        !cloudSpeech.recognizeFailed ||
        speechEngine !== 'cloud' ||
        !ownsMicrophone
      ) {
        return;
      }

      cloudSpeech.stopListening();
      setSpeechEngine('browser');
      if (browserSpeechSupported) {
        void startBrowserSpeechListening(speechLanguageCode);
      }
    }, [
      browserSpeechSupported,
      cloudSpeech.recognizeFailed,
      cloudSpeech.stopListening,
      ownsMicrophone,
      speechEngine,
      speechLanguageCode
    ]);

    const valueRef = useRef(value);
    useEffect(() => {
      valueRef.current = value;
    }, [value]);

    const previousValueRef = useRef('');
    const lastFinalTranscriptRef = useRef('');
    const punctuatedFinalRef = useRef('');
    const lastFinalAtRef = useRef(0);
    const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const history = useTextFieldHistory(value, onChange);
    const historyRef = useRef(history);
    historyRef.current = history;

    useImperativeHandle(
      ref,
      () => ({
        checkpointBeforeExternalChange: () =>
          historyRef.current.checkpointBeforeExternalChange()
      }),
      []
    );

    const clearRestartTimer = () => {
      if (restartTimerRef.current != null) {
        clearTimeout(restartTimerRef.current);
        restartTimerRef.current = null;
      }
    };

    useEffect(() => {
      if (!isListeningHere) return;

      const prevFinal = lastFinalTranscriptRef.current;
      if (finalTranscript.length > prevFinal.length) {
        const delta = finalTranscript.slice(prevFinal.length);
        const now = Date.now();
        const pauseMs =
          lastFinalAtRef.current === 0 ? 0 : now - lastFinalAtRef.current;
        lastFinalAtRef.current = now;
        punctuatedFinalRef.current =
          speechEngine === 'cloud'
            ? appendCloudTranscript(punctuatedFinalRef.current, delta)
            : appendFinalSpeechChunk(
                punctuatedFinalRef.current,
                delta,
                pauseMs
              );
        lastFinalTranscriptRef.current = finalTranscript;
      } else if (finalTranscript.length < prevFinal.length) {
        lastFinalTranscriptRef.current = finalTranscript;
        punctuatedFinalRef.current = finalTranscript.trim();
        lastFinalAtRef.current = 0;
      }

      const nextValue = composeVoiceFieldValue(
        previousValueRef.current,
        punctuatedFinalRef.current,
        interimTranscript
      );
      if (nextValue !== valueRef.current) {
        historyRef.current.applyTyping(nextValue);
      }
    }, [finalTranscript, interimTranscript, isListeningHere, speechEngine]);

    /**
     * If a browser session still ends (some engines ignore continuous mode),
     * restart while this field owns the mic. Punctuation uses pause length so
     * a short recognizer gap does not become a new sentence.
     */
    useEffect(() => {
      if (!ownsMicrophone || listening || speechEngine !== 'browser') {
        clearRestartTimer();
        return;
      }

      clearRestartTimer();
      restartTimerRef.current = setTimeout(() => {
        restartTimerRef.current = null;
        if (activeVoiceFieldId !== fieldId) return;

        historyRef.current.flushTyping();
        previousValueRef.current = valueRef.current || '';
        lastFinalTranscriptRef.current = '';
        punctuatedFinalRef.current = '';
        lastFinalAtRef.current = 0;
        resetBrowserTranscript();
        void startBrowserSpeechListening(speechLanguageCode);
      }, 150);

      return clearRestartTimer;
    }, [
      ownsMicrophone,
      listening,
      fieldId,
      resetBrowserTranscript,
      speechEngine,
      speechLanguageCode
    ]);

    useEffect(() => () => clearRestartTimer(), []);

    const resetSpeechTranscript = () => {
      if (speechEngine === 'cloud') {
        cloudSpeech.resetTranscript();
      } else {
        resetBrowserTranscript();
      }
    };

    const stopActiveSpeech = async () => {
      if (speechEngine === 'cloud') {
        cloudSpeech.stopListening();
        return;
      }
      if (browserListening) {
        await SpeechRecognition.stopListening();
      }
    };

    const handleToggleListening = async () => {
      if (ownsMicrophone) {
        clearRestartTimer();
        history.flushTyping();
        const current = valueRef.current || '';
        const punctuated = ensureTerminalPunctuation(current);
        if (punctuated !== current) {
          history.applyTyping(punctuated);
          history.flushTyping();
        }
        setActiveVoiceFieldId(null);
        lastFinalTranscriptRef.current = '';
        punctuatedFinalRef.current = '';
        lastFinalAtRef.current = 0;
        await stopActiveSpeech();
        return;
      }

      clearRestartTimer();
      if (browserListening) {
        await SpeechRecognition.stopListening();
      }
      history.flushTyping();
      resetSpeechTranscript();
      previousValueRef.current = valueRef.current || '';
      lastFinalTranscriptRef.current = '';
      punctuatedFinalRef.current = '';
      lastFinalAtRef.current = 0;
      setActiveVoiceFieldId(fieldId);

      if (preferCloudSpeech) {
        try {
          await cloudSpeech.startListening();
          setSpeechEngine('cloud');
          return;
        } catch {
          setSpeechEngine('browser');
        }
      } else {
        setSpeechEngine('browser');
      }

      if (browserSpeechSupported) {
        void startBrowserSpeechListening(speechLanguageCode);
      }
    };

    const ownedTranscript = ownsMicrophone ? transcript : '';

    const handleReset = () => {
      if (ownsMicrophone) {
        clearRestartTimer();
        resetSpeechTranscript();
        setActiveVoiceFieldId(null);
        void stopActiveSpeech();
      }
      history.commit('');
    };

    const handleFieldKeyDown = (
      e: React.KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>
    ) => {
      const isMod = e.metaKey || e.ctrlKey;
      if (isMod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          history.redo();
        } else {
          history.undo();
        }
        return;
      }
      if (isMod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        history.redo();
        return;
      }
      onKeyDown?.(e);
    };

    useEffect(() => {
      return () => {
        if (activeVoiceFieldId === fieldId) {
          setActiveVoiceFieldId(null);
        }
      };
    }, [fieldId]);

    const isResetDisabled = Boolean(isDisabled) || (!value && !ownedTranscript);
    const isUndoDisabled = Boolean(isDisabled) || !history.canUndo;
    const isRedoDisabled = Boolean(isDisabled) || !history.canRedo;

    const showSpeechControls =
      browserSpeechSupported ||
      (typeof navigator !== 'undefined' &&
        navigator.onLine &&
        cloudSpeechAvailable &&
        cloudSpeech.browserSupportsSpeechRecognition);
    const showHistoryControls = showUndoRedo || showReset;
    const insetSingleLineMic =
      micPlacement === 'below' || micPlacement === 'inside';
    /**
     * Multiline: Undo/Redo/Clear on the label row; mic inside the textarea.
     * Single-line notepad (mic inside): history also sits on the label/header row.
     */
    const historyOnLabelRow = Boolean(
      showHistoryControls && (multiline || (!multiline && insetSingleLineMic))
    );
    const micInsideField = Boolean(multiline && showSpeechControls);
    const multilineEndControls = Boolean(
      multiline && (showSpeechControls || endAdornment)
    );
    const micInsideSingleLine = Boolean(
      !multiline && insetSingleLineMic && (showSpeechControls || endAdornment)
    );
    const inlineControls = Boolean(
      !multiline &&
      micPlacement === 'beside' &&
      (showHistoryControls || showSpeechControls)
    );
    const singleLineComposer = Boolean(
      !multiline && (micInsideSingleLine || endAdornment)
    );
    const insetEndControlCount =
      (showSpeechControls ? 1 : 0) + (endAdornment ? 1 : 0);

    const mergedFieldClassName = clsx(
      fieldClassName ?? DEFAULT_FIELD_CLASSNAME,
      'min-w-0 w-full flex-1',
      micInsideField && !endAdornment ? 'pr-12 sm:pr-14' : '',
      multilineEndControls && endAdornment ? 'pb-16 pr-3 sm:pb-[4.5rem]' : '',
      micInsideSingleLine
        ? insetEndControlCount >= 2
          ? 'pr-24 sm:pr-28'
          : 'pr-12 sm:pr-14'
        : '',
      autoGrow ? 'resize-none overflow-hidden' : '',
      error ? 'border-red-500 focus:outline-0!' : ''
    );

    useEffect(() => {
      if (!autoGrow || !multiline) return;
      const el = textareaRef.current;
      if (!el) return;

      const computed = window.getComputedStyle(el);
      const lineHeight = Number.parseFloat(computed.lineHeight) || 20;
      const paddingY =
        Number.parseFloat(computed.paddingTop) +
        Number.parseFloat(computed.paddingBottom);
      const borderY =
        Number.parseFloat(computed.borderTopWidth) +
        Number.parseFloat(computed.borderBottomWidth);
      const minHeight = lineHeight * Math.max(rows, 1) + paddingY + borderY;
      const maxHeight =
        lineHeight * Math.max(autoGrowMaxRows, rows) + paddingY + borderY;

      el.style.height = 'auto';
      const next = Math.min(Math.max(el.scrollHeight, minHeight), maxHeight);
      el.style.height = `${next}px`;
      el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden';
    }, [autoGrow, autoGrowMaxRows, multiline, rows, value, endAdornment]);

    const controlButtonClass = (disabled: boolean, active?: boolean) =>
      clsx(
        'inline-flex size-8 shrink-0 items-center justify-center rounded-lg border font-medium transition-colors sm:size-9',
        active
          ? 'border-green bg-green text-white'
          : disabled
            ? 'border-border bg-card text-muted-foreground'
            : 'border-primary/40 bg-card text-primary hover:bg-muted',
        disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
      );

    /** Native title — reliable on Current Shift (1s timer re-renders). */
    const controlButton = ({
      tooltip,
      ariaLabel,
      disabled,
      onClick,
      icon,
      active,
      testId
    }: {
      tooltip: string;
      ariaLabel: string;
      disabled?: boolean;
      onClick: () => void;
      icon: 'mic' | 'undo' | 'redo' | 'reset';
      active?: boolean;
      testId?: string;
    }) => (
      <button
        type="button"
        title={tooltip}
        data-testid={testId}
        disabled={disabled}
        aria-label={ariaLabel}
        onMouseDown={(e) => e.preventDefault()}
        onClick={onClick}
        className={
          icon === 'mic'
            ? clsx(
                'inline-flex size-8 shrink-0 items-center justify-center rounded-lg border font-medium transition-colors sm:size-9',
                active
                  ? 'border-green bg-green text-white'
                  : 'border-primary bg-primarybtn text-white hover:opacity-90',
                disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
              )
            : controlButtonClass(Boolean(disabled), active)
        }
      >
        <Icon name={icon} className="icon-wrapper h-4 w-4" />
      </button>
    );

    const historyControls = showHistoryControls ? (
      <div
        data-testid="voice-history-controls"
        className="flex shrink-0 items-center gap-1.5"
      >
        {showUndoRedo ? (
          <>
            {controlButton({
              tooltip: t('newShift.sections.voiceUndoTooltip'),
              ariaLabel: t('newShift.sections.voiceUndoAria'),
              disabled: isUndoDisabled,
              onClick: () => history.undo(),
              icon: 'undo',
              testId: 'voice-undo'
            })}
            {controlButton({
              tooltip: t('newShift.sections.voiceRedoTooltip'),
              ariaLabel: t('newShift.sections.voiceRedoAria'),
              disabled: isRedoDisabled,
              onClick: () => history.redo(),
              icon: 'redo',
              testId: 'voice-redo'
            })}
          </>
        ) : null}
        {showReset
          ? controlButton({
              tooltip: t('newShift.sections.voiceResetTooltip'),
              ariaLabel: t('newShift.sections.voiceResetAria'),
              disabled: isResetDisabled,
              onClick: handleReset,
              icon: 'reset',
              testId: 'voice-reset'
            })
          : null}
      </div>
    ) : null;

    const micControls = (opts?: { insetAbsolute?: boolean }) =>
      showSpeechControls ? (
        <div
          data-testid="voice-controls"
          className={clsx(
            'flex shrink-0 flex-col items-center gap-0.5',
            opts?.insetAbsolute &&
              'absolute top-2 right-2 sm:top-2.5 sm:right-2.5'
          )}
        >
          {ownsMicrophone ? (
            <span
              data-testid="voice-listening-label"
              className="animate-pulse whitespace-nowrap rounded border border-primary px-1 py-0.5 text-[10px] font-medium leading-none text-primary"
            >
              {t('newShift.sections.listening')}
            </span>
          ) : null}
          {showStatus && !ownsMicrophone ? (
            <div className="hidden sm:flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-red" />
              <p className="whitespace-nowrap text-xs text-muted-foreground">
                {t('newShift.sections.stopped')}
              </p>
            </div>
          ) : null}
          {controlButton({
            tooltip: ownsMicrophone
              ? t('newShift.sections.voiceStopTooltip')
              : t('newShift.sections.voiceStartTooltip'),
            ariaLabel: ownsMicrophone
              ? t('newShift.sections.voiceStopAria')
              : t('newShift.sections.voiceStartAria'),
            disabled: isDisabled,
            onClick: handleToggleListening,
            icon: 'mic',
            active: ownsMicrophone
          })}
        </div>
      ) : null;

    return (
      <div
        className={clsx('flex w-full min-w-0 flex-col gap-2', parentClassName)}
      >
        {label || historyOnLabelRow ? (
          <div className="flex min-w-0 items-center justify-between gap-3">
            {label ? (
              <label
                htmlFor={fieldId}
                className="block text-sm font-medium leading-5 text-muted-foreground"
              >
                {label}
                {isRequired ? (
                  <span className="ml-1 text-red-500">*</span>
                ) : null}
              </label>
            ) : (
              <span className="min-w-0 flex-1" />
            )}
            {historyOnLabelRow ? historyControls : null}
          </div>
        ) : null}

        <div
          className={clsx(
            'relative flex w-full min-w-0',
            singleLineComposer && !micInsideSingleLine
              ? 'flex-col gap-2'
              : !multiline
                ? 'items-center gap-2'
                : null
          )}
        >
          {singleLineComposer ? (
            <div
              className={clsx(
                'relative flex w-full min-w-0 items-center gap-2',
                micInsideSingleLine ? null : 'flex-wrap'
              )}
            >
              <input
                id={fieldId}
                name={name}
                type="text"
                placeholder={placeholder}
                value={value}
                disabled={isDisabled}
                aria-invalid={Boolean(error)}
                onChange={(e) => history.applyTyping(e.target.value)}
                onBlur={() => {
                  history.flushTyping();
                  onBlur?.();
                }}
                onKeyDown={handleFieldKeyDown}
                className={clsx(mergedFieldClassName, 'min-w-[10rem] flex-1')}
              />
              {historyOnLabelRow ? null : historyControls}
              {!micInsideSingleLine && endAdornment ? (
                <div className="flex shrink-0">{endAdornment}</div>
              ) : null}
              {micInsideSingleLine ? (
                <div
                  data-testid="voice-inline-end-controls"
                  className="absolute inset-y-0 right-1.5 z-20 flex items-end gap-1.5 pb-1 sm:right-2"
                >
                  {micControls()}
                  {endAdornment ? (
                    <div className="relative z-10 flex shrink-0">
                      {endAdornment}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : multiline ? (
            <textarea
              ref={textareaRef}
              id={fieldId}
              name={name}
              rows={rows}
              placeholder={placeholder}
              value={value}
              disabled={isDisabled}
              aria-invalid={Boolean(error)}
              onChange={(e) => history.applyTyping(e.target.value)}
              onBlur={() => {
                history.flushTyping();
                onBlur?.();
              }}
              onKeyDown={handleFieldKeyDown}
              className={mergedFieldClassName}
            />
          ) : (
            <input
              id={fieldId}
              name={name}
              type="text"
              placeholder={placeholder}
              value={value}
              disabled={isDisabled}
              aria-invalid={Boolean(error)}
              onChange={(e) => history.applyTyping(e.target.value)}
              onBlur={() => {
                history.flushTyping();
                onBlur?.();
              }}
              onKeyDown={handleFieldKeyDown}
              className={mergedFieldClassName}
            />
          )}
          {micInsideField && !endAdornment
            ? micControls({ insetAbsolute: true })
            : null}
          {multilineEndControls && endAdornment ? (
            <div
              data-testid="voice-inline-end-controls"
              className="absolute bottom-2 right-2 z-20 flex items-end gap-1.5"
            >
              {micControls()}
              <div className="relative z-10 flex shrink-0">{endAdornment}</div>
            </div>
          ) : null}
          {inlineControls ? (
            <>
              {historyControls}
              {micControls()}
            </>
          ) : null}
        </div>

        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
        {!showSpeechControls ? (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-600 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-400">
            {t('newShift.chromeRecommendation')}{' '}
            <strong>{t('newShift.chromeBrowser')}</strong>.
          </p>
        ) : null}
        {error ? <p className="mt-1.5 text-xs text-red-500">{error}</p> : null}
      </div>
    );
  }
);

export default VoiceTextField;

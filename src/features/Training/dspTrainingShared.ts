import { trainingTtsRepository } from '@api/repositories/trainingTts';
import { ROUTES } from '@constant/routesPath';

import {
  normalizePreferredLanguage,
  type PreferredLanguage
} from '@/constants/preferredLanguage';

import type { IconNameType } from '@lib/Common/Icon';
import type { TFunction } from 'i18next';

export type TrainingModule =
  | 'dashboard'
  | 'shifts'
  | 'main'
  | 'events'
  | 'current-shift'
  | 'messages'
  | 'action-center'
  | 'forms'
  | 'training-hub'
  | 'my-tickets';

export type TrainingMode = 'full' | 'module';

/** Survives walkthrough URL cleanup / hard reload so hub launches return correctly. */
const TRAINING_SESSION_FROM_HUB_KEY = 'dsp-training-from-hub';
const TRAINING_SESSION_MODE_KEY = 'dsp-training-active-mode';
const TRAINING_SESSION_MODULE_KEY = 'dsp-training-active-module';
const TRAINING_SELECTION_MODAL_KEY = 'dsp-training-open-selection';

export const markOpenTrainingSelectionModal = () => {
  try {
    sessionStorage.setItem(TRAINING_SELECTION_MODAL_KEY, '1');
  } catch {
    /* sessionStorage may be unavailable */
  }
};

export const shouldOpenTrainingSelectionModal = (): boolean => {
  try {
    return sessionStorage.getItem(TRAINING_SELECTION_MODAL_KEY) === '1';
  } catch {
    return false;
  }
};

export const clearOpenTrainingSelectionModal = () => {
  try {
    sessionStorage.removeItem(TRAINING_SELECTION_MODAL_KEY);
  } catch {
    /* sessionStorage may be unavailable */
  }
};

export const markTrainingLaunchedFromHub = () => {
  try {
    sessionStorage.setItem(TRAINING_SESSION_FROM_HUB_KEY, '1');
  } catch {
    /* sessionStorage may be unavailable */
  }
};

export const clearTrainingLaunchSession = () => {
  try {
    sessionStorage.removeItem(TRAINING_SESSION_FROM_HUB_KEY);
    sessionStorage.removeItem(TRAINING_SESSION_MODE_KEY);
    sessionStorage.removeItem(TRAINING_SESSION_MODULE_KEY);
  } catch {
    /* sessionStorage may be unavailable */
  }
};

export const shouldReturnToTrainingHub = (): boolean => {
  try {
    if (sessionStorage.getItem(TRAINING_SESSION_FROM_HUB_KEY) === '1') {
      return true;
    }
  } catch {
    /* ignore */
  }
  return (
    new URLSearchParams(window.location.search).get('from') === 'training-hub'
  );
};

export const persistActiveTrainingSession = (
  mode: TrainingMode,
  module?: TrainingModule | null
) => {
  try {
    sessionStorage.setItem(TRAINING_SESSION_MODE_KEY, mode);
    if (mode === 'module' && module) {
      sessionStorage.setItem(TRAINING_SESSION_MODULE_KEY, module);
    } else {
      sessionStorage.removeItem(TRAINING_SESSION_MODULE_KEY);
    }
  } catch {
    /* sessionStorage may be unavailable */
  }
};

export const readPersistedTrainingSession = (): {
  mode: TrainingMode | null;
  module: TrainingModule | null;
} => {
  try {
    const mode = sessionStorage.getItem(TRAINING_SESSION_MODE_KEY);
    const module = sessionStorage.getItem(
      TRAINING_SESSION_MODULE_KEY
    ) as TrainingModule | null;
    if (mode === 'full' || mode === 'module') {
      return { mode, module: mode === 'module' ? module : null };
    }
  } catch {
    /* ignore */
  }
  return { mode: null, module: null };
};

/** Keep old Dashboard / My Shift training screens in code; hide them from the live walkthrough. */
export const SHOW_LEGACY_TRAINING_PAGES = false;

export const VISIBLE_TRAINING_MODULES: TrainingModule[] =
  SHOW_LEGACY_TRAINING_PAGES
    ? ['dashboard', 'shifts', 'messages', 'action-center', 'forms']
    : [
        'main',
        'events',
        'current-shift',
        'messages',
        'action-center',
        'forms',
        'training-hub',
        'my-tickets'
      ];

export const DEFAULT_TRAINING_MODULE: TrainingModule =
  SHOW_LEGACY_TRAINING_PAGES ? 'dashboard' : 'main';

export const trainingModulePathSegments: Record<TrainingModule, string> = {
  dashboard: 'dashboard',
  shifts: 'shifts',
  main: 'main',
  events: 'events',
  'current-shift': 'current-shift',
  messages: 'messages',
  'action-center': 'action-center',
  forms: 'forms',
  'training-hub': 'training-hub',
  'my-tickets': 'my-tickets'
};

const LEGACY_PATH_REDIRECT: Partial<Record<TrainingModule, TrainingModule>> = {
  dashboard: 'main',
  shifts: 'current-shift'
};

type TrainingModuleItem = {
  key: TrainingModule;
  label: string;
  icon: IconNameType;
  targetId: string;
};

const getAllModuleItems = (t: TFunction<'dsp'>): TrainingModuleItem[] => [
  {
    key: 'dashboard',
    label: t('training.modules.dashboard'),
    icon: 'home',
    targetId: 'sidebar-dashboard'
  },
  {
    key: 'shifts',
    label: t('training.modules.shifts'),
    icon: 'calendaroutline',
    targetId: 'sidebar-shifts'
  },
  {
    key: 'main',
    label: t('training.modules.main'),
    icon: 'home',
    targetId: 'sidebar-main'
  },
  {
    key: 'events',
    label: t('training.modules.events'),
    icon: 'calendaroutline',
    targetId: 'sidebar-events'
  },
  {
    key: 'current-shift',
    label: t('training.modules.current-shift'),
    icon: 'timer',
    targetId: 'sidebar-current-shift'
  },
  {
    key: 'messages',
    label: t('training.modules.messages'),
    icon: 'messagecheck',
    targetId: 'sidebar-messages'
  },
  {
    key: 'action-center',
    label: t('training.modules.action-center'),
    icon: 'alerttriangle',
    targetId: 'sidebar-action-center'
  },
  {
    key: 'forms',
    label: t('training.modules.forms'),
    icon: 'filetext',
    targetId: 'sidebar-forms'
  },
  {
    key: 'training-hub',
    label: t('training.modules.training-hub'),
    icon: 'graduationcap',
    targetId: 'sidebar-training-hub'
  },
  {
    key: 'my-tickets',
    label: t('training.modules.my-tickets'),
    icon: 'supportticket',
    targetId: 'sidebar-my-tickets'
  }
];

export const getModuleItems = (t: TFunction<'dsp'>) =>
  getAllModuleItems(t).filter((item) =>
    VISIBLE_TRAINING_MODULES.includes(item.key)
  );

export const getTrainingSelectionAudioText = (t: TFunction<'dsp'>) =>
  t('training.startModal.selectionAudio');

export const getFullTrainingDescriptionText = (t: TFunction<'dsp'>) =>
  t('training.startModal.fullDescription');

export const getFullTrainingStatusText = (
  t: TFunction<'dsp'>,
  fullTrainingCompleted: boolean,
  completedModuleCount: number,
  modulesTotal: number
) => {
  if (fullTrainingCompleted) {
    return t('training.startModal.fullStatusCompleted');
  }

  if (completedModuleCount > 0) {
    return t('training.startModal.fullStatusPartial', {
      completed: completedModuleCount,
      total: modulesTotal
    });
  }

  return t('training.startModal.fullStatusNotStarted');
};

export const getModuleTrainingButtonLabel = (
  t: TFunction<'dsp'>,
  module: TrainingModule | null
) => {
  if (!module) return t('training.startModal.chooseModule');

  const label =
    getAllModuleItems(t).find((item) => item.key === module)?.label ??
    t('training.startModal.moduleTrainingBadge');

  return t('training.startModal.startModuleTraining', { module: label });
};

export const getModuleTrainingConfirmTitle = (
  t: TFunction<'dsp'>,
  module: TrainingModule
) => {
  const label =
    getAllModuleItems(t).find((item) => item.key === module)?.label ??
    t('training.startModal.moduleTrainingBadge');

  return t('training.startModal.confirmModuleTitle', { module: label });
};

export const getModuleTrainingAudioText = (
  t: TFunction<'dsp'>,
  module: TrainingModule
) => t(`training.moduleAudio.${module}`);

/** High-contrast training accents — semantic tokens with explicit dark surfaces for DSP training UI. */
export const trainingUiTokens = {
  accentBadge:
    'rounded-full bg-dsp-link/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-dsp-link ring-1 ring-dsp-link/25 dark:bg-dsp-link/20 dark:ring-dsp-link/35',
  accentInfo:
    'rounded-xl border border-border bg-dsp-link/10 px-3 py-2 text-xs font-semibold leading-5 text-dsp-link dark:border-dsp-link/25 dark:bg-dsp-link/15',
  accentIcon: 'text-dsp-link dark:text-dsp-cta',
  accentPill:
    'bg-dsp-link/15 text-dsp-link dark:bg-dsp-link/20 dark:text-dsp-cta',
  cardAccent:
    'rounded-xl border border-border bg-dsp-link/10 p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:bg-dsp-link/15 hover:shadow-md dark:border-border dark:bg-dsp-link/15 dark:hover:bg-dsp-link/20 dark:shadow-black/25',
  cardNeutral:
    'rounded-xl border border-border bg-background p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:bg-dsp-link/5 hover:shadow-md dark:border-border dark:bg-card dark:hover:bg-dsp-link/10 dark:shadow-black/25',
  ctaButton:
    'border-border! bg-dsp-cta! text-on-brand! shadow-lg shadow-dsp-cta/20 hover:-translate-y-0.5 hover:bg-dsp-cta/90! dark:shadow-dsp-cta/10',
  /** Leadership tutorial cue: lemon bubble with a high-contrast label. */
  continueCtaButton:
    'border-[#F2DF67]! bg-[#FFF4A3]! text-dsp-link! font-bold! shadow-md shadow-[#F2DF67]/20 hover:-translate-y-0.5 hover:bg-[#FCEB84]! hover:text-dsp-link! dark:border-[#F2DF67]! dark:bg-[#FFF4A3]! dark:text-red! dark:hover:bg-[#FCEB84]!',
  secondaryButton:
    'border-border! bg-dsp-link/15! text-dsp-link! shadow-sm hover:-translate-y-0.5 hover:bg-dsp-link/25! dark:bg-dsp-link/20! dark:text-dsp-cta! dark:hover:bg-dsp-link/30!',
  stepBadge:
    'w-fit rounded-full bg-dsp-link/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-dsp-link animate-pulse dark:bg-dsp-link/20 dark:text-dsp-cta',
  stepHint:
    'mt-4 rounded-xl border border-dashed border-border bg-dsp-link/10 p-3 text-sm font-medium text-foreground animate-pulse dark:border-dsp-link/25 dark:bg-dsp-link/15',
  audioOn:
    'border-border bg-dsp-link/15 text-dsp-link hover:bg-dsp-link/25 dark:bg-dsp-link/20 dark:text-dsp-cta dark:hover:bg-dsp-link/30',
  audioOff:
    'border-border bg-card text-foreground hover:bg-dsp-link/10 hover:text-dsp-link dark:bg-card dark:text-foreground dark:hover:bg-dsp-link/15 dark:hover:text-dsp-cta',
  moduleCard:
    'border-border bg-card text-foreground hover:bg-dsp-link/10 dark:bg-card dark:hover:bg-dsp-link/15',
  modulePickerPanel:
    'rounded-xl border border-border bg-background p-4 dark:bg-background',
  moduleStartChip:
    'inline-flex cursor-pointer w-full h-[36px] px-[14px] text-[12px] font-medium border-[1px] border-success700 rounded-[6px] items-center justify-center bg-success700 text-[#ffffff]',
  sidebarActive: 'bg-sidebar-active text-sidebar-active-foreground',
  mobileModuleActive: 'border-border bg-dsp-cta text-on-brand',
  listItemAccent:
    'flex w-full items-start gap-3 rounded-xl border border-border bg-dsp-link/10 p-3 text-left dark:bg-dsp-link/15',
  trainingOverlayBackdrop: 'modalWrapperRG',
  trainingOverlayPanel: 'modalCNWrapperRG dark:border-brand100!',
  trainingHeaderControl:
    'inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-card text-foreground shadow-sm transition hover:bg-muted/40 dark:bg-card',
  trainingTitleBrand: 'text-[17px] font-semibold leading-none text-dsp-link',
  trainingProgressStrip:
    'rounded-xl border border-border bg-background p-5 dark:bg-card/60',
  trainingProgressTile:
    'flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-lg bg-dsp-link/10 text-lg font-semibold text-dsp-link dark:bg-dsp-link/15',
  trainingOptionCard:
    'flex min-h-[353px] flex-col rounded-xl border border-border bg-card p-5 shadow-sm dark:bg-background',
  trainingOptionIconTile:
    'flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-dsp-link/10 dark:bg-dsp-link/15',
  trainingModuleChip:
    'inline-flex h-[25px] cursor-pointer items-center gap-2 rounded-md border border-border bg-background px-2 text-[10px] font-semibold text-foreground transition hover:border-dsp-link/40 hover:bg-dsp-link/5 dark:bg-card dark:hover:bg-dsp-link/10',
  trainingInfoChip:
    'inline-flex h-[25px] items-center gap-2 rounded-md border border-border bg-background px-2 text-[10px] font-semibold text-foreground dark:bg-card',
  trainingModuleChipActive:
    'border-dsp-link/50 bg-dsp-link/10 text-dsp-link dark:bg-dsp-link/15',
  trainingCardCta:
    'mt-auto inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-dsp-cta text-base font-medium text-on-brand transition hover:bg-dsp-cta/90',
  trainingExitButton:
    'inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground shadow-sm transition hover:bg-muted/40 dark:bg-card',
  coachTooltip:
    'rounded-xl border-2 border-[#F2DF67] bg-[#FFF4A3] px-4 py-3 text-dsp-link shadow-lg shadow-[#F2DF67]/20 dark:text-red',
  coachClickCircle:
    'pointer-events-none fixed z-[105] border-[3px] border-[#F2DF67] bg-transparent',
  modalClickTarget:
    'ring-[3px] ring-[#F2DF67] ring-offset-2 ring-offset-card shadow-[0_0_18px_rgba(242,223,103,0.55)]',
  audioTooltip:
    'pointer-events-none absolute right-0 top-full z-50 mt-2 w-56 rounded-xl border border-border bg-popover px-3 py-2 text-left text-xs font-medium leading-5 text-popover-foreground opacity-0 shadow-xl transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 dark:bg-card',
  audioTooltipArrow:
    'absolute -top-1 right-4 h-2 w-2 rotate-45 border-l border-t border-border bg-popover dark:bg-card',
  themeToggle:
    'inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-sm transition hover:-translate-y-0.5 hover:bg-muted/40 hover:text-foreground dark:bg-card dark:hover:bg-muted/20 dark:hover:text-foreground'
} as const;

export const OPEN_TRAINING_MODAL_STATE = { openTrainingModal: true } as const;

export const getTrainingModulePath = (module?: TrainingModule | null) => {
  const basePath = ROUTES.DSP_TRAINING.path;
  if (!module) return basePath;
  return `${basePath}/${trainingModulePathSegments[module]}`;
};

export const parseTrainingModuleFromPath = (
  pathname: string
): TrainingModule | null => {
  const basePath = `${ROUTES.DSP_TRAINING.path}/`;
  if (!pathname.startsWith(basePath)) return null;

  const segment = pathname.slice(basePath.length).split('/')[0];
  const entry = Object.entries(trainingModulePathSegments).find(
    ([, value]) => value === segment
  );
  if (!entry) return null;

  const module = entry[0] as TrainingModule;
  if (!SHOW_LEGACY_TRAINING_PAGES && LEGACY_PATH_REDIRECT[module]) {
    return LEGACY_PATH_REDIRECT[module] ?? module;
  }

  return module;
};

const TRAINING_AUDIO_UNLOCK_KEY = 'dsp-training-audio-unlocked';
const TRAINING_AUDIO_HANDOFF_KEY = 'dsp-training-audio-handoff';
const TRAINING_VOICE_GENDER_KEY = 'dsp-training-voice-gender';

export type TrainingVoiceGender = 'female' | 'male';

const voiceGenderListeners = new Set<(gender: TrainingVoiceGender) => void>();

const isTrainingVoiceGender = (
  value: string | null
): value is TrainingVoiceGender => value === 'female' || value === 'male';

export const getTrainingVoiceGender = (): TrainingVoiceGender => {
  try {
    const stored = localStorage.getItem(TRAINING_VOICE_GENDER_KEY);
    if (isTrainingVoiceGender(stored)) return stored;
  } catch {
    /* ignore quota / private mode */
  }
  return 'female';
};

export const setTrainingVoiceGender = (gender: TrainingVoiceGender) => {
  try {
    localStorage.setItem(TRAINING_VOICE_GENDER_KEY, gender);
  } catch {
    /* ignore quota / private mode */
  }
  voiceGenderListeners.forEach((listener) => listener(gender));
};

export const subscribeTrainingVoiceGender = (
  listener: (gender: TrainingVoiceGender) => void
) => {
  voiceGenderListeners.add(listener);
  return () => {
    voiceGenderListeners.delete(listener);
  };
};

let speakGeneration = 0;
const pendingSpeakTimeouts = new Set<number>();
const speakingListeners = new Set<(speaking: boolean) => void>();
let voicesLoadBound = false;
let neuralTtsUnavailable = false;
let neuralAudio: HTMLAudioElement | null = null;
const neuralAudioCache = new Map<string, string>();
const maxNeuralAudioCache = 40;
const SILENT_WAV =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

let narrationUnavailable = false;
const narrationUnavailableListeners = new Set<(unavailable: boolean) => void>();

const notifyNarrationUnavailable = (unavailable: boolean) => {
  if (narrationUnavailable === unavailable) return;
  narrationUnavailable = unavailable;
  narrationUnavailableListeners.forEach((listener) => listener(unavailable));
};

const notifySpeaking = (speaking: boolean) => {
  speakingListeners.forEach((listener) => listener(speaking));
  if (speaking) notifyNarrationUnavailable(false);
};

/** True when neither the natural voice nor the browser voice could speak. */
export const isTrainingNarrationUnavailable = () => narrationUnavailable;

/**
 * Notified when the guide cannot speak at all (the TTS request failed and the
 * browser has no usable speech synthesis), so the UI can say so instead of
 * silently showing "Voice guide on".
 */
export const subscribeTrainingNarrationUnavailable = (
  listener: (unavailable: boolean) => void
) => {
  narrationUnavailableListeners.add(listener);
  return () => {
    narrationUnavailableListeners.delete(listener);
  };
};

export const subscribeTrainingSpeaking = (
  listener: (speaking: boolean) => void
) => {
  speakingListeners.add(listener);
  return () => {
    speakingListeners.delete(listener);
  };
};

const getNeuralAudio = () => {
  if (typeof Audio === 'undefined') return null;
  if (!neuralAudio) {
    neuralAudio = new Audio();
    neuralAudio.preload = 'auto';
  }
  return neuralAudio;
};

const stopNeuralAudio = () => {
  if (!neuralAudio) return;
  neuralAudio.onended = null;
  neuralAudio.onerror = null;
  neuralAudio.onplaying = null;
  neuralAudio.pause();
};

const unlockNeuralAudioPlayback = () => {
  const audio = getNeuralAudio();
  if (!audio) return;
  audio.src = SILENT_WAV;
  void audio.play().catch(() => undefined);
};

const rememberNeuralAudio = (key: string, url: string) => {
  const existing = neuralAudioCache.get(key);
  if (existing && existing !== url) {
    URL.revokeObjectURL(existing);
  }
  if (neuralAudioCache.has(key)) {
    neuralAudioCache.delete(key);
  }
  neuralAudioCache.set(key, url);
  while (neuralAudioCache.size > maxNeuralAudioCache) {
    const oldestKey = neuralAudioCache.keys().next().value;
    if (!oldestKey) break;
    const oldestUrl = neuralAudioCache.get(oldestKey);
    neuralAudioCache.delete(oldestKey);
    if (oldestUrl && oldestUrl !== neuralAudio?.src) {
      URL.revokeObjectURL(oldestUrl);
    }
  }
};

const decodeBase64Audio = (audioContent: string, mimeType: string) => {
  const binary = atob(audioContent.replace(/\s/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new Blob([bytes], { type: mimeType || 'audio/mpeg' });
};

/**
 * True when the natural (server) training voice should be skipped for the
 * rest of the session and the browser voice used instead:
 * - 503: the API has no Google TTS key configured.
 * - 502/504: the API (or the CloudFront in front of it) could not produce
 *   speech in time. CloudFront error pages carry no CORS headers, so the
 *   browser also reports these as CORS failures.
 * - No response at all (axios "Network Error"): the request was blocked, most
 *   often by CORS. Retrying on every narration step only repeats the console
 *   error and delays the browser voice, so stop after the first one.
 * A cancelled request (no active session) is not a TTS failure.
 */
export const isNeuralTtsDisabledStatus = (error: unknown) => {
  if (!error || typeof error !== 'object') return false;
  if ((error as { __CANCEL__?: boolean }).__CANCEL__) return false;
  if ((error as { code?: string }).code === 'ERR_CANCELED') return false;

  const response = (error as { response?: { status?: number } }).response;
  if (response) {
    const status = response.status;
    return status === 502 || status === 503 || status === 504;
  }

  const { isAxiosError, request, code } = error as {
    isAxiosError?: boolean;
    request?: unknown;
    code?: string;
  };
  return Boolean(
    (isAxiosError && request !== undefined) || code === 'ERR_NETWORK'
  );
};

export const markTrainingAudioUnlocked = () => {
  try {
    sessionStorage.setItem(TRAINING_AUDIO_UNLOCK_KEY, '1');
    sessionStorage.setItem(TRAINING_AUDIO_HANDOFF_KEY, '1');
  } catch {
    /* ignore quota / private mode */
  }
  unlockNeuralAudioPlayback();
};

export const isTrainingAudioUnlocked = () => {
  try {
    return sessionStorage.getItem(TRAINING_AUDIO_UNLOCK_KEY) === '1';
  } catch {
    return false;
  }
};

export const hasTrainingAudioHandoff = () => {
  try {
    return sessionStorage.getItem(TRAINING_AUDIO_HANDOFF_KEY) === '1';
  } catch {
    return false;
  }
};

export const consumeTrainingAudioHandoff = () => {
  try {
    const active = sessionStorage.getItem(TRAINING_AUDIO_HANDOFF_KEY) === '1';
    sessionStorage.removeItem(TRAINING_AUDIO_HANDOFF_KEY);
    return active;
  } catch {
    return false;
  }
};

export const clearTrainingAudioHandoff = () => {
  try {
    sessionStorage.removeItem(TRAINING_AUDIO_HANDOFF_KEY);
  } catch {
    /* ignore */
  }
};

const clearPendingSpeakTimeouts = () => {
  pendingSpeakTimeouts.forEach((timeoutId) => {
    window.clearTimeout(timeoutId);
  });
  pendingSpeakTimeouts.clear();
};

const scheduleSpeak = (callback: () => void, delayMs: number) => {
  const generation = speakGeneration;
  const timeoutId = window.setTimeout(() => {
    pendingSpeakTimeouts.delete(timeoutId);
    if (generation !== speakGeneration) return;
    callback();
  }, delayMs);
  pendingSpeakTimeouts.add(timeoutId);
};

const resolveSpeechLocale = () => {
  const raw = (
    document.documentElement.lang ||
    navigator.language ||
    'en'
  ).toLowerCase();
  if (raw.startsWith('es')) {
    return { prefix: 'es', tag: 'es-US' };
  }
  if (raw.startsWith('ru')) {
    return { prefix: 'ru', tag: 'ru-RU' };
  }
  return { prefix: 'en', tag: 'en-US' };
};

const FEMALE_VOICE_RE =
  /female|woman|zira|jenny|aria|sara|susan|hazel|catherine|helena|ana|sabina|paloma|elvira|sonia|linda|heera|michelle|google us english|google español|microsoft ana|microsoft sabina|microsoft helena|microsoft elvira/i;
const MALE_VOICE_RE =
  /male(?!s)|man\b|david|mark|guy|ryan|christopher|eric|andrew|brian|tony|jorge|diego|pablo|google uk english male|microsoft david|microsoft mark|microsoft pablo|microsoft jorge/i;

const inferVoiceGender = (
  voice: SpeechSynthesisVoice
): TrainingVoiceGender | 'unknown' => {
  const haystack = `${voice.name} ${voice.voiceURI}`.toLowerCase();
  if (FEMALE_VOICE_RE.test(haystack)) return 'female';
  if (MALE_VOICE_RE.test(haystack)) return 'male';
  return 'unknown';
};

const pickTrainingVoice = (prefix: string, gender: TrainingVoiceGender) => {
  if (!('speechSynthesis' in window)) return undefined;
  const voices = window.speechSynthesis.getVoices();
  const languageMatches = voices.filter((voice) =>
    voice.lang.toLowerCase().startsWith(prefix)
  );
  const pool = languageMatches.length > 0 ? languageMatches : voices;
  if (pool.length === 0) return undefined;

  const scored = [...pool].sort((a, b) => {
    const rank = (voice: SpeechSynthesisVoice) => {
      const inferred = inferVoiceGender(voice);
      const name = voice.name.toLowerCase();
      let score = 8;
      if (inferred === gender) score = 0;
      else if (inferred === 'unknown') score = 4;
      else score = 10;
      if (/natural|neural|google|microsoft/.test(name)) score -= 1;
      if (voice.localService) score -= 0.25;
      if (prefix === 'es' && /es-us|es-mx|es-419/i.test(voice.lang)) {
        score -= 0.5;
      }
      if (prefix === 'ru' && /ru-ru/i.test(voice.lang)) score -= 0.5;
      if (prefix === 'en' && /en-us/i.test(voice.lang)) score -= 0.5;
      return score;
    };
    return rank(a) - rank(b);
  });

  const gendered = scored.find((voice) => inferVoiceGender(voice) === gender);
  return gendered ?? scored[0];
};

const bindVoicesChanged = () => {
  if (voicesLoadBound || !('speechSynthesis' in window)) return;
  voicesLoadBound = true;
  window.speechSynthesis.addEventListener('voiceschanged', () => {
    window.speechSynthesis.getVoices();
  });
};

const cancelBrowserSpeech = () => {
  if (!('speechSynthesis' in window)) return;
  const synthesis = window.speechSynthesis;
  synthesis.pause();
  synthesis.cancel();
};

const speakWithBrowser = (
  trimmed: string,
  generation: number,
  locale: { prefix: string; tag: string },
  gender: TrainingVoiceGender,
  retryWhenVoicesLoad: boolean
) => {
  if (
    typeof window === 'undefined' ||
    !('speechSynthesis' in window) ||
    typeof SpeechSynthesisUtterance === 'undefined'
  ) {
    if (generation === speakGeneration) notifyNarrationUnavailable(true);
    return;
  }

  bindVoicesChanged();
  const voices = window.speechSynthesis.getVoices();
  if (retryWhenVoicesLoad && voices.length === 0) {
    scheduleSpeak(() => speakTrainingNarration(trimmed, false), 180);
    return;
  }

  const utterance = new SpeechSynthesisUtterance(trimmed);
  utterance.lang = locale.tag;
  utterance.rate = 0.92;
  utterance.pitch = 1;
  utterance.volume = 1;
  const voice = pickTrainingVoice(locale.prefix, gender);
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang || locale.tag;
  }

  utterance.onstart = () => {
    if (generation === speakGeneration) notifySpeaking(true);
  };
  utterance.onend = () => {
    if (generation === speakGeneration) notifySpeaking(false);
  };
  utterance.onerror = (event) => {
    if (generation !== speakGeneration) return;
    notifySpeaking(false);
    if (isBrowserSpeechFailure(event?.error)) {
      notifyNarrationUnavailable(true);
    }
  };

  try {
    window.speechSynthesis.resume();
    window.speechSynthesis.speak(utterance);
  } catch {
    if (generation === speakGeneration) {
      notifySpeaking(false);
      notifyNarrationUnavailable(true);
    }
  }
};

/**
 * Browser speech errors that mean the guide really cannot be heard. Being
 * interrupted or cancelled by the next step's narration is not a failure.
 */
export const isBrowserSpeechFailure = (error: unknown) =>
  typeof error === 'string' &&
  error !== 'interrupted' &&
  error !== 'canceled';

const playNeuralAudio = (url: string, generation: number): Promise<boolean> => {
  const audio = getNeuralAudio();
  if (!audio) return Promise.resolve(false);

  return new Promise((resolve) => {
    if (generation !== speakGeneration) {
      resolve(false);
      return;
    }

    let settled = false;
    const finish = (played: boolean) => {
      if (settled) return;
      settled = true;
      resolve(played);
    };

    audio.onplaying = () => {
      if (generation === speakGeneration) notifySpeaking(true);
      finish(true);
    };
    audio.onended = () => {
      if (generation === speakGeneration) notifySpeaking(false);
    };
    audio.onerror = () => {
      if (generation === speakGeneration) notifySpeaking(false);
      finish(false);
    };
    audio.src = url;
    void audio.play().then(
      () => {
        if (generation === speakGeneration) notifySpeaking(true);
        finish(true);
      },
      () => finish(false)
    );
  });
};

const trySpeakNeural = async (
  text: string,
  generation: number,
  language: PreferredLanguage,
  gender: TrainingVoiceGender
): Promise<boolean> => {
  const cacheKey = `${language}:${gender}:${text}`;
  const cachedUrl = neuralAudioCache.get(cacheKey);
  if (cachedUrl) {
    return playNeuralAudio(cachedUrl, generation);
  }

  try {
    const result = await trainingTtsRepository.synthesize({
      text,
      gender,
      language
    });
    if (generation !== speakGeneration) return true;
    if (!result?.audioContent) return false;

    const blob = decodeBase64Audio(
      result.audioContent,
      result.mimeType || 'audio/mpeg'
    );
    const url = URL.createObjectURL(blob);
    rememberNeuralAudio(cacheKey, url);
    return playNeuralAudio(url, generation);
  } catch (error) {
    if (isNeuralTtsDisabledStatus(error)) {
      neuralTtsUnavailable = true;
    }
    return false;
  }
};

export const isTrainingNarrationActive = () => {
  if (neuralAudio && !neuralAudio.paused && !neuralAudio.ended) return true;
  if (!('speechSynthesis' in window)) return false;
  return window.speechSynthesis.speaking || window.speechSynthesis.pending;
};

export const speakTrainingNarration = (
  text: string,
  retryWhenVoicesLoad = true
) => {
  const trimmed = text.trim();
  if (!trimmed) return;

  speakGeneration += 1;
  const generation = speakGeneration;
  clearPendingSpeakTimeouts();
  stopNeuralAudio();
  cancelBrowserSpeech();
  notifySpeaking(false);

  const locale = resolveSpeechLocale();
  const gender = getTrainingVoiceGender();
  const language = normalizePreferredLanguage(locale.prefix);

  const speakNow = () => {
    if (generation !== speakGeneration) return;

    if (neuralTtsUnavailable) {
      speakWithBrowser(
        trimmed,
        generation,
        locale,
        gender,
        retryWhenVoicesLoad
      );
      return;
    }

    void trySpeakNeural(trimmed, generation, language, gender).then(
      (played) => {
        if (generation !== speakGeneration) return;
        if (played) return;
        speakWithBrowser(
          trimmed,
          generation,
          locale,
          gender,
          retryWhenVoicesLoad
        );
      }
    );
  };

  // Chrome often drops speak() if it runs in the same tick as cancel().
  scheduleSpeak(speakNow, 70);
};

export const scheduleTrainingNarration = (text: string, delayMs = 160) => {
  scheduleSpeak(() => speakTrainingNarration(text), delayMs);
};

export const cancelTrainingNarration = () => {
  speakGeneration += 1;
  clearPendingSpeakTimeouts();
  stopNeuralAudio();
  notifySpeaking(false);
  notifyNarrationUnavailable(false);
  cancelBrowserSpeech();
};

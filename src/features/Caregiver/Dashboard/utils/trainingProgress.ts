import { VISIBLE_TRAINING_MODULES } from '@features/Training/dspTrainingShared';

export const TRAINING_STORAGE_KEY = 'dsp-dashboard-training-progress';
export const TRAINING_PROGRESS_EVENT = 'dsp-training-progress-updated';

export const TRAINING_MODULES_TOTAL = VISIBLE_TRAINING_MODULES.length;

export type TrainingProgress = {
  fullCompleted: boolean;
  modulesCompleted: number;
  modulesTotal: number;
};

const defaultProgress: TrainingProgress = {
  fullCompleted: false,
  modulesCompleted: 0,
  modulesTotal: TRAINING_MODULES_TOTAL
};

export const readTrainingProgress = (): TrainingProgress => {
  try {
    const raw = localStorage.getItem(TRAINING_STORAGE_KEY);
    if (!raw) return defaultProgress;
    return { ...defaultProgress, ...JSON.parse(raw) };
  } catch {
    return defaultProgress;
  }
};

export const saveTrainingProgress = (progress: Partial<TrainingProgress>) => {
  const next = { ...readTrainingProgress(), ...progress };
  localStorage.setItem(TRAINING_STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(TRAINING_PROGRESS_EVENT));
};

export const syncTrainingProgressFromWalkthrough = (
  fullCompleted: boolean,
  completedModuleCount: number
) => {
  saveTrainingProgress({
    fullCompleted,
    modulesCompleted: fullCompleted
      ? TRAINING_MODULES_TOTAL
      : completedModuleCount,
    modulesTotal: TRAINING_MODULES_TOTAL
  });
};

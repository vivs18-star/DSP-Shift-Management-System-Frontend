import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren
} from 'react';

import { ROUTES } from '@constant/routesPath';
import {
  readTrainingProgress,
  TRAINING_PROGRESS_EVENT,
  type TrainingProgress
} from '@features/Caregiver/Dashboard/utils/trainingProgress';
import { useLocation, useNavigate } from 'react-router-dom';

import {
  cancelTrainingNarration,
  clearOpenTrainingSelectionModal,
  getTrainingModulePath,
  markOpenTrainingSelectionModal,
  markTrainingAudioUnlocked,
  persistActiveTrainingSession,
  shouldOpenTrainingSelectionModal,
  type TrainingModule
} from './dspTrainingShared';
import DspTrainingStartModal from './DspTrainingStartModal';

type DspTrainingModalContextValue = {
  openTrainingModal: () => void;
  closeTrainingModal: () => void;
};

const DspTrainingModalContext =
  createContext<DspTrainingModalContextValue | null>(null);

export const useDspTrainingModal = () => {
  const context = useContext(DspTrainingModalContext);
  if (!context) {
    throw new Error(
      'useDspTrainingModal must be used within DspTrainingModalProvider'
    );
  }
  return context;
};

const DspTrainingModalProvider = ({ children }: PropsWithChildren) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [progress, setProgress] =
    useState<TrainingProgress>(readTrainingProgress);

  useEffect(() => {
    const refresh = () => setProgress(readTrainingProgress());
    refresh();
    window.addEventListener(TRAINING_PROGRESS_EVENT, refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.removeEventListener(TRAINING_PROGRESS_EVENT, refresh);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  useEffect(() => {
    const fromState = Boolean(
      (location.state as { openTrainingModal?: boolean } | null)
        ?.openTrainingModal
    );
    const fromFlag = shouldOpenTrainingSelectionModal();
    if (!fromState && !fromFlag) return;

    if (fromState) {
      markOpenTrainingSelectionModal();
      navigate(location.pathname, { replace: true, state: null });
    }
    setIsOpen(true);
  }, [location.pathname, location.state, navigate]);

  const openTrainingModal = useCallback(() => setIsOpen(true), []);
  const closeTrainingModal = useCallback(() => {
    cancelTrainingNarration();
    clearOpenTrainingSelectionModal();
    setIsOpen(false);
  }, []);

  const launchFullTraining = useCallback(() => {
    markTrainingAudioUnlocked();
    persistActiveTrainingSession('full');
    clearOpenTrainingSelectionModal();
    setIsOpen(false);
    navigate(`${ROUTES.DSP_TRAINING.path}?mode=full`);
  }, [navigate]);

  const launchModuleTraining = useCallback(
    (module: TrainingModule) => {
      markTrainingAudioUnlocked();
      persistActiveTrainingSession('module', module);
      clearOpenTrainingSelectionModal();
      setIsOpen(false);
      navigate(`${getTrainingModulePath(module)}?mode=module`);
    },
    [navigate]
  );

  const value = useMemo(
    () => ({ openTrainingModal, closeTrainingModal }),
    [closeTrainingModal, openTrainingModal]
  );

  return (
    <DspTrainingModalContext.Provider value={value}>
      {children}
      <DspTrainingStartModal
        isOpen={isOpen}
        onClose={closeTrainingModal}
        onStartFull={launchFullTraining}
        onStartModule={launchModuleTraining}
        fullTrainingCompleted={progress.fullCompleted}
        completedModuleCount={progress.modulesCompleted}
        modulesTotal={progress.modulesTotal}
      />
    </DspTrainingModalContext.Provider>
  );
};

export default DspTrainingModalProvider;

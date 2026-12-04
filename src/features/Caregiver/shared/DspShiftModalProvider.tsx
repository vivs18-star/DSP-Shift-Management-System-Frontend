import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type PropsWithChildren
} from 'react';

import { useRequestBlackoutException } from '@api/blackoutTime';
import { useGetOrganizationSettings } from '@api/organization';
import { queryClient } from '@api/QueryProvider';
import { isFamilyPortalRole } from '@api/types/user.dto';
import { useGetMyProfile } from '@api/user';
import { SHIFT_STATUS } from '@constant/index';
import { ROUTES } from '@constant/routesPath';
import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import TextArea from '@lib/Common/Textarea';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import { isAxiosError } from 'axios';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { getAllForms } from '@/db';
import {
  BlackoutClockInError,
  CareChangeClockInError,
  notifyCareChangeAckRequired,
  showToast
} from '@/helper';

import ClockInWizardModal, {
  type ClockInWizardBlackoutRequired,
  type ClockInWizardResult
} from './ClockInWizardModal';
import { getDspClockInError } from './dspClockInPolicy';
import DspQueuedShiftModal from './DspQueuedShiftModal';
import DspShiftDetailsModal from './DspShiftDetailsModal';
import DspShiftFormModal from './DspShiftFormModal';
import {
  resolveShiftModalIntent,
  type CompletedShiftsLockSettings,
  type DspShiftModalIntent,
  type ShiftModalTarget
} from './dspShiftModalUtils';
import { startShiftFromClockInWizard } from './startShiftFromClockInWizard';

type DspShiftModalState = {
  isOpen: boolean;
  intent: DspShiftModalIntent;
  shiftId: string | null;
  clientId?: string;
  initialAddress?: string;
  initialLatitude?: number;
  initialLongitude?: number;
  initialGpsAccuracy?: number;
};

type BlackoutPromptState = {
  blackoutId: string;
  reason: string;
  clientId: string;
};

type DspShiftModalContextValue = {
  openCreateShift: (clientId?: string) => void | Promise<void>;
  openShift: (shift: ShiftModalTarget) => void;
  closeShiftModal: () => void;
  /** True while Clock In wizard is open / busy starting the shift. */
  isLocationGating: boolean;
  /** Open the shared clock-out confirm flow for the active RUNNING shift. */
  requestClockOut: (shiftId: string) => void;
  clockOutRequestId: string | null;
  clearClockOutRequest: () => void;
  /** True while clock-out is requested, prechecking, confirming, or submitting. */
  isClockOutInProgress: boolean;
  setClockOutInProgress: (inProgress: boolean) => void;
};

const closedState: DspShiftModalState = {
  isOpen: false,
  intent: 'create',
  shiftId: null,
  clientId: undefined
};

const formModalIntents = new Set<DspShiftModalIntent>([
  'create',
  'edit',
  'ongoing'
]);

const DspShiftModalContext = createContext<DspShiftModalContextValue | null>(
  null
);

export function DspShiftModalProvider({ children }: PropsWithChildren) {
  const { t } = useTranslation('dsp');
  const authUser = useAppSelector(currentUser);
  const { data: profile } = useGetMyProfile();
  const allowOneToTwoCare =
    (profile?.allowOneToTwoCare ?? authUser.allowOneToTwoCare) === true;
  const isFamilyPortal = isFamilyPortalRole(authUser?.role?.slug);
  const { data: lockSettings } = useGetOrganizationSettings({
    enabled: !isFamilyPortal
  });
  const [modalState, setModalState] = useState<DspShiftModalState>(closedState);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardClientId, setWizardClientId] = useState<string | undefined>();
  const [isStartingShift, setIsStartingShift] = useState(false);
  const [clockOutRequestId, setClockOutRequestId] = useState<string | null>(
    null
  );
  const [clockOutBusy, setClockOutBusy] = useState(false);
  const [blackoutPrompt, setBlackoutPrompt] =
    useState<BlackoutPromptState | null>(null);
  const [blackoutExplanation, setBlackoutExplanation] = useState('');
  const requestBlackoutException = useRequestBlackoutException();
  const navigate = useNavigate();

  const closeShiftModal = useCallback(() => {
    setModalState(closedState);
  }, []);

  const refreshVisits = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['local-visits'] });
  }, []);

  const openModal = useCallback(
    (intent: DspShiftModalIntent, shiftId: string, clientId?: string) => {
      setModalState({
        isOpen: true,
        intent,
        shiftId,
        clientId
      });
    },
    []
  );

  const openCreateShift = useCallback(
    async (clientId?: string) => {
      if (isStartingShift) return;
      const error = getDspClockInError(
        await getAllForms(),
        allowOneToTwoCare,
        clientId
      );
      if (error) {
        showToast(error, 'ERROR');
        return;
      }
      setWizardClientId(clientId);
      setWizardOpen(true);
    },
    [isStartingShift, allowOneToTwoCare]
  );

  const handleWizardComplete = useCallback(
    async (result: ClockInWizardResult) => {
      setWizardOpen(false);
      setIsStartingShift(true);
      try {
        const error = getDspClockInError(
          await getAllForms(),
          allowOneToTwoCare,
          result.clientId
        );
        if (error) throw new Error(error);
        const started = await startShiftFromClockInWizard(result);
        await refreshVisits();

        if (started.status === SHIFT_STATUS.PENDING_CLOCKIN) {
          const queuedPath = ROUTES.QUEUED_SHIFT.navigatePath?.(started.id);
          if (queuedPath) navigate(queuedPath);
          return;
        }

        navigate(
          `${ROUTES.DSP_CURRENT_SHIFT.path}?visitId=${encodeURIComponent(started.id)}`
        );
      } catch (err) {
        // Safety net if blackout was missed at client-select (e.g. check failed).
        if (err instanceof BlackoutClockInError) {
          setWizardClientId(err.clientId);
          setWizardOpen(true);
          setBlackoutPrompt({
            blackoutId: err.blackoutId,
            reason: err.reason,
            clientId: err.clientId
          });
          setBlackoutExplanation('');
          return;
        }
        if (err instanceof CareChangeClockInError) {
          notifyCareChangeAckRequired();
          return;
        }
        showToast(
          err instanceof Error ? err.message : t('clockInWizard.clockInFailed'),
          'ERROR'
        );
      } finally {
        setIsStartingShift(false);
      }
    },
    [allowOneToTwoCare, navigate, refreshVisits, t]
  );

  const handleBlackoutRequired = useCallback(
    (details: ClockInWizardBlackoutRequired) => {
      // Keep the clock-in wizard open on the client list; location resumes only
      // after an admin-approved exception (DSP selects the client again).
      setBlackoutPrompt(details);
      setBlackoutExplanation('');
    },
    []
  );

  const openShift = useCallback(
    (shift: ShiftModalTarget) => {
      const resolution = resolveShiftModalIntent(
        shift,
        lockSettings as CompletedShiftsLockSettings | null | undefined
      );
      const shiftId = String(shift.id ?? shift.tempId ?? '');
      if (!shiftId || !resolution) return;

      openModal(resolution, shiftId);
    },
    [lockSettings, openModal]
  );

  const handleSaved = useCallback(
    async (result: { id?: string; status?: string }) => {
      await refreshVisits();

      if (result.status === SHIFT_STATUS.PENDING_CLOCKIN && result.id) {
        openModal('queued', result.id);
        return;
      }

      if (
        result.status === SHIFT_STATUS.RUNNING &&
        result.id &&
        (modalState.intent === 'create' || modalState.intent === 'ongoing')
      ) {
        closeShiftModal();
        navigate(
          `${ROUTES.DSP_CURRENT_SHIFT.path}?visitId=${encodeURIComponent(result.id)}`
        );
        return;
      }

      closeShiftModal();
    },
    [closeShiftModal, modalState.intent, navigate, openModal, refreshVisits]
  );

  const handleQueuedActivated = useCallback(
    (shiftId: string) => {
      closeShiftModal();
      navigate(
        `${ROUTES.DSP_CURRENT_SHIFT.path}?visitId=${encodeURIComponent(shiftId)}`
      );
    },
    [closeShiftModal, navigate]
  );

  const requestClockOut = useCallback((shiftId: string) => {
    setClockOutRequestId(shiftId);
  }, []);

  const clearClockOutRequest = useCallback(() => {
    setClockOutRequestId(null);
  }, []);

  const setClockOutInProgress = useCallback((inProgress: boolean) => {
    setClockOutBusy(inProgress);
  }, []);

  const submitBlackoutException = useCallback(() => {
    if (!blackoutPrompt) return;
    if (blackoutExplanation.trim().length < 3) {
      showToast(t('newShift.blackout.explanationRequired'), 'ERROR');
      return;
    }
    requestBlackoutException
      .mutateAsync({
        blackoutId: blackoutPrompt.blackoutId,
        clientId: blackoutPrompt.clientId,
        explanation: blackoutExplanation.trim()
      })
      .then(() => {
        showToast(
          t('newShift.blackout.requestSubmittedContinue', {
            defaultValue:
              'Exception request sent. After an admin approves it, select the client again to continue clock-in.'
          }),
          'SUCCESS'
        );
        setBlackoutPrompt(null);
        setBlackoutExplanation('');
      })
      .catch((error: unknown) => {
        const responseMessage = isAxiosError(error)
          ? error.response?.data?.message
          : undefined;
        const message =
          typeof responseMessage === 'string'
            ? responseMessage
            : responseMessage &&
                typeof responseMessage === 'object' &&
                'message' in responseMessage &&
                typeof responseMessage.message === 'string'
              ? responseMessage.message
              : t('newShift.blackout.requestFailed');
        showToast(message, 'ERROR');
      });
  }, [blackoutExplanation, blackoutPrompt, requestBlackoutException, t]);

  const value = useMemo(
    () => ({
      openCreateShift,
      openShift,
      closeShiftModal,
      isLocationGating: wizardOpen || isStartingShift,
      requestClockOut,
      clockOutRequestId,
      clearClockOutRequest,
      isClockOutInProgress: clockOutBusy || Boolean(clockOutRequestId),
      setClockOutInProgress
    }),
    [
      clearClockOutRequest,
      clockOutBusy,
      clockOutRequestId,
      closeShiftModal,
      isStartingShift,
      openCreateShift,
      openShift,
      requestClockOut,
      setClockOutInProgress,
      wizardOpen
    ]
  );

  // Create intent is handled by the wizard + direct start; form modal is for
  // edit / ongoing only.
  const showFormModal =
    modalState.isOpen &&
    (modalState.intent === 'edit' || modalState.intent === 'ongoing');
  const showQueuedModal = modalState.isOpen && modalState.intent === 'queued';
  const showDetailsModal = modalState.isOpen && modalState.intent === 'view';

  return (
    <DspShiftModalContext.Provider value={value}>
      {children}
      <ClockInWizardModal
        isOpen={wizardOpen}
        initialClientId={wizardClientId}
        onClose={() => setWizardOpen(false)}
        onComplete={(result) => void handleWizardComplete(result)}
        onBlackoutRequired={handleBlackoutRequired}
      />
      <DspShiftFormModal
        isOpen={showFormModal}
        intent={
          formModalIntents.has(modalState.intent) ? modalState.intent : 'edit'
        }
        shiftId={modalState.shiftId}
        clientId={modalState.clientId}
        onClose={closeShiftModal}
        onSaved={handleSaved}
      />
      <DspQueuedShiftModal
        isOpen={showQueuedModal}
        shiftId={modalState.shiftId}
        onClose={closeShiftModal}
        onActivated={handleQueuedActivated}
      />
      <DspShiftDetailsModal
        isOpen={showDetailsModal}
        shiftId={modalState.shiftId}
        onClose={closeShiftModal}
      />
      <Modal
        isOpen={Boolean(blackoutPrompt)}
        onClose={() => setBlackoutPrompt(null)}
        title={t('newShift.blackout.title')}
        width="sm"
        footer={
          <div className="flex w-full justify-between gap-3">
            <Button
              variant="outline"
              title={t('newShift.blackout.cancel')}
              onClick={() => setBlackoutPrompt(null)}
              className="rounded-10px px-5"
            />
            <Button
              variant="filled"
              title={t('newShift.blackout.submit')}
              isLoading={requestBlackoutException.isPending}
              onClick={submitBlackoutException}
              className="rounded-10px px-5"
            />
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-sm text-foreground">
            {t('newShift.blackout.description', {
              reason: blackoutPrompt?.reason
            })}
          </p>
          <TextArea
            name="blackoutExplanation"
            label={t('newShift.blackout.explanationLabel')}
            isRequired
            value={blackoutExplanation}
            onChange={(e) => setBlackoutExplanation(e.target.value)}
            placeholder={t('newShift.blackout.explanationPlaceholder')}
            rows={4}
          />
        </div>
      </Modal>
    </DspShiftModalContext.Provider>
  );
}

export function useDspShiftModal(): DspShiftModalContextValue {
  const { t } = useTranslation('dsp');
  const context = useContext(DspShiftModalContext);
  if (!context) {
    return {
      openCreateShift: () => {
        showToast(t('shiftModal.unavailable.clockIn'), 'ERROR');
      },
      openShift: () => {
        showToast(t('shiftModal.unavailable.actions'), 'ERROR');
      },
      closeShiftModal: () => {},
      isLocationGating: false,
      requestClockOut: () => {
        showToast(t('shiftModal.unavailable.clockOut'), 'ERROR');
      },
      clockOutRequestId: null,
      clearClockOutRequest: () => {},
      isClockOutInProgress: false,
      setClockOutInProgress: () => {}
    };
  }
  return context;
}

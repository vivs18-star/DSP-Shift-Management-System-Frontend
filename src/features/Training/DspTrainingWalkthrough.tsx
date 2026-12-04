import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type Dispatch,
  type SetStateAction
} from 'react';

import Logo from '@components/Header/Components/Logo';
import { ROUTES } from '@constant/routesPath';
import { actionCenterTokens } from '@features/admin/ActionCenter/utils/actionCenterTokens';
import FormRenderer from '@features/admin/FormBuilder/PreviewPage/components/FormRenderer';
import DspBadge from '@features/Caregiver/Dashboard/components/DspBadge';
import DspPrimaryButton from '@features/Caregiver/Dashboard/components/DspPrimaryButton';
import { dspDashboardTokens } from '@features/Caregiver/Dashboard/utils/dashboardTokens';
import { syncTrainingProgressFromWalkthrough } from '@features/Caregiver/Dashboard/utils/trainingProgress';
import { dspFormsTokens } from '@features/Caregiver/Forms/utils/dspFormsTokens';
import DspChatAvatar from '@features/Caregiver/Messages/components/DspChatAvatar';
import { dspMessagesTokens } from '@features/Caregiver/Messages/utils/dspMessagesTokens';
import { useResponsiveLayout } from '@hooks/useResponsiveLayout';
import Button from '@lib/Common/Button';
import { Icon, type IconNameType } from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import clsx from 'clsx';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import {
  useLocation,
  useNavigate,
  useNavigationType,
  useSearchParams
} from 'react-router-dom';

import {
  COACH_POPUP_FALLBACK_HEIGHT,
  COACH_POPUP_MOBILE_BREAKPOINT,
  getCoachPopupPosition,
  getMobileCoachPopupPosition
} from './coachPopupPosition';
import {
  cancelTrainingNarration,
  clearTrainingLaunchSession,
  DEFAULT_TRAINING_MODULE,
  consumeTrainingAudioHandoff,
  getModuleItems,
  getTrainingModulePath,
  isTrainingAudioUnlocked,
  markOpenTrainingSelectionModal,
  markTrainingAudioUnlocked,
  markTrainingLaunchedFromHub,
  OPEN_TRAINING_MODAL_STATE,
  parseTrainingModuleFromPath,
  persistActiveTrainingSession,
  readPersistedTrainingSession,
  scheduleTrainingNarration,
  SHOW_LEGACY_TRAINING_PAGES,
  shouldReturnToTrainingHub,
  speakTrainingNarration,
  getTrainingVoiceGender,
  subscribeTrainingVoiceGender,
  trainingUiTokens,
  VISIBLE_TRAINING_MODULES,
  type TrainingModule,
  type TrainingMode
} from './dspTrainingShared';
import {
  TrainingAudioSwitch,
  TrainingThemeToggle,
  TrainingVoiceGenderSwitch,
  TrainingVoiceGuideChip
} from './TrainingChromeControls';
import {
  TrainingCurrentShiftPanel,
  TrainingEventsPanel,
  TrainingHubPanel,
  TrainingMainPanel,
  TrainingTicketsPanel
} from './TrainingHubScreens';

import type {
  FormSubmissionData,
  FormTemplateSchema
} from '@features/admin/FormBuilder/api/types';
import type { TFunction } from 'i18next';

type CompletedModules = Record<TrainingModule, boolean>;

type TrainingConversationId = 'dwayne' | 'martin' | 'super-admin';

type DashboardTab = 'myClients' | 'recentShifts';

type DemoState = {
  activeModule: TrainingModule;
  dashboardTab: DashboardTab;
  shiftModalOpen: boolean;
  shiftScheduled: boolean;
  selectedConversationId: TrainingConversationId | null;
  messageNewModalOpen: boolean;
  messageSearchOpen: boolean;
  messageSent: boolean;
  actionReviewed: boolean;
  formOpened: boolean;
  formSubmitted: boolean;
};

type TrainingStep = {
  id: string;
  module: TrainingModule;
  targetId: string;
  title: string;
  description: string;
  instruction: string;
  actionLabel?: string;
  audioText: string;
  applyAction?: (state: DemoState) => DemoState;
};

type TargetRect = {
  top: number;
  left: number;
  width: number;
  height: number;
};

const emptyCompletedModules = (): CompletedModules => ({
  dashboard: false,
  shifts: false,
  main: false,
  events: false,
  'current-shift': false,
  messages: false,
  'action-center': false,
  forms: false,
  'training-hub': false,
  'my-tickets': false
});

const initialDemoState: DemoState = {
  activeModule: DEFAULT_TRAINING_MODULE,
  dashboardTab: 'myClients',
  shiftModalOpen: false,
  shiftScheduled: false,
  selectedConversationId: null,
  messageNewModalOpen: false,
  messageSearchOpen: false,
  messageSent: false,
  actionReviewed: false,
  formOpened: false,
  formSubmitted: false
};

const initialCompletedModules: CompletedModules = emptyCompletedModules();

const getTrainingFormSchema = (t: TFunction<'dsp'>): FormTemplateSchema => ({
  fields: [
    {
      id: 'section-basic',
      type: 'section_header',
      label: t('training.formFields.sectionTitle'),
      required: false,
      order: 1,
      appearance: { headingLevel: 'h3', textAlign: 'left' }
    },
    {
      id: 'instructions-review',
      type: 'instructions',
      label: t('training.formFields.instructions'),
      helpText: t('training.formFields.instructionsHelp'),
      required: false,
      order: 2,
      appearance: { tone: 'info', textAlign: 'left' }
    },
    {
      id: 'dspName',
      type: 'text',
      label: t('training.formFields.dspName'),
      placeholder: t('training.formFields.dspNamePlaceholder'),
      required: true,
      order: 3
    },
    {
      id: 'clientName',
      type: 'text',
      label: t('training.formFields.client'),
      placeholder: t('training.formFields.clientPlaceholder'),
      required: true,
      order: 4
    },
    {
      id: 'shiftDate',
      type: 'date',
      label: t('training.formFields.shiftDate'),
      required: true,
      order: 5,
      appearance: { dateFormat: 'MM/DD/YYYY' }
    },
    {
      id: 'arrivalTime',
      type: 'time',
      label: t('training.formFields.arrivalTime'),
      required: true,
      order: 6,
      validations: { timeStep: 15 }
    },
    {
      id: 'serviceHours',
      type: 'number',
      label: t('training.formFields.serviceHours'),
      placeholder: t('training.formFields.serviceHoursPlaceholder'),
      required: true,
      order: 7,
      validations: { min: 0, max: 24 }
    },
    {
      id: 'responsibilities',
      type: 'textarea',
      label: t('training.formFields.responsibilities'),
      placeholder: t('training.formFields.responsibilitiesPlaceholder'),
      helpText: t('training.formFields.responsibilitiesHelp'),
      required: true,
      order: 8
    },
    {
      id: 'completedChecks',
      type: 'checkbox',
      label: t('training.formFields.completedChecks'),
      required: true,
      options: [
        { label: t('training.formFields.careNotes'), value: 'care-notes' },
        { label: t('training.formFields.safetyPlan'), value: 'safety-plan' },
        {
          label: t('training.formFields.communication'),
          value: 'communication'
        }
      ],
      appearance: { choiceLayout: 'vertical' },
      order: 9
    },
    {
      id: 'supportNeeded',
      type: 'radio',
      label: t('training.formFields.supportNeeded'),
      required: true,
      options: [
        { label: t('training.formFields.noFollowUp'), value: 'no' },
        { label: t('training.formFields.yesFollowUp'), value: 'yes' }
      ],
      appearance: { choiceLayout: 'vertical' },
      order: 10
    },
    {
      id: 'shiftOutcome',
      type: 'select',
      label: t('training.formFields.shiftOutcome'),
      placeholder: t('training.formFields.selectOutcome'),
      required: true,
      options: [
        {
          label: t('training.formFields.completedScheduled'),
          value: 'completed'
        },
        {
          label: t('training.formFields.completedWithNotes'),
          value: 'completed-with-notes'
        },
        { label: t('training.formFields.needsReview'), value: 'needs-review' }
      ],
      order: 11
    },
    {
      id: 'visitPhoto',
      type: 'file_upload',
      label: t('training.formFields.visitAttachment'),
      helpText: t('training.formFields.visitAttachmentHelp'),
      required: false,
      order: 12,
      validations: { accept: 'image/*,.pdf', maxFiles: 1, maxFileSizeMb: 5 }
    },
    {
      id: 'dspSignature',
      type: 'signature',
      label: t('training.formFields.dspSignature'),
      required: true,
      order: 13
    }
  ]
});

const getTrainingFormInitialValues = (
  t: TFunction<'dsp'>
): FormSubmissionData => ({
  dspName: 'Taylor DSP',
  clientName: 'Jordan Lee',
  shiftDate: '2026-06-17',
  arrivalTime: '09:00',
  serviceHours: 4,
  responsibilities: t('training.formFields.sampleResponsibilities'),
  completedChecks: ['care-notes', 'safety-plan', 'communication'],
  supportNeeded: 'no',
  shiftOutcome: 'completed'
});

type TrainingStepDef = {
  id: string;
  module: TrainingModule;
  targetId: string;
  applyAction?: (state: DemoState) => DemoState;
};

const TRAINING_STEP_DEFS: TrainingStepDef[] = [
  { id: 'main-hero', module: 'main', targetId: 'main-hero' },
  {
    id: 'main-date-chip',
    module: 'main',
    targetId: 'main-date-chip'
  },
  {
    id: 'main-clock-in-bar',
    module: 'main',
    targetId: 'main-clock-in-bar'
  },
  {
    id: 'main-announcements',
    module: 'main',
    targetId: 'main-announcements'
  },
  {
    id: 'open-events',
    module: 'events',
    targetId: 'sidebar-events',
    applyAction: (state) => ({ ...state, activeModule: 'events' })
  },
  {
    id: 'events-calendar',
    module: 'events',
    targetId: 'events-calendar-section'
  },
  {
    id: 'events-sync',
    module: 'events',
    targetId: 'events-sync-button'
  },
  {
    id: 'open-current-shift',
    module: 'current-shift',
    targetId: 'sidebar-current-shift',
    applyAction: (state) => ({ ...state, activeModule: 'current-shift' })
  },
  {
    id: 'current-shift-empty',
    module: 'current-shift',
    targetId: 'current-shift-empty-section'
  },
  {
    id: 'current-shift-add-time-entry',
    module: 'current-shift',
    targetId: 'current-shift-add-time-entry'
  },
  {
    id: 'current-shift-list',
    module: 'current-shift',
    targetId: 'current-shift-list'
  },
  {
    id: 'current-shift-previous-session',
    module: 'current-shift',
    targetId: 'current-shift-previous-session'
  },
  {
    id: 'current-shift-notepad',
    module: 'current-shift',
    targetId: 'current-shift-notepad'
  },
  {
    id: 'current-shift-checklist',
    module: 'current-shift',
    targetId: 'current-shift-checklist'
  },
  {
    id: 'current-shift-ai-summary',
    module: 'current-shift',
    targetId: 'current-shift-ai-summary'
  },
  {
    id: 'current-shift-notes',
    module: 'current-shift',
    targetId: 'current-shift-notes'
  },
  {
    id: 'current-shift-medical-visits',
    module: 'current-shift',
    targetId: 'current-shift-medical-visits'
  },
  {
    id: 'current-shift-review-plans',
    module: 'current-shift',
    targetId: 'current-shift-review-plans'
  },
  {
    id: 'current-shift-report-incident',
    module: 'current-shift',
    targetId: 'current-shift-report-incident'
  },
  {
    id: 'current-shift-photo',
    module: 'current-shift',
    targetId: 'current-shift-photo'
  },
  {
    id: 'current-shift-clock-out',
    module: 'current-shift',
    targetId: 'current-shift-clock-out'
  },
  { id: 'dashboard-hero', module: 'dashboard', targetId: 'dashboard-hero' },
  {
    id: 'dashboard-training-widget',
    module: 'dashboard',
    targetId: 'dashboard-training-widget'
  },
  {
    id: 'dashboard-shift-handover',
    module: 'dashboard',
    targetId: 'dashboard-shift-handover'
  },
  { id: 'dashboard-stats', module: 'dashboard', targetId: 'dashboard-stats' },
  {
    id: 'dashboard-active-shift',
    module: 'dashboard',
    targetId: 'dashboard-active-shift'
  },
  {
    id: 'dashboard-my-clients',
    module: 'dashboard',
    targetId: 'dashboard-tab-my-clients'
  },
  {
    id: 'dashboard-recent-shifts',
    module: 'dashboard',
    targetId: 'dashboard-tab-recent-shifts',
    applyAction: (state) => ({
      ...state,
      activeModule: 'dashboard',
      dashboardTab: 'recentShifts'
    })
  },
  {
    id: 'dashboard-quick-actions',
    module: 'dashboard',
    targetId: 'dashboard-quick-actions'
  },
  {
    id: 'dashboard-my-actions',
    module: 'dashboard',
    targetId: 'dashboard-my-actions'
  },
  {
    id: 'open-shifts',
    module: 'shifts',
    targetId: 'sidebar-shifts',
    applyAction: (state) => ({
      ...state,
      activeModule: 'shifts',
      shiftModalOpen: false,
      shiftScheduled: false
    })
  },
  {
    id: 'my-shift-stats',
    module: 'shifts',
    targetId: 'my-shift-stats-section'
  },
  {
    id: 'my-shift-active',
    module: 'shifts',
    targetId: 'my-shift-active-section'
  },
  {
    id: 'my-shift-timeline',
    module: 'shifts',
    targetId: 'my-shift-timeline-section'
  },
  {
    id: 'my-shift-upcoming',
    module: 'shifts',
    targetId: 'my-shift-upcoming-section'
  },
  {
    id: 'my-shift-notes',
    module: 'shifts',
    targetId: 'my-shift-notes-section'
  },
  {
    id: 'header-time-card-adjustment',
    module: 'shifts',
    targetId: 'header-time-card-adjustment-button'
  },
  {
    id: 'header-clock-in',
    module: 'shifts',
    targetId: 'header-clock-in-button',
    applyAction: (state) => ({
      ...state,
      activeModule: 'shifts',
      shiftModalOpen: true
    })
  },
  {
    id: 'shift-modal-client',
    module: 'shifts',
    targetId: 'shift-modal-client-field'
  },
  {
    id: 'shift-modal-timing',
    module: 'shifts',
    targetId: 'shift-modal-timing-fields'
  },
  {
    id: 'shift-modal-service',
    module: 'shifts',
    targetId: 'shift-modal-service-field'
  },
  {
    id: 'shift-modal-notes',
    module: 'shifts',
    targetId: 'shift-modal-notes-field'
  },
  {
    id: 'shift-modal-photo',
    module: 'shifts',
    targetId: 'shift-modal-photo-field'
  },
  {
    id: 'shift-modal-checklist',
    module: 'shifts',
    targetId: 'shift-modal-checklist-field'
  },
  {
    id: 'shift-modal-acknowledgment',
    module: 'shifts',
    targetId: 'shift-modal-acknowledgment-field'
  },
  {
    id: 'shift-modal-schedule',
    module: 'shifts',
    targetId: 'shift-modal-schedule-button',
    applyAction: (state) => ({
      ...state,
      activeModule: 'shifts',
      shiftModalOpen: false,
      shiftScheduled: true
    })
  },
  {
    id: 'open-messages',
    module: 'messages',
    targetId: 'sidebar-messages',
    applyAction: (state) => ({
      ...state,
      activeModule: 'messages',
      selectedConversationId: null,
      messageNewModalOpen: false,
      messageSearchOpen: false,
      messageSent: false
    })
  },
  { id: 'message-sidebar', module: 'messages', targetId: 'message-sidebar' },
  {
    id: 'message-new-message',
    module: 'messages',
    targetId: 'message-new-message-button',
    applyAction: (state) => ({
      ...state,
      activeModule: 'messages',
      messageNewModalOpen: true
    })
  },
  {
    id: 'message-new-modal-recipients',
    module: 'messages',
    targetId: 'message-new-modal-recipients'
  },
  {
    id: 'message-new-modal-details',
    module: 'messages',
    targetId: 'message-new-modal-details'
  },
  {
    id: 'message-new-modal-send',
    module: 'messages',
    targetId: 'message-new-modal-send-button',
    applyAction: (state) => ({
      ...state,
      messageNewModalOpen: false,
      selectedConversationId: 'dwayne'
    })
  },
  {
    id: 'message-search',
    module: 'messages',
    targetId: 'message-search-toggle',
    applyAction: (state) => ({ ...state, messageSearchOpen: true })
  },
  {
    id: 'message-select-conversation',
    module: 'messages',
    targetId: 'message-conversation-dwayne',
    applyAction: (state) => ({ ...state, selectedConversationId: 'dwayne' })
  },
  {
    id: 'message-connection-banner',
    module: 'messages',
    targetId: 'message-connection-banner'
  },
  {
    id: 'message-read-thread',
    module: 'messages',
    targetId: 'message-thread-area'
  },
  { id: 'message-compose', module: 'messages', targetId: 'message-composer' },
  {
    id: 'send-message',
    module: 'messages',
    targetId: 'message-send-button',
    applyAction: (state) => ({
      ...state,
      activeModule: 'messages',
      messageSent: true
    })
  },
  {
    id: 'open-action-center',
    module: 'action-center',
    targetId: 'sidebar-action-center',
    applyAction: (state) => ({ ...state, activeModule: 'action-center' })
  },
  {
    id: 'action-center-summary',
    module: 'action-center',
    targetId: 'action-center-summary-section'
  },
  {
    id: 'action-center-filters',
    module: 'action-center',
    targetId: 'action-center-filters-section'
  },
  {
    id: 'action-center-tabs',
    module: 'action-center',
    targetId: 'action-center-tabs-section'
  },
  {
    id: 'review-action-alert',
    module: 'action-center',
    targetId: 'action-item',
    applyAction: (state) => ({
      ...state,
      activeModule: 'action-center',
      actionReviewed: true
    })
  },
  {
    id: 'review-action-task',
    module: 'action-center',
    targetId: 'action-task-row'
  },
  {
    id: 'open-forms',
    module: 'forms',
    targetId: 'sidebar-forms',
    applyAction: (state) => ({
      ...state,
      activeModule: 'forms',
      formOpened: false,
      formSubmitted: false
    })
  },
  { id: 'forms-summary', module: 'forms', targetId: 'forms-summary-section' },
  { id: 'forms-filters', module: 'forms', targetId: 'forms-filters-section' },
  { id: 'forms-list-tabs', module: 'forms', targetId: 'forms-list-tabs' },
  {
    id: 'forms-start',
    module: 'forms',
    targetId: 'assigned-form-fill-out',
    applyAction: (state) => ({
      ...state,
      activeModule: 'forms',
      formOpened: true
    })
  },
  {
    id: 'forms-review-fields',
    module: 'forms',
    targetId: 'assigned-form-fields'
  },
  { id: 'forms-submit', module: 'forms', targetId: 'assigned-form-submit' },
  {
    id: 'open-training-hub',
    module: 'training-hub',
    targetId: 'sidebar-training-hub',
    applyAction: (state) => ({ ...state, activeModule: 'training-hub' })
  },
  {
    id: 'training-hub-welcome',
    module: 'training-hub',
    targetId: 'training-hub-welcome'
  },
  {
    id: 'training-hub-search',
    module: 'training-hub',
    targetId: 'training-hub-search'
  },
  {
    id: 'training-hub-categories',
    module: 'training-hub',
    targetId: 'training-hub-categories'
  },
  {
    id: 'training-hub-continue',
    module: 'training-hub',
    targetId: 'training-hub-continue'
  },
  {
    id: 'training-hub-launch',
    module: 'training-hub',
    targetId: 'training-hub-launch'
  },
  {
    id: 'open-my-tickets',
    module: 'my-tickets',
    targetId: 'sidebar-my-tickets',
    applyAction: (state) => ({ ...state, activeModule: 'my-tickets' })
  },
  {
    id: 'my-tickets-list',
    module: 'my-tickets',
    targetId: 'my-tickets-list'
  },
  {
    id: 'my-tickets-open',
    module: 'my-tickets',
    targetId: 'my-tickets-open'
  },
  {
    id: 'my-tickets-reply',
    module: 'my-tickets',
    targetId: 'my-tickets-reply'
  }
];

const isWalkthroughStepVisible = (step: TrainingStepDef) =>
  SHOW_LEGACY_TRAINING_PAGES
    ? step.module !== 'main' &&
      step.module !== 'events' &&
      step.module !== 'current-shift' &&
      step.module !== 'training-hub' &&
      step.module !== 'my-tickets'
    : step.module !== 'dashboard' && step.module !== 'shifts';

const createTrainingSteps = (t: TFunction<'dsp'>): TrainingStep[] =>
  TRAINING_STEP_DEFS.filter(isWalkthroughStepVisible).map((step) => ({
    ...step,
    title: t(`training.steps.${step.id}.title`),
    description: t(`training.steps.${step.id}.description`),
    instruction: t(`training.steps.${step.id}.instruction`),
    actionLabel: t(`training.steps.${step.id}.actionLabel`),
    audioText: t(`training.steps.${step.id}.audioText`)
  }));

const sidebarNavigationStepIds = new Set([
  'open-events',
  'open-current-shift',
  'open-shifts',
  'open-messages',
  'open-action-center',
  'open-forms',
  'open-training-hub',
  'open-my-tickets'
]);

const moduleTrainingSkipStepIds = new Set([
  'open-events',
  'open-current-shift',
  'open-shifts',
  'open-messages',
  'open-action-center',
  'open-forms',
  'open-training-hub',
  'open-my-tickets'
]);

const getModuleTrainingSteps = (
  module: TrainingModule,
  trainingSteps: TrainingStep[]
) =>
  trainingSteps.filter(
    (step) => step.module === module && !moduleTrainingSkipStepIds.has(step.id)
  );

const getInitialDemoStateForModule = (module: TrainingModule): DemoState => ({
  ...initialDemoState,
  activeModule: module,
  ...(module === 'messages'
    ? {
        selectedConversationId: null,
        messageNewModalOpen: false,
        messageSearchOpen: false,
        messageSent: false
      }
    : {})
});

const speak = speakTrainingNarration;

const getStepNarration = (step: TrainingStep) => step.audioText;

const getStepClickLabel = (
  t: TFunction<'dsp'>,
  step: TrainingStep,
  state: DemoState,
  finished: boolean
) => {
  if (finished) return t('training.actions.restartTraining');
  if (step.id === 'send-message' && state.messageSent) {
    return t('training.actions.nextStep');
  }
  if (step.id === 'forms-submit' && state.formSubmitted) {
    return t('training.actions.finish');
  }
  if (step.actionLabel) return step.actionLabel;

  switch (step.targetId) {
    case 'action-item':
      return t('training.actions.actionCenterItem');
    default:
      return step.title;
  }
};

const DspTrainingWalkthrough = () => {
  const { t } = useTranslation('dsp');
  const moduleItems = useMemo(() => getModuleItems(t), [t]);
  const trainingSteps = useMemo(() => createTrainingSteps(t), [t]);

  const navigate = useNavigate();
  const location = useLocation();
  const navigationType = useNavigationType();
  const [searchParams, setSearchParams] = useSearchParams();
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [demoState, setDemoState] = useState<DemoState>(initialDemoState);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [audioUnlocked, setAudioUnlocked] = useState(isTrainingAudioUnlocked);
  const [voiceGender, setVoiceGender] = useState(getTrainingVoiceGender);
  const [finished, setFinished] = useState(false);
  const [trainingMode, setTrainingMode] = useState<TrainingMode | null>(null);
  const [selectedModule, setSelectedModule] = useState<TrainingModule | null>(
    null
  );
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [completedModules, setCompletedModules] = useState<CompletedModules>(
    initialCompletedModules
  );
  const [fullTrainingCompleted, setFullTrainingCompleted] = useState(false);
  const [formsReturnToList, setFormsReturnToList] = useState(false);
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const coachPopupRef = useRef<HTMLDivElement | null>(null);
  const [coachPopupHeight, setCoachPopupHeight] = useState(
    COACH_POPUP_FALLBACK_HEIGHT
  );
  const completionPanelRef = useRef<HTMLDivElement | null>(null);
  const hasLaunchedFromQueryRef = useRef(false);
  const returnToTrainingHubRef = useRef(shouldReturnToTrainingHub());
  const exitTrainingLabel = shouldReturnToTrainingHub()
    ? t('training.actions.backToTrainingHub')
    : t('training.actions.exitTraining');

  useEffect(() => () => cancelTrainingNarration(), []);

  useEffect(() => subscribeTrainingVoiceGender(setVoiceGender), []);

  const activeSteps = useMemo(
    () =>
      trainingMode === 'module' && selectedModule
        ? getModuleTrainingSteps(selectedModule, trainingSteps)
        : trainingSteps,
    [selectedModule, trainingMode, trainingSteps]
  );
  const currentStep = activeSteps[currentStepIndex] ?? activeSteps[0];
  const effectiveTargetId = currentStep.targetId;
  const progress = Math.round(
    ((currentStepIndex + 1) / activeSteps.length) * 100
  );
  const isBackDisabled = currentStepIndex === 0;
  const headerTitle =
    demoState.activeModule === 'shifts'
      ? t('training.myShiftHeader')
      : (moduleItems.find((item) => item.key === demoState.activeModule)
          ?.label ?? t('training.modules.main'));
  const clickLabel = getStepClickLabel(t, currentStep, demoState, finished);
  const isModalGuidedStep =
    currentStep.id.startsWith('message-new-modal') ||
    currentStep.id.startsWith('shift-modal');

  const completedCount = useMemo(
    () =>
      [
        demoState.shiftScheduled,
        demoState.messageSent,
        demoState.actionReviewed,
        demoState.formOpened,
        demoState.formSubmitted
      ].filter(Boolean).length,
    [demoState]
  );
  const completedModuleCount = useMemo(
    () =>
      VISIBLE_TRAINING_MODULES.filter((module) => completedModules[module])
        .length,
    [completedModules]
  );

  const syncTrainingModuleToRoute = useCallback(
    (module: TrainingModule) => {
      if (trainingMode === null) return;

      const nextPath = getTrainingModulePath(module);
      if (location.pathname !== nextPath) {
        navigate(nextPath, { replace: true });
      }
    },
    [location.pathname, navigate, trainingMode]
  );

  const switchTrainingModule = useCallback(
    (module: TrainingModule) => {
      setDemoState((state) => {
        if (state.activeModule === module) return state;

        return {
          ...state,
          activeModule: module
        };
      });
      syncTrainingModuleToRoute(module);
    },
    [syncTrainingModuleToRoute]
  );

  const startTraining = (mode: TrainingMode, module?: TrainingModule) => {
    const nextInitialState =
      mode === 'module' && module
        ? getInitialDemoStateForModule(module)
        : initialDemoState;

    const handedOff = isTrainingAudioUnlocked();
    consumeTrainingAudioHandoff();
    if (handedOff) {
      setAudioUnlocked(true);
    }

    setTrainingMode(mode);
    setSelectedModule(module ?? null);
    setDemoState(nextInitialState);
    setFormsReturnToList(false);
    setCurrentStepIndex(0);
    setFinished(false);
    setShowCompletionModal(false);
    setShowExitConfirm(false);
    setShowResetConfirm(false);
    setTargetRect(null);
    persistActiveTrainingSession(mode, module);
    navigate(
      getTrainingModulePath(
        mode === 'module' && module ? module : DEFAULT_TRAINING_MODULE
      ),
      { replace: true }
    );
  };

  const leaveTraining = (opts?: { openSelectionModal?: boolean }) => {
    const returnToHub = returnToTrainingHubRef.current;
    clearTrainingLaunchSession();
    returnToTrainingHubRef.current = false;
    if (returnToHub) {
      navigate(ROUTES.TRAINING_HUB.path, { replace: true });
      return;
    }
    if (opts?.openSelectionModal) {
      markOpenTrainingSelectionModal();
    }
    navigate(ROUTES.DSP_MAIN.path, {
      replace: true,
      state: opts?.openSelectionModal ? OPEN_TRAINING_MODAL_STATE : undefined
    });
  };

  const backToTrainingSelection = () => {
    cancelTrainingNarration();
    setDemoState(initialDemoState);
    setTrainingMode(null);
    setSelectedModule(null);
    setFormsReturnToList(false);
    setCurrentStepIndex(0);
    setFinished(false);
    setShowCompletionModal(false);
    setShowExitConfirm(false);
    setShowResetConfirm(false);
    setTargetRect(null);
    leaveTraining({ openSelectionModal: true });
  };

  const completeTraining = () => {
    if (trainingMode === 'full') {
      setFullTrainingCompleted(true);
      const nextModules = emptyCompletedModules();
      VISIBLE_TRAINING_MODULES.forEach((module) => {
        nextModules[module] = true;
      });
      setCompletedModules(nextModules);
      syncTrainingProgressFromWalkthrough(
        true,
        VISIBLE_TRAINING_MODULES.length
      );
    } else if (trainingMode === 'module' && selectedModule) {
      const nextModules = { ...completedModules, [selectedModule]: true };
      const moduleCount = VISIBLE_TRAINING_MODULES.filter(
        (module) => nextModules[module]
      ).length;
      setCompletedModules(nextModules);
      syncTrainingProgressFromWalkthrough(fullTrainingCompleted, moduleCount);
    }
    setFinished(true);
    setShowCompletionModal(true);
    cancelTrainingNarration();
    if (audioEnabled && audioUnlocked) {
      scheduleTrainingNarration(t('training.walkthrough.completionAudio'), 100);
    }
  };

  const confirmExitTraining = () => {
    cancelTrainingNarration();
    setDemoState(initialDemoState);
    setTrainingMode(null);
    setSelectedModule(null);
    setFormsReturnToList(false);
    setCurrentStepIndex(0);
    setFinished(false);
    setShowCompletionModal(false);
    setShowExitConfirm(false);
    setShowResetConfirm(false);
    setTargetRect(null);
    leaveTraining();
  };

  const requestExitTraining = () => {
    cancelTrainingNarration();
    setShowResetConfirm(false);
    setShowExitConfirm(true);
  };

  const requestResetTraining = () => {
    cancelTrainingNarration();
    setShowExitConfirm(false);
    setShowResetConfirm(true);
  };

  const confirmResetTraining = () => {
    setShowResetConfirm(false);
    backToTrainingSelection();
  };

  const dismissConfirmOverlay = () => {
    setShowExitConfirm(false);
    setShowResetConfirm(false);
  };

  const isConfirmOverlayOpen = showExitConfirm || showResetConfirm;
  const isTrainingOverlayOpen = showCompletionModal || isConfirmOverlayOpen;

  useEffect(() => {
    if (!isTrainingOverlayOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isTrainingOverlayOpen]);

  useEffect(() => {
    if (hasLaunchedFromQueryRef.current) return;

    const modeParam = searchParams.get('mode');
    const fromHub = searchParams.get('from') === 'training-hub';
    if (fromHub) {
      markTrainingLaunchedFromHub();
      returnToTrainingHubRef.current = true;
    }

    const persisted = readPersistedTrainingSession();
    const mode: TrainingMode | null =
      modeParam === 'full' || modeParam === 'module'
        ? modeParam
        : (persisted.mode ?? 'full');

    const redirectAway = () => {
      hasLaunchedFromQueryRef.current = true;
      leaveTraining({ openSelectionModal: !returnToTrainingHubRef.current });
    };

    const moduleFromPath = parseTrainingModuleFromPath(location.pathname);
    const module =
      mode === 'module'
        ? (moduleFromPath ?? persisted.module ?? undefined)
        : undefined;

    if (mode === 'module' && !module) {
      redirectAway();
      return;
    }

    hasLaunchedFromQueryRef.current = true;
    persistActiveTrainingSession(mode, module);
    // Drop one-shot query params; mode/from survive via sessionStorage for reload.
    if (searchParams.toString()) {
      setSearchParams({}, { replace: true });
    }
    startTraining(mode, module);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- launch once on mount
  }, []);

  useEffect(() => {
    if (trainingMode === null) return;
    if (navigationType !== 'POP') return;

    const moduleFromUrl = parseTrainingModuleFromPath(location.pathname);
    if (!moduleFromUrl || moduleFromUrl === demoState.activeModule) return;

    setDemoState((state) => ({
      ...state,
      activeModule: moduleFromUrl
    }));
  }, [demoState.activeModule, location.pathname, navigationType, trainingMode]);

  useEffect(() => {
    if (trainingMode === null) return;

    const expectedPath = getTrainingModulePath(demoState.activeModule);
    if (location.pathname === expectedPath) return;

    navigate(expectedPath, { replace: true });
  }, [demoState.activeModule, location.pathname, navigate, trainingMode]);

  useEffect(() => {
    if (showCompletionModal || isConfirmOverlayOpen) {
      return;
    }
    const shouldAutoSwitchModule = !sidebarNavigationStepIds.has(
      currentStep.id
    );

    const shiftModalStepIds = [
      'shift-modal-client',
      'shift-modal-timing',
      'shift-modal-service',
      'shift-modal-notes',
      'shift-modal-photo',
      'shift-modal-checklist',
      'shift-modal-acknowledgment',
      'shift-modal-schedule'
    ];
    const formsDetailStepIds = ['forms-review-fields', 'forms-submit'];
    const messageModalStepIds = [
      'message-new-modal-recipients',
      'message-new-modal-details',
      'message-new-modal-send'
    ];
    const messageThreadStepIds = [
      'message-connection-banner',
      'message-read-thread',
      'message-compose',
      'send-message'
    ];
    const messageListStepIds = [
      'open-messages',
      'message-sidebar',
      'message-new-message',
      'message-select-conversation'
    ];
    const messageSearchResetStepIds = [
      'open-messages',
      'message-sidebar',
      'message-new-message',
      'message-search'
    ];
    const nextActiveModule = shouldAutoSwitchModule ? currentStep.module : null;

    setDemoState((state) => {
      const resolvedActiveModule =
        nextActiveModule === null ? state.activeModule : nextActiveModule;

      // Derive every flag that decides which demo UI is mounted from the current
      // step, so stepping backwards restores the view that owns the target.
      const nextShiftModalOpen = shiftModalStepIds.includes(currentStep.id)
        ? true
        : currentStep.module === 'shifts'
          ? false
          : state.shiftModalOpen;
      const nextFormOpened = formsDetailStepIds.includes(currentStep.id)
        ? true
        : currentStep.module === 'forms'
          ? false
          : state.formOpened;
      const nextMessageNewModalOpen = messageModalStepIds.includes(
        currentStep.id
      )
        ? true
        : currentStep.module === 'messages'
          ? false
          : state.messageNewModalOpen;
      const nextSelectedConversationId = messageThreadStepIds.includes(
        currentStep.id
      )
        ? 'dwayne'
        : messageListStepIds.includes(currentStep.id)
          ? null
          : state.selectedConversationId;
      const nextMessageSearchOpen = messageSearchResetStepIds.includes(
        currentStep.id
      )
        ? false
        : state.messageSearchOpen;

      if (
        resolvedActiveModule === state.activeModule &&
        nextShiftModalOpen === state.shiftModalOpen &&
        nextFormOpened === state.formOpened &&
        nextMessageNewModalOpen === state.messageNewModalOpen &&
        nextSelectedConversationId === state.selectedConversationId &&
        nextMessageSearchOpen === state.messageSearchOpen
      ) {
        return state;
      }

      return {
        ...state,
        activeModule: resolvedActiveModule,
        shiftModalOpen: nextShiftModalOpen,
        formOpened: nextFormOpened,
        messageNewModalOpen: nextMessageNewModalOpen,
        selectedConversationId: nextSelectedConversationId,
        messageSearchOpen: nextMessageSearchOpen
      };
    });

    if (nextActiveModule !== null && trainingMode !== null) {
      syncTrainingModuleToRoute(nextActiveModule);
    }
  }, [
    currentStep,
    isConfirmOverlayOpen,
    showCompletionModal,
    syncTrainingModuleToRoute,
    trainingMode
  ]);

  useEffect(() => {
    if (
      !audioEnabled ||
      !audioUnlocked ||
      finished ||
      trainingMode === null ||
      showCompletionModal ||
      isConfirmOverlayOpen
    ) {
      return;
    }

    const stepNarration = getStepNarration(currentStep);
    speak(stepNarration);

    return () => {
      cancelTrainingNarration();
    };
  }, [
    audioEnabled,
    audioUnlocked,
    currentStep,
    finished,
    isConfirmOverlayOpen,
    showCompletionModal,
    trainingMode,
    voiceGender
  ]);

  useEffect(() => {
    if (!finished) return;

    window.setTimeout(() => {
      completionPanelRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
        inline: 'nearest'
      });
    }, 120);
  }, [finished]);

  useEffect(() => {
    if (
      finished ||
      trainingMode === null ||
      showCompletionModal ||
      isConfirmOverlayOpen
    ) {
      setTargetRect(null);
      return;
    }
    if (!effectiveTargetId) {
      setTargetRect(null);
      return;
    }

    let cancelled = false;
    const getTargetElement = () => {
      const candidates = [
        document.getElementById(effectiveTargetId),
        document.getElementById(`mobile-${effectiveTargetId}`)
      ].filter(Boolean) as HTMLElement[];

      return (
        candidates.find((element) => {
          const rect = element.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        }) ?? null
      );
    };

    const updateTargetRect = () => {
      const element = getTargetElement();
      if (!element || cancelled) {
        setTargetRect(null);
        return;
      }

      const rect = element.getBoundingClientRect();
      setTargetRect({
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height
      });
    };

    let settleTimer = 0;
    const scrollTimer = window.setTimeout(() => {
      const element = getTargetElement();
      if (!element || cancelled) {
        setTargetRect(null);
        return;
      }

      element.scrollIntoView({
        behavior: 'auto',
        block: 'center',
        inline: 'center'
      });

      updateTargetRect();
      settleTimer = window.setTimeout(updateTargetRect, 350);
    }, 80);

    window.addEventListener('resize', updateTargetRect);
    window.addEventListener('scroll', updateTargetRect, true);

    return () => {
      cancelled = true;
      window.clearTimeout(scrollTimer);
      window.clearTimeout(settleTimer);
      window.removeEventListener('resize', updateTargetRect);
      window.removeEventListener('scroll', updateTargetRect, true);
    };
  }, [
    effectiveTargetId,
    demoState.activeModule,
    demoState.formOpened,
    demoState.messageSent,
    demoState.shiftModalOpen,
    demoState.messageNewModalOpen,
    demoState.messageSearchOpen,
    demoState.selectedConversationId,
    currentStepIndex,
    finished,
    isConfirmOverlayOpen,
    showCompletionModal,
    trainingMode
  ]);

  const goToStep = (index: number) => {
    setFinished(false);
    setCurrentStepIndex(Math.min(Math.max(index, 0), activeSteps.length - 1));
  };

  // Measure the coach popup so its placement uses its real height (the
  // "Click to Continue" pill is its last line and must not be clipped).
  const isCoachPopupVisible =
    !finished &&
    Boolean(targetRect) &&
    !isModalGuidedStep &&
    !isConfirmOverlayOpen;
  useLayoutEffect(() => {
    if (!isCoachPopupVisible) return;
    const element = coachPopupRef.current;
    if (!element) return;

    const measure = () => {
      const height = element.offsetHeight;
      if (height > 0) {
        setCoachPopupHeight((previous) =>
          Math.abs(previous - height) >= 1 ? height : previous
        );
      }
    };

    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [isCoachPopupVisible, currentStepIndex, clickLabel]);

  const applyCurrentAction = () => {
    if (finished) {
      restartTraining();
      return;
    }

    if (currentStep.id === 'send-message' && demoState.messageSent) {
      if (currentStepIndex === activeSteps.length - 1) {
        completeTraining();
        return;
      }
      goToStep(currentStepIndex + 1);
      return;
    }

    if (currentStep.id === 'forms-submit') {
      setDemoState((state) => ({ ...state, formSubmitted: true }));
      if (currentStepIndex === activeSteps.length - 1) {
        completeTraining();
        return;
      }
      goToStep(currentStepIndex + 1);
      return;
    }

    if (currentStep.applyAction) {
      setDemoState((state) => currentStep.applyAction?.(state) ?? state);
    }

    if (currentStep.id === 'send-message') {
      return;
    }

    if (currentStepIndex === activeSteps.length - 1) {
      completeTraining();
      return;
    }

    goToStep(currentStepIndex + 1);
  };

  const restartTraining = () => {
    cancelTrainingNarration();
    setDemoState(
      trainingMode === 'module' && selectedModule
        ? getInitialDemoStateForModule(selectedModule)
        : initialDemoState
    );
    setFormsReturnToList(false);
    setCurrentStepIndex(0);
    setFinished(false);
    setShowCompletionModal(false);

    if (audioEnabled && audioUnlocked && activeSteps[0]) {
      scheduleTrainingNarration(getStepNarration(activeSteps[0]), 100);
    }
  };

  const handleTargetClick = (targetId: string) => {
    if (targetId === effectiveTargetId) {
      applyCurrentAction();
      return;
    }

    const clickedElement = document.getElementById(targetId);
    const stepTarget = document.getElementById(effectiveTargetId);
    if (clickedElement && stepTarget?.contains(clickedElement)) {
      applyCurrentAction();
    }
  };

  const handleOpenTrainingForm = () => {
    setFormsReturnToList(false);
    if (currentStep.id === 'forms-start' && !demoState.formOpened) {
      applyCurrentAction();
      return;
    }

    setDemoState((state) => ({ ...state, formOpened: true }));
  };

  const handleBackToTrainingForms = () => {
    setFormsReturnToList(true);
    setDemoState((state) => ({ ...state, formOpened: false }));
  };

  const toggleAudio = () => {
    if (audioEnabled && !audioUnlocked) {
      markTrainingAudioUnlocked();
      setAudioUnlocked(true);
      if (!finished && !showCompletionModal && !isConfirmOverlayOpen) {
        speak(getStepNarration(currentStep));
      }
      return;
    }

    const nextAudioState = !audioEnabled;
    setAudioEnabled(nextAudioState);
    if (nextAudioState) {
      markTrainingAudioUnlocked();
      setAudioUnlocked(true);
      if (!finished && !showCompletionModal && !isConfirmOverlayOpen) {
        speak(getStepNarration(currentStep));
      }
      return;
    }

    cancelTrainingNarration();
  };

  const renderAudioSwitch = (className?: string) => (
    <TrainingAudioSwitch
      audioEnabled={audioEnabled}
      audioUnlocked={audioUnlocked}
      onToggle={toggleAudio}
      className={className}
    />
  );

  if (trainingMode === null) {
    return <div className="min-h-screen bg-background" aria-busy="true" />;
  }

  return (
    <div
      className={clsx(
        'min-h-screen bg-background text-foreground',
        isTrainingOverlayOpen && 'overflow-hidden'
      )}
    >
      {showCompletionModal && !isConfirmOverlayOpen && (
        <div className={clsx(trainingUiTokens.trainingOverlayBackdrop, 'z-75')}>
          <div
            className={clsx(
              trainingUiTokens.trainingOverlayPanel,
              'max-w-lg p-6 text-center'
            )}
          >
            <div className="relative mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success/10 text-success">
              <span className="h-5 w-5 animate-ping rounded-full bg-success/30" />
              <span className="absolute h-3 w-3 rounded-full bg-success" />
            </div>
            <h2 className="mt-5 text-2xl font-semibold text-foreground">
              {t('training.walkthrough.trainingComplete')}
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {t('training.walkthrough.completionModalDesc')}
            </p>
            <div className="mt-6 grid gap-3">
              <Button
                variant="filled"
                parentClassName="w-full"
                className={clsx(trainingUiTokens.ctaButton, 'w-full')}
                onClick={restartTraining}
              >
                {t('training.actions.retrainThisFlow')}
              </Button>
              <div className="grid gap-3 sm:grid-cols-2">
                <Button
                  variant="outline"
                  parentClassName="w-full"
                  className={clsx(trainingUiTokens.secondaryButton, 'w-full')}
                  onClick={backToTrainingSelection}
                >
                  {t('training.actions.backToTraining')}
                </Button>
                <Button
                  variant="filled"
                  parentClassName="w-full"
                  className="w-full border-red! bg-red! text-white! shadow-sm hover:-translate-y-0.5 hover:bg-red/90!"
                  onClick={requestExitTraining}
                >
                  {exitTrainingLabel}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {isConfirmOverlayOpen &&
        createPortal(
          <div
            className={clsx(
              trainingUiTokens.trainingOverlayBackdrop,
              'z-[120]'
            )}
            role="dialog"
            aria-modal="true"
            aria-labelledby="dsp-training-confirm-title"
          >
            <div
              className={clsx(
                trainingUiTokens.trainingOverlayPanel,
                'max-w-lg p-6 border-warning/30 shadow-2xl shadow-black/20'
              )}
            >
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-warning/15 text-warning shadow-[0_0_20px_rgba(245,197,66,0.18)]">
                  <Icon
                    name="alerttriangle"
                    strokeWidth="2"
                    className="h-6 w-6 stroke-[#E17A19]"
                  />
                </div>
                <div className="min-w-0">
                  <span className="rounded-full bg-warning/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-warning">
                    {showResetConfirm
                      ? t('training.actions.resetTraining')
                      : exitTrainingLabel}
                  </span>
                  <h2
                    id="dsp-training-confirm-title"
                    className="mt-3 text-2xl font-semibold text-foreground"
                  >
                    {t(
                      showResetConfirm
                        ? 'training.walkthrough.resetConfirmTitle'
                        : 'training.walkthrough.exitConfirmTitle'
                    )}
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    {t(
                      showResetConfirm
                        ? 'training.walkthrough.resetConfirmDesc'
                        : 'training.walkthrough.exitConfirmDesc'
                    )}
                  </p>
                </div>
              </div>

              <div className="mt-5 rounded-xl border border-border bg-background p-4 text-sm text-muted-foreground">
                {t(
                  showResetConfirm
                    ? 'training.walkthrough.resetConfirmHint'
                    : 'training.walkthrough.exitConfirmHint'
                )}
              </div>

              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
                <Button
                  variant="filled"
                  parentClassName="w-full sm:w-auto"
                  className={clsx(trainingUiTokens.ctaButton, 'w-full')}
                  onClick={dismissConfirmOverlay}
                >
                  {t('training.actions.keepTraining')}
                </Button>
                <Button
                  variant="outline"
                  parentClassName="w-full sm:w-auto"
                  className="w-full border-red! bg-red/15! text-red! shadow-sm hover:-translate-y-0.5 hover:bg-red/25! dark:text-red-400!"
                  onClick={
                    showResetConfirm
                      ? confirmResetTraining
                      : confirmExitTraining
                  }
                >
                  {t(
                    showResetConfirm
                      ? 'training.actions.yesReset'
                      : 'training.actions.yesExit'
                  )}
                </Button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {!finished &&
        targetRect &&
        !isModalGuidedStep &&
        !isConfirmOverlayOpen && (
          <>
            <div
              aria-hidden
              className={trainingUiTokens.coachClickCircle}
              style={getClickTargetCircleStyle(targetRect)}
            />
            {(() => {
              const viewport = {
                width: window.innerWidth,
                height: window.innerHeight
              };
              const isMobile = viewport.width < COACH_POPUP_MOBILE_BREAKPOINT;
              const popupPosition = isMobile
                ? getMobileCoachPopupPosition(
                    targetRect,
                    viewport,
                    coachPopupHeight
                  )
                : getCoachPopupPosition(targetRect, viewport, coachPopupHeight);

              return (
                <div
                  ref={coachPopupRef}
                  data-testid="training-coach-popup"
                  data-placement={popupPosition.placement}
                  className={clsx(
                    'pointer-events-none fixed z-[110] w-[min(340px,calc(100vw-24px))]',
                    trainingUiTokens.coachTooltip
                  )}
                  style={popupPosition.style}
                >
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-dsp-link/80 dark:text-red/80">
                    {t('training.walkthrough.stepOf', {
                      current: currentStepIndex + 1,
                      total: activeSteps.length
                    })}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-dsp-link dark:text-red">
                    {currentStep.title}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-dsp-link/90 dark:text-red/90">
                    {currentStep.description}
                  </p>
                  <p className="mt-2 text-sm font-bold text-dsp-link dark:text-red">
                    {clickLabel
                      ? t('training.walkthrough.clickQuoted', {
                          label: clickLabel
                        })
                      : t('training.walkthrough.clickToContinue')}
                  </p>
                  {!isMobile ? (
                    <span
                      className={clsx(
                        'absolute h-0 w-0',
                        popupPosition.arrowSide === 'left' &&
                          '-left-3 top-1/2 -translate-y-1/2 border-y-8 border-r-12 border-y-transparent border-r-[#FFF4A3]',
                        popupPosition.arrowSide === 'right' &&
                          '-right-3 top-1/2 -translate-y-1/2 border-y-8 border-l-12 border-y-transparent border-l-[#FFF4A3]',
                        popupPosition.arrowSide === 'top' &&
                          '-top-3 -translate-x-1/2 border-x-8 border-b-12 border-x-transparent border-b-[#FFF4A3]',
                        popupPosition.arrowSide === 'bottom' &&
                          '-bottom-3 -translate-x-1/2 border-x-8 border-t-12 border-x-transparent border-t-[#FFF4A3]'
                      )}
                      style={
                        popupPosition.arrowSide === 'top' ||
                        popupPosition.arrowSide === 'bottom'
                          ? { left: popupPosition.arrowOffsetX }
                          : undefined
                      }
                    />
                  ) : null}
                </div>
              );
            })()}
          </>
        )}
      <div className="flex min-h-screen">
        <aside className="sidebar-plateau hidden w-270px shrink-0 py-4 xl:flex">
          <div className="flex h-full w-full flex-col gap-6">
            <div className="relative px-3.5">
              <Logo />
              <div className="absolute -right-2.5 top-1/2 z-10 flex h-5 w-5 -translate-y-1/2 rotate-180 cursor-pointer items-center justify-center rounded-full bg-primarybtn text-white">
                <Icon name="toggle" className="h-4 w-4" />
              </div>
            </div>

            <nav className="flex flex-col gap-2 px-3.5">
              {moduleItems.map((item) => (
                <button
                  key={item.key}
                  id={item.targetId}
                  type="button"
                  onClick={() => {
                    if (item.targetId === effectiveTargetId) {
                      applyCurrentAction();
                      return;
                    }

                    switchTrainingModule(item.key);
                  }}
                  className={clsx(
                    'flex min-h-[52px] w-full items-center gap-4 rounded-lg px-4 py-3.5 text-left text-base font-semibold transition-all duration-300',
                    demoState.activeModule === item.key
                      ? trainingUiTokens.sidebarActive
                      : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                    effectiveTargetId === item.targetId &&
                      trainingTargetHighlightClass
                  )}
                >
                  <div className="h-6 w-6 shrink-0">
                    <Icon name={item.icon} className="h-6 w-6 text-inherit" />
                  </div>
                  <span className="flex-1 whitespace-normal wrap-break-word text-base leading-5">
                    {item.label}
                  </span>
                </button>
              ))}
            </nav>
          </div>
        </aside>

        <main className="flex min-w-0 flex-1 flex-col">
          <header className="border-b border-border bg-card px-3 py-2.5 shadow-sm sm:px-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="min-w-0 max-w-full truncate text-base font-semibold leading-7 text-foreground sm:max-w-[50%] sm:text-lg">
                {headerTitle}
              </h1>

              <div className="ml-auto flex shrink-0 flex-wrap items-center gap-2 sm:gap-5">
                {renderAudioSwitch()}
                <TrainingVoiceGenderSwitch />
                <TrainingVoiceGuideChip
                  audioEnabled={audioEnabled}
                  audioUnlocked={audioUnlocked}
                  onActivate={toggleAudio}
                />
                <TrainingThemeToggle />
                <Button
                  variant="outline"
                  className="rounded-md! border-warning! bg-warning/10! px-3! py-2! text-xs! font-semibold! text-warning! shadow-sm hover:bg-warning/20! sm:text-sm!"
                  onClick={requestResetTraining}
                >
                  {t('training.actions.resetTraining')}
                </Button>

                <Button
                  variant="outline"
                  className="rounded-md! border-red! bg-red/10! px-3! py-2! text-xs! font-semibold! text-red! shadow-sm hover:bg-red/20! dark:text-red-400! sm:text-sm!"
                  onClick={requestExitTraining}
                >
                  {exitTrainingLabel}
                </Button>

                <div className="relative cursor-pointer">
                  <Button
                    variant="none"
                    className="rounded-md border border-border p-3! text-muted-foreground"
                    icon={<Icon name="notification" className="h-6 w-6" />}
                  />
                  <span className="absolute right-2 top-2 block h-2 w-2 rounded-full bg-destructive" />
                </div>

                {SHOW_LEGACY_TRAINING_PAGES &&
                demoState.activeModule === 'shifts' ? (
                  <>
                    <Button
                      id="header-time-card-adjustment-button"
                      variant="outline"
                      title={t(
                        'training.steps.header-time-card-adjustment.title'
                      )}
                      className={clsx(
                        'inline-flex rounded-md! border-border! bg-transparent! px-3! py-1.5! text-xs! font-medium! text-foreground! hover:bg-muted/40! sm:text-sm!',
                        highlightClass(
                          'header-time-card-adjustment-button',
                          effectiveTargetId
                        )
                      )}
                      onClick={() =>
                        handleTargetClick('header-time-card-adjustment-button')
                      }
                    />
                    <Button
                      id="header-clock-in-button"
                      variant="filled"
                      title={t('myShift.clockIn')}
                      className={clsx(
                        'rounded-md! border-border! bg-dsp-cta! px-3! py-1.5! text-xs! font-medium! text-on-brand! hover:bg-dsp-cta/90! sm:text-sm!',
                        highlightClass(
                          'header-clock-in-button',
                          effectiveTargetId
                        )
                      )}
                      onClick={() =>
                        handleTargetClick('header-clock-in-button')
                      }
                    />
                  </>
                ) : null}

                <div className="relative cursor-pointer rounded-md border border-border bg-card px-2 py-2 transition-colors sm:px-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-dsp-cta">
                      <h6 className="text-xs font-medium leading-4 text-white">
                        TU
                      </h6>
                    </div>
                    <div className="hidden min-w-0 flex-col gap-1 lg:flex">
                      <h6 className="truncate text-sm font-medium leading-4 text-foreground">
                        test DSP User
                      </h6>
                      <span className="text-xs font-normal leading-3 text-muted-foreground">
                        {t('training.walkthrough.roleDsp')}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </header>

          <section className="grid flex-1 gap-6 p-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:p-8">
            <div className="min-w-0">
              <div className="mb-4 grid grid-cols-2 gap-2 xl:hidden">
                {moduleItems.map((item) => (
                  <button
                    key={item.key}
                    id={`mobile-${item.targetId}`}
                    type="button"
                    onClick={() => {
                      if (item.targetId === effectiveTargetId) {
                        applyCurrentAction();
                        return;
                      }

                      switchTrainingModule(item.key);
                    }}
                    className={clsx(
                      'flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold',
                      demoState.activeModule === item.key
                        ? trainingUiTokens.mobileModuleActive
                        : 'border-border bg-card text-foreground',
                      effectiveTargetId === item.targetId &&
                        trainingTargetHighlightClass
                    )}
                  >
                    <Icon name={item.icon} className="h-4 w-4" />
                    {item.label}
                  </button>
                ))}
              </div>

              {SHOW_LEGACY_TRAINING_PAGES &&
                demoState.activeModule === 'dashboard' && (
                  <DashboardPanel
                    demoState={demoState}
                    setDemoState={setDemoState}
                    currentTargetId={currentStep.targetId}
                    onTargetClick={handleTargetClick}
                  />
                )}
              {SHOW_LEGACY_TRAINING_PAGES &&
                demoState.activeModule === 'shifts' && (
                  <ShiftsPanel
                    currentTargetId={currentStep.targetId}
                    onTargetClick={handleTargetClick}
                  />
                )}
              {!SHOW_LEGACY_TRAINING_PAGES &&
                demoState.activeModule === 'main' && (
                  <TrainingMainPanel
                    currentTargetId={currentStep.targetId}
                    onTargetClick={handleTargetClick}
                  />
                )}
              {!SHOW_LEGACY_TRAINING_PAGES &&
                demoState.activeModule === 'events' && (
                  <TrainingEventsPanel
                    currentTargetId={currentStep.targetId}
                    onTargetClick={handleTargetClick}
                  />
                )}
              {!SHOW_LEGACY_TRAINING_PAGES &&
                demoState.activeModule === 'current-shift' && (
                  <TrainingCurrentShiftPanel
                    currentTargetId={currentStep.targetId}
                    onTargetClick={handleTargetClick}
                  />
                )}
              {demoState.activeModule === 'messages' && (
                <MessagesPanel
                  demoState={demoState}
                  setDemoState={setDemoState}
                  currentTargetId={currentStep.targetId}
                  onTargetClick={handleTargetClick}
                />
              )}
              {demoState.activeModule === 'action-center' && (
                <ActionCenterPanel
                  demoState={demoState}
                  currentTargetId={currentStep.targetId}
                  onTargetClick={handleTargetClick}
                />
              )}
              {demoState.activeModule === 'forms' && (
                <FormsPanel
                  demoState={demoState}
                  currentTargetId={effectiveTargetId}
                  onTargetClick={handleTargetClick}
                  onOpenForm={handleOpenTrainingForm}
                  onBackToForms={handleBackToTrainingForms}
                  returnedToList={formsReturnToList}
                />
              )}
              {!SHOW_LEGACY_TRAINING_PAGES &&
                demoState.activeModule === 'training-hub' && (
                  <TrainingHubPanel
                    currentTargetId={currentStep.targetId}
                    onTargetClick={handleTargetClick}
                  />
                )}
              {!SHOW_LEGACY_TRAINING_PAGES &&
                demoState.activeModule === 'my-tickets' && (
                  <TrainingTicketsPanel
                    currentTargetId={currentStep.targetId}
                    onTargetClick={handleTargetClick}
                  />
                )}
            </div>

            <aside className="h-fit rounded-2xl border border-border bg-card p-5 shadow-lg">
              <div className="mb-4">
                <div className="mb-2 flex items-center justify-between text-sm">
                  <span className="font-semibold text-foreground">
                    {t('training.walkthrough.stepOf', {
                      current: currentStepIndex + 1,
                      total: activeSteps.length
                    })}
                  </span>
                  <span className="text-muted-foreground">{progress}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-dsp-cta transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>

              {finished ? (
                <div
                  ref={completionPanelRef}
                  className="relative overflow-hidden rounded-xl border border-success/20 bg-success/10 p-4"
                >
                  <div className="pointer-events-none absolute right-4 top-4 flex gap-1">
                    <span className="h-2 w-2 animate-bounce rounded-full bg-success [animation-delay:0ms]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-warning [animation-delay:120ms]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:240ms]" />
                  </div>
                  <div className="relative mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-success/15 text-success shadow-[0_0_18px_rgba(34,197,94,0.35)]">
                    <span className="h-4 w-4 animate-ping rounded-full bg-success/30" />
                    <span className="absolute h-2.5 w-2.5 rounded-full bg-success" />
                  </div>
                  <h3 className="text-lg font-semibold text-success">
                    {t('training.walkthrough.trainingComplete')}
                  </h3>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {t('training.walkthrough.trainingCompleteDesc')}
                  </p>
                  <p className="mt-3 text-sm font-medium text-foreground">
                    {t('training.walkthrough.restartFromDashboard')}
                  </p>
                </div>
              ) : (
                <div>
                  <p className={trainingUiTokens.stepBadge}>
                    {t('training.actions.clickHere')}
                  </p>
                  <h3 className="mt-2 text-xl font-semibold text-foreground">
                    {currentStep.title}
                  </h3>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">
                    {currentStep.description}
                  </p>
                  <div className={trainingUiTokens.stepHint}>
                    {currentStep.instruction}
                  </div>
                </div>
              )}

              <div className="mt-5 grid grid-cols-2 gap-3">
                <Button
                  variant="outline"
                  className={clsx(
                    'py-2! font-semibold! shadow-sm',
                    isBackDisabled
                      ? 'border-border! bg-muted/40! text-muted-foreground! opacity-70!'
                      : 'border-[#F2DF67]! bg-[#FFF9D6]! text-dsp-link! hover:-translate-y-0.5 hover:bg-[#FFF4A3]! dark:text-red!'
                  )}
                  isDisabled={isBackDisabled}
                  onClick={() => goToStep(currentStepIndex - 1)}
                >
                  {t('training.actions.previous')}
                </Button>
                <Button
                  variant="none"
                  className={clsx(
                    finished
                      ? trainingUiTokens.ctaButton
                      : trainingUiTokens.continueCtaButton,
                    'py-2!'
                  )}
                  onClick={
                    finished
                      ? restartTraining
                      : () => handleTargetClick(effectiveTargetId)
                  }
                >
                  {finished
                    ? t('training.actions.restartTraining')
                    : currentStep.id === 'send-message' && demoState.messageSent
                      ? t('training.actions.nextStep')
                      : currentStep.id === 'forms-submit' &&
                          demoState.formSubmitted
                        ? t('training.actions.finish')
                        : (currentStep.actionLabel ??
                          (currentStepIndex === activeSteps.length - 1
                            ? t('training.actions.finish')
                            : t('training.actions.next')))}
                </Button>
              </div>

              <div className="mt-5 rounded-xl bg-muted p-4">
                <p className="text-sm font-semibold text-foreground">
                  {t('training.walkthrough.practiceProgress')}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t('training.walkthrough.practiceActionsCompleted', {
                    completed: completedCount
                  })}
                </p>
                <p className="mt-1 text-xs font-semibold text-success">
                  {t('training.walkthrough.featureTrainingsDone', {
                    completed: completedModuleCount,
                    total: moduleItems.length
                  })}
                </p>
              </div>
            </aside>
          </section>
        </main>
      </div>

      <TrainingShiftCreateModal
        isOpen={demoState.shiftModalOpen}
        currentTargetId={effectiveTargetId}
        onTargetClick={handleTargetClick}
        onResetTraining={requestResetTraining}
        onExitTraining={requestExitTraining}
        exitLabel={exitTrainingLabel}
        trainingCoach={{
          stepIndex: currentStepIndex,
          totalSteps: activeSteps.length,
          title: currentStep.title,
          description: currentStep.description,
          instruction: currentStep.instruction,
          actionLabel: clickLabel,
          audioEnabled,
          onContinue: applyCurrentAction,
          showContinueButton:
            currentStep.id.startsWith('shift-modal') &&
            currentStep.id !== 'shift-modal-schedule'
        }}
      />
      <TrainingNewMessageModal
        isOpen={
          demoState.messageNewModalOpen ||
          currentStep.id.startsWith('message-new-modal')
        }
        currentTargetId={effectiveTargetId}
        onTargetClick={handleTargetClick}
        onResetTraining={requestResetTraining}
        onExitTraining={requestExitTraining}
        exitLabel={exitTrainingLabel}
        trainingCoach={{
          stepIndex: currentStepIndex,
          totalSteps: activeSteps.length,
          title: currentStep.title,
          description: currentStep.description,
          instruction: currentStep.instruction,
          actionLabel: clickLabel,
          audioEnabled,
          onContinue: applyCurrentAction,
          showContinueButton:
            currentStep.id.startsWith('message-new-modal') &&
            currentStep.id !== 'message-new-modal-send'
        }}
      />
    </div>
  );
};

const DASHBOARD_HERO_IMAGE = '/images/dsp-dashboard-hero-banner.jpg';
const DASHBOARD_HERO_MOBILE_IMAGE = '/images/dsp-dashboard-hero-mobile.png';

const trainingBottomTabs: DashboardTab[] = ['myClients', 'recentShifts'];

const getDashboardTabTargetId = (tab: DashboardTab) =>
  tab === 'myClients'
    ? 'dashboard-tab-my-clients'
    : 'dashboard-tab-recent-shifts';

const getDashboardTabLabel = (tab: DashboardTab, t: TFunction<'dsp'>) =>
  tab === 'myClients' ? t('dashboard.myClients') : t('dashboard.recentShifts');

const trainingTargetHighlightClass = 'relative z-10';

const highlightClass = (targetId: string, currentTargetId: string) =>
  clsx(
    'transition-all duration-300',
    targetId === currentTargetId && trainingTargetHighlightClass
  );

/**
 * Fully enclose the highlighted target without letting wide controls create a
 * giant circle that obscures neighboring controls.
 */
const getClickTargetCircleStyle = (rect: TargetRect): CSSProperties => {
  const pad = 8;
  const isCompactTarget = Math.max(rect.width, rect.height) <= 72;
  const diameter = Math.max(rect.width, rect.height) + pad * 2;

  if (isCompactTarget) {
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    return {
      top: centerY - diameter / 2,
      left: centerX - diameter / 2,
      width: diameter,
      height: diameter,
      borderRadius: '9999px'
    };
  }

  return {
    top: rect.top - pad,
    left: rect.left - pad,
    width: rect.width + pad * 2,
    height: rect.height + pad * 2,
    borderRadius: rect.width > rect.height * 1.5 ? '9999px' : '16px'
  };
};

const TrainingHandoverPersonCard = ({
  label,
  initials,
  name,
  role,
  status
}: {
  label: string;
  initials: string;
  name: string;
  role: string;
  status?: string;
}) => (
  <div className="min-w-0 flex-1">
    <div className="mb-2 flex min-h-[20px] items-center justify-between gap-2">
      <p className="text-xs font-semibold text-foreground">{label}</p>
      {status ? (
        <span className="inline-flex items-center rounded bg-dsp-shift-yellow px-2 py-0.5 text-[10px] font-semibold text-[#1c1500]">
          {status}
        </span>
      ) : null}
    </div>
    <div className="flex min-h-[72px] items-center gap-3 rounded-lg border border-border bg-card/70 px-4 py-3 dark:border-border dark:bg-background/40">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-background text-base font-medium text-foreground dark:bg-foreground dark:text-background">
        {initials}
      </div>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-foreground">{name}</p>
        <p className="mt-0.5 text-[11px] text-muted-foreground">{role}</p>
      </div>
    </div>
  </div>
);

/** Legacy Dashboard clone — kept but hidden unless SHOW_LEGACY_TRAINING_PAGES is true. */
const DashboardPanel = ({
  demoState,
  setDemoState,
  currentTargetId,
  onTargetClick
}: {
  demoState: DemoState;
  setDemoState: Dispatch<SetStateAction<DemoState>>;
  currentTargetId: string;
  onTargetClick: (targetId: string) => void;
}) => {
  const activeDashboardTab = demoState.dashboardTab;
  const { t: tr } = useTranslation('dsp');
  const t = dspDashboardTokens;
  const { isPhoneLayout, isMobileLayout } = useResponsiveLayout();
  const isGuidedTabStep = currentTargetId.startsWith('dashboard-tab-');

  const handleTabClick = (tab: DashboardTab) => {
    const targetId = getDashboardTabTargetId(tab);
    if (isGuidedTabStep && currentTargetId !== targetId) {
      return;
    }

    setDemoState((state) => ({ ...state, dashboardTab: tab }));
    if (currentTargetId === targetId) {
      onTargetClick(targetId);
    }
  };

  const handleSectionClick = (targetId: string) => {
    if (currentTargetId === targetId) {
      onTargetClick(targetId);
    }
  };

  return (
    <div
      className={clsx(
        'dsp-dashboard flex flex-col',
        isPhoneLayout ? t.sectionGapMobile : t.sectionGapDesktop
      )}
    >
      {isPhoneLayout ? (
        <div
          id="dashboard-hero"
          onClick={() => handleSectionClick('dashboard-hero')}
          className={clsx(
            'relative w-full min-h-0 shrink-0 overflow-hidden cursor-pointer',
            t.heroRadius,
            t.heroHeightPhone,
            highlightClass('dashboard-hero', currentTargetId)
          )}
        >
          <img
            src={DASHBOARD_HERO_MOBILE_IMAGE}
            alt=""
            aria-hidden
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <div aria-hidden className={t.heroMobileScrim} />
          <div className="relative z-[1] flex h-full max-w-[56%] flex-col justify-center pl-5 pr-2">
            <h2 className={t.heroMobileGreeting}>
              {tr('training.demo.goodMorningTaylor')}
            </h2>
            <p className={t.heroMobileTagline}>
              {tr('dashboard.mobileTagline')}
            </p>
          </div>
        </div>
      ) : (
        <div
          id="dashboard-hero"
          onClick={() => handleSectionClick('dashboard-hero')}
          className={clsx(
            'relative aspect-[1024/217] w-full shrink-0 overflow-hidden cursor-pointer',
            t.heroRadius,
            highlightClass('dashboard-hero', currentTargetId)
          )}
        >
          <img
            src={DASHBOARD_HERO_IMAGE}
            alt=""
            aria-hidden
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="relative z-[1] flex h-full flex-col justify-center px-5 sm:px-11">
            <div className="flex max-w-[min(100%,420px)] flex-col gap-5 sm:max-w-[min(50%,440px)] sm:gap-6">
              <div>
                <h2 className="text-xl font-semibold leading-tight text-white sm:text-[32px]">
                  {tr('training.demo.goodMorningTaylor')}
                </h2>
                <p className="mt-1 text-sm text-white/95 sm:text-base">
                  {tr('training.demo.visitWithJordanToday')}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <div className="flex min-w-[148px] items-center gap-2.5 rounded-lg border border-border bg-dsp-brand/65 px-3.5 py-2.5 backdrop-blur-[2px] sm:min-w-[180px] sm:px-4 sm:py-3">
                  <Icon
                    name="calendaroutline"
                    className="icon-wrapper h-6 w-6 shrink-0 text-white"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold capitalize text-white">
                      Jul 2, 2026
                    </p>
                    <p className="truncate text-xs text-white/90">Thursday</p>
                  </div>
                </div>
                <div className="flex min-w-[148px] items-center gap-2.5 rounded-lg border border-border bg-dsp-brand/65 px-3.5 py-2.5 backdrop-blur-[2px] sm:min-w-[180px] sm:px-4 sm:py-3">
                  <Icon
                    name="singleuser"
                    className="icon-wrapper h-6 w-6 shrink-0 text-white"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold capitalize text-white">
                      1
                    </p>
                    <p className="truncate text-xs text-white/90">
                      {tr('training.demo.scheduleVisit')}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div
        id="dashboard-training-widget"
        onClick={() => handleSectionClick('dashboard-training-widget')}
        className={clsx(
          'cursor-pointer rounded-lg border border-border bg-card p-5 shadow-sm',
          highlightClass('dashboard-training-widget', currentTargetId)
        )}
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            <div className="flex items-start gap-3.5">
              <div className={clsx(t.widgetIconTile, t.widgetIconTileTraining)}>
                <Icon name="graduationcap" className={t.widgetIconTraining} />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">
                  {tr('dashboard.training.learnFullSystem')}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {tr('dashboard.training.learnFullSystemDesc')}
                </p>
              </div>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center justify-center rounded-md border border-border bg-dsp-link/10 px-4 py-2 text-sm font-semibold text-dsp-link">
            {tr('dashboard.training.continueLearning')}
          </span>
        </div>
      </div>

      <div
        id="dashboard-shift-handover"
        onClick={() => handleSectionClick('dashboard-shift-handover')}
        className={clsx(
          t.cardRadius,
          'cursor-pointer border border-border bg-card p-5 shadow-sm dark:shadow-none',
          isPhoneLayout && 'order-4',
          highlightClass('dashboard-shift-handover', currentTargetId)
        )}
      >
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
            <div
              className={clsx(t.widgetIconTile, t.widgetIconTileShiftHandover)}
            >
              <Icon
                name="clock"
                className={clsx(
                  t.widgetIconClock,
                  t.widgetIconShiftHandoverColor
                )}
              />
            </div>
            <div>
              <h3 className="text-base font-semibold text-foreground sm:text-lg">
                Upcoming Shift Handover
                <span className="ml-2 text-xs font-normal text-muted-foreground">
                  2 Alerts • 1 Message
                </span>
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Review your next scheduled shift details
              </p>
            </div>
          </div>
          <button
            type="button"
            className="cursor-pointer text-sm font-medium text-dsp-link hover:underline"
          >
            View My Shifts
          </button>
        </div>

        <div className="mb-4 flex flex-wrap items-baseline gap-2">
          <p className="text-base font-semibold text-foreground sm:text-lg">
            Thursday 2:00 PM - 6:00 PM
          </p>
          <span className="text-xs font-medium text-muted-foreground">
            (4 Hours)
          </span>
        </div>

        <div className="rounded-lg bg-background/70 p-4 dark:bg-background/60">
          <div className="grid items-end gap-4 lg:grid-cols-[minmax(0,1fr)_44px_minmax(0,1fr)_minmax(0,1.45fr)]">
            <TrainingHandoverPersonCard
              label="You"
              initials="TD"
              name="Taylor DSP"
              role="Current DSP"
            />

            <div className="hidden h-[72px] items-center justify-center lg:flex">
              <svg
                aria-hidden
                viewBox="0 0 44 12"
                className="h-3 w-full text-foreground"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="1" y1="6" x2="40" y2="6" />
                <polyline points="35,1 41,6 35,11" />
              </svg>
            </div>

            <TrainingHandoverPersonCard
              label="Next DSP"
              initials="JL"
              name="Jordan Lee"
              role="Next DSP"
            />

            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(170px,0.95fr)]">
              <TrainingHandoverPersonCard
                label="Next in Queue"
                initials="ML"
                name="martin laurence"
                role="Next DSP"
                status="Stand By"
              />
              <div className="flex min-h-[72px] items-center rounded-lg bg-dsp-brand/80 px-4 py-3 text-[11px] leading-relaxed text-dsp-link dark:bg-dsp-brand/70">
                Jordan Lee is confirmed for the next shift. If unavailable,
                martin laurence is next in queue.
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-start gap-2 rounded bg-dsp-stat-blue/15 px-3 py-2 text-xs text-dsp-stat-blue">
            <Icon
              name="staroutline"
              className="icon-wrapper mt-0.5 h-4 w-4 shrink-0"
            />
            <p>
              You have an upcoming shift handover. Jordan Lee will take over at
              6:00 PM.
            </p>
          </div>
        </div>
      </div>

      <div
        className={clsx(
          'grid grid-cols-1',
          !isPhoneLayout && 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]',
          isPhoneLayout && 'order-2',
          !isPhoneLayout ? t.sectionGapDesktop : t.sectionGapMobile
        )}
      >
        <div
          id="dashboard-stats"
          onClick={() => handleSectionClick('dashboard-stats')}
          className={clsx(
            'grid cursor-pointer',
            isPhoneLayout
              ? 'grid-cols-2 gap-2.5'
              : 'grid-cols-1 gap-4 sm:grid-cols-2',
            highlightClass('dashboard-stats', currentTargetId)
          )}
        >
          <TrainingStatTile
            label="Today's Visits"
            value="1"
            subtitle="Visits"
            icon="calendaroutline"
            iconTileClass={t.statIconTileGreen}
            iconClass={t.statIconGreen}
            compact={isPhoneLayout}
          />
          <TrainingStatTile
            label="Completed"
            value="0"
            subtitle="This Month"
            icon="chartline"
            iconTileClass={t.statIconTileGreen}
            iconClass={t.statIconGreen}
            compact={isPhoneLayout}
          />
          <TrainingStatTile
            label="This Week"
            value="2"
            subtitle="Visits"
            icon="circlecheckmark"
            iconTileClass={t.statIconTileBlue}
            iconClass={t.statIconBlue}
            compact={isPhoneLayout}
          />
          <TrainingStatTile
            label="Client rating"
            value="—"
            subtitle="Out of 5"
            icon="staroutline"
            iconTileClass={t.statIconTileWarm}
            iconClass={t.statIconWarm}
            compact={isPhoneLayout}
          />
        </div>

        <div
          id="dashboard-active-shift"
          onClick={() => handleSectionClick('dashboard-active-shift')}
          className={clsx(
            t.cardRadius,
            'flex h-full min-h-[245px] cursor-pointer flex-col border border-border bg-card p-5 shadow-sm dark:shadow-none',
            highlightClass('dashboard-active-shift', currentTargetId)
          )}
        >
          <div className="mb-6 flex items-center justify-between gap-2">
            <h3 className="text-xl font-medium text-foreground">
              Active Shift
            </h3>
            <DspBadge variant="success">Clocked In</DspBadge>
          </div>

          <p className="mb-4 text-sm text-muted-foreground">With Jordan Lee</p>

          <div className="mb-6 flex flex-wrap gap-8">
            <div className="flex min-w-[140px] items-center gap-2">
              <Icon
                name="calendaroutline"
                className="icon-wrapper h-6 w-6 text-dsp-link"
              />
              <div>
                <p className="text-[10px] text-muted-foreground">Shift Time</p>
                <p className="text-sm text-foreground">2:00 PM | 6:00 PM</p>
              </div>
            </div>
            <div className="hidden h-10 w-px bg-border sm:block" />
            <div className="flex min-w-[100px] items-center gap-2">
              <Icon
                name="clock"
                className="icon-wrapper h-6 w-6 text-dsp-link"
              />
              <div>
                <p className="text-[10px] text-muted-foreground">Started At</p>
                <p className="text-sm text-foreground">2:05 PM</p>
              </div>
            </div>
            <div className="hidden h-10 w-px bg-border sm:block" />
            <div className="flex min-w-[100px] items-center gap-2">
              <Icon
                name="clock"
                className="icon-wrapper h-6 w-6 text-dsp-link"
              />
              <div>
                <p className="text-[10px] text-muted-foreground">
                  Elapsed Time
                </p>
                <p className="text-sm tabular-nums text-foreground">
                  00 : 45 : 12
                </p>
              </div>
            </div>
          </div>

          <div className="mt-auto grid grid-cols-1 gap-4 sm:grid-cols-2">
            <DspPrimaryButton variant="primary">View Shift</DspPrimaryButton>
            <DspPrimaryButton
              variant="outline"
              icon={<Icon name="logout" className="icon-wrapper h-4 w-4" />}
            >
              Clock Out
            </DspPrimaryButton>
          </div>
        </div>
      </div>

      <div
        className={clsx(
          'grid grid-cols-1 items-start',
          t.bottomRowGrid,
          t.sectionGapDesktop
        )}
      >
        <div
          className={clsx(
            t.cardRadius,
            'flex h-full flex-col border border-border bg-card p-5 shadow-sm dark:shadow-none'
          )}
        >
          <div className="mb-2 shrink-0">
            <div className="flex items-center gap-0">
              {trainingBottomTabs.map((tab) => {
                const targetId = getDashboardTabTargetId(tab);
                const isActive = activeDashboardTab === tab;

                return (
                  <button
                    key={tab}
                    id={targetId}
                    type="button"
                    onClick={() => handleTabClick(tab)}
                    className={clsx(
                      'relative min-w-[100px] cursor-pointer px-4 pb-2 text-sm font-medium transition-colors',
                      isActive
                        ? 'text-foreground'
                        : 'text-muted-foreground hover:text-foreground',
                      highlightClass(targetId, currentTargetId)
                    )}
                  >
                    <span>{getDashboardTabLabel(tab, tr)}</span>
                    {isActive ? (
                      <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-dsp-link" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="min-h-0 flex-1">
            {activeDashboardTab === 'myClients' ? (
              <div className="flex items-center gap-3 border-b border-border py-4 last:border-b-0">
                <div
                  className={clsx(
                    'flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-sm font-medium text-foreground',
                    t.avatarLg
                  )}
                >
                  GE
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">
                    Glenna Elliott
                  </p>
                  <div className="mt-0.5 flex items-start gap-1">
                    <Icon
                      name="location"
                      className={clsx(
                        'icon-wrapper shrink-0 text-muted-foreground',
                        t.mapPin
                      )}
                    />
                    <p className="line-clamp-1 text-xs text-muted-foreground">
                      123 East York Street, Park Forest, Illinois 60466, United
                      States
                    </p>
                  </div>
                  <div className="mt-1.5">
                    <span className="inline-flex items-center rounded bg-success/15 px-2 py-0 text-[10px] font-medium text-success">
                      {tr('dashboard.noUpcomingShift')}
                    </span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border px-2 py-1 text-[10px] font-medium text-dsp-link hover:bg-dsp-cta/10"
                  >
                    <Icon name="plus" className="icon-wrapper h-3 w-3" />
                    {tr('dashboard.addShift')}
                  </button>
                  <button
                    type="button"
                    aria-label={tr('dashboard.viewClientProfile')}
                    className={clsx(
                      'flex cursor-pointer items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted/40 hover:text-foreground',
                      t.profileBtn
                    )}
                  >
                    <Icon
                      name="users"
                      className={clsx('icon-wrapper', t.mapPin)}
                    />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3 border-b border-border py-4">
                <div
                  className={clsx(
                    'flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-sm font-medium text-foreground',
                    t.avatarLg
                  )}
                >
                  MS
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">
                    Test Mary Smith
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Jun 16, 2026 · 7:33 PM - 7:34 PM
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Wellness Check
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center rounded bg-success/15 px-2.5 py-0.5 text-[10px] font-medium text-success">
                  {tr('dashboard.timeline.completed')}
                </span>
              </div>
            )}
          </div>

          <div className="mt-4 min-h-5 shrink-0">
            <button
              type="button"
              className="inline-flex w-full cursor-pointer items-center justify-center gap-0.5 text-center text-sm text-dsp-link hover:underline"
            >
              {activeDashboardTab === 'myClients'
                ? tr('dashboard.viewAllClientDetails')
                : tr('dashboard.viewAllVisits')}
              <Icon name="nextarrow" className="icon-wrapper h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div
          id="dashboard-quick-actions"
          onClick={() => handleSectionClick('dashboard-quick-actions')}
          className={clsx(
            t.cardRadius,
            'flex h-full flex-col border border-border bg-card p-5 shadow-sm dark:shadow-none cursor-pointer',
            highlightClass('dashboard-quick-actions', currentTargetId)
          )}
        >
          <div className="mb-2 shrink-0">
            <h3 className="text-xl font-medium text-foreground">
              Quick Actions
            </h3>
          </div>
          <div className="grid grid-cols-2 content-start gap-2 lg:grid-cols-4">
            {[
              {
                title: 'Add New Shift',
                subtitle: 'Schedule a new visit',
                icon: 'calendaroutline' as const,
                tileClass: t.quickActionTileShift,
                iconTileClass: t.quickActionIconShift,
                iconClass: t.quickActionIconShiftColor,
                titleClass: t.quickActionTitleShift
              },
              {
                title: 'Action Center',
                subtitle: 'View alerts & tasks',
                icon: 'alerttriangle' as const,
                tileClass: t.quickActionTileAlert,
                iconTileClass: t.quickActionIconAlert,
                iconClass: t.quickActionIconAlertColor,
                titleClass: t.quickActionTitleAlert
              },
              {
                title: 'Chat',
                subtitle: 'View conversations',
                icon: 'messagecheck' as const,
                tileClass: t.quickActionTileMessages,
                iconTileClass: t.quickActionIconMessages,
                iconClass: t.quickActionIconMessagesColor,
                titleClass: t.quickActionTitleMessages,
                subtitleClass: t.quickActionSubtitleMessages
              },
              {
                title: 'Forms',
                subtitle: 'View & Submit',
                icon: 'filetext' as const,
                tileClass: t.quickActionTileForms,
                iconTileClass: t.quickActionIconForms,
                iconClass: t.quickActionIconFormsColor,
                titleClass: t.quickActionTitleForms
              }
            ].map((action) => (
              <div
                key={action.title}
                className={clsx(
                  'relative flex min-h-[93px] flex-col items-center justify-center p-3.5 text-center',
                  t.quickActionRadius,
                  action.tileClass
                )}
              >
                <div
                  className={clsx(
                    'relative mb-2 shrink-0',
                    t.iconTileQuick,
                    action.iconTileClass
                  )}
                >
                  <Icon
                    name={action.icon}
                    className={clsx(
                      'icon-wrapper',
                      action.title === 'Chat'
                        ? t.iconQuickMessage
                        : t.iconQuick,
                      action.iconClass
                    )}
                  />
                </div>
                <p
                  className={clsx(
                    'text-sm leading-tight',
                    action.title === 'Chat' ? 'font-semibold' : 'font-medium',
                    action.titleClass
                  )}
                >
                  {action.title}
                </p>
                <p
                  className={clsx(
                    'mt-1 text-[10px]',
                    action.subtitleClass ?? 'text-muted-foreground'
                  )}
                >
                  {action.subtitle}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div
        id="dashboard-my-actions"
        onClick={() => handleSectionClick('dashboard-my-actions')}
        className={clsx(
          'overflow-hidden rounded-lg border border-border bg-card shadow-sm cursor-pointer',
          highlightClass('dashboard-my-actions', currentTargetId)
        )}
      >
        <div
          className={clsx(
            'flex flex-wrap items-center justify-between gap-3 border-b border-border',
            isMobileLayout ? 'px-4 py-4' : 'p-5'
          )}
        >
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <h3
              className={clsx(
                'font-medium text-foreground',
                isMobileLayout ? 'text-base font-semibold' : 'text-xl'
              )}
            >
              My Actions
            </h3>
            <span
              className={clsx(
                'text-muted-foreground',
                isMobileLayout ? 'text-[10px] text-foreground/80' : 'text-sm'
              )}
            >
              2 Alerts · 1 Message
            </span>
          </div>
          <span className="text-sm font-medium text-dsp-link hover:underline">
            View All
          </span>
        </div>
        <div
          className={clsx(
            isMobileLayout
              ? 'flex flex-col gap-4 p-4'
              : 'grid grid-cols-1 gap-4 p-5 md:grid-cols-3'
          )}
        >
          <DashboardActionCard
            type="Alert"
            priority="High"
            title="Shift Documentation Incomplete"
            description="One or more required care supports items are unfinished."
            person="Test Mary Smith"
            date="Jun 16, 2026"
          />
          <DashboardActionCard
            type="Alert"
            priority="Pending"
            title="Shift End Time Deviation"
            description="Shift ended 26 min from scheduled end time."
            person="Test Mary Smith"
            date="Jun 16, 2026"
          />
          <DashboardActionCard
            type="Task"
            priority="Pending"
            title="Incomplete Task"
            description="Follow up on assigned care supports item."
            person="Jordan Lee"
            date="Jul 1, 2026"
          />
        </div>
      </div>
    </div>
  );
};

const TrainingFilterSelect = ({
  label,
  value,
  labelClassName
}: {
  label: string;
  value: string;
  labelClassName?: string;
}) => (
  <div>
    <span className={labelClassName ?? actionCenterTokens.filterLabel}>
      {label}
    </span>
    <div className="flex h-9 items-center justify-between rounded-lg border border-border bg-background px-2 text-xs text-muted-foreground">
      <span>{value}</span>
      <Icon name="downarrow" className="h-4 w-4" />
    </div>
  </div>
);

const TrainingMyShiftStatCard = ({
  icon,
  value,
  label,
  iconTileClass,
  iconClass,
  badge
}: {
  icon: IconNameType;
  value: string;
  label: string;
  iconTileClass: string;
  iconClass: string;
  badge?: string;
}) => (
  <div className="flex min-h-[86px] flex-1 items-center gap-4">
    <div
      className={clsx(
        'flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-full',
        iconTileClass
      )}
    >
      <Icon name={icon} className={clsx('icon-wrapper h-9 w-9', iconClass)} />
    </div>
    <div className="min-w-0 flex-1">
      <p className="text-3xl font-medium leading-none text-foreground">
        {value}
      </p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="text-sm leading-none text-muted-foreground">{label}</p>
        {badge ? (
          <span className="shrink-0 text-sm font-medium leading-none text-dsp-link">
            {badge}
          </span>
        ) : null}
      </div>
    </div>
  </div>
);

const TRAINING_SHIFT_MODAL_PANEL =
  'flex flex-col gap-5 rounded-lg border border-border bg-muted/25 p-5 dark:bg-background';
const TRAINING_SHIFT_MODAL_SECTION_TITLE =
  'text-lg font-semibold leading-7 text-foreground';
const TRAINING_SHIFT_MODAL_SECTION_SUBTITLE =
  'text-xs leading-normal text-muted-foreground';

const TrainingShiftField = ({
  label,
  value,
  required = false,
  disabled = false,
  placeholder
}: {
  label?: string;
  value?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
}) => (
  <div className="flex flex-col gap-1.5">
    {label ? (
      <label className="text-sm font-medium text-foreground dark:text-white/90">
        {label}
        {required ? <span className="text-destructive"> *</span> : null}
      </label>
    ) : null}
    <div
      className={clsx(
        'rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-foreground',
        disabled && 'text-muted-foreground',
        !value && placeholder && 'text-muted-foreground'
      )}
    >
      {value || placeholder}
    </div>
  </div>
);

const TrainingShiftCheckbox = ({ label }: { label: string }) => (
  <label className="flex cursor-pointer items-start gap-3 text-sm text-foreground">
    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border border-border bg-card" />
    <span>{label}</span>
  </label>
);

type TrainingModalCoachProps = {
  stepIndex: number;
  totalSteps: number;
  title: string;
  description: string;
  instruction: string;
  actionLabel: string;
  audioEnabled: boolean;
  /** Advance from inside the modal when the right-rail Continue is covered. */
  onContinue?: () => void;
  showContinueButton?: boolean;
};

const TrainingModalStepCoach = ({
  stepIndex,
  totalSteps,
  title,
  description,
  instruction,
  actionLabel,
  audioEnabled,
  onContinue,
  showContinueButton = false
}: TrainingModalCoachProps) => {
  const { t } = useTranslation('dsp');
  const continueTitle = actionLabel || t('training.actions.continue');

  if (!audioEnabled) {
    return (
      <div
        className="sticky top-0 z-20 mb-4 rounded-lg border border-border bg-card/95 px-3 py-2 text-xs text-muted-foreground shadow-sm backdrop-blur-sm"
        role="status"
      >
        {t('training.walkthrough.audioOffCoach', {
          current: stepIndex + 1,
          total: totalSteps
        })}
        {showContinueButton && onContinue ? (
          <div className="mt-3">
            <Button
              type="button"
              variant="none"
              title={continueTitle}
              onClick={onContinue}
              className={clsx(
                trainingUiTokens.continueCtaButton,
                'h-10! w-full px-4! sm:w-auto'
              )}
            />
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className="relative z-30 mb-5 rounded-xl border border-warning/45 bg-warning/10 px-4 py-3 shadow-sm"
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className={trainingUiTokens.stepBadge}>
          {t('training.walkthrough.trainingStepBadge')}
        </span>
        <span className="text-xs font-semibold text-muted-foreground">
          {t('training.walkthrough.stepOf', {
            current: stepIndex + 1,
            total: totalSteps
          })}
        </span>
      </div>
      <p className="mt-2 text-sm font-semibold text-foreground">{title}</p>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">
        {description}
      </p>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">
        {instruction}
      </p>
      {showContinueButton && onContinue ? (
        <div className="mt-3 flex flex-col gap-3">
          <p className="text-sm font-semibold leading-6 text-warning wrap-break-word">
            {actionLabel
              ? t('training.walkthrough.clickActionOrHighlight', {
                  label: actionLabel
                })
              : t('training.walkthrough.clickContinueOrHighlight')}
          </p>
          <Button
            type="button"
            variant="none"
            title={continueTitle}
            onClick={onContinue}
            className={clsx(
              trainingUiTokens.continueCtaButton,
              'h-10! w-full min-w-0 px-4! sm:w-auto sm:self-start'
            )}
          />
        </div>
      ) : (
        <p className="mt-3 text-sm font-semibold leading-6 text-warning wrap-break-word">
          {t('training.walkthrough.clickHighlighted', { label: actionLabel })}
        </p>
      )}
    </div>
  );
};

const trainingModalSectionClass = (
  targetId: string,
  currentTargetId: string,
  className?: string
) => clsx('relative', className, highlightClass(targetId, currentTargetId));

const TrainingModalHeaderActions = ({
  onResetTraining,
  onExitTraining,
  exitLabel
}: {
  onResetTraining: () => void;
  onExitTraining: () => void;
  exitLabel?: string;
}) => {
  const { t } = useTranslation('dsp');
  const exitTitle = exitLabel || t('training.actions.exitTraining');
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
      <Button
        variant="outline"
        className="rounded-md! border-warning! bg-warning/10! px-3! py-1.5! text-xs! font-semibold! text-warning! shadow-sm hover:bg-warning/20! sm:py-2! sm:text-sm!"
        onClick={onResetTraining}
        title={t('training.actions.resetTraining')}
      >
        {t('training.actions.resetTraining')}
      </Button>
      <Button
        variant="outline"
        className="rounded-md! border-red! bg-red/10! px-3! py-1.5! text-xs! font-semibold! text-red! shadow-sm hover:bg-red/20! dark:text-red-400! sm:py-2! sm:text-sm!"
        onClick={onExitTraining}
        title={exitTitle}
      >
        {exitTitle}
      </Button>
    </div>
  );
};

const TrainingShiftCreateModal = ({
  isOpen,
  currentTargetId,
  onTargetClick,
  trainingCoach,
  onResetTraining,
  onExitTraining,
  exitLabel
}: {
  isOpen: boolean;
  currentTargetId: string;
  onTargetClick: (targetId: string) => void;
  trainingCoach: TrainingModalCoachProps;
  onResetTraining: () => void;
  onExitTraining: () => void;
  exitLabel?: string;
}) => (
  <Modal
    isOpen={isOpen}
    onClose={() => undefined}
    hideCloseButton
    width="2xl"
    className="border-border bg-card sm:rounded-lg dark:bg-background"
    parentTitleClassName="border-border bg-card dark:bg-background"
    contentClassName="overflow-hidden p-0!"
    title={
      <div className="flex w-full min-w-0 items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-lg font-semibold leading-7 text-foreground">
            Add New Shift
          </p>
          <p className="text-sm font-normal leading-normal text-muted-foreground">
            Fill in the details to schedule a new shift
          </p>
        </div>
        <TrainingModalHeaderActions
          onResetTraining={onResetTraining}
          onExitTraining={onExitTraining}
          exitLabel={exitLabel}
        />
      </div>
    }
    footer={
      <div className="flex w-full flex-wrap items-center justify-end gap-4">
        <button
          type="button"
          className="h-10 min-w-[160px] rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted/40 dark:bg-card dark:text-white"
        >
          Save Draft
        </button>
        <button
          type="button"
          className="h-10 min-w-[160px] rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted/40 dark:bg-card dark:text-white"
        >
          Cancel
        </button>
        <button
          id="shift-modal-schedule-button"
          type="button"
          onClick={() => onTargetClick('shift-modal-schedule-button')}
          className={trainingModalSectionClass(
            'shift-modal-schedule-button',
            currentTargetId,
            clsx(
              'h-10 min-w-[160px] rounded-lg border border-border bg-dsp-cta px-4 text-sm font-medium text-on-brand hover:bg-dsp-cta/90',
              currentTargetId === 'shift-modal-schedule-button' &&
                trainingUiTokens.modalClickTarget
            )
          )}
        >
          Schedule Shift
        </button>
      </div>
    }
    footerClassName="shrink-0 bg-card px-5 dark:bg-background"
  >
    <div className="max-h-[min(78dvh,820px)] space-y-5 overflow-y-auto p-5">
      <TrainingModalStepCoach {...trainingCoach} />
      <div className={TRAINING_SHIFT_MODAL_PANEL}>
        <div>
          <h4 className={TRAINING_SHIFT_MODAL_SECTION_TITLE}>
            Client & Location
          </h4>
          <p className={clsx('mt-1', TRAINING_SHIFT_MODAL_SECTION_SUBTITLE)}>
            Select the client and confirm the location details.
          </p>
        </div>
        <div
          id="shift-modal-client-field"
          onClick={() => onTargetClick('shift-modal-client-field')}
          className={trainingModalSectionClass(
            'shift-modal-client-field',
            currentTargetId,
            'grid cursor-pointer gap-4 md:grid-cols-2'
          )}
        >
          <TrainingShiftField label="Client" value="Jordan Lee" required />
          <TrainingShiftField
            label="Address (Auto Filled)"
            value="123 Oak St, Springfield, IL"
            disabled
          />
        </div>
      </div>

      <div className={TRAINING_SHIFT_MODAL_PANEL}>
        <div>
          <h4 className={TRAINING_SHIFT_MODAL_SECTION_TITLE}>
            Timing & Service
          </h4>
          <p className={clsx('mt-1', TRAINING_SHIFT_MODAL_SECTION_SUBTITLE)}>
            Set the schedule timing and select the service type.
          </p>
        </div>
        <div
          id="shift-modal-timing-fields"
          onClick={() => onTargetClick('shift-modal-timing-fields')}
          className={trainingModalSectionClass(
            'shift-modal-timing-fields',
            currentTargetId,
            'cursor-pointer space-y-5 border-b border-border pb-4'
          )}
        >
          <div className="grid gap-5 md:grid-cols-2">
            <div className="flex flex-col gap-3">
              <span className="text-sm font-medium text-muted-foreground">
                Scheduled Start <span className="text-destructive">*</span>
              </span>
              <div className="grid gap-3">
                <TrainingShiftField value="07/02/2026" />
                <TrainingShiftField value="2:00 PM" />
              </div>
            </div>
            <div className="flex flex-col gap-3">
              <span className="text-sm font-medium text-muted-foreground">
                Scheduled End <span className="text-destructive">*</span>
              </span>
              <div className="grid gap-3">
                <TrainingShiftField value="07/02/2026" />
                <TrainingShiftField value="6:00 PM" />
              </div>
            </div>
          </div>
        </div>
        <div
          id="shift-modal-service-field"
          onClick={() => onTargetClick('shift-modal-service-field')}
          className={trainingModalSectionClass(
            'shift-modal-service-field',
            currentTargetId,
            'cursor-pointer border-t border-border pt-5'
          )}
        >
          <TrainingShiftField
            label="Service type"
            value="Personal Support"
            required
          />
        </div>
        <div
          id="shift-modal-notes-field"
          onClick={() => onTargetClick('shift-modal-notes-field')}
          className={trainingModalSectionClass(
            'shift-modal-notes-field',
            currentTargetId,
            'cursor-pointer border-t border-border pt-5'
          )}
        >
          <div className="relative">
            <TrainingShiftField label="Notes" placeholder="Visit notes..." />
            <button
              type="button"
              aria-label="Dictate notes with microphone"
              className="absolute right-2 top-9 flex h-8 w-8 items-center justify-center rounded-md border border-border bg-card text-muted-foreground hover:bg-muted/40 sm:top-10"
            >
              <Icon name="mic" className="icon-wrapper h-4 w-4" />
            </button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Optional. Add visit reminders or handoff details before scheduling.
            In the live portal, tap the microphone to dictate notes.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div
          id="shift-modal-photo-field"
          onClick={() => onTargetClick('shift-modal-photo-field')}
          className={trainingModalSectionClass(
            'shift-modal-photo-field',
            currentTargetId,
            clsx(TRAINING_SHIFT_MODAL_PANEL, 'cursor-pointer')
          )}
        >
          <div>
            <h4 className={TRAINING_SHIFT_MODAL_SECTION_TITLE}>
              Photo (Optional)
            </h4>
            <p className={clsx('mt-1', TRAINING_SHIFT_MODAL_SECTION_SUBTITLE)}>
              Add a reference photo or attachment.
            </p>
          </div>
          <div className="pointer-events-none rounded-xl border border-dashed border-border bg-card px-4 py-10 text-center opacity-60">
            <Icon
              name="camara"
              className="mx-auto h-9 w-9 text-muted-foreground"
            />
            <p className="mt-2 text-sm font-semibold text-foreground">
              Click to add photo
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Exterior or visit artifact • JPG / PNG
            </p>
            <p className="mt-2 text-xs font-medium text-muted-foreground">
              Upload is disabled in training
            </p>
          </div>
        </div>

        <div
          id="shift-modal-checklist-field"
          onClick={() => onTargetClick('shift-modal-checklist-field')}
          className={trainingModalSectionClass(
            'shift-modal-checklist-field',
            currentTargetId,
            clsx(TRAINING_SHIFT_MODAL_PANEL, 'cursor-pointer')
          )}
        >
          <div>
            <h4 className={TRAINING_SHIFT_MODAL_SECTION_TITLE}>
              Checklist (Pre-Shift)
            </h4>
            <p className={clsx('mt-1', TRAINING_SHIFT_MODAL_SECTION_SUBTITLE)}>
              Review and confirm pre-shift checklist.
            </p>
          </div>
          <div className="space-y-3">
            <TrainingShiftCheckbox label="Client Present" />
            <TrainingShiftCheckbox label="Medication Reviewed" />
            <TrainingShiftCheckbox label="Follow Up Required" />
            <TrainingShiftCheckbox label="Safety Check Complete" />
          </div>
        </div>
      </div>

      <div
        id="shift-modal-acknowledgment-field"
        onClick={() => onTargetClick('shift-modal-acknowledgment-field')}
        className={trainingModalSectionClass(
          'shift-modal-acknowledgment-field',
          currentTargetId,
          clsx(TRAINING_SHIFT_MODAL_PANEL, 'cursor-pointer')
        )}
      >
        <div>
          <h4 className={TRAINING_SHIFT_MODAL_SECTION_TITLE}>Acknowledgment</h4>
          <p className={clsx('mt-1', TRAINING_SHIFT_MODAL_SECTION_SUBTITLE)}>
            Confirm accuracy and provide your signature.
          </p>
        </div>
        <label className="flex cursor-pointer items-start gap-3 text-sm leading-5 text-foreground">
          <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border border-border bg-card" />
          <span>
            I certify the information is accurate to the best of my knowledge.
            By completing this time card, I am acknowledging that I have taken
            all applicable breaks required by local and federal jurisdictions
            and am not owed any back pay.
            <span className="ml-1 text-destructive">*</span>
          </span>
        </label>
        <TrainingShiftField
          label="Your Name (type to sign)"
          placeholder="Type full legal name"
          required
        />
        <div className="relative rounded-xl border border-border bg-card p-8 text-center">
          <div className="absolute right-3 top-3 flex gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-md border border-border bg-muted/40 text-muted-foreground">
              <Icon name="close" className="icon-wrapper h-3.5 w-3.5" />
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-md border border-border bg-muted/40 text-muted-foreground">
              <Icon
                name="circlecheckmark"
                className="icon-wrapper h-3.5 w-3.5"
              />
            </span>
          </div>
          <p className="text-sm font-semibold text-foreground">Signature Box</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Hand-sign in this area
          </p>
        </div>
      </div>
    </div>
  </Modal>
);

/** Legacy My Shift clone — kept but hidden unless SHOW_LEGACY_TRAINING_PAGES is true. */
const ShiftsPanel = ({
  currentTargetId,
  onTargetClick
}: {
  currentTargetId: string;
  onTargetClick: (targetId: string) => void;
}) => {
  const t = dspDashboardTokens;

  return (
    <div className="relative min-h-[320px] w-full space-y-5">
      <section
        id="my-shift-stats-section"
        onClick={() => onTargetClick('my-shift-stats-section')}
        className={clsx(
          t.cardRadius,
          'cursor-pointer border border-border bg-card p-4 shadow-sm md:p-5',
          highlightClass('my-shift-stats-section', currentTargetId)
        )}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-medium leading-none text-foreground">
              Today&apos;s Schedule
            </h2>
            <p className="mt-2 text-sm font-semibold leading-none text-foreground">
              Jul 2, 2026
            </p>
          </div>
          <button
            type="button"
            className="hidden h-8 min-w-[110px] items-center justify-center rounded border border-border bg-card px-3 text-sm font-medium text-foreground md:inline-flex hover:bg-card/80"
          >
            View Calendar
          </button>
        </div>
        <div className="mt-4 flex flex-wrap gap-5">
          <TrainingMyShiftStatCard
            icon="calendaroutline"
            value="1"
            label="Total Shift"
            iconTileClass={t.statIconTileGreen}
            iconClass={t.statIconGreen}
          />
          <TrainingMyShiftStatCard
            icon="clock"
            value="38h 53m"
            label="All Time"
            iconTileClass={t.statIconTileGreen}
            iconClass={t.statIconGreen}
          />
          <TrainingMyShiftStatCard
            icon="circlecheckmark"
            value="1"
            label="Client"
            iconTileClass={t.statIconTileBlue}
            iconClass={t.statIconBlue}
          />
          <TrainingMyShiftStatCard
            icon="chartline"
            value="0"
            label="Completed Today"
            iconTileClass={t.statIconTileGreen}
            iconClass={t.statIconGreen}
            badge="of 1"
          />
        </div>
      </section>

      <section
        id="my-shift-active-section"
        onClick={() => onTargetClick('my-shift-active-section')}
        className={clsx(
          t.cardRadius,
          'cursor-pointer border border-border bg-card p-5 shadow-sm',
          highlightClass('my-shift-active-section', currentTargetId)
        )}
      >
        <div className="flex flex-col gap-5 xl:flex-row xl:items-end">
          <div className="flex min-h-[218px] w-full min-w-0 flex-1 flex-col justify-between gap-5">
            <div className="space-y-3">
              <p className="inline-flex items-center gap-1 text-sm font-semibold text-dsp-link">
                <span className="h-2 w-2 rounded-full bg-dsp-link" />
                Current Client
              </p>
              <div className="flex items-center gap-3">
                <div className="flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-full bg-dsp-brand text-sm font-semibold text-white">
                  JL
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-2xl font-semibold leading-tight text-foreground">
                    Jordan Lee
                  </h2>
                  <p className="mt-1 text-xl leading-tight text-foreground">
                    Personal Care
                  </p>
                </div>
              </div>
            </div>
            <div className="flex w-full flex-col gap-4 md:flex-row">
              <div className="flex min-w-0 flex-1 items-center gap-4 rounded-lg border border-border bg-muted/30 p-[21px]">
                <Icon
                  name="location"
                  className="icon-wrapper h-6 w-6 shrink-0 text-dsp-brand"
                />
                <p className="text-sm text-foreground">
                  123 Oak St, Springfield, IL
                </p>
              </div>
              <div className="flex min-w-0 flex-1 items-center gap-4 rounded-lg border border-border bg-muted/30 p-[21px]">
                <Icon
                  name="phone"
                  className="icon-wrapper h-6 w-6 shrink-0 text-dsp-brand"
                />
                <div className="text-sm text-foreground">
                  <p>Primary Contact</p>
                  <p>Care Coordinator</p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex h-[218px] w-full min-w-0 flex-[1.05] flex-col gap-8 rounded-lg bg-muted/30 p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-semibold leading-7 text-foreground">
                Active Shift
              </h3>
              <DspBadge variant="success">Clocked In</DspBadge>
            </div>
            <div className="flex w-full flex-wrap items-center justify-between gap-4">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <Icon
                  name="calendaroutline"
                  className="icon-wrapper h-6 w-6 shrink-0 text-dsp-link"
                />
                <div>
                  <p className="text-sm text-muted-foreground">Shift Time</p>
                  <p className="text-sm font-semibold text-foreground">
                    2:00 PM | 6:00 PM
                  </p>
                </div>
              </div>
              <div className="hidden h-6 w-px shrink-0 bg-border sm:block" />
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <Icon
                  name="clock"
                  className="icon-wrapper h-6 w-6 shrink-0 text-dsp-link"
                />
                <div>
                  <p className="text-sm text-muted-foreground">Started At</p>
                  <p className="text-sm font-semibold text-foreground">
                    2:05 PM
                  </p>
                </div>
              </div>
              <div className="hidden h-6 w-px shrink-0 bg-border sm:block" />
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <Icon
                  name="clock"
                  className="icon-wrapper h-6 w-6 shrink-0 text-dsp-link"
                />
                <div>
                  <p className="text-sm text-muted-foreground">Elapsed Time</p>
                  <p className="text-sm font-semibold tabular-nums text-foreground">
                    00 : 45 : 12
                  </p>
                </div>
              </div>
            </div>
            <div className="mt-auto flex w-full gap-4">
              <button
                type="button"
                className="h-12 min-w-0 flex-1 rounded-lg border border-border bg-card px-4 text-base font-medium text-foreground hover:bg-muted/40"
              >
                View Details
              </button>
              <button
                type="button"
                className="inline-flex h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-lg bg-dsp-cta px-4 text-base font-medium text-on-brand hover:bg-dsp-cta/90"
              >
                <Icon name="logout" className="icon-wrapper h-4 w-4" />
                Clock Out
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,626fr)_minmax(340px,484fr)]">
        <section
          id="my-shift-timeline-section"
          onClick={() => onTargetClick('my-shift-timeline-section')}
          className={clsx(
            t.cardRadius,
            'mb-8 flex min-h-[456px] cursor-pointer flex-col border border-border bg-card p-5 shadow-sm sm:mb-10',
            highlightClass('my-shift-timeline-section', currentTargetId)
          )}
        >
          <div>
            <h3 className="text-lg font-semibold leading-7 text-foreground">
              Today&apos;s Schedule
            </h3>
            <p className="text-sm text-muted-foreground">Jul 2, 2026</p>
          </div>
          <div className="mt-5 flex-1">
            <ul className="space-y-0">
              {[
                {
                  time: '2:05 PM',
                  label: 'Clocked In',
                  subtitle: 'Jordan Lee · Personal Care',
                  status: 'In Progress',
                  statusClass: 'text-dsp-link'
                },
                {
                  time: '2:15 PM',
                  label: 'Care Supports Review',
                  subtitle: 'Medication and safety checklist',
                  status: 'Completed',
                  statusClass: 'text-success'
                },
                {
                  time: '6:00 PM',
                  label: 'Scheduled End',
                  subtitle: 'Shift handover to next DSP',
                  status: 'Upcoming',
                  statusClass: 'text-muted-foreground'
                }
              ].map((item, index, items) => (
                <li key={item.label} className="flex gap-3">
                  <div className="w-[72px] shrink-0 pt-[18px] text-right text-xs font-medium text-muted-foreground">
                    {item.time}
                  </div>
                  <div className="flex w-[18px] shrink-0 flex-col items-center">
                    <div className="pt-[18px]">
                      <span className="block h-3 w-3 rounded-full border-2 border-border bg-dsp-link/20" />
                    </div>
                    {index < items.length - 1 ? (
                      <span className="min-h-[48px] w-px bg-border" />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1 pb-4">
                    <div className="flex min-h-[64px] items-center gap-2 rounded-lg border border-border bg-muted/30 px-2.5 py-2">
                      <Icon
                        name="calendaroutline"
                        className="icon-wrapper h-5 w-5 shrink-0 text-dsp-link"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold leading-none text-foreground">
                          {item.label}
                        </p>
                        <p className="mt-1 truncate text-xs leading-none text-muted-foreground">
                          {item.subtitle}
                        </p>
                      </div>
                      <p
                        className={clsx(
                          'shrink-0 text-xs font-semibold',
                          item.statusClass
                        )}
                      >
                        {item.status}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-5 flex justify-center">
            <button
              type="button"
              className="inline-flex h-10 min-w-[220px] items-center justify-center rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted/40"
            >
              View Full Schedule
            </button>
          </div>
        </section>

        <div className="space-y-5">
          <div
            id="my-shift-upcoming-section"
            onClick={() => onTargetClick('my-shift-upcoming-section')}
            className={clsx(
              'cursor-pointer',
              highlightClass('my-shift-upcoming-section', currentTargetId)
            )}
          >
            <section
              className={clsx(
                t.cardRadius,
                'min-h-[176px] border border-border bg-card p-4 shadow-sm md:p-5'
              )}
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-lg leading-7 text-foreground">
                  Upcoming Client{' '}
                  <span className="font-normal text-dsp-link">(1)</span>
                </h3>
              </div>
              <div className="mt-3 space-y-4">
                <div className="flex items-center gap-2">
                  <div className="flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-full bg-dsp-brand text-sm font-semibold text-white">
                    JL
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      Jordan Lee
                    </p>
                    <div className="mt-1 flex items-center gap-1 truncate text-sm text-foreground">
                      <Icon
                        name="location"
                        className="icon-wrapper h-3 w-3 shrink-0"
                      />
                      <span className="truncate">
                        123 Oak St, Springfield, IL
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex w-full flex-col gap-4 md:flex-row">
                  <div className="flex min-w-0 flex-1 items-center gap-4 rounded-lg border border-border bg-muted/30 p-[21px]">
                    <Icon
                      name="calendar"
                      className="icon-wrapper h-6 w-6 shrink-0 text-dsp-brand"
                    />
                    <div className="text-sm text-foreground">
                      <p>Jul 2, 2026</p>
                      <p>2:00 PM</p>
                    </div>
                  </div>
                  <div className="flex min-w-0 flex-1 items-center gap-4 rounded-lg border border-border bg-muted/30 p-[21px]">
                    <Icon
                      name="phone"
                      className="icon-wrapper h-6 w-6 shrink-0 text-dsp-brand"
                    />
                    <div className="text-sm text-foreground">
                      <p>Primary Contact</p>
                      <p>Care Coordinator</p>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <section
            id="my-shift-notes-section"
            onClick={() => onTargetClick('my-shift-notes-section')}
            className={clsx(
              t.cardRadius,
              'mb-8 min-h-[235px] cursor-pointer border border-border bg-card p-4 shadow-sm sm:mb-10 md:p-5',
              highlightClass('my-shift-notes-section', currentTargetId)
            )}
          >
            <h3 className="text-lg font-semibold leading-7 text-foreground">
              Shift Notes
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Document visit details after you start a shift. Notes are saved
              with a 500-character limit.
            </p>
            <div className="mt-3 flex min-h-[118px] flex-col rounded-lg border border-border bg-muted/30 px-3.5 py-2">
              <div className="min-h-[82px] flex-1 text-sm text-muted-foreground">
                Start a shift to add notes.
              </div>
              <span className="text-right text-xs text-muted-foreground">
                0/500
              </span>
            </div>
            <div className="mt-2 flex justify-end">
              <button
                type="button"
                disabled
                className="h-8 w-[110px] rounded border border-border bg-dsp-cta text-sm font-medium text-on-brand opacity-50"
              >
                Save Note
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

const TRAINING_MESSAGE_CONVERSATIONS = [
  {
    id: 'dwayne' as const,
    firstName: 'dwayne',
    lastName: 'johnson',
    role: 'SuperAdmin',
    preview: 'hiii',
    time: '5:53PM'
  },
  {
    id: 'martin' as const,
    firstName: 'martin',
    lastName: 'laurence',
    role: 'SuperAdmin',
    preview: 'Please review the updated schedule.',
    time: '4:12PM'
  },
  {
    id: 'super-admin' as const,
    firstName: 'Super',
    lastName: 'Admin',
    role: 'SuperAdmin',
    preview: 'Welcome to RiverGrand messaging.',
    time: 'Yesterday'
  }
];

const TRAINING_MESSAGE_RECIPIENTS = [
  {
    id: 'super-admin',
    firstName: 'Super',
    lastName: 'Admin',
    role: 'SuperAdmin',
    email: 'superadmin@gmail.com',
    selected: false
  },
  {
    id: 'martin',
    firstName: 'martin',
    lastName: 'laurence',
    role: 'SuperAdmin',
    email: 'martin.laurence@example.com',
    selected: true
  }
];

const TrainingNewMessageModal = ({
  isOpen,
  currentTargetId,
  onTargetClick,
  trainingCoach,
  onResetTraining,
  onExitTraining,
  exitLabel
}: {
  isOpen: boolean;
  currentTargetId: string;
  onTargetClick: (targetId: string) => void;
  trainingCoach: TrainingModalCoachProps;
  onResetTraining: () => void;
  onExitTraining: () => void;
  exitLabel?: string;
}) => {
  const { t } = useTranslation('dsp');

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => undefined}
      hideCloseButton
      width="md"
      title={
        <div className="flex w-full min-w-0 items-center justify-between gap-4">
          <h2 className="text-lg font-semibold text-foreground">
            {t('training.demo.newMessage')}
          </h2>
          <TrainingModalHeaderActions
            onResetTraining={onResetTraining}
            onExitTraining={onExitTraining}
            exitLabel={exitLabel}
          />
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        <TrainingModalStepCoach {...trainingCoach} />

        <div
          id="message-new-modal-recipients"
          onClick={() => onTargetClick('message-new-modal-recipients')}
          className={trainingModalSectionClass(
            'message-new-modal-recipients',
            currentTargetId,
            'cursor-pointer rounded-xl'
          )}
        >
          <label className="flex items-center gap-1 text-sm font-medium text-muted-foreground">
            {t('training.demo.to')}
            <span className="text-red-500">*</span>
          </label>
          <div
            className={clsx(
              'mt-2 max-h-[min(40vh,280px)] overflow-y-auto rounded-xl border border-border bg-card shadow-sm dark:bg-surface/40',
              dspMessagesTokens.scrollContainer
            )}
          >
            <ul className="divide-y divide-border">
              {TRAINING_MESSAGE_RECIPIENTS.map((recipient) => (
                <li key={recipient.id}>
                  <div
                    className={clsx(
                      'flex w-full items-center gap-3 px-4 py-3 text-left',
                      recipient.selected
                        ? 'bg-dsp-cta/10 dark:bg-dsp-cta/15'
                        : 'hover:bg-muted/40 dark:hover:bg-muted/20'
                    )}
                  >
                    <DspChatAvatar
                      firstName={recipient.firstName}
                      lastName={recipient.lastName}
                      variant="counterparty"
                      size="md"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {recipient.firstName} {recipient.lastName}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        <span className="text-dsp-link dark:text-dsp-cta">
                          {recipient.role}
                        </span>
                        <span> · {recipient.email}</span>
                      </p>
                    </div>
                    <span
                      className={clsx(
                        'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2',
                        recipient.selected
                          ? 'border-border bg-dsp-cta'
                          : 'border-muted-foreground/50 bg-transparent dark:border-border'
                      )}
                      aria-hidden
                    >
                      {recipient.selected ? (
                        <Icon
                          name="validcheck"
                          className="icon-wrapper h-3 w-3 text-white"
                        />
                      ) : null}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            {t('training.demo.recipientHint')}
          </p>
          <p className="mt-1 text-xs text-red-600 dark:text-red-400">
            {t('training.demo.selectRecipientError')}
          </p>
        </div>

        <div
          id="message-new-modal-details"
          onClick={() => onTargetClick('message-new-modal-details')}
          className={trainingModalSectionClass(
            'message-new-modal-details',
            currentTargetId,
            'cursor-pointer space-y-4 rounded-xl'
          )}
        >
          <div>
            <label className="mb-2 block text-sm font-medium text-muted-foreground">
              {t('training.demo.subject')}{' '}
              <span className="text-red-500">*</span>
            </label>
            <div className="rounded-lg border border-border bg-input-background px-3 py-2.5 text-sm text-muted-foreground dark:placeholder:text-[#bcbcbc]">
              {t('training.demo.subjectPlaceholder')}
            </div>
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-muted-foreground">
              {t('training.demo.message')}{' '}
              <span className="text-red-500">*</span>
            </label>
            <div className="min-h-[120px] rounded-lg border border-border bg-input-background px-3 py-2.5 text-sm text-muted-foreground dark:placeholder:text-[#bcbcbc]">
              {t('training.demo.messagePlaceholder')}
            </div>
          </div>
        </div>

        <div className="border-t border-border pt-4">
          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              className="cursor-pointer px-2 text-sm text-muted-foreground hover:underline"
            >
              {t('training.actions.cancel')}
            </button>
            <button
              id="message-new-modal-send-button"
              type="button"
              onClick={() => onTargetClick('message-new-modal-send-button')}
              className={trainingModalSectionClass(
                'message-new-modal-send-button',
                currentTargetId,
                clsx(
                  'inline-flex h-10 min-w-[140px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-dsp-cta px-4 text-sm font-medium text-on-brand hover:bg-dsp-cta/90',
                  currentTargetId === 'message-new-modal-send-button' &&
                    trainingUiTokens.modalClickTarget
                )
              )}
            >
              <Icon
                name="success"
                className="icon-wrapper h-4 w-4 text-white"
              />
              {t('training.demo.sendMessage')}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};

const MessagesPanel = ({
  demoState,
  setDemoState,
  currentTargetId,
  onTargetClick
}: {
  demoState: DemoState;
  setDemoState: Dispatch<SetStateAction<DemoState>>;
  currentTargetId: string;
  onTargetClick: (targetId: string) => void;
}) => {
  const { t } = useTranslation('dsp');
  const { isPhoneLayout } = useResponsiveLayout();
  const activeConversation =
    TRAINING_MESSAGE_CONVERSATIONS.find(
      (conversation) =>
        conversation.id ===
        (demoState.selectedConversationId ??
          TRAINING_MESSAGE_CONVERSATIONS[0].id)
    ) ?? TRAINING_MESSAGE_CONVERSATIONS[0];
  const connectedName = `${activeConversation.firstName} ${activeConversation.lastName}`;
  const hasSelectedThread = demoState.selectedConversationId !== null;
  const showList = !isPhoneLayout || !hasSelectedThread;
  const showThread = !isPhoneLayout || hasSelectedThread;

  return (
    <div className="mx-auto flex w-full max-w-7xl min-h-0 flex-1 flex-col">
      {showList && !isPhoneLayout ? (
        <div
          id="message-connection-banner"
          onClick={() => onTargetClick('message-connection-banner')}
          className={clsx(
            dspMessagesTokens.connectionBanner,
            'cursor-pointer',
            highlightClass('message-connection-banner', currentTargetId)
          )}
        >
          You are connected with{' '}
          <span className="font-semibold text-dsp-link">{connectedName}</span>.
          You can send and receive messages from{' '}
          <span className="font-semibold text-dsp-link">{connectedName}</span>.
        </div>
      ) : null}

      <div
        className={clsx(
          'flex min-h-0 flex-1 overflow-hidden bg-card',
          isPhoneLayout
            ? 'flex-col rounded-none border-0'
            : 'rounded-lg border border-border'
        )}
      >
        {showList ? (
          <aside
            id="message-sidebar"
            onClick={() => onTargetClick('message-sidebar')}
            className={clsx(
              'flex min-h-0 min-w-0 flex-col overflow-x-hidden border-border',
              isPhoneLayout
                ? 'w-full flex-1'
                : 'w-[min(100%,320px)] shrink-0 border-r xl:w-[360px]',
              highlightClass('message-sidebar', currentTargetId)
            )}
          >
            <div className="flex flex-col gap-2.5 border-b border-border px-4 py-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-foreground">
                  {isPhoneLayout
                    ? t('training.modules.messages')
                    : t('training.demo.conversations')}
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    id="message-search-toggle"
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onTargetClick('message-search-toggle');
                    }}
                    className={clsx(
                      dspMessagesTokens.conversationSearchToggle,
                      highlightClass('message-search-toggle', currentTargetId)
                    )}
                    aria-label={
                      demoState.messageSearchOpen
                        ? 'Close search'
                        : 'Search conversations'
                    }
                  >
                    <Icon
                      name={demoState.messageSearchOpen ? 'close' : 'search'}
                      className="icon-wrapper h-4 w-4"
                    />
                  </button>
                  {isPhoneLayout ? (
                    <button
                      id="message-new-message-button"
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        onTargetClick('message-new-message-button');
                      }}
                      className={clsx(
                        dspMessagesTokens.conversationSearchToggle,
                        highlightClass(
                          'message-new-message-button',
                          currentTargetId
                        )
                      )}
                      aria-label={t('training.demo.newMessage')}
                    >
                      <Icon
                        name="pencilLine"
                        className="icon-wrapper h-4 w-4 text-muted-foreground"
                      />
                    </button>
                  ) : null}
                </div>
              </div>
              {!isPhoneLayout ? (
                <button
                  id="message-new-message-button"
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onTargetClick('message-new-message-button');
                  }}
                  className={clsx(
                    'inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-success700 px-4 text-xs font-medium text-white hover:bg-success700/90',
                    highlightClass(
                      'message-new-message-button',
                      currentTargetId
                    )
                  )}
                >
                  <Icon
                    name="plus"
                    strokeWidth="2"
                    className="icon-wrapper size-[18px] stroke-white"
                  />
                  {t('training.demo.newMessage')}
                </button>
              ) : null}
              <p className="text-[11px] text-muted-foreground dark:text-white/70">
                {t('training.demo.showingConversations', {
                  shown: TRAINING_MESSAGE_CONVERSATIONS.length,
                  total: TRAINING_MESSAGE_CONVERSATIONS.length
                })}
              </p>
            </div>

            {demoState.messageSearchOpen ? (
              <div className="border-b border-border px-4 py-2.5">
                <input
                  type="search"
                  readOnly
                  placeholder="Search conversations…"
                  className="w-full rounded-lg border border-border bg-input-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-dsp-cta/40 dark:placeholder:text-[#bcbcbc]"
                />
              </div>
            ) : null}

            <div
              className={clsx(
                'min-h-0 flex-1 overflow-y-auto px-2 py-1',
                dspMessagesTokens.scrollContainer
              )}
            >
              {TRAINING_MESSAGE_CONVERSATIONS.map((conversation) => {
                const isActive =
                  (demoState.selectedConversationId ??
                    TRAINING_MESSAGE_CONVERSATIONS[0].id) === conversation.id;
                const rowId =
                  conversation.id === 'dwayne'
                    ? 'message-conversation-dwayne'
                    : undefined;

                return (
                  <button
                    key={conversation.id}
                    id={rowId}
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      if (conversation.id === 'dwayne') {
                        setDemoState((state) => ({
                          ...state,
                          selectedConversationId: 'dwayne'
                        }));
                        onTargetClick(rowId ?? 'message-sidebar');
                      } else {
                        onTargetClick('message-sidebar');
                      }
                    }}
                    className={clsx(
                      'box-border flex w-full max-w-full cursor-pointer items-center gap-3 px-3 py-3.5 text-left transition-colors',
                      isActive
                        ? dspMessagesTokens.conversationRowActive
                        : dspMessagesTokens.conversationRowIdle,
                      rowId ? highlightClass(rowId, currentTargetId) : undefined
                    )}
                  >
                    <DspChatAvatar
                      firstName={conversation.firstName}
                      lastName={conversation.lastName}
                      variant="counterparty"
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {conversation.firstName} {conversation.lastName}
                        </p>
                        <span className="shrink-0 text-[11px] text-muted-foreground dark:text-white/60">
                          {conversation.time}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground dark:text-white/55">
                        {conversation.preview}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>
        ) : null}

        {showThread ? (
          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
            {isPhoneLayout && !showList ? (
              <div
                id="message-connection-banner"
                onClick={() => onTargetClick('message-connection-banner')}
                className={clsx(
                  dspMessagesTokens.connectionBanner,
                  'cursor-pointer shrink-0',
                  highlightClass('message-connection-banner', currentTargetId)
                )}
              >
                You are connected with{' '}
                <span className="font-semibold text-dsp-link">
                  {connectedName}
                </span>
                .
              </div>
            ) : null}
            <div className="flex items-center gap-3 border-b border-border px-4 py-3 sm:px-5">
              {isPhoneLayout ? (
                <button
                  type="button"
                  aria-label="Back to conversations"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted/40"
                  onClick={() =>
                    setDemoState((state) => ({
                      ...state,
                      selectedConversationId: null
                    }))
                  }
                >
                  <Icon name="backarrow" className="icon-wrapper h-5 w-5" />
                </button>
              ) : null}
              <DspChatAvatar
                firstName={activeConversation.firstName}
                lastName={activeConversation.lastName}
                variant="counterparty"
                size="sm"
              />
              <div className="min-w-0">
                <h2 className="truncate text-base font-semibold text-foreground">
                  {activeConversation.firstName} {activeConversation.lastName}
                </h2>
                <p className="truncate text-xs text-muted-foreground dark:text-white/60">
                  {activeConversation.role}
                </p>
              </div>
            </div>

            <div
              id="message-thread-area"
              onClick={() => onTargetClick('message-thread-area')}
              className={clsx(
                'min-h-0 flex-1 overflow-y-auto',
                dspMessagesTokens.messagesArea,
                dspMessagesTokens.scrollContainer,
                highlightClass('message-thread-area', currentTargetId)
              )}
            >
              <div className={dspMessagesTokens.dateSeparatorWrap}>
                <span className={dspMessagesTokens.dateSeparatorPill}>
                  July 1, 2026
                </span>
              </div>

              <div className="mb-3 flex w-full justify-end">
                <div className="flex max-w-[min(100%,32rem)] items-end gap-2.5">
                  <div
                    className={clsx(
                      'relative max-w-full rounded-2xl px-4 py-3 text-sm shadow-sm',
                      dspMessagesTokens.outgoingBubble
                    )}
                  >
                    <p>hello</p>
                    <time className={dspMessagesTokens.bubbleTimeOutgoing}>
                      11:50 AM
                    </time>
                  </div>
                  <DspChatAvatar
                    firstName="Taylor"
                    lastName="DSP"
                    variant="self"
                    size="sm"
                  />
                </div>
              </div>

              <div className="mb-3 flex w-full justify-start">
                <div className="flex max-w-[min(100%,32rem)] items-end gap-2.5">
                  <DspChatAvatar
                    firstName={activeConversation.firstName}
                    lastName={activeConversation.lastName}
                    variant="counterparty"
                    size="sm"
                  />
                  <div
                    className={clsx(
                      'relative max-w-full rounded-2xl px-4 py-3 text-sm shadow-sm',
                      dspMessagesTokens.incomingBubble
                    )}
                  >
                    <p>hiii</p>
                    <div className="mt-2 w-[min(100%,20rem)] overflow-hidden rounded-lg">
                      <div
                        className="flex aspect-4/3 w-full items-center justify-center bg-linear-to-br from-amber-200/80 via-rose-200/70 to-sky-300/80"
                        role="img"
                        aria-label="Sample photo attachment"
                      >
                        <Icon
                          name="imagesvg"
                          className="icon-wrapper h-8 w-8 text-white/80"
                        />
                      </div>
                    </div>
                    <time className={dspMessagesTokens.bubbleTimeIncoming}>
                      1:11 PM
                    </time>
                  </div>
                </div>
              </div>

              {demoState.messageSent ? (
                <div className="mb-3 flex w-full justify-end">
                  <div className="flex max-w-[min(100%,32rem)] items-end gap-2.5">
                    <div
                      className={clsx(
                        'relative max-w-full rounded-2xl px-4 py-3 text-sm shadow-sm',
                        dspMessagesTokens.outgoingBubble
                      )}
                    >
                      <p>Thanks, I got your message.</p>
                      <time className={dspMessagesTokens.bubbleTimeOutgoing}>
                        Just now
                      </time>
                    </div>
                    <DspChatAvatar
                      firstName="Taylor"
                      lastName="DSP"
                      variant="self"
                      size="sm"
                    />
                  </div>
                </div>
              ) : null}
            </div>

            <div className={dspMessagesTokens.composerFooter}>
              <div
                id="message-composer"
                onClick={() => onTargetClick('message-composer')}
                className={clsx(
                  'w-full cursor-pointer',
                  highlightClass('message-composer', currentTargetId)
                )}
              >
                <div className={dspMessagesTokens.composerBar}>
                  <span
                    className={clsx(
                      'flex size-[22px] shrink-0 items-center justify-center lg:size-6',
                      dspMessagesTokens.composerIcon
                    )}
                    aria-hidden
                  >
                    <Icon
                      name="paperclip"
                      strokeWidth="1"
                      className="icon-wrapper size-full stroke-grey500"
                    />
                  </span>
                  <div className={dspMessagesTokens.composerInput}>
                    <div
                      className={clsx(
                        'min-h-[24px] w-full py-2 text-xs leading-5 sm:text-sm',
                        demoState.messageSent
                          ? dspMessagesTokens.composerText
                          : 'text-muted-foreground dark:text-[#bcbcbc]'
                      )}
                    >
                      {demoState.messageSent ? '' : 'Type your messages....'}
                    </div>
                  </div>
                  <button
                    id="message-send-button"
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onTargetClick('message-send-button');
                    }}
                    className={clsx(
                      'flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md bg-success700 p-1.5 transition-colors hover:bg-success700/90 lg:size-8',
                      highlightClass('message-send-button', currentTargetId)
                    )}
                    aria-label="Send message"
                  >
                    <Icon
                      name="send"
                      strokeWidth="2"
                      className="icon-wrapper size-full stroke-white"
                    />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};

const ACTION_CENTER_SUMMARY_STATS = [
  {
    label: 'Alerts',
    value: 2,
    icon: 'alerttriangle' as const,
    iconClass: 'text-red-500'
  },
  {
    label: 'Tasks',
    value: 1,
    icon: 'clock' as const,
    iconClass: 'text-amber-500'
  }
] as const;

const ActionCenterPanel = ({
  demoState,
  currentTargetId,
  onTargetClick
}: {
  demoState: DemoState;
  currentTargetId: string;
  onTargetClick: (targetId: string) => void;
}) => (
  <div className={actionCenterTokens.pageCard}>
    <div className="flex flex-col gap-4 border-b border-border p-4 sm:p-5">
      <div
        id="action-center-summary-section"
        onClick={() => onTargetClick('action-center-summary-section')}
        className={clsx(
          'cursor-pointer',
          highlightClass('action-center-summary-section', currentTargetId)
        )}
      >
        <div className="md:hidden">
          <div className={actionCenterTokens.mobileStatsRow}>
            {ACTION_CENTER_SUMMARY_STATS.map((tile) => (
              <div
                key={tile.label}
                className={actionCenterTokens.mobileStatTile}
              >
                <Icon
                  name={tile.icon}
                  className={clsx(
                    actionCenterTokens.mobileStatIcon,
                    tile.iconClass
                  )}
                  svgWrapperClass={actionCenterTokens.mobileStatIcon}
                />
                <div className="min-w-0">
                  <p className={actionCenterTokens.mobileStatValue}>
                    {tile.value}
                  </p>
                  <p className={actionCenterTokens.mobileStatLabel}>
                    {tile.label}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className={clsx(actionCenterTokens.sectionCard, 'max-md:hidden')}>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <div className={actionCenterTokens.summaryIconTile}>
                <Icon
                  name="notification"
                  className={clsx(actionCenterTokens.summaryIcon, 'text-white')}
                  svgWrapperClass={actionCenterTokens.summaryIcon}
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-lg font-semibold text-card-foreground">
                  Action Center
                </p>
                <p className="text-xs font-normal text-card-foreground">
                  Manage alerts, tasks and messages in one place
                </p>
              </div>
            </div>
            <div className="grid w-full grid-cols-3 gap-2 lg:w-auto">
              {ACTION_CENTER_SUMMARY_STATS.map((tile) => (
                <div
                  key={tile.label}
                  className={actionCenterTokens.summaryStatTile}
                >
                  <Icon
                    name={tile.icon}
                    className={clsx(
                      actionCenterTokens.summaryStatIcon,
                      tile.iconClass
                    )}
                    svgWrapperClass={actionCenterTokens.summaryStatIcon}
                  />
                  <div className="flex min-w-0 flex-col justify-center">
                    <p className="mb-0.5 text-base font-bold leading-none text-card-foreground sm:text-xl">
                      {tile.value}
                    </p>
                    <p className="truncate text-[8px] font-semibold leading-none text-muted-foreground sm:text-[10px]">
                      {tile.label}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div
        id="action-center-filters-section"
        onClick={() => onTargetClick('action-center-filters-section')}
        className={clsx(
          actionCenterTokens.sectionCard,
          'cursor-pointer',
          highlightClass('action-center-filters-section', currentTargetId)
        )}
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 text-xs font-semibold capitalize tracking-wide text-card-foreground">
            <Icon name="filter" className="h-4 w-4" />
            Filters
          </div>
          <button
            type="button"
            className="text-xs font-semibold capitalize text-card-foreground hover:text-dsp-link"
          >
            Clear All
          </button>
        </div>
        <div className="mb-3">
          <div className={actionCenterTokens.searchInput}>
            <Icon
              name="search"
              className="h-4 w-4 shrink-0 text-muted-foreground"
            />
            <span className="text-xs text-muted-foreground">
              Search action items
            </span>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <TrainingFilterSelect label="Type" value="All Types" />
          <TrainingFilterSelect label="Status" value="All Status" />
          <TrainingFilterSelect label="Priority" value="All Priorities" />
        </div>
      </div>

      <div
        id="action-center-tabs-section"
        onClick={() => onTargetClick('action-center-tabs-section')}
        className={clsx(
          actionCenterTokens.tabsContainer,
          'cursor-pointer',
          highlightClass('action-center-tabs-section', currentTargetId)
        )}
      >
        {[
          { id: 'all', label: 'All', count: 4 },
          {
            id: 'alert',
            label: 'Alerts',
            count: 2,
            badgeClass: actionCenterTokens.tabBadgeAlert
          },
          {
            id: 'task',
            label: 'Tasks',
            count: 1,
            badgeClass: actionCenterTokens.tabBadgeTask
          }
        ].map((tab, index) => (
          <button
            key={tab.id}
            type="button"
            className={clsx(
              actionCenterTokens.tabButton,
              index === 0
                ? 'font-semibold text-card-foreground'
                : 'font-medium text-muted-foreground'
            )}
          >
            <span className="inline-flex items-center gap-1.5">
              {tab.label}
              <span
                className={clsx(
                  actionCenterTokens.tabBadge,
                  tab.badgeClass ?? actionCenterTokens.tabBadgeDefault
                )}
              >
                {String(tab.count).padStart(2, '0')}
              </span>
            </span>
            {index === 0 ? (
              <span className={actionCenterTokens.tabActiveUnderline} />
            ) : (
              <span className="absolute bottom-0 left-0 h-px w-full bg-border" />
            )}
          </button>
        ))}
      </div>
    </div>

    <div className="space-y-2.5 p-4 sm:p-5">
      <TrainingActionItemCard
        id="action-task-row"
        title="Incomplete Task"
        description="Follow up on assigned care supports item."
        client="Test Mary Smith"
        dsp="Taylor DSP"
        due="Jun 16, 2026"
        time="2:15 PM"
        priority="Medium"
        priorityClass="bg-sky-100 text-sky-800 border border-sky-200/50 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/30"
        status="Open"
        statusClass="bg-sky-100 text-sky-800 border border-sky-200/50 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/30"
        iconName="filetext"
        iconTileClass="bg-purple-500/10 border border-purple-500/20 dark:bg-purple-950/30"
        iconClass="text-purple-600 dark:text-purple-400"
        highlighted={currentTargetId === 'action-task-row'}
        onClick={() => onTargetClick('action-task-row')}
      />
      <TrainingActionItemCard
        id="action-item"
        title="Review safety reminder"
        description="Confirm you understand the client's safety plan before starting the visit."
        client="Jordan Lee"
        dsp="Taylor DSP"
        due="Today"
        time="9:30 AM"
        priority="High"
        priorityClass="bg-red-100 text-red-700 border border-red-200/50 dark:bg-red-950/40 dark:text-red-400 dark:border-red-800/30"
        status={demoState.actionReviewed ? 'Acknowledged' : 'Pending'}
        statusClass={
          demoState.actionReviewed
            ? 'bg-sky-100 text-sky-800 border border-sky-200/50 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/30'
            : 'bg-amber-100 text-amber-800 border border-amber-200/50 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/30'
        }
        iconName="alerttriangle"
        iconTileClass="bg-red-500/10 border border-red-500/25 dark:bg-red-950/40 dark:border-red-800/30"
        iconClass="text-red-500 dark:text-red-400"
        actionLabel={demoState.actionReviewed ? 'Acknowledged' : 'Acknowledge'}
        highlighted={currentTargetId === 'action-item'}
        onClick={() => onTargetClick('action-item')}
        onActionClick={() => onTargetClick('action-item')}
      />
    </div>
  </div>
);

const FormsPanel = ({
  demoState,
  currentTargetId,
  onTargetClick,
  onOpenForm,
  onBackToForms,
  returnedToList
}: {
  demoState: DemoState;
  currentTargetId: string;
  onTargetClick: (targetId: string) => void;
  onOpenForm: () => void;
  onBackToForms: () => void;
  returnedToList: boolean;
}) => {
  const { t } = useTranslation('dsp');
  const trainingFormSchema = useMemo(() => getTrainingFormSchema(t), [t]);
  const trainingFormInitialValues = useMemo(
    () => getTrainingFormInitialValues(t),
    [t]
  );

  return (
    <div className="grid items-start gap-5">
      {!demoState.formOpened && (
        <div id="assigned-form" className={dspFormsTokens.pageCard}>
          <div className="flex flex-col gap-4 border-b border-border p-4 sm:p-5">
            <div
              id="forms-summary-section"
              onClick={() => onTargetClick('forms-summary-section')}
              className={clsx(
                dspFormsTokens.sectionCard,
                'cursor-pointer',
                highlightClass('forms-summary-section', currentTargetId)
              )}
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <div className={dspFormsTokens.summaryIconTile}>
                    <Icon
                      name="filetext"
                      className={clsx(
                        dspFormsTokens.summaryIcon,
                        'text-dsp-link'
                      )}
                      svgWrapperClass={dspFormsTokens.summaryIcon}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-lg font-semibold">Forms</p>
                    <p className="text-xs text-muted-foreground">
                      Submit forms assigned to you. Each published version can
                      be submitted once.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    {
                      label: 'Pending',
                      value: 1,
                      icon: 'clock' as const,
                      iconClass: 'text-amber-600 dark:text-amber-400'
                    },
                    {
                      label: 'Submitted',
                      value: 0,
                      icon: 'circlecheck' as const,
                      iconClass: 'text-emerald-600 dark:text-emerald-400'
                    },
                    {
                      label: 'Total Form',
                      value: 1,
                      icon: 'filetext' as const,
                      iconClass: 'text-slate-600 dark:text-slate-300'
                    }
                  ].map((tile) => (
                    <div
                      key={tile.label}
                      className={dspFormsTokens.summaryStatTile}
                    >
                      <Icon
                        name={tile.icon}
                        className={clsx(
                          dspFormsTokens.summaryStatIcon,
                          tile.iconClass
                        )}
                        svgWrapperClass={dspFormsTokens.summaryStatIcon}
                      />
                      <div className="flex min-w-0 flex-col justify-center">
                        <p className="mb-1 text-base font-bold leading-none text-slate-900 dark:text-slate-50 sm:text-xl">
                          {tile.value}
                        </p>
                        <p className="truncate text-[8px] font-semibold leading-none text-slate-500 dark:text-slate-400 sm:text-[10px]">
                          {tile.label}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div
              id="forms-filters-section"
              onClick={() => onTargetClick('forms-filters-section')}
              className={clsx(
                dspFormsTokens.sectionCard,
                'cursor-pointer',
                highlightClass('forms-filters-section', currentTargetId)
              )}
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1 text-xs font-semibold capitalize tracking-wide text-card-foreground">
                  <Icon name="filter" className="h-4 w-4" />
                  Filters
                </div>
                <button
                  type="button"
                  className="text-xs font-semibold capitalize text-card-foreground hover:text-dsp-link"
                >
                  Clear All
                </button>
              </div>
              <div className="mb-3">
                <div className={dspFormsTokens.searchInput}>
                  <Icon
                    name="search"
                    className="h-4 w-4 shrink-0 text-muted-foreground"
                  />
                  <span className="text-xs text-muted-foreground">
                    Search forms
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <TrainingFilterSelect
                  label="Type"
                  value="All Types"
                  labelClassName={dspFormsTokens.filterLabel}
                />
                <TrainingFilterSelect
                  label="Status"
                  value="All Status"
                  labelClassName={dspFormsTokens.filterLabel}
                />
                <TrainingFilterSelect
                  label="Priority"
                  value="All Priorities"
                  labelClassName={dspFormsTokens.filterLabel}
                />
              </div>
            </div>

            <div
              id="forms-list-tabs"
              onClick={() => onTargetClick('forms-list-tabs')}
              className={clsx(
                'flex flex-wrap items-center gap-6 border-b border-border pb-3 cursor-pointer',
                highlightClass('forms-list-tabs', currentTargetId)
              )}
            >
              {['All Forms', 'Pending', 'Submitted'].map((label, index) => (
                <button
                  key={label}
                  type="button"
                  className={clsx(
                    'relative flex min-w-[100px] flex-col items-center gap-2 pb-2 text-xs transition-colors',
                    index === 0
                      ? 'font-semibold text-slate-900 dark:text-slate-50'
                      : 'font-medium text-slate-500 dark:text-slate-400'
                  )}
                >
                  <span className="inline-flex items-center gap-1">
                    {label}
                    {label === 'Pending' && (
                      <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-amber-100 px-1 text-[9px] font-semibold text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                        01
                      </span>
                    )}
                  </span>
                  {index === 0 ? (
                    <span className="absolute bottom-0 left-0 h-0.5 w-full rounded-full bg-dsp-link" />
                  ) : (
                    <span className="absolute bottom-0 left-0 h-px w-full bg-border" />
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5 p-4 sm:p-5">
            <div className={dspFormsTokens.formCard}>
              <div className="flex flex-col justify-between gap-4 md:flex-row md:items-stretch">
                <div className="min-w-0 flex-1">
                  <div className="flex items-start gap-4">
                    <div
                      className={clsx(
                        dspFormsTokens.formCardIconTile,
                        dspFormsTokens.formCardIconPending
                      )}
                    >
                      <Icon
                        name="filetext"
                        className={dspFormsTokens.formCardIcon}
                        svgWrapperClass={dspFormsTokens.formCardIcon}
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex w-full items-center justify-between gap-2">
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <p className="truncate text-xs font-semibold">
                            Weekly DSP Acknowledgement
                          </p>
                          <span className="text-[8px] font-semibold text-card-foreground">
                            v1.0
                          </span>
                        </div>
                      </div>
                      <div className="space-y-0.5 text-[10px] capitalize">
                        <p className="text-card-foreground">
                          Assigned by: Admin
                        </p>
                        <p className="text-card-foreground">
                          Pre-filled demo form for responsibilities, safety,
                          communication, and documentation acknowledgement.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[10px] font-medium capitalize text-card-foreground">
                        <span>Assigned: Jul 1, 2026</span>
                        <span>Due: -</span>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="flex w-full flex-col items-stretch justify-end gap-2 py-0.5 md:w-[150px] md:shrink-0 md:items-end">
                  <span className="inline-flex self-start rounded-md bg-amber-100 px-2.5 py-0.5 text-[10px] font-medium text-amber-800 md:self-end dark:bg-amber-950/40 dark:text-amber-300">
                    Pending
                  </span>
                  <button
                    id="assigned-form-fill-out"
                    type="button"
                    onClick={onOpenForm}
                    className={clsx(
                      dspFormsTokens.startFormButton,
                      'w-full md:w-auto',
                      highlightClass('assigned-form-fill-out', currentTargetId)
                    )}
                  >
                    <span>Start Form</span>
                    <Icon
                      name="nextarrow"
                      className="h-3 w-3"
                      svgWrapperClass="h-3 w-3"
                    />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-[10px] sm:px-5">
            <p className="text-card-foreground">
              Showing <span className="font-medium">1</span> to{' '}
              <span className="font-medium">1</span> of{' '}
              <span className="font-medium">1</span> items
            </p>
          </div>
        </div>
      )}

      {demoState.formOpened && (
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div>
              <h2 className="text-xl font-semibold text-card-foreground">
                Weekly DSP Acknowledgement
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Pre-filled demo form for responsibilities, safety,
                communication, and documentation acknowledgement.
              </p>
            </div>
            <button
              type="button"
              onClick={onBackToForms}
              className="rounded-lg border border-border px-3 py-2 text-sm font-medium text-card-foreground hover:bg-muted"
            >
              Back to Forms
            </button>
          </div>

          {returnedToList && (
            <div className="mt-4 rounded-xl border border-warning/30 bg-warning/10 p-3 text-sm font-medium text-warning">
              You returned to the form list. Click Start Form again to continue
              the training form.
            </div>
          )}

          <div
            id="assigned-form-fields"
            onClick={() => onTargetClick('assigned-form-fields')}
            className={clsx(
              'mt-6 rounded-xl border border-border bg-background/35 p-4 cursor-pointer',
              highlightClass('assigned-form-fields', currentTargetId)
            )}
          >
            <FormRenderer
              schema={trainingFormSchema}
              mode="submit"
              initialValues={trainingFormInitialValues}
              hideSubmitActions
              disableFileUpload
            />
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              className="rounded-lg border border-border px-4 py-3 text-sm font-semibold text-card-foreground hover:bg-muted"
            >
              Save Draft
            </button>
            <button
              type="button"
              className="rounded-lg border border-border px-4 py-3 text-sm font-semibold text-card-foreground hover:bg-muted"
            >
              Cancel
            </button>
            <button
              id="assigned-form-submit"
              type="button"
              onClick={() => onTargetClick('assigned-form-submit')}
              className={clsx(
                dspFormsTokens.startFormButton,
                'w-auto min-w-[140px]',
                highlightClass('assigned-form-submit', currentTargetId)
              )}
            >
              <span>
                {demoState.formSubmitted ? 'Submitted' : 'Submit Form'}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const TrainingStatTile = ({
  label,
  value,
  subtitle,
  icon,
  iconTileClass,
  iconClass,
  compact = false
}: {
  label: string;
  value: string;
  subtitle: string;
  icon: IconNameType;
  iconTileClass: string;
  iconClass: string;
  compact?: boolean;
}) => (
  <div
    className={clsx(
      'flex w-full items-center gap-3 rounded-lg border border-border bg-card text-left shadow-sm transition-colors dark:shadow-none',
      compact ? 'min-h-[88px] p-3' : 'min-h-[112px] p-4'
    )}
  >
    <div
      className={clsx(
        'flex shrink-0 items-center justify-center rounded-full',
        compact ? 'h-11 w-11' : 'h-[60px] w-[60px]',
        iconTileClass
      )}
    >
      <Icon
        name={icon}
        className={clsx(
          'icon-wrapper',
          compact ? 'h-6 w-6' : 'h-9 w-9',
          iconClass
        )}
      />
    </div>
    <div className="min-w-0 flex-1">
      <p
        className={clsx(
          compact ? 'text-xs' : 'text-sm',
          'text-muted-foreground'
        )}
      >
        {label}
      </p>
      <div className="mt-0.5">
        <p
          className={clsx(
            'font-medium leading-none text-foreground',
            compact ? 'text-2xl' : 'text-3xl'
          )}
        >
          {value}
        </p>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">{subtitle}</p>
      </div>
    </div>
  </div>
);

const DashboardActionCard = ({
  type,
  priority,
  title,
  description,
  person,
  date
}: {
  type: string;
  priority: string;
  title: string;
  description: string;
  person: string;
  date: string;
}) => (
  <div className="flex flex-col rounded-lg border border-border bg-muted/10 p-4 min-h-[97px]">
    <div className="mb-3 flex items-start justify-between gap-2">
      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-warning/20 text-warning">
        <Icon name="alerttriangle" className="icon-wrapper h-6 w-6" />
      </div>
      <span className="inline-flex items-center rounded px-2 py-0.5 text-[10px] font-medium bg-warning/20 text-warning">
        {priority}
      </span>
    </div>
    <p className="text-sm font-medium text-foreground line-clamp-1 mb-1">
      {type === 'Task' ? 'Task' : title}
    </p>
    <p className="text-xs text-muted-foreground line-clamp-2 mb-3 flex-1">
      {type === 'Task' ? title : description}
    </p>
    <div className="mt-auto flex items-center justify-between gap-2 text-xs text-muted-foreground">
      <span className="truncate">{person}</span>
      <span className="shrink-0">{date}</span>
    </div>
  </div>
);

const TrainingActionItemCard = ({
  id,
  title,
  description,
  client,
  dsp,
  due,
  time,
  priority,
  priorityClass,
  status,
  statusClass,
  iconName,
  iconTileClass,
  iconClass,
  actionLabel,
  highlighted = false,
  onClick,
  onActionClick
}: {
  id?: string;
  title: string;
  description: string;
  client: string;
  dsp: string;
  due: string;
  time: string;
  priority: string;
  priorityClass: string;
  status: string;
  statusClass: string;
  iconName: IconNameType;
  iconTileClass: string;
  iconClass: string;
  actionLabel?: string;
  highlighted?: boolean;
  onClick?: () => void;
  onActionClick?: () => void;
}) => (
  <div
    id={id}
    role="button"
    tabIndex={0}
    onClick={onClick}
    onKeyDown={(event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        onClick?.();
      }
    }}
    className={clsx(
      actionCenterTokens.itemCard,
      'cursor-pointer transition-colors hover:bg-muted/30',
      highlighted && trainingTargetHighlightClass
    )}
  >
    <div className="space-y-2 md:hidden">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div
            className={clsx(actionCenterTokens.itemCardIconTile, iconTileClass)}
          >
            <Icon
              name={iconName}
              className={clsx(actionCenterTokens.itemCardIcon, iconClass)}
              svgWrapperClass={actionCenterTokens.itemCardIcon}
            />
          </div>
          <span
            className={clsx(actionCenterTokens.priorityPill, priorityClass)}
          >
            {priority}
          </span>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <div className="flex items-center gap-1.5 text-[10px] font-medium text-muted-foreground">
            <span>{time}</span>
            <Icon
              name="nextarrow"
              className="h-3 w-3 text-muted-foreground"
              svgWrapperClass="h-3 w-3"
            />
          </div>
          {actionLabel ? (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onActionClick?.();
              }}
              className={actionCenterTokens.mobileCardCtaLink}
            >
              {actionLabel}
            </button>
          ) : null}
        </div>
      </div>
      <p className="text-xs font-semibold text-card-foreground">{title}</p>
      <p className="line-clamp-2 text-[10px] leading-snug text-muted-foreground">
        {description}
      </p>
      <div className={actionCenterTokens.mobileCardMetaRow}>
        <span className="inline-flex items-center gap-1">
          <Icon
            name="users"
            className="h-3.5 w-3.5 text-muted-foreground"
            svgWrapperClass="h-3.5 w-3.5"
          />
          Client: {client}
        </span>
        <span className="inline-flex items-center gap-1">
          <Icon
            name="calendar"
            className="h-3.5 w-3.5 text-muted-foreground"
            svgWrapperClass="h-3.5 w-3.5"
          />
          Due: {due}
        </span>
        <span className={clsx(actionCenterTokens.statusPill, statusClass)}>
          {status}
        </span>
      </div>
    </div>
    <div className="hidden flex-col gap-4 md:flex md:flex-row md:items-stretch md:justify-between">
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-3 sm:gap-4">
          <div className="flex shrink-0 items-start gap-2">
            <div
              className={clsx(
                actionCenterTokens.itemCardIconTile,
                iconTileClass
              )}
            >
              <Icon
                name={iconName}
                className={clsx(actionCenterTokens.itemCardIcon, iconClass)}
                svgWrapperClass={actionCenterTokens.itemCardIcon}
              />
            </div>
            <span
              className={clsx(actionCenterTokens.priorityPill, priorityClass)}
            >
              {priority}
            </span>
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="text-xs font-semibold text-card-foreground">
              {title}
            </p>
            <p className="line-clamp-2 text-[10px] leading-snug text-muted-foreground">
              {description}
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] font-medium text-card-foreground">
              <span className="inline-flex items-center gap-1">
                <Icon
                  name="users"
                  className="h-4 w-4 text-muted-foreground"
                  svgWrapperClass="h-4 w-4"
                />
                Client: {client}
              </span>
              <span className="inline-flex items-center gap-1">
                <Icon
                  name="users"
                  className="h-4 w-4 text-muted-foreground"
                  svgWrapperClass="h-4 w-4"
                />
                DSP: {dsp}
              </span>
              <span className="inline-flex items-center gap-1">
                <Icon
                  name="calendar"
                  className="h-4 w-4 text-muted-foreground"
                  svgWrapperClass="h-4 w-4"
                />
                Due: {due}
              </span>
              <span
                className={clsx(actionCenterTokens.statusPill, statusClass)}
              >
                {status}
              </span>
            </div>
          </div>
        </div>
      </div>
      <div
        className={clsx(
          actionCenterTokens.itemCardActions,
          actionLabel ? 'flex' : 'hidden'
        )}
      >
        <span className="text-[10px] font-medium text-muted-foreground">
          {time}
        </span>
        {actionLabel ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onActionClick?.();
            }}
            className={actionCenterTokens.ctaButton}
          >
            {actionLabel}
          </button>
        ) : null}
      </div>
    </div>
  </div>
);

export default DspTrainingWalkthrough;

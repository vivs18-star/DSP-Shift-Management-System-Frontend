import { lazy } from 'react';

import { DEVELOPER_PORTAL_PATHS } from '@constant/developerPortal';
import { IconNameType } from '@lib/Common/Icon';
import NotFound from '@lib/Common/NotFound';
import { Navigate, type RouteObject } from 'react-router-dom';

// Route pages are lazy so the App shell stays under Workbox precache limits.
const AIAssistActivityPage = lazy(
  () => import('@pages/Admin/AIAssistActivityPage')
);
const AIAssistPage = lazy(() => import('@pages/Admin/AIAssistPage'));
const AiAnalyticsPage = lazy(() => import('@pages/Admin/AiAnalyticsPage'));
const LlmUsagePage = lazy(() => import('@pages/Admin/LlmUsagePage'));
const AiAuditPage = lazy(() => import('@pages/Admin/AiAuditPage'));
const AiAuditRunDetailPage = lazy(
  () => import('@pages/Admin/AiAuditRunDetailPage')
);
const AIAssistQueuePage = lazy(() => import('@pages/Admin/AIAssistQueuePage'));
const AuditLogDetailsPage = lazy(() => import('@pages/Admin/AuditLogDetails'));
const AuditLogsPage = lazy(() => import('@pages/Admin/AuditLogs'));
const BillingPage = lazy(() => import('@pages/Admin/BillingPage'));
const BlackoutTimesPage = lazy(() => import('@pages/Admin/BlackoutTimes'));
const CareCoordinatorsPage = lazy(
  () => import('@pages/Admin/CareCoordinatorsPage')
);
const CaregiverVisitsPage = lazy(() => import('@pages/Admin/CaregiverVisits'));
const CertificationsAndLicensesPage = lazy(
  () => import('@pages/Admin/CertificationsAndLicensesPage')
);
const ClientManagementPage = lazy(
  () => import('@pages/Admin/ClientManagement')
);
const ContinuingEducationPage = lazy(
  () => import('@pages/Admin/ContinuingEducationPage')
);
const DspAvailabilityPage = lazy(() => import('@pages/Admin/DspAvailability'));
const DocumentReviewPage = lazy(
  () => import('@pages/Admin/DocumentReviewPage')
);
const DspDetailPage = lazy(() => import('@pages/Admin/DspDetailPage'));
const DeveloperApplicationDetailPage = lazy(
  () => import('@pages/Admin/DeveloperApplicationDetailPage')
);
const DeveloperApplicationsPage = lazy(
  () => import('@pages/Admin/DeveloperApplicationsPage')
);
const DspMatchPage = lazy(() => import('@pages/Admin/DspMatchPage'));
const EmailAlertSystemPage = lazy(
  () => import('@pages/Admin/EmailAlertSystemPage')
);
const FilesPage = lazy(() => import('@pages/Admin/FilesPage'));
const FormBuilderPage = lazy(() => import('@pages/Admin/FormBuilderPage'));
const FormsPage = lazy(() => import('@pages/Admin/Forms'));
const GroupsPage = lazy(() => import('@pages/Admin/GroupsPage'));
const IntegrationsPage = lazy(() => import('@pages/Admin/IntegrationsPage'));
const ArchivedIntegrationsPage = lazy(
  () => import('@pages/Admin/ArchivedIntegrationsPage')
);
const PendingHoursReportPage = lazy(
  () => import('@pages/Admin/PendingHoursReportPage')
);
const ReportsPage = lazy(() => import('@pages/Admin/Reports'));
const RolesPermissionsPage = lazy(
  () => import('@pages/Admin/RolesPermissions')
);
const ShiftSchedulingPage = lazy(() => import('@pages/Admin/ShiftScheduling'));
const SummarizeClientNotesPage = lazy(
  () => import('@pages/Admin/SummarizeClientNotesPage')
);
const SupportTicketDetailPage = lazy(
  () => import('@pages/Admin/SupportTicketDetailPage')
);
const SupportTicketsPage = lazy(
  () => import('@pages/Admin/SupportTicketsPage')
);
const SystemSettingsPage = lazy(() => import('@pages/Admin/SystemSettings'));
const SystemSettingsAliasRedirect = lazy(
  () => import('@router/SystemSettingsAliasRedirect')
);
const UserManagementPage = lazy(() => import('@pages/Admin/UserManagement'));
const ShiftsManagementPage = lazy(
  () => import('@pages/Admin/ShiftsManagement')
);
const WorkflowsPage = lazy(() => import('@pages/Admin/WorkflowsPage'));
const AuthenticationPage = lazy(() => import('@pages/Authentication'));
const ClientsPage = lazy(() => import('@pages/Caregiver/Clients'));
const ClientDetailPage = lazy(
  () => import('@pages/Caregiver/Clients/ClientDetail')
);
const ClientsAliasRedirect = lazy(
  () => import('@pages/Common/ClientsAliasRedirect')
);
const CurrentShiftPage = lazy(() => import('@pages/Caregiver/CurrentShift'));
const HomeVisits = lazy(() => import('@pages/Caregiver/HomeVisit'));
const MainPage = lazy(() => import('@pages/Caregiver/Main'));
const MyTicketDetailPage = lazy(
  () => import('@pages/Caregiver/MyTicketDetailPage')
);
const MyTicketsPage = lazy(() => import('@pages/Caregiver/MyTicketsPage'));
const NewShift = lazy(() => import('@pages/Caregiver/NewShift'));
const QueuedShiftPage = lazy(() => import('@pages/Caregiver/QueuedShiftPage'));
const NotificationPage = lazy(() => import('@pages/Common/Notification'));
const WhatsNewPage = lazy(() => import('@pages/Common/WhatsNew'));
const ProfileSettingsPage = lazy(() => import('@pages/Common/ProfileSettings'));
const VisitDetailsPage = lazy(() => import('@pages/Common/VisitDetails'));
const Dashboard = lazy(() => import('@pages/Common/Dashboard'));
const CaregiverActionCenterPage = lazy(
  () => import('@pages/Caregiver/ActionCenter')
);
const DspFormsPage = lazy(() => import('@pages/Caregiver/Forms'));
const ShiftListPage = lazy(() => import('@pages/Caregiver/ShiftList'));
const FullSchedulePage = lazy(() => import('@pages/Caregiver/FullSchedule'));
const CaregiverMessagesPage = lazy(() => import('@pages/Caregiver/Messages'));
const DspTrainingPage = lazy(() => import('@pages/Training/DspTraining'));
const TrainingHubPage = lazy(() => import('@pages/Training/TrainingHubPage'));
const TrainingHubVideoPage = lazy(
  () => import('@pages/Training/TrainingHubVideoPage')
);
const TrainingHubResourcePage = lazy(
  () => import('@pages/Training/TrainingHubResourcePage')
);
const TrainingHubAliasRedirect = lazy(
  () => import('@pages/Training/TrainingHubAliasRedirect')
);
const TrainingHubAdminPage = lazy(() => import('@pages/Admin/TrainingHubPage'));
const Root = lazy(() => import('@pages/Root'));
const AllUsersPage = lazy(() => import('@pages/Admin/AllUsersPage'));
const ResponsiblePartiesPage = lazy(
  () => import('@pages/Admin/ResponsiblePartiesPage')
);
const AnnouncementsPage = lazy(() => import('@pages/Admin/AnnouncementsPage'));
const ReleaseUpdatesPage = lazy(
  () => import('@pages/Admin/ReleaseUpdatesPage')
);
const AdminEventsPage = lazy(() => import('@pages/Admin/EventsPage'));
const DspEventsPage = lazy(() => import('@pages/Caregiver/EventsPage'));
const FamilyShiftNotesPage = lazy(() => import('@pages/Family/ShiftNotesPage'));
const FamilyMessagesPage = lazy(() => import('@pages/Family/Messages'));
const FamilyReportNoteSuccessPage = lazy(
  () => import('@pages/Family/ReportNoteSuccessPage')
);
const FamilyReportedIssuesPage = lazy(
  () => import('@pages/Family/ReportedIssuesPage')
);
const ActionCenterPage = lazy(() => import('@pages/Admin/ActionCenterPage'));
const ReviewQueuePage = lazy(() => import('@pages/Admin/ReviewQueuePage'));
const ReviewQueueDetailPage = lazy(
  () => import('@pages/Admin/ReviewQueueDetailPage')
);
const AdminChatPage = lazy(() => import('@pages/Admin/Chat'));
const SetPasswordPage = lazy(
  () => import('@features/Authentication/Components/SetPassword')
);
const ChangePasswordRequiredPage = lazy(
  () => import('@features/Authentication/Components/ChangePasswordRequired')
);
const NoAccessPage = lazy(() => import('@lib/Common/NoAccess'));
const ResolveTimeCardAdjustmentPage = lazy(
  () => import('@pages/Common/ResolveTimeCardAdjustment')
);
const ResolveBlackoutExceptionPage = lazy(
  () => import('@pages/Common/ResolveBlackoutException')
);
const MedicationSupportPublicPage = lazy(
  () => import('@pages/Public/MedicationSupport')
);
const DspApplicationPage = lazy(() => import('@pages/Public/DspApplication'));
const DspMatchOfferPage = lazy(() => import('@pages/Public/DspMatchOffer'));
const DeveloperLoginPage = lazy(() => import('@pages/DeveloperPortal/LoginPage'));
const DeveloperRegisterPage = lazy(
  () => import('@pages/DeveloperPortal/RegisterPage')
);
const DeveloperOverviewPage = lazy(
  () => import('@pages/DeveloperPortal/OverviewPage')
);
const DeveloperAdminUsersPage = lazy(
  () => import('@pages/DeveloperPortal/AdminUsersPage')
);

// const Product = lazy(() => import('@/pages/Product'));
// const Category = lazy(() => import('@/pages/Category'));
// const User = lazy(() => import('@/pages/User'));
// const AddUser = lazy(() => import('@/pages/User/AddUser'));
// const Register = lazy(() => import('@/pages/Register'));
export type RoutesType = {
  [key in
    | 'DEFAULT'
    | 'DSP_TRAINING'
    | 'LOGIN'
    | 'VERIFICATION_CODE'
    | 'HOME_VISIT'
    | 'DSP_SHIFT_LIST'
    | 'DSP_FULL_SCHEDULE'
    | 'NEW_SHIFT'
    | 'ONGOING_SHIFT'
    | 'QUEUED_SHIFT'
    | 'CLIENTS'
    | 'CLIENT_DETAIL'
    | 'CLIENTS_ALIAS'
    | 'CLIENT_DETAIL_ALIAS'
    | 'DSP_CLIENTS_ALIAS'
    | 'DSP_CLIENT_DETAIL_ALIAS'
    | 'EDIT_VISIT'
    | 'TIME_CARD_ADJUSTMENT_RESOLVE'
    | 'BLACKOUT_EXCEPTION_RESOLVE'
    | 'VISIT_DETAILS'
    | 'DSP_MAIN'
    | 'DSP_CURRENT_SHIFT'
    | 'CAREGIVER_DASHBOARD'
    | 'CAREGIVER_ACTION_CENTER'
    | 'CAREGIVER_MESSAGES'
    | 'CAREGIVER_MESSAGES_LEGACY'
    | 'DSP_FORMS'
    | 'DSP_MY_TICKETS'
    | 'DSP_MY_TICKET_DETAIL'
    | 'ADMIN_LOGIN_REDIRECT'
    | 'ADMIN_DASHBOARD'
    | 'ADMIN_VISITS'
    | 'ADMIN_DSP_AVAILABILITY'
    | 'ADMIN_BLACKOUT_TIMES'
    | 'ADMIN_SCHEDULE_SHIFTS'
    | 'ADMIN_CAREGIVER_MANAGEMENT'
    | 'ADMIN_DSP_DETAIL'
    | 'ADMIN_DSP_MATCH'
    | 'ADMIN_CREATE_USER'
    | 'ADMIN_UPDATE_USER'
    | 'ADMIN_CLIENT_MANAGEMENT'
    | 'ADMIN_CARE_COORDINATORS'
    | 'ADMIN_CREATE_CLIENT'
    | 'ADMIN_EDIT_CLIENT'
    | 'ADMIN_VIEW_CLIENT'
    | 'ADMIN_SYSTEM_SETTINGS'
    | 'ADMIN_SYSTEM_SETTINGS_ALIAS'
    | 'ADMIN_DEVELOPER_APPLICATIONS'
    | 'ADMIN_DEVELOPER_APPLICATION_DETAIL'
    | 'ADMIN_CERTIFICATIONS_LICENSES'
    | 'ADMIN_CONTINUING_EDUCATION'
    | 'ADMIN_EMAIL_ALERT_SYSTEM'
    // | 'ADMIN_ACTIVE_LOGS'
    | 'ADMIN_AUDIT_LOGS'
    | 'ADMIN_AUDIT_LOG_DETAILS'
    | 'ADMIN_FILES'
    | 'ADMIN_DOCUMENT_REVIEW'
    | 'ADMIN_REPORTS'
    | 'ADMIN_BILLING'
    | 'ADMIN_INTEGRATIONS'
    | 'ADMIN_INTEGRATIONS_ARCHIVED'
    | 'ADMIN_PENDING_HOURS_REPORT'
    | 'ADMIN_CAREGIVER_VISITS'
    | 'SUPERVISOR_DASHBOARD'
    | 'ADMIN_ALL_USERS'
    | 'ADMIN_RESPONSIBLE_PARTIES'
    | 'ADMIN_ROLES_PERMISSIONS'
    | 'ADMIN_GROUPS'
    | 'ADMIN_WORKFLOWS'
    | 'ADMIN_FORM_BUILDER'
    | 'ADMIN_FORMS'
    | 'ADMIN_ACTION_CENTER'
    | 'REVIEW_QUEUE'
    | 'REVIEW_QUEUE_DETAIL'
    | 'ADMIN_CHAT'
    | 'ADMIN_AI_ASSIST'
    | 'ADMIN_AI_ASSIST_QUEUE'
    | 'ADMIN_AI_ASSIST_ACTIVITY'
    | 'ADMIN_AI_ANALYTICS'
    | 'ADMIN_LLM_USAGE'
    | 'ADMIN_AI_AUDIT'
    | 'ADMIN_AI_AUDIT_RUN_DETAIL'
    | 'ADMIN_SUMMARIZE_CLIENT_NOTES'
    | 'ADMIN_SUMMARIZE_SHIFTS'
    | 'ADMIN_SUMMARIZE_GOALS'
    | 'ADMIN_SUPPORT_TICKETS'
    | 'ADMIN_SUPPORT_TICKET_DETAIL'
    | 'ADMIN_ANNOUNCEMENTS'
    | 'ADMIN_RELEASE_UPDATES'
    | 'ADMIN_TRAINING_HUB'
    | 'TRAINING_HUB'
    | 'TRAINING_HUB_VIDEO'
    | 'TRAINING_HUB_RESOURCE'
    | 'TRAINING_HUB_ALIAS'
    | 'TRAINING_HUB_VIDEO_ALIAS'
    | 'TRAINING_HUB_RESOURCE_ALIAS'
    | 'ADMIN_EVENTS'
    | 'DSP_EVENTS'
    | 'FAMILY_SHIFT_NOTES'
    | 'FAMILY_MESSAGES'
    | 'FAMILY_REPORTED_ISSUES'
    | 'FAMILY_REPORT_SUCCESS'
    | 'NOTIFICATIONS'
    | 'WHATS_NEW'
    | 'FORGET_PASSWORD'
    | 'RESET_PASSWORD'
    | 'SET_PASSWORD'
    | 'MEDICATION_SUPPORT_PUBLIC'
    | 'DSP_APPLICATION_PUBLIC'
    | 'DSP_MATCH_OFFER_PUBLIC'
    | 'DEVELOPER_PORTAL_LOGIN'
    | 'DEVELOPER_PORTAL_REGISTER'
    | 'DEVELOPER_PORTAL_OVERVIEW'
    | 'DEVELOPER_PORTAL_ADMIN_USERS'
    | 'PASSWORD_CHANGED'
    | 'CHANGE_PASSWORD_REQUIRED'
    | 'PROFILE_SETTINGS'
    | 'NO_ACCESS'
    | 'NOT_FOUND']: {
    path: string;
    headerName?: string;
    headerIcon?: IconNameType;
    enableOfflineSync?: boolean;
    navigatePath?: (id: string) => string;
    routeType: 'public' | 'authenticate' | 'un-authenticate';
    element: RouteObject['element'];
    errorElement?: RouteObject['errorElement'];
  };
};

export const ROUTES: RoutesType = {
  VISIT_DETAILS: {
    path: '/dsp/shift-details/:id',
    navigatePath: (id: string) => `/dsp/shift-details/${id}`,
    routeType: 'authenticate',
    headerName: 'Shift Details',
    element: <VisitDetailsPage />
  },
  DSP_TRAINING: {
    path: '/training/dsp',
    navigatePath: (module?: string) =>
      module ? `/training/dsp/${module}` : '/training/dsp',
    routeType: 'public',
    headerName: 'DSP Training',
    element: <DspTrainingPage />
  },
  TRAINING_HUB: {
    path: '/training',
    routeType: 'authenticate',
    headerName: 'Training Hub',
    element: <TrainingHubPage />
  },
  TRAINING_HUB_VIDEO: {
    path: '/training/videos/:id',
    navigatePath: (id: string) => `/training/videos/${id}`,
    routeType: 'authenticate',
    headerName: 'Training Video',
    element: <TrainingHubVideoPage />
  },
  TRAINING_HUB_RESOURCE: {
    path: '/training/resources/:id',
    navigatePath: (id: string) => `/training/resources/${id}`,
    routeType: 'authenticate',
    headerName: 'Training Resource',
    element: <TrainingHubResourcePage />
  },
  /**
   * `/training-hub` URLs (the API base path and the admin page's segment) used
   * to fall through to the 404 page (#1047). They redirect to the role's
   * Training Hub: the learner hub / video / resource for DSPs, the admin
   * Training Hub for admin portal roles.
   */
  TRAINING_HUB_ALIAS: {
    path: '/training-hub',
    routeType: 'authenticate',
    element: <TrainingHubAliasRedirect />
  },
  TRAINING_HUB_VIDEO_ALIAS: {
    path: '/training-hub/videos/:id',
    routeType: 'authenticate',
    element: <TrainingHubAliasRedirect kind="video" />
  },
  TRAINING_HUB_RESOURCE_ALIAS: {
    path: '/training-hub/resources/:id',
    routeType: 'authenticate',
    element: <TrainingHubAliasRedirect kind="resource" />
  },
  DEFAULT: {
    path: '/',
    routeType: 'public',
    element: <Root />
  },
  LOGIN: {
    path: '/login',
    routeType: 'un-authenticate',
    element: <AuthenticationPage />
  },
  FORGET_PASSWORD: {
    path: '/forget-password',
    routeType: 'un-authenticate',
    element: <AuthenticationPage />
  },
  VERIFICATION_CODE: {
    path: '/verification',
    routeType: 'un-authenticate',
    headerName: 'Verification Code',
    element: <AuthenticationPage />
  },
  RESET_PASSWORD: {
    path: '/reset-password',
    routeType: 'un-authenticate',
    element: <AuthenticationPage />
  },
  SET_PASSWORD: {
    path: '/set-password/:token',
    routeType: 'public',
    element: <SetPasswordPage />
  },
  MEDICATION_SUPPORT_PUBLIC: {
    path: '/medication-support/:token',
    routeType: 'public',
    headerName: 'Medication Support',
    element: <MedicationSupportPublicPage />
  },
  DSP_APPLICATION_PUBLIC: {
    path: '/apply/:token',
    routeType: 'public',
    headerName: 'DSP Application',
    element: <DspApplicationPage />
  },
  DSP_MATCH_OFFER_PUBLIC: {
    path: '/dsp-match-offer/:token',
    routeType: 'public',
    headerName: 'New client matches',
    element: <DspMatchOfferPage />
  },
  // Developer Portal: separate portal session (own token and guard), so these
  // are "public" to the DSP/Admin router and guard themselves.
  DEVELOPER_PORTAL_LOGIN: {
    path: DEVELOPER_PORTAL_PATHS.LOGIN,
    routeType: 'public',
    element: <DeveloperLoginPage />
  },
  DEVELOPER_PORTAL_REGISTER: {
    path: DEVELOPER_PORTAL_PATHS.REGISTER,
    routeType: 'public',
    element: <DeveloperRegisterPage />
  },
  DEVELOPER_PORTAL_OVERVIEW: {
    path: DEVELOPER_PORTAL_PATHS.OVERVIEW,
    routeType: 'public',
    element: <DeveloperOverviewPage />
  },
  DEVELOPER_PORTAL_ADMIN_USERS: {
    path: DEVELOPER_PORTAL_PATHS.ADMIN_USERS,
    routeType: 'public',
    element: <DeveloperAdminUsersPage />
  },
  PASSWORD_CHANGED: {
    path: '/password-changed',
    routeType: 'un-authenticate',
    element: <AuthenticationPage />
  },
  CHANGE_PASSWORD_REQUIRED: {
    path: '/change-password-required',
    routeType: 'authenticate',
    headerName: 'Change Password',
    element: <ChangePasswordRequiredPage />
  },
  DSP_MAIN: {
    path: '/dsp/main',
    routeType: 'authenticate',
    headerName: '',
    enableOfflineSync: true,
    element: <MainPage />
  },
  DSP_CURRENT_SHIFT: {
    path: '/dsp/current-shift',
    routeType: 'authenticate',
    headerName: 'Current Shift',
    enableOfflineSync: true,
    element: <CurrentShiftPage />
  },
  /** Legacy DSP landing — kept so bookmarks/hard-refresh on the old URL land on Main. */
  CAREGIVER_DASHBOARD: {
    path: '/dsp/dashboard',
    routeType: 'authenticate',
    element: <Navigate to="/dsp/main" replace />
  },
  CAREGIVER_ACTION_CENTER: {
    path: '/dsp/action-center',
    routeType: 'authenticate',
    headerName: 'Action Center',
    element: <CaregiverActionCenterPage />
  },
  CAREGIVER_MESSAGES: {
    path: '/dsp/chat',
    routeType: 'authenticate',
    headerName: 'Chat',
    headerIcon: 'message',
    element: <CaregiverMessagesPage />
  },
  CAREGIVER_MESSAGES_LEGACY: {
    path: '/dsp/messages',
    routeType: 'authenticate',
    element: <Navigate to="/dsp/chat" replace />
  },
  DSP_FORMS: {
    path: '/dsp/forms',
    routeType: 'authenticate',
    headerName: 'Forms',
    headerIcon: 'doc',
    element: <DspFormsPage />
  },
  SUPERVISOR_DASHBOARD: {
    path: '/supervisor/dashboard',
    routeType: 'authenticate',
    headerName: 'Dashboard',
    element: <Dashboard />
  },
  HOME_VISIT: {
    path: '/dsp/my-shifts',
    routeType: 'authenticate',
    enableOfflineSync: true,
    headerName: 'My Shift',
    element: <HomeVisits />
  },
  DSP_SHIFT_LIST: {
    path: '/dsp/shifts',
    routeType: 'authenticate',
    enableOfflineSync: true,
    headerName: 'All Shifts',
    element: <ShiftListPage />
  },
  DSP_FULL_SCHEDULE: {
    path: '/dsp/schedule',
    routeType: 'authenticate',
    enableOfflineSync: true,
    headerName: 'My Calendar',
    element: <FullSchedulePage />
  },
  CLIENTS: {
    path: '/dsp/my-clients',
    routeType: 'authenticate',
    enableOfflineSync: true,
    headerName: 'My Clients',
    element: <ClientsPage />
  },
  CLIENT_DETAIL: {
    path: '/dsp/my-clients/:id',
    routeType: 'authenticate',
    headerName: 'Client Detail',
    element: <ClientDetailPage />,
    enableOfflineSync: true
  },
  /**
   * Short client URLs (shared links, bookmarks): redirect to the role's client
   * pages — My Clients for DSPs, Client Management / View Client for admins.
   */
  CLIENTS_ALIAS: {
    path: '/clients',
    routeType: 'authenticate',
    element: <ClientsAliasRedirect />
  },
  CLIENT_DETAIL_ALIAS: {
    path: '/clients/:id',
    routeType: 'authenticate',
    element: <ClientsAliasRedirect />
  },
  DSP_CLIENTS_ALIAS: {
    path: '/dsp/clients',
    routeType: 'authenticate',
    element: <ClientsAliasRedirect />
  },
  DSP_CLIENT_DETAIL_ALIAS: {
    path: '/dsp/clients/:id',
    routeType: 'authenticate',
    element: <ClientsAliasRedirect />
  },
  NEW_SHIFT: {
    path: '/dsp/new-shift',
    routeType: 'authenticate',
    headerName: 'New Shift',
    enableOfflineSync: true,
    element: <NewShift />
  },
  ONGOING_SHIFT: {
    path: '/dsp/ongoing-shift/:id',
    navigatePath: (id: string) => `/dsp/ongoing-shift/${id}`,
    routeType: 'authenticate',
    headerName: 'Ongoing Shift',
    enableOfflineSync: true,
    element: <NewShift />
  },
  QUEUED_SHIFT: {
    path: '/dsp/queued-shift/:id',
    navigatePath: (id: string) => `/dsp/queued-shift/${id}`,
    routeType: 'authenticate',
    headerName: 'Queued Shift',
    enableOfflineSync: true,
    element: <QueuedShiftPage />
  },
  EDIT_VISIT: {
    path: '/dsp/edit-shift/:id',
    navigatePath: (id: string) => `/dsp/edit-shift/${id}`,
    routeType: 'authenticate',
    headerName: 'Edit Shift',
    enableOfflineSync: true,
    element: <NewShift />
  },
  TIME_CARD_ADJUSTMENT_RESOLVE: {
    path: '/time-card-adjustment/resolve/:token',
    navigatePath: (token: string) => `/time-card-adjustment/resolve/${token}`,
    routeType: 'authenticate',
    headerName: 'Resolve Time Card Adjustment',
    element: <ResolveTimeCardAdjustmentPage />
  },
  BLACKOUT_EXCEPTION_RESOLVE: {
    path: '/blackout-exception/resolve/:token',
    navigatePath: (token: string) => `/blackout-exception/resolve/${token}`,
    routeType: 'authenticate',
    headerName: 'Resolve Blackout Exception',
    element: <ResolveBlackoutExceptionPage />
  },

  //Admin Routes
  /** Retired admin-only sign-in screen; kept so existing bookmarks land on the shared login. */
  ADMIN_LOGIN_REDIRECT: {
    path: '/admin/login',
    routeType: 'public',
    element: <Navigate to="/login" replace />
  },
  ADMIN_DASHBOARD: {
    path: '/admin/dashboard',
    routeType: 'authenticate',
    headerName: 'Dashboard',
    element: <Dashboard />
  },
  ADMIN_VISITS: {
    path: '/admin/shifts',
    routeType: 'authenticate',
    headerName: 'Shifts',
    element: <ShiftsManagementPage />
  },
  ADMIN_SCHEDULE_SHIFTS: {
    path: '/admin/clients/:clientId/schedule-shifts',
    navigatePath: (id: string) => `/admin/clients/${id}/schedule-shifts`,
    routeType: 'authenticate',
    headerName: 'Schedule Shifts',
    element: <ShiftSchedulingPage />
  },
  ADMIN_DSP_AVAILABILITY: {
    path: '/admin/dsp-availability',
    navigatePath: (dspId: string) =>
      `/admin/dsp-availability?dspId=${encodeURIComponent(dspId)}`,
    routeType: 'authenticate',
    headerName: 'DSP Availability',
    headerIcon: 'calendar',
    element: <DspAvailabilityPage />
  },
  ADMIN_BLACKOUT_TIMES: {
    path: '/admin/blackout-times',
    routeType: 'authenticate',
    headerName: 'Blackout Times',
    headerIcon: 'calendaroutline',
    element: <BlackoutTimesPage />
  },
  ADMIN_CAREGIVER_MANAGEMENT: {
    path: '/admin/dsp-management',
    routeType: 'authenticate',
    headerName: 'DSP Management',
    headerIcon: 'briefcase',
    element: <UserManagementPage />
  },
  ADMIN_DSP_DETAIL: {
    path: '/admin/dsp-management/:dspId',
    navigatePath: (dspId: string) => `/admin/dsp-management/${dspId}`,
    routeType: 'authenticate',
    headerName: 'View DSP Details',
    headerIcon: 'briefcase',
    element: <DspDetailPage />
  },
  ADMIN_DSP_MATCH: {
    path: '/admin/dsp-match',
    routeType: 'authenticate',
    headerName: 'DSP Match',
    headerIcon: 'mapPin',
    element: <DspMatchPage />
  },
  ADMIN_CREATE_USER: {
    path: '/admin/dsp/create',
    routeType: 'authenticate',
    headerName: 'Create DSP',
    element: <UserManagementPage />
  },
  ADMIN_UPDATE_USER: {
    path: '/admin/dsp/:id',
    navigatePath: (id: string) => `/admin/dsp/${id}`,
    routeType: 'authenticate',
    headerName: 'Edit DSP',
    element: <UserManagementPage />
  },
  ADMIN_CLIENT_MANAGEMENT: {
    path: '/admin/client-management',
    navigatePath: (id: string) => `/admin/client-management/${id}`,
    routeType: 'authenticate',
    headerName: 'Client Management',
    element: <ClientManagementPage />
  },
  ADMIN_CARE_COORDINATORS: {
    path: '/admin/care-coordinators',
    routeType: 'authenticate',
    headerName: 'Care Coordinators',
    element: <CareCoordinatorsPage />
  },
  ADMIN_CREATE_CLIENT: {
    path: '/admin/client/create',
    routeType: 'authenticate',
    headerName: 'Create Client',
    element: <ClientManagementPage />
  },
  ADMIN_EDIT_CLIENT: {
    path: '/admin/client-management/:clientId/edit',
    navigatePath: (clientId: string) =>
      `/admin/client-management/${clientId}/edit`,
    routeType: 'authenticate',
    headerName: 'Edit Client',
    element: <ClientManagementPage />
  },
  ADMIN_VIEW_CLIENT: {
    path: '/admin/client-management/:clientId/view',
    navigatePath: (clientId: string) =>
      `/admin/client-management/${clientId}/view`,
    routeType: 'authenticate',
    headerName: 'View Client',
    element: <ClientManagementPage />
  },
  ADMIN_SYSTEM_SETTINGS: {
    path: '/admin/settings',
    routeType: 'authenticate',
    headerName: 'System Settings',
    element: <SystemSettingsPage />
  },
  /** `/admin/system-settings` used to show the 404 page (#1075); it forwards to System Settings. */
  ADMIN_SYSTEM_SETTINGS_ALIAS: {
    path: '/admin/system-settings',
    routeType: 'authenticate',
    headerName: 'System Settings',
    element: <SystemSettingsAliasRedirect />
  },
  ADMIN_DEVELOPER_APPLICATIONS: {
    path: '/admin/developer-applications',
    routeType: 'authenticate',
    headerName: 'My Applications',
    element: <DeveloperApplicationsPage />
  },
  ADMIN_DEVELOPER_APPLICATION_DETAIL: {
    path: '/admin/developer-applications/:id',
    navigatePath: (id: string) => `/admin/developer-applications/${id}`,
    routeType: 'authenticate',
    headerName: 'Application',
    element: <DeveloperApplicationDetailPage />
  },
  ADMIN_CERTIFICATIONS_LICENSES: {
    path: '/admin/certifications-licenses',
    routeType: 'authenticate',
    headerName: 'Certifications and Licenses',
    element: <CertificationsAndLicensesPage />
  },
  ADMIN_CONTINUING_EDUCATION: {
    path: '/admin/continuing-education',
    routeType: 'authenticate',
    headerName: 'Continuing Education',
    element: <ContinuingEducationPage />
  },
  ADMIN_EMAIL_ALERT_SYSTEM: {
    path: '/admin/email-alert-system',
    routeType: 'authenticate',
    headerName: 'Email Alert System',
    element: <EmailAlertSystemPage />
  },
  /* ADMIN_ACTIVE_LOGS: {
    path: '/admin/active-logs',
    routeType: 'authenticate',
    headerName: 'Active Logs',
    element: <ActiveLogsPage />
  }, */
  ADMIN_AUDIT_LOGS: {
    path: '/admin/audit-logs',
    routeType: 'authenticate',
    headerName: 'Audit Logs',
    element: <AuditLogsPage />
  },
  ADMIN_AUDIT_LOG_DETAILS: {
    path: '/admin/audit-logs/:id',
    navigatePath: (id: string) => `/admin/audit-logs/${id}`,
    routeType: 'authenticate',
    headerName: 'Audit Log Details',
    element: <AuditLogDetailsPage />
  },
  ADMIN_FILES: {
    path: '/admin/files',
    routeType: 'authenticate',
    headerName: 'Files',
    element: <FilesPage />
  },
  ADMIN_DOCUMENT_REVIEW: {
    path: '/admin/document-review',
    routeType: 'authenticate',
    headerName: 'Document Review',
    headerIcon: 'shieldCheck',
    element: <DocumentReviewPage />
  },
  ADMIN_CAREGIVER_VISITS: {
    path: '/admin/dsp-visits',
    routeType: 'authenticate',
    headerName: 'DSP Visits',
    element: <CaregiverVisitsPage />
  },
  ADMIN_REPORTS: {
    path: '/admin/reports',
    routeType: 'authenticate',
    headerName: 'Reports',
    element: <ReportsPage />
  },
  ADMIN_BILLING: {
    path: '/admin/billing',
    routeType: 'authenticate',
    headerName: 'Billing',
    element: <BillingPage />
  },
  ADMIN_INTEGRATIONS: {
    path: '/admin/integrations',
    routeType: 'authenticate',
    headerName: 'Integrations',
    headerIcon: 'link',
    element: <IntegrationsPage />
  },
  ADMIN_INTEGRATIONS_ARCHIVED: {
    path: '/admin/integrations/archived',
    routeType: 'authenticate',
    headerName: 'Archived mapped documents',
    headerIcon: 'archive',
    element: <ArchivedIntegrationsPage />
  },
  ADMIN_PENDING_HOURS_REPORT: {
    path: '/admin/reports/pending-hours',
    navigatePath: () => '/admin/reports/pending-hours',
    routeType: 'authenticate',
    headerName: 'Pending Hours Report',
    element: <PendingHoursReportPage />
  },
  ADMIN_ALL_USERS: {
    path: '/admin/users',
    routeType: 'authenticate',
    headerName: 'Users',
    element: <AllUsersPage />
  },
  ADMIN_RESPONSIBLE_PARTIES: {
    path: '/admin/responsible-parties',
    routeType: 'authenticate',
    headerName: 'Designated Representatives',
    element: <ResponsiblePartiesPage />
  },
  ADMIN_ROLES_PERMISSIONS: {
    path: '/admin/roles-permissions',
    routeType: 'authenticate',
    headerName: 'Roles & Permissions',
    element: <RolesPermissionsPage />
  },
  ADMIN_GROUPS: {
    path: '/admin/groups',
    routeType: 'authenticate',
    headerName: 'Groups',
    element: <GroupsPage />
  },
  ADMIN_WORKFLOWS: {
    path: '/admin/workflows',
    routeType: 'authenticate',
    headerName: 'Workflows',
    element: <WorkflowsPage />
  },
  ADMIN_FORM_BUILDER: {
    path: '/admin/form-builder',
    routeType: 'authenticate',
    headerName: 'Forms Builder',
    element: <FormBuilderPage />
  },
  ADMIN_FORMS: {
    path: '/admin/forms',
    routeType: 'authenticate',
    headerName: 'Forms',
    headerIcon: 'doc',
    element: <FormsPage />
  },
  ADMIN_ACTION_CENTER: {
    path: '/admin/action-center',
    routeType: 'authenticate',
    headerName: 'Action Center',
    element: <ActionCenterPage />
  },
  /** Human Review Queue — reviewer roles only (see `reviewQueueAccess`). */
  REVIEW_QUEUE: {
    path: '/review-queue',
    routeType: 'authenticate',
    headerName: 'Review Queue',
    element: <ReviewQueuePage />
  },
  REVIEW_QUEUE_DETAIL: {
    path: '/review-queue/:id',
    navigatePath: (id: string) => `/review-queue/${id}`,
    routeType: 'authenticate',
    headerName: 'Review Item',
    element: <ReviewQueueDetailPage />
  },
  ADMIN_CHAT: {
    path: '/admin/chat',
    routeType: 'authenticate',
    headerName: 'Chat',
    headerIcon: 'message',
    element: <AdminChatPage />
  },
  ADMIN_AI_ASSIST: {
    path: '/admin/ai-assist',
    routeType: 'authenticate',
    headerName: 'AI Assist',
    element: <AIAssistPage />
  },
  ADMIN_AI_ANALYTICS: {
    path: '/admin/ai-analytics',
    routeType: 'authenticate',
    headerName: 'AI Analytics',
    element: <AiAnalyticsPage />
  },
  ADMIN_LLM_USAGE: {
    path: '/admin/llm-usage',
    routeType: 'authenticate',
    headerName: 'LLM Usage',
    element: <LlmUsagePage />
  },
  ADMIN_AI_AUDIT: {
    path: '/admin/ai-audit',
    routeType: 'authenticate',
    headerName: 'AI Audit',
    element: <AiAuditPage />
  },
  ADMIN_AI_AUDIT_RUN_DETAIL: {
    path: '/admin/ai-audit/:id',
    navigatePath: (id: string) => `/admin/ai-audit/${id}`,
    routeType: 'authenticate',
    headerName: 'AI Audit Run',
    element: <AiAuditRunDetailPage />
  },
  ADMIN_AI_ASSIST_QUEUE: {
    path: '/admin/ai-assist/queue',
    routeType: 'authenticate',
    headerName: 'AI Review Queue',
    element: <AIAssistQueuePage />
  },
  ADMIN_AI_ASSIST_ACTIVITY: {
    path: '/admin/ai-assist/activity',
    routeType: 'authenticate',
    headerName: 'AI Assist Activity',
    element: <AIAssistActivityPage />
  },
  ADMIN_SUMMARIZE_CLIENT_NOTES: {
    path: '/admin/summarize-client-notes',
    routeType: 'authenticate',
    headerName: 'Summarize Notes',
    element: <SummarizeClientNotesPage />
  },
  ADMIN_SUMMARIZE_SHIFTS: {
    path: '/admin/summarize-client-notes/shifts',
    routeType: 'authenticate',
    headerName: 'Summarize Notes',
    element: <Navigate to="/admin/summarize-client-notes" replace />
  },
  ADMIN_SUMMARIZE_GOALS: {
    path: '/admin/summarize-client-notes/goals',
    routeType: 'authenticate',
    headerName: 'Summarize Notes',
    element: <Navigate to="/admin/summarize-client-notes" replace />
  },
  ADMIN_SUPPORT_TICKETS: {
    path: '/admin/support-tickets',
    routeType: 'authenticate',
    headerName: 'Technical Support',
    headerIcon: 'notification',
    element: <SupportTicketsPage />
  },
  ADMIN_SUPPORT_TICKET_DETAIL: {
    path: '/admin/support-tickets/:id',
    navigatePath: (id: string) => `/admin/support-tickets/${id}`,
    routeType: 'authenticate',
    headerName: 'Technical Support',
    element: <SupportTicketDetailPage />
  },
  /** DSP My Tickets queue (sidebar + Help Chat / notification deep links). */
  DSP_MY_TICKETS: {
    path: '/dsp/my-tickets',
    routeType: 'authenticate',
    headerName: 'My Tickets',
    headerIcon: 'supportticket',
    element: <MyTicketsPage />
  },
  DSP_MY_TICKET_DETAIL: {
    path: '/dsp/my-tickets/:id',
    navigatePath: (id: string) => `/dsp/my-tickets/${id}`,
    routeType: 'authenticate',
    headerName: 'My Ticket',
    headerIcon: 'supportticket',
    element: <MyTicketDetailPage />
  },
  ADMIN_ANNOUNCEMENTS: {
    path: '/admin/announcements',
    routeType: 'authenticate',
    headerName: 'Announcements',
    element: <AnnouncementsPage />
  },
  ADMIN_RELEASE_UPDATES: {
    path: '/admin/releases',
    routeType: 'authenticate',
    headerName: 'Releases',
    element: <ReleaseUpdatesPage />
  },
  ADMIN_TRAINING_HUB: {
    path: '/admin/training-hub',
    routeType: 'authenticate',
    headerName: 'Training Hub',
    element: <TrainingHubAdminPage />
  },
  ADMIN_EVENTS: {
    path: '/admin/events',
    routeType: 'authenticate',
    headerName: 'Events',
    element: <AdminEventsPage />
  },
  DSP_EVENTS: {
    path: '/dsp/events',
    routeType: 'authenticate',
    headerName: 'Events',
    element: <DspEventsPage />
  },
  FAMILY_SHIFT_NOTES: {
    path: '/family/shift-notes',
    routeType: 'authenticate',
    headerName: 'Shift Notes',
    element: <FamilyShiftNotesPage />
  },
  FAMILY_MESSAGES: {
    path: '/family/chat',
    routeType: 'authenticate',
    headerName: 'Chat',
    headerIcon: 'message',
    element: <FamilyMessagesPage />
  },
  FAMILY_REPORTED_ISSUES: {
    path: '/family/reported-issues',
    routeType: 'authenticate',
    headerName: 'Reported Issues',
    element: <FamilyReportedIssuesPage />
  },
  FAMILY_REPORT_SUCCESS: {
    path: '/family/report-note/success',
    routeType: 'authenticate',
    headerName: 'Thank you',
    element: <FamilyReportNoteSuccessPage />
  },
  PROFILE_SETTINGS: {
    path: '/profile-settings',
    routeType: 'authenticate',
    headerName: 'Profile Settings',
    element: <ProfileSettingsPage />
  },

  NOTIFICATIONS: {
    path: '/notifications',
    routeType: 'authenticate',
    headerName: 'Notifications',
    element: <NotificationPage />
  },

  WHATS_NEW: {
    path: '/whats-new',
    routeType: 'authenticate',
    headerName: "What's New",
    element: <WhatsNewPage />
  },

  NO_ACCESS: {
    path: '/no-access',
    routeType: 'authenticate',
    headerName: 'Access Restricted',
    element: <NoAccessPage />
  },

  NOT_FOUND: {
    path: '*',
    routeType: 'public',
    element: <NotFound />
  }
} as const;

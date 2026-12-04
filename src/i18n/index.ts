import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import { DEFAULT_PREFERRED_LANGUAGE } from '@/constants/preferredLanguage';
import enActionCenter from '@/locales/en/actionCenter.json';
import enActiveLogs from '@/locales/en/activeLogs.json';
import enAiAssist from '@/locales/en/aiAssist.json';
import enAllUsers from '@/locales/en/allUsers.json';
import enAnnouncements from '@/locales/en/announcements.json';
import enAuditLogs from '@/locales/en/auditLogs.json';
import enAuth from '@/locales/en/auth.json';
import enBilling from '@/locales/en/billing.json';
import enBlackoutTimes from '@/locales/en/blackoutTimes.json';
import enCareCoordinators from '@/locales/en/careCoordinators.json';
import enCaregiverVisits from '@/locales/en/caregiverVisits.json';
import enCertifications from '@/locales/en/certifications.json';
import enClients from '@/locales/en/clients.json';
import enCommon from '@/locales/en/common.json';
import enContinuingEducation from '@/locales/en/continuingEducation.json';
import enDashboard from '@/locales/en/dashboard.json';
import enDeveloperApplications from '@/locales/en/developerApplications.json';
import enDsp from '@/locales/en/dsp.json';
import enDspAvailability from '@/locales/en/dspAvailability.json';
import enDspMatch from '@/locales/en/dspMatch.json';
import enEmailAlerts from '@/locales/en/emailAlerts.json';
import enEvents from '@/locales/en/events.json';
import enFiles from '@/locales/en/files.json';
import enFormBuilder from '@/locales/en/formBuilder.json';
import enForms from '@/locales/en/forms.json';
import enGroups from '@/locales/en/groups.json';
import enHelpChat from '@/locales/en/helpChat.json';
import enIntegrations from '@/locales/en/integrations.json';
import enLayout from '@/locales/en/layout.json';
import enNotifications from '@/locales/en/notifications.json';
import enProfile from '@/locales/en/profile.json';
import enReports from '@/locales/en/reports.json';
import enReviewQueue from '@/locales/en/reviewQueue.json';
import enRoles from '@/locales/en/roles.json';
import enRoutes from '@/locales/en/routes.json';
import enShiftScheduling from '@/locales/en/shiftScheduling.json';
import enShiftsManagement from '@/locales/en/shiftsManagement.json';
import enSidebar from '@/locales/en/sidebar.json';
import enSummarizeClientNotes from '@/locales/en/summarizeClientNotes.json';
import enSupportTickets from '@/locales/en/supportTickets.json';
import enSystemSettings from '@/locales/en/systemSettings.json';
import enTrainingHub from '@/locales/en/trainingHub.json';
import enTrainingHubLearner from '@/locales/en/trainingHubLearner.json';
import enUsers from '@/locales/en/users.json';
import enVisits from '@/locales/en/visits.json';
import enWorkflows from '@/locales/en/workflows.json';
import esActionCenter from '@/locales/es/actionCenter.json';
import esActiveLogs from '@/locales/es/activeLogs.json';
import esAiAssist from '@/locales/es/aiAssist.json';
import esAllUsers from '@/locales/es/allUsers.json';
import esAnnouncements from '@/locales/es/announcements.json';
import esAuditLogs from '@/locales/es/auditLogs.json';
import esAuth from '@/locales/es/auth.json';
import esBilling from '@/locales/es/billing.json';
import esBlackoutTimes from '@/locales/es/blackoutTimes.json';
import esCareCoordinators from '@/locales/es/careCoordinators.json';
import esCaregiverVisits from '@/locales/es/caregiverVisits.json';
import esCertifications from '@/locales/es/certifications.json';
import esClients from '@/locales/es/clients.json';
import esCommon from '@/locales/es/common.json';
import esContinuingEducation from '@/locales/es/continuingEducation.json';
import esDashboard from '@/locales/es/dashboard.json';
import esDeveloperApplications from '@/locales/es/developerApplications.json';
import esDsp from '@/locales/es/dsp.json';
import esDspAvailability from '@/locales/es/dspAvailability.json';
import esDspMatch from '@/locales/es/dspMatch.json';
import esEmailAlerts from '@/locales/es/emailAlerts.json';
import esEvents from '@/locales/es/events.json';
import esFiles from '@/locales/es/files.json';
import esFormBuilder from '@/locales/es/formBuilder.json';
import esForms from '@/locales/es/forms.json';
import esGroups from '@/locales/es/groups.json';
import esHelpChat from '@/locales/es/helpChat.json';
import esIntegrations from '@/locales/es/integrations.json';
import esLayout from '@/locales/es/layout.json';
import esNotifications from '@/locales/es/notifications.json';
import esProfile from '@/locales/es/profile.json';
import esReports from '@/locales/es/reports.json';
import esReviewQueue from '@/locales/es/reviewQueue.json';
import esRoles from '@/locales/es/roles.json';
import esRoutes from '@/locales/es/routes.json';
import esShiftScheduling from '@/locales/es/shiftScheduling.json';
import esShiftsManagement from '@/locales/es/shiftsManagement.json';
import esSidebar from '@/locales/es/sidebar.json';
import esSummarizeClientNotes from '@/locales/es/summarizeClientNotes.json';
import esSupportTickets from '@/locales/es/supportTickets.json';
import esSystemSettings from '@/locales/es/systemSettings.json';
import esTrainingHub from '@/locales/es/trainingHub.json';
import esTrainingHubLearner from '@/locales/es/trainingHubLearner.json';
import esUsers from '@/locales/es/users.json';
import esVisits from '@/locales/es/visits.json';
import esWorkflows from '@/locales/es/workflows.json';
import ruActionCenter from '@/locales/ru/actionCenter.json';
import ruActiveLogs from '@/locales/ru/activeLogs.json';
import ruAiAssist from '@/locales/ru/aiAssist.json';
import ruAllUsers from '@/locales/ru/allUsers.json';
import ruAnnouncements from '@/locales/ru/announcements.json';
import ruAuditLogs from '@/locales/ru/auditLogs.json';
import ruAuth from '@/locales/ru/auth.json';
import ruBilling from '@/locales/ru/billing.json';
import ruBlackoutTimes from '@/locales/ru/blackoutTimes.json';
import ruCareCoordinators from '@/locales/ru/careCoordinators.json';
import ruCaregiverVisits from '@/locales/ru/caregiverVisits.json';
import ruCertifications from '@/locales/ru/certifications.json';
import ruClients from '@/locales/ru/clients.json';
import ruCommon from '@/locales/ru/common.json';
import ruContinuingEducation from '@/locales/ru/continuingEducation.json';
import ruDashboard from '@/locales/ru/dashboard.json';
import ruDeveloperApplications from '@/locales/ru/developerApplications.json';
import ruDsp from '@/locales/ru/dsp.json';
import ruDspAvailability from '@/locales/ru/dspAvailability.json';
import ruDspMatch from '@/locales/ru/dspMatch.json';
import ruEmailAlerts from '@/locales/ru/emailAlerts.json';
import ruEvents from '@/locales/ru/events.json';
import ruFiles from '@/locales/ru/files.json';
import ruFormBuilder from '@/locales/ru/formBuilder.json';
import ruForms from '@/locales/ru/forms.json';
import ruGroups from '@/locales/ru/groups.json';
import ruHelpChat from '@/locales/ru/helpChat.json';
import ruIntegrations from '@/locales/ru/integrations.json';
import ruLayout from '@/locales/ru/layout.json';
import ruNotifications from '@/locales/ru/notifications.json';
import ruProfile from '@/locales/ru/profile.json';
import ruReports from '@/locales/ru/reports.json';
import ruReviewQueue from '@/locales/ru/reviewQueue.json';
import ruRoles from '@/locales/ru/roles.json';
import ruRoutes from '@/locales/ru/routes.json';
import ruShiftScheduling from '@/locales/ru/shiftScheduling.json';
import ruShiftsManagement from '@/locales/ru/shiftsManagement.json';
import ruSidebar from '@/locales/ru/sidebar.json';
import ruSummarizeClientNotes from '@/locales/ru/summarizeClientNotes.json';
import ruSupportTickets from '@/locales/ru/supportTickets.json';
import ruSystemSettings from '@/locales/ru/systemSettings.json';
import ruTrainingHub from '@/locales/ru/trainingHub.json';
import ruTrainingHubLearner from '@/locales/ru/trainingHubLearner.json';
import ruUsers from '@/locales/ru/users.json';
import ruVisits from '@/locales/ru/visits.json';
import ruWorkflows from '@/locales/ru/workflows.json';

void i18n.use(initReactI18next).init({
  resources: {
    en: {
      common: enCommon,
      actionCenter: enActionCenter,
      activeLogs: enActiveLogs,
      aiAssist: enAiAssist,
      allUsers: enAllUsers,
      announcements: enAnnouncements,
      auditLogs: enAuditLogs,
      auth: enAuth,
      billing: enBilling,
      blackoutTimes: enBlackoutTimes,
      careCoordinators: enCareCoordinators,
      caregiverVisits: enCaregiverVisits,
      certifications: enCertifications,
      clients: enClients,
      continuingEducation: enContinuingEducation,
      developerApplications: enDeveloperApplications,
      dsp: enDsp,
      dspAvailability: enDspAvailability,
      dspMatch: enDspMatch,
      emailAlerts: enEmailAlerts,
      events: enEvents,
      groups: enGroups,
      integrations: enIntegrations,
      helpChat: enHelpChat,
      users: enUsers,
      files: enFiles,
      formBuilder: enFormBuilder,
      forms: enForms,
      profile: enProfile,
      reports: enReports,
      roles: enRoles,
      sidebar: enSidebar,
      summarizeClientNotes: enSummarizeClientNotes,
      routes: enRoutes,
      reviewQueue: enReviewQueue,
      dashboard: enDashboard,
      layout: enLayout,
      notifications: enNotifications,
      shiftScheduling: enShiftScheduling,
      shiftsManagement: enShiftsManagement,
      supportTickets: enSupportTickets,
      systemSettings: enSystemSettings,
      trainingHub: enTrainingHub,
      trainingHubLearner: enTrainingHubLearner,
      visits: enVisits,
      workflows: enWorkflows
    },
    es: {
      common: esCommon,
      actionCenter: esActionCenter,
      activeLogs: esActiveLogs,
      aiAssist: esAiAssist,
      allUsers: esAllUsers,
      announcements: esAnnouncements,
      auditLogs: esAuditLogs,
      auth: esAuth,
      billing: esBilling,
      blackoutTimes: esBlackoutTimes,
      careCoordinators: esCareCoordinators,
      caregiverVisits: esCaregiverVisits,
      certifications: esCertifications,
      clients: esClients,
      continuingEducation: esContinuingEducation,
      developerApplications: esDeveloperApplications,
      dsp: esDsp,
      dspAvailability: esDspAvailability,
      dspMatch: esDspMatch,
      emailAlerts: esEmailAlerts,
      events: esEvents,
      groups: esGroups,
      integrations: esIntegrations,
      helpChat: esHelpChat,
      users: esUsers,
      files: esFiles,
      formBuilder: esFormBuilder,
      forms: esForms,
      profile: esProfile,
      reports: esReports,
      roles: esRoles,
      sidebar: esSidebar,
      summarizeClientNotes: esSummarizeClientNotes,
      routes: esRoutes,
      reviewQueue: esReviewQueue,
      dashboard: esDashboard,
      layout: esLayout,
      notifications: esNotifications,
      shiftScheduling: esShiftScheduling,
      shiftsManagement: esShiftsManagement,
      supportTickets: esSupportTickets,
      systemSettings: esSystemSettings,
      trainingHub: esTrainingHub,
      trainingHubLearner: esTrainingHubLearner,
      visits: esVisits,
      workflows: esWorkflows
    },
    ru: {
      common: ruCommon,
      actionCenter: ruActionCenter,
      activeLogs: ruActiveLogs,
      aiAssist: ruAiAssist,
      allUsers: ruAllUsers,
      announcements: ruAnnouncements,
      auditLogs: ruAuditLogs,
      auth: ruAuth,
      billing: ruBilling,
      blackoutTimes: ruBlackoutTimes,
      careCoordinators: ruCareCoordinators,
      caregiverVisits: ruCaregiverVisits,
      certifications: ruCertifications,
      clients: ruClients,
      continuingEducation: ruContinuingEducation,
      developerApplications: ruDeveloperApplications,
      dsp: ruDsp,
      dspAvailability: ruDspAvailability,
      dspMatch: ruDspMatch,
      emailAlerts: ruEmailAlerts,
      events: ruEvents,
      groups: ruGroups,
      integrations: ruIntegrations,
      helpChat: ruHelpChat,
      users: ruUsers,
      files: ruFiles,
      formBuilder: ruFormBuilder,
      forms: ruForms,
      profile: ruProfile,
      reports: ruReports,
      roles: ruRoles,
      sidebar: ruSidebar,
      summarizeClientNotes: ruSummarizeClientNotes,
      routes: ruRoutes,
      reviewQueue: ruReviewQueue,
      dashboard: ruDashboard,
      layout: ruLayout,
      notifications: ruNotifications,
      shiftScheduling: ruShiftScheduling,
      shiftsManagement: ruShiftsManagement,
      supportTickets: ruSupportTickets,
      systemSettings: ruSystemSettings,
      trainingHub: ruTrainingHub,
      trainingHubLearner: ruTrainingHubLearner,
      visits: ruVisits,
      workflows: ruWorkflows
    }
  },
  lng: DEFAULT_PREFERRED_LANGUAGE,
  fallbackLng: DEFAULT_PREFERRED_LANGUAGE,
  defaultNS: 'common',
  ns: [
    'common',
    'actionCenter',
    'activeLogs',
    'aiAssist',
    'allUsers',
    'announcements',
    'auditLogs',
    'auth',
    'billing',
    'blackoutTimes',
    'careCoordinators',
    'caregiverVisits',
    'certifications',
    'clients',
    'continuingEducation',
    'developerApplications',
    'dsp',
    'dspAvailability',
    'dspMatch',
    'emailAlerts',
    'events',
    'groups',
    'integrations',
    'helpChat',
    'users',
    'files',
    'formBuilder',
    'forms',
    'profile',
    'reports',
    'roles',
    'sidebar',
    'summarizeClientNotes',
    'routes',
    'reviewQueue',
    'dashboard',
    'layout',
    'notifications',
    'shiftScheduling',
    'supportTickets',
    'systemSettings',
    'trainingHub',
    'trainingHubLearner',
    'visits',
    'workflows'
  ],
  interpolation: {
    escapeValue: false
  },
  returnNull: false,
  react: {
    useSuspense: false
  }
});

export default i18n;

import type { ReactNode } from 'react';

import AnnouncementsWidget from '../AnnouncementsWidget';
import MyActions from '../MyActions';
import PendingHoursWidget from '../PendingHoursWidget';
import QuickActions from '../QuickActions';

import AiAssistSummaryWidget from './AiAssistSummaryWidget';
import BillingSnapshotWidget from './BillingSnapshotWidget';
import EmailAlertsWidget from './EmailAlertsWidget';
import RecentVisitsWidget from './RecentVisitsWidget';
import ReportsStatsWidget from './ReportsStatsWidget';
import SavedReportSummariesWidget from './SavedReportSummariesWidget';
import StatsOverviewWidget from './StatsOverviewWidget';
import SupportTicketsWidget from './SupportTicketsWidget';
import UnreadMessagesWidget from './UnreadMessagesWidget';
import UpcomingEventsWidget from './UpcomingEventsWidget';

import type { AdminDashboardWidgetKey } from '@api/types/dashboard.dto';

export const ADMIN_DASHBOARD_WIDGET_KEYS: AdminDashboardWidgetKey[] = [
  'STATS_OVERVIEW',
  'QUICK_ACTIONS',
  'ANNOUNCEMENTS',
  'MY_ACTIONS',
  'PENDING_HOURS',
  'BILLING_SNAPSHOT',
  'REPORTS_STATS',
  'SAVED_REPORT_SUMMARIES',
  'SUPPORT_TICKETS',
  'RECENT_VISITS',
  'UPCOMING_EVENTS',
  'AI_ASSIST_SUMMARY',
  'UNREAD_MESSAGES',
  'EMAIL_ALERTS'
];

export const renderAdminDashboardWidget = (
  key: AdminDashboardWidgetKey
): ReactNode => {
  switch (key) {
    case 'STATS_OVERVIEW':
      return <StatsOverviewWidget />;
    case 'QUICK_ACTIONS':
      return <QuickActions />;
    case 'ANNOUNCEMENTS':
      return <AnnouncementsWidget />;
    case 'MY_ACTIONS':
      return <MyActions />;
    case 'PENDING_HOURS':
      return <PendingHoursWidget />;
    case 'BILLING_SNAPSHOT':
      return <BillingSnapshotWidget />;
    case 'REPORTS_STATS':
      return <ReportsStatsWidget />;
    case 'SAVED_REPORT_SUMMARIES':
      return <SavedReportSummariesWidget />;
    case 'SUPPORT_TICKETS':
      return <SupportTicketsWidget />;
    case 'RECENT_VISITS':
      return <RecentVisitsWidget />;
    case 'UPCOMING_EVENTS':
      return <UpcomingEventsWidget />;
    case 'AI_ASSIST_SUMMARY':
      return <AiAssistSummaryWidget />;
    case 'UNREAD_MESSAGES':
      return <UnreadMessagesWidget />;
    case 'EMAIL_ALERTS':
      return <EmailAlertsWidget />;
    default:
      return null;
  }
};

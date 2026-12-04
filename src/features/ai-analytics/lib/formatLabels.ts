const LABEL_OVERRIDES: Record<string, string> = {
  active_dsps: 'DSPs on shift',
  active_clients: 'Clients on shift',
  activeDSPs: 'DSPs on shift',
  activeClients: 'Clients on shift',
  totalDSPs: 'Total DSPs',
  totalClients: 'Total clients',
  queueSize: 'Items in AI review queue',
  openIncidents: 'Open AI incidents',
  generatedToday: 'Generated today',
  totalShifts: 'Total shifts',
  totalHours: 'Total hours',
  uniqueDsps: 'DSPs involved',
  uniqueClients: 'Clients served',
  incomplete_documentation: 'Incomplete documentation',
  in_review: 'Awaiting review',
  open_total: 'Open items',
  open_alerts: 'Open alerts',
  open_tasks: 'Open tasks',
  critical_open: 'Critical tickets',
  pending_clock_in: 'Waiting to clock in',
  new_dsps: 'New DSPs joined',
  new_clients: 'New clients joined',
  PENDING_CLOCKIN: 'Waiting to clock in',
  IN_REVIEW: 'Awaiting review',
  COMPLETED: 'Completed',
  RUNNING: 'In progress',
  ACKNOWLEDGED: 'Acknowledged',
  PENDING: 'Pending',
  OPEN: 'Open',
  CRITICAL: 'Critical',
  HIGH: 'High',
  MEDIUM: 'Medium',
  LOW: 'Low',
  IN_PROGRESS: 'In progress',
  WAITING_ON_USER: 'Waiting on user',
  REOPENED: 'Reopened',
  TECHNICAL: 'Technical',
  BILLING: 'Billing',
  IT_INFRASTRUCTURE: 'IT infrastructure',
  GENERAL_SUPPORT: 'General support',
  HELP_CHAT_ESCALATION: 'Help chat',
  ACCOUNT_DELETION: 'Account deletion',
  MANUAL: 'Manual',
  Uncategorized: 'Uncategorized'
};

export const humanizeAnalyticsLabel = (label: string): string => {
  const trimmed = label.trim();
  if (!trimmed) return trimmed;

  const override = LABEL_OVERRIDES[trimmed] ?? LABEL_OVERRIDES[trimmed.toLowerCase()];
  if (override) return override;

  if (!/[_-]/.test(trimmed) && trimmed === trimmed.toLowerCase()) {
    return trimmed.replace(/\b\w/g, (char) => char.toUpperCase());
  }

  return trimmed
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

export const normalizeBlockTitle = (
  title: string | undefined,
  fallback: string
): string => {
  const value = (title || '').trim();
  if (!value) return fallback;

  const normalized = value.toLowerCase();
  if (normalized.includes('dashboard counts')) return 'Workforce snapshot';
  if (normalized.includes('shift status totals')) return 'Shift breakdown';
  if (normalized.includes('documentation backlog')) return 'Documentation status';
  if (normalized.includes('action center')) return 'Action center';
  if (normalized.includes('support tickets')) return 'Support tickets';
  if (normalized.includes('ai assist')) return 'AI Assist activity';
  if (normalized.includes('live shifts')) return 'Shifts happening now';
  if (normalized.includes('pending hours')) return 'Pending hours';
  if (normalized.includes('workforce joins')) return 'New team members';
  if (normalized.startsWith('search_')) return 'Search results';

  return humanizeAnalyticsLabel(value);
};

export const friendlyRiskLabel = (
  level: 'Low' | 'Medium' | 'High' | 'Critical'
): string => {
  switch (level) {
    case 'Critical':
      return 'Urgent';
    case 'High':
      return 'High priority';
    case 'Medium':
      return 'Needs attention';
    default:
      return 'All clear';
  }
};

export const isAlertTableColumn = (column: string): boolean =>
  /count|backlog|open|critical|incomplete|missing|fail|escalat|risk|alert/i.test(column);

export const stripMarkdownPlainText = (raw: string): string =>
  raw
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^#+\s+/gm, '')
    .replace(/^[-*]\s+/gm, '')
    .trim();

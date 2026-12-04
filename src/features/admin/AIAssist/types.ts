export interface StatsData {
  generatedToday: number;
  accepted: number;
  edited: number;
  rejected: number;
  unresolved: number;
  queueSize: number;
  openIncidents: number;
  criticalIncidents: number;
  incidentsReviewedToday: number;
}

export type IncidentSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type AiSuggestionType =
  | 'CARE_PLAN_ALIGN'
  | 'SHIFT_SUMMARY'
  | 'INCIDENT_DETECTION';

export type ActivityStatus =
  | 'pending'
  | 'accepted'
  | 'edited'
  | 'rejected'
  | 'escalated'
  | 'assigned';

export interface ActivityItemData {
  id: string;
  type: string;
  message: string;
  timestamp: string;
  status: ActivityStatus;
  outcome?: string;
  actorName?: string | null;
  shiftId?: string | null;
  itemType?: string | null;
}

export interface AiAssistAssignee {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
}

export interface QueueItem {
  id: string;
  shiftId: string;
  visitId?: string;
  clientId?: string;
  dspId?: string;
  client: string;
  dsp: string;
  itemType: string;
  suggestionType?: AiSuggestionType;
  suggestionStatus:
    | 'Awaiting Review'
    | 'Unresolved'
    | 'In Review'
    | 'Rejected'
    | 'Reviewed'
    | 'Dismissed';
  generatedAt: string;
  confidence: 'High' | 'Medium' | 'Low';
  aiSuggestion: string;
  incidentSeverity?: IncidentSeverity | string;
  incidentTypes?: string[];
}

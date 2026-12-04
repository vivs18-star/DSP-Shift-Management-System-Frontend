export type ActionItemType = 'ALERT' | 'TASK';

export type AlertType =
  | 'MISSING_CLOCK_OUT'
  | 'GEO_FENCE_VIOLATION'
  | 'GEOFENCE_SUGGESTION'
  | 'START_TIME_DEVIATION'
  | 'END_TIME_DEVIATION'
  | 'CARE_PLAN_VERSION_UPDATED'
  | 'CARE_PLAN_RENEWAL_DUE'
  | 'SHIFT_DOCUMENTATION_INCOMPLETE'
  | 'SHIFT_TIME_OVERLAP'
  | 'WORKFLOW_GENERATED'
  | 'AI_INCIDENT_DETECTED'
  | 'MANUAL_INCIDENT_REPORTED'
  | 'NEW_BEHAVIOR_PRESENTED'
  | 'INCIDENT_KEYWORD_DETECTED'
  | 'LONG_SHIFT_CLOCK_OUT'
  | 'CLOCK_OUT_REMINDER'
  | 'BLACKOUT_EXCEPTION_REQUEST'
  | 'MILEAGE_CLAIM_SUBMITTED'
  | 'CLOCKOUT_TIME_CHANGE_REQUEST'
  | 'SHIFT_FORM_SUBMISSION'
  | 'TWO_TO_ONE_DISCREPANCY';

export type AlertDisplayGroup =
  | 'INCIDENT_OCCURRED'
  | 'SHIFT_FORMS'
  | 'ADD_GEOFENCE'
  | 'NEW_BEHAVIOR'
  | 'TWO_TO_ONE_DISCREPANCY';

export type ActionItemPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export type ActionItemStatus =
  | 'PENDING'
  | 'ACKNOWLEDGED'
  | 'COMPLETED'
  | 'OPEN'
  | 'IN_PROGRESS'
  | 'DSP_COMPLETED'
  | 'PENDING_VERIFICATION'
  | 'APPROVED'
  | 'REJECTED'
  | 'REOPENED';

export type DSPTaskType =
  | 'SHIFT'
  | 'DOCUMENTATION'
  | 'CARE_PLAN'
  | 'FORM'
  | 'FOLLOW_UP'
  | 'INCIDENT';

export type TaskSource = 'AI_ASSIST' | 'WORKFLOW' | 'SYSTEM';

export interface ActionItemDsp {
  id: string;
  firstName: string;
  lastName: string;
}

export interface ActionItemClient {
  id: string;
  firstName: string;
  lastName: string;
}

export interface ActionItemVisit {
  id: string;
  startedAt: string | null;
  endedAt: string | null;
}

export interface ActionItemGroup {
  id: string;
  name: string;
}

export interface ActionItemAssignedTo {
  id: string;
  firstName: string;
  lastName: string;
}

export interface ActionItemContext {
  templateId?: string;
  templateVersionId?: string;
  templateName?: string;
  versionNumber?: number;
  versionCreatedAt?: string;
  applicableClientCount?: number;
  renewalInProgress?: boolean;
  renewalStartedAt?: string;
  renewalCompletedAt?: string;
  actionType?: string;
  dedupKey?: string;
  escalationType?: string;
  visitId?: string;
  visitIds?: Array<string | number>;
  dspId?: string;
  clientId?: string;
  workflowId?: string;
  executionId?: string | null;
  openShiftApproval?: boolean;
  exceptionRequestId?: string;
  blackoutId?: string;
  resolveToken?: string;
  mileageAmount?: number | string;
  mileageDestinations?: string;
  mileageSupportedNeed?: string;
  adjustmentRequestId?: string;
  currentEndedAt?: string;
  requestedEndedAt?: string;
  timeChangeReason?: string;
  location?: string;
  reportedLocation?: string;
  originalLocation?: string;
  incidentId?: string;
  occurredAt?: string;
  originalOccurredAt?: string;
  reportedOccurredAt?: string;
  clientName?: string;
  dspName?: string;

  suggestedLatitude?: number | string;
  suggestedLongitude?: number | string;
  clockInCount?: number | string;
  radiusValue?: number | string;
  radiusUnit?: string;
}

export interface ActionItem {
  id: string;
  orgId: string;
  type: ActionItemType;
  alertType: AlertType | null;
  title: string;
  details: string | null;
  visitId: string | null;
  visit: ActionItemVisit | null;
  dspId: string | null;
  dsp: ActionItemDsp | null;
  clientId: string | null;
  client: ActionItemClient | null;
  assignedToId: string | null;
  assignedTo: ActionItemAssignedTo | null;
  assignedGroupId: string | null;
  assignedGroup: ActionItemGroup | null;
  priority: ActionItemPriority;
  status: ActionItemStatus;
  acknowledgedBy: string | null;
  acknowledgedAt: string | null;
  context: ActionItemContext | null;
  taskType: DSPTaskType | null;
  requiresVerification: boolean;
  verifierId: string | null;
  completedBy: string | null;
  completedAt: string | null;
  verifiedBy: string | null;
  verifiedAt: string | null;
  rejectionReason: string | null;
  workflowId: string | null;
  shiftId: string | null;
  taskKey: string | null;
  taskSource: TaskSource | null;
  createdAt: string;
  updatedAt: string;
}

export interface ActionItemStatusHistory {
  id: string;
  actionItemId: string;
  fromStatus: string | null;
  toStatus: string;
  changedBy: string | null;
  changedByUser: {
    id: string;
    firstName: string;
    lastName: string;
  } | null;
  reason: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface ListActionItemsFilters {
  page?: number;
  limit?: number;
  all?: boolean;
  alertGroup?: AlertDisplayGroup;
  search?: string;
  sortColumn?: string;
  sortOrder?: 'asc' | 'desc' | 'ASC' | 'DESC';
  type?: ActionItemType;
  alertType?: AlertType;
  status?: ActionItemStatus;
  priority?: ActionItemPriority;
  visitId?: string;
  dspId?: string;
  clientId?: string;
  assignedToId?: string;
  startDate?: string;
  endDate?: string;
  relatedType?: 'client' | 'dsp';
  relatedName?: string;
  assignedType?: 'user' | 'group';
  assignedName?: string;
  taskType?: DSPTaskType;
  taskSource?: TaskSource;
  taskKey?: string;
  requiresVerification?: boolean;
  verifierId?: string;
}

export interface PaginatedActionItems {
  rows: ActionItem[];
  total: number;
  page?: number;
  limit?: number;
  hasMore?: boolean;
}

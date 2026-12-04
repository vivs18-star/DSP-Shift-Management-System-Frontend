export interface WorkflowStepDTO {
  id?: string;
  type: string;
  label: string;
  positionX: number;
  positionY: number;
  properties: Record<string, unknown>;
  sortOrder: number;
}

export interface WorkflowConnectionDTO {
  id?: string;
  fromStepId?: string;
  toStepId?: string;
  fromStepIndex?: number;
  toStepIndex?: number;
  label?: string;
}

export interface StepResultDTO {
  stepId: string;
  type: string;
  label: string;
  haltBranch?: boolean;
  detail?: string;
  scheduledJobId?: string;
  scheduledFor?: string;
  skipped?: boolean;
  template?: unknown;
  resolved?: unknown;
}

export interface WorkflowVariableDTO {
  key: string;
  label: string;
  type: 'string' | 'number' | 'boolean' | 'date' | 'enum' | 'object';
  group: string;
}

export interface WorkflowDTO {
  id: string;
  name: string;
  description?: string | null;
  targetObject: string;
  triggerType: string;
  status: string;
  cronExpression?: string | null;
  informationLeavingOrg?: boolean;
  steps?: WorkflowStepDTO[];
  connections?: WorkflowConnectionDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface WorkflowLogDTO {
  id: string;
  workflowId: string;
  executionId?: string | null;
  parentLogId?: string | null;
  rootLogId?: string | null;
  triggeredAt: string;
  status: string;
  triggerContext?: Record<string, unknown>;
  stepResults?: StepResultDTO[];
  completedAt?: string | null;
  errorMessage?: string | null;
  childLogs?: WorkflowLogDTO[];
  executionLogIds?: string[];
}

export interface CreateWorkflowStepPayload {
  label: string;
  type: string;
  positionX: number;
  positionY: number;
  properties?: Record<string, unknown>;
  sortOrder: number;
}

export interface CreateWorkflowConnectionPayload {
  fromStepIndex: number;
  toStepIndex: number;
  label?: string;
}

export interface CreateWorkflowPayload {
  name: string;
  description?: string;
  targetObject: string;
  triggerType: string;
  cronExpression?: string;
  steps?: CreateWorkflowStepPayload[];
  connections?: CreateWorkflowConnectionPayload[];
}

export type UpdateWorkflowPayload = Partial<CreateWorkflowPayload>;

export interface UpdateWorkflowStatusPayload {
  status: string;
}

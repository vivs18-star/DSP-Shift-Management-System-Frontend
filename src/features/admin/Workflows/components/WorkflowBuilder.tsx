import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties
} from 'react';

import { careCoordinatorQueryKeyMap } from '@api/common/careCoordinator.queryKey';
import { patientQueryKeyMap } from '@api/common/patient.queryKey';
import { userQueryKeyMap } from '@api/common/user.queryKey';
import { useGetGroupList } from '@api/group';
import {
  useGetNotificationTemplateAvailability,
  useGetNotificationTemplates
} from '@api/notificationTemplate';
import { careCoordinatorRepository } from '@api/repositories/careCoordinator';
import { patientRepository } from '@api/repositories/patient';
import { userRepository } from '@api/repositories/user';
import { useGetTags } from '@api/tags';
import { USER_ROLE } from '@api/types/user.dto';
import {
  useCreateWorkflow,
  useGetWorkflow,
  useGetWorkflowVariables,
  useUpdateWorkflow,
  useUpdateWorkflowStatus
} from '@api/workflow';
import usePermission from '@hooks/usePermission';
import { useResponsiveLayout } from '@hooks/useResponsiveLayout';
import Button from '@lib/Common/Button';
import CheckboxField from '@lib/Common/CheckBox';
import DeleteModal from '@lib/Common/DeleteModal';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import { toast } from '@lib/Common/Toast/toast';
import { useQueries } from '@tanstack/react-query';
import {
  ReactFlow,
  Background,
  addEdge,
  useNodesState,
  useEdgesState,
  type Connection,
  type Edge,
  type Node,
  type NodeTypes,
  BackgroundVariant
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { formatDateTime } from '@/helper/dateUtils';

import { useFormTemplateList } from '../../FormBuilder/api/hooks';
import {
  defaultAssignFormsProperties,
  getAssignToAssociatedDsps,
  normalizeAssignFormsAssigneeRoles,
  normalizeAssignFormsAssigneeSelections,
  userModeAssignFormsDefaults
} from '../constants/assignFormsRecipients';
import {
  CONDITION_FIELD_CONFIG,
  CONDITION_OPERATORS,
  NOTIFICATION_AVAILABILITY_FIELD_CONFIG,
  OPERATOR_LABELS,
  UPDATABLE_FIELDS,
  workflowFieldLabel,
  type ConditionFieldDef
} from '../constants/conditionFields';
import {
  normalizeRecipientRoleIds,
  normalizeRecipientUserIds
} from '../constants/workflowRecipients';
import {
  WORKFLOW_TARGET_OPTIONS,
  workflowTargetLabel
} from '../constants/workflowTargets';
import {
  WORKFLOW_TRIGGER_OPTIONS,
  workflowTriggerLabel
} from '../constants/workflowTriggers';
import { usePalettePointerDrag } from '../hooks/usePalettePointerDrag';
import {
  REMINDER_STOP_CONDITIONS,
  dateTimeLocalToIso,
  isoToDateTimeLocal,
  reminderStopFieldTarget,
  stopConditionPatch,
  validateReminderStopConfig,
  validateTagOverrides,
  type ReminderStopCondition
} from '../utils/notificationReminder';
import {
  defaultNewNodes,
  flowToSavePayload,
  getWorkflowCanvasFitOptions,
  workflowDtoToFlow
} from '../utils/workflowFlowTransform';

import DeletableEdge from './edges/DeletableEdge';
import {
  AssignGroupNode,
  AssignFormsNode,
  ConditionNode,
  CreateAlertNode,
  NODE_CONFIG,
  ScheduleNode,
  SendMessageNode,
  TriggerNode,
  UpdateRecordNode,
  CreateActionItemNode
} from './nodes/workflowNodes';
import WorkflowAssignFormsRecipientSelector from './WorkflowAssignFormsRecipientSelector';
import WorkflowLogsModal from './WorkflowLogsModal';
import WorkflowRecipientSelector from './WorkflowRecipientSelector';
import WorkflowTagOverridesEditor from './WorkflowTagOverridesEditor';
import WorkflowVariableTextField from './WorkflowVariableTextField';

import type { FormTemplateDTO } from '../../FormBuilder/api/types';
import type { PaginatedData } from '@api/types';
import type { GroupDTO } from '@api/types/group.dto';
import type {
  NotificationTemplateAvailabilityDTO,
  NotificationTemplateDTO
} from '@api/types/notificationTemplate.dto';
import type { TagDto } from '@api/types/tags.dto';
import type { WorkflowDTO, WorkflowVariableDTO } from '@api/types/workflow.dto';
import type { TFunction } from 'i18next';
import type { FieldValues } from 'react-hook-form';
import type { GroupBase, StylesConfig } from 'react-select';

const nodeTypes: NodeTypes = {
  trigger: TriggerNode,
  condition: ConditionNode,
  'update-record': UpdateRecordNode,
  'create-notification': CreateAlertNode,
  'create-action-item': CreateActionItemNode,
  'assign-forms': AssignFormsNode,
  'send-message': SendMessageNode,
  'assign-group': AssignGroupNode,
  schedule: ScheduleNode
};

const edgeTypes = {
  deletable: DeletableEdge
};

const ACTION_NODE_TYPES = new Set([
  'update-record',
  'create-notification',
  'create-action-item',
  'assign-forms',
  'send-message',
  'assign-group'
]);

function isActionNodeType(type: string | undefined): boolean {
  return !!type && ACTION_NODE_TYPES.has(type);
}

function buildAdjacency(edges: Edge[]): Map<string, string[]> {
  const adjacency = new Map<string, string[]>();

  edges.forEach((edge) => {
    adjacency.set(edge.source, [
      ...(adjacency.get(edge.source) ?? []),
      edge.target
    ]);
  });

  return adjacency;
}

function connectionCreatesCycle(
  edges: Edge[],
  source: string,
  target: string
): boolean {
  if (source === target) return true;

  const adjacency = buildAdjacency(edges);
  const stack = [target];
  const visited = new Set<string>();

  while (stack.length > 0) {
    const nodeId = stack.pop();
    if (!nodeId) continue;
    if (nodeId === source) return true;
    if (visited.has(nodeId)) continue;

    visited.add(nodeId);
    stack.push(...(adjacency.get(nodeId) ?? []));
  }

  return false;
}

function graphHasCycle(nodes: Node[], edges: Edge[]): boolean {
  const adjacency = buildAdjacency(edges);
  const state = new Map<string, 'visiting' | 'visited'>();

  const visit = (nodeId: string): boolean => {
    const current = state.get(nodeId);
    if (current === 'visiting') return true;
    if (current === 'visited') return false;

    state.set(nodeId, 'visiting');
    for (const next of adjacency.get(nodeId) ?? []) {
      if (visit(next)) return true;
    }
    state.set(nodeId, 'visited');

    return false;
  };

  return nodes.some((node) => visit(node.id));
}

function reachableFrom(sourceId: string, edges: Edge[]): Set<string> {
  const adjacency = buildAdjacency(edges);
  const reachable = new Set<string>();
  const stack = [sourceId];

  while (stack.length > 0) {
    const nodeId = stack.pop();
    if (!nodeId || reachable.has(nodeId)) continue;

    reachable.add(nodeId);
    stack.push(...(adjacency.get(nodeId) ?? []));
  }

  return reachable;
}

function outgoingEdgesOf(nodeId: string, edges: Edge[]): Edge[] {
  return edges.filter((edge) => edge.source === nodeId);
}

function normalizeBranchLabel(value: unknown): 'TRUE' | 'FALSE' | '' {
  const normalized = String(value ?? '')
    .trim()
    .toUpperCase();
  if (normalized === 'TRUE' || normalized === 'FALSE') return normalized;
  return '';
}

function stripMergeTags(value: string): string {
  return value
    .replace(/\{\{\s*[^}]+?\s*\}\}/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

const VARIABLE_GROUP_TO_TARGET: Record<string, string> = {
  SHIFT: 'SHIFT',
  USER: 'USER',
  DSP: 'USER',
  CLIENT: 'PATIENT',
  PATIENT: 'PATIENT',
  CARE_COORDINATOR: 'CARE_COORDINATOR',
  GROUP: 'GROUP',
  TEMPLATE: 'FORM_TEMPLATE',
  FORM_TEMPLATE: 'FORM_TEMPLATE',
  SUBMISSION: 'FORM_SUBMISSION',
  FORM_SUBMISSION: 'FORM_SUBMISSION',
  CARE_PLAN: 'CARE_PLAN',
  DOCUMENTATION: 'SHIFT_DOCUMENTATION',
  SHIFT_DOCUMENTATION: 'SHIFT_DOCUMENTATION',
  SUGGESTION: 'AI_SUGGESTION',
  AI_SUGGESTION: 'AI_SUGGESTION'
};

function getDisplayVariableGroup(group: string, targetObject: string): string {
  if (targetObject === 'USER' && group.toUpperCase() === 'USER') return 'DSP';
  return group;
}

function translateVariableGroup(
  group: string,
  targetObject: string,
  t: TFunction<['workflows', 'common']>
): string {
  const display = getDisplayVariableGroup(group, targetObject);
  const normalized = display.trim().toUpperCase().replace(/\s+/g, '_');
  const targetKey =
    normalized === 'SHIFT' && targetObject === 'VISIT'
      ? 'VISIT'
      : (VARIABLE_GROUP_TO_TARGET[normalized] ?? normalized);
  return t(`targets.${targetKey}`, { defaultValue: display });
}

function getDisplayVariableKey(
  variableKey: string,
  targetObject: string
): string {
  if (targetObject !== 'USER') return variableKey;
  if (variableKey.startsWith('user.'))
    return `dsp.${variableKey.slice('user.'.length)}`;
  return variableKey;
}

function workflowVariableLabel(
  variable: WorkflowVariableDTO,
  targetObject: string,
  t: TFunction<['workflows', 'common']>
): string {
  const [prefix, ...rest] = variable.key.split('.');
  const field = rest.join('.');
  if (prefix && field) {
    const lookupPrefix =
      targetObject === 'USER' && prefix === 'user' ? 'dsp' : prefix;
    return t(`builder.variableLabels.${lookupPrefix}.${field}`, {
      defaultValue: variable.label || variable.key
    });
  }
  return variable.label || variable.key;
}

function findUpstreamAssignGroup(
  nodes: Node[],
  edges: Edge[],
  nodeId: string
): { groupId: string; groupNodeId: string } | null {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const incoming = new Map<string, string[]>();

  edges.forEach((edge) => {
    incoming.set(edge.target, [
      ...(incoming.get(edge.target) ?? []),
      edge.source
    ]);
  });

  const stack = [...(incoming.get(nodeId) ?? [])];
  const visited = new Set<string>();

  while (stack.length > 0) {
    const currentId = stack.pop();
    if (!currentId || visited.has(currentId)) continue;
    visited.add(currentId);

    const node = byId.get(currentId);
    if (node?.type === 'assign-group') {
      const groupId = String(
        ((node.data?.properties as Record<string, unknown> | undefined) ?? {})
          .groupId ?? ''
      ).trim();
      if (groupId) return { groupId, groupNodeId: currentId };
    }

    stack.push(...(incoming.get(currentId) ?? []));
  }

  return null;
}

function findUpstreamConditionFields(
  nodes: Node[],
  edges: Edge[],
  nodeId: string
): string[] {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const incoming = new Map<string, string[]>();
  const fields = new Set<string>();

  edges.forEach((edge) => {
    incoming.set(edge.target, [
      ...(incoming.get(edge.target) ?? []),
      edge.source
    ]);
  });

  const stack = [...(incoming.get(nodeId) ?? [])];
  const visited = new Set<string>();

  while (stack.length > 0) {
    const currentId = stack.pop();
    if (!currentId || visited.has(currentId)) continue;
    visited.add(currentId);

    const node = byId.get(currentId);
    if (node?.type === 'condition') {
      const field = String(
        ((node.data?.properties as Record<string, unknown> | undefined) ?? {})
          .field ?? ''
      ).trim();
      if (field) fields.add(field);
    }

    stack.push(...(incoming.get(currentId) ?? []));
  }

  return [...fields];
}

function isTemplateAvailableForFields(
  availabilityRows: Partial<NotificationTemplateAvailabilityDTO>[],
  module: string,
  fields: string[],
  templateId: string
): boolean {
  return availabilityRows.some(
    (row) =>
      row.module === module &&
      Boolean(
        row.field && NOTIFICATION_AVAILABILITY_FIELD_CONFIG[module]?.[row.field]
      ) &&
      (!fields.length || fields.includes(String(row.field ?? ''))) &&
      (row.templateIds ?? []).includes(templateId)
  );
}

function findAssignGroupWithoutReachableAssigneeStep(
  nodes: Node[],
  edges: Edge[]
): Node | null {
  // Build adjacency map for reachability check
  const outgoing = new Map<string, string[]>();
  for (const edge of edges) {
    outgoing.set(edge.source, [
      ...(outgoing.get(edge.source) ?? []),
      edge.target
    ]);
  }

  return (
    nodes.find((node) => {
      if (node.type !== 'assign-group') return false;

      // Check if there's a reachable path to any step that can use assigned groups
      const visited = new Set<string>();
      const queue = [node.id];

      while (queue.length > 0) {
        const current = queue.shift()!;
        if (visited.has(current)) continue;
        visited.add(current);

        const targets = outgoing.get(current) ?? [];
        for (const targetId of targets) {
          const targetNode = nodes.find((n) => n.id === targetId);
          if (
            targetNode?.type === 'create-notification' ||
            targetNode?.type === 'create-action-item'
          ) {
            // Found reachable assignee step
            return false;
          }
          queue.push(targetId);
        }
      }

      // No reachable assignee step found
      return true;
    }) ?? null
  );
}

function workflowNodeTypeKey(type: string): string {
  const map: Record<string, string> = {
    trigger: 'trigger',
    condition: 'condition',
    'update-record': 'updateRecord',
    'create-notification': 'createNotification',
    'create-action-item': 'createActionItem',
    'assign-forms': 'assignForms',
    'send-message': 'sendMessage',
    'assign-group': 'assignGroup',
    schedule: 'schedule'
  };
  return map[type] ?? type;
}

function getNodeSubtitle(
  type: string,
  t: TFunction<['workflows', 'common']>
): string {
  const key = workflowNodeTypeKey(type);
  return t(`builder.nodes.${key}`, {
    defaultValue: NODE_CONFIG[type]?.subtitle ?? type
  });
}

function findSelfBlockingAssignmentCondition(
  nodes: Node[],
  targetObject: string,
  t: TFunction<['workflows', 'common']>
): string | null {
  const assignmentUpdates = nodes
    .filter((node) => node.type === 'update-record')
    .map((node) => {
      const properties =
        (node.data?.properties as Record<string, unknown> | undefined) ?? {};
      const field = String(properties.field ?? '');
      const value = String(properties.value ?? '');
      if (!isAssignmentField(targetObject, field) || !value) return null;
      return {
        field,
        value,
        label:
          (node.data?.label as string) || t('builder.validation.updateRecord')
      };
    })
    .filter(
      (item): item is { field: string; value: string; label: string } =>
        item !== null
    );

  if (assignmentUpdates.length === 0) return null;

  for (const node of nodes) {
    if (node.type !== 'condition') continue;
    const properties =
      (node.data?.properties as Record<string, unknown> | undefined) ?? {};
    const field = String(properties.field ?? '');
    const operator = String(properties.operator ?? '');
    const value = String(properties.value ?? '');
    if (!isAssignmentField(targetObject, field) || operator !== 'equals') {
      continue;
    }

    const matchingUpdate = assignmentUpdates.find(
      (update) => update.field === field && update.value === value
    );
    if (matchingUpdate) {
      const conditionLabel =
        (node.data?.label as string) || t('builder.validation.condition');
      const fieldLabel = workflowFieldLabel(field, targetObject);
      return t('builder.validation.selfBlockingCondition', {
        conditionLabel,
        fieldLabel,
        updateLabel: matchingUpdate.label
      });
    }
  }

  return null;
}

/* ─── static option lists ─────────────────────────────────────────────────── */
const STEP_PALETTE: {
  type: keyof typeof nodeTypes;
  descriptionKey: string;
}[] = [
  { type: 'condition', descriptionKey: 'condition' },
  { type: 'update-record', descriptionKey: 'updateRecord' },
  { type: 'create-notification', descriptionKey: 'createNotification' },
  { type: 'create-action-item', descriptionKey: 'createActionItem' },
  { type: 'assign-forms', descriptionKey: 'assignForms' },
  { type: 'send-message', descriptionKey: 'sendMessage' },
  { type: 'assign-group', descriptionKey: 'assignGroup' },
  { type: 'schedule', descriptionKey: 'schedule' }
];

const PRIORITY_OPTION_VALUES = [
  { value: 'low', labelKey: 'low' },
  { value: 'medium', labelKey: 'medium' },
  { value: 'high', labelKey: 'high' },
  { value: 'urgent', labelKey: 'urgent' }
] as const;

const TASK_ACTION_OPTION_VALUES = [
  { value: '', labelKey: 'none' },
  { value: 'APPROVE_REJECT_SHIFT', labelKey: 'approveRejectShift' }
] as const;

const ASSIGNEE_OPTION_VALUES = [
  { value: 'ADMIN', labelKey: 'admin' },
  { value: 'SUPERADMIN', labelKey: 'superadmin' }
] as const;
const ASSIGNED_GROUP_ASSIGNEE = 'ASSIGNED_GROUP';
const DIRECT_GROUP_ASSIGNEE = 'GROUP';
const GROUP_ASSIGNEE_PREFIX = 'GROUP:';

function isDirectGroupAssignee(value: string): boolean {
  return (
    value === DIRECT_GROUP_ASSIGNEE || value.startsWith(GROUP_ASSIGNEE_PREFIX)
  );
}

function getDirectGroupAssigneeIdFromProperties(
  properties: Record<string, unknown>
): string {
  const assignee = String(properties.assignee ?? '').trim();
  const explicitGroupId = String(properties.assigneeGroupId ?? '').trim();
  if (explicitGroupId) return explicitGroupId;
  if (assignee.startsWith(GROUP_ASSIGNEE_PREFIX)) {
    return assignee.slice(GROUP_ASSIGNEE_PREFIX.length).trim();
  }
  return '';
}

const SUPPORTED_TRIGGERS_BY_TARGET: Record<string, Set<string>> = {
  VISIT: new Set(['CREATION', 'UPDATE', 'STATUS_CHANGE', 'FIELD_UPDATE']),
  USER: new Set(['CREATION', 'UPDATE', 'STATUS_CHANGE', 'DELETION']),
  PATIENT: new Set(['CREATION', 'UPDATE', 'FIELD_UPDATE', 'DELETION']),
  CARE_COORDINATOR: new Set(['CREATION', 'UPDATE', 'FIELD_UPDATE', 'DELETION']),
  GROUP: new Set([
    'CREATION',
    'UPDATE',
    'STATUS_CHANGE',
    'DELETION',
    'FIELD_UPDATE'
  ]),
  FORM_TEMPLATE: new Set(['DRAFT', 'PUBLISHED']),
  FORM_SUBMISSION: new Set(['SUBMITTED']),
  CARE_PLAN: new Set(['CREATION', 'UPDATE', 'ACTIVATED']),
  SHIFT: new Set(['STARTED', 'ENDED']),
  SHIFT_DOCUMENTATION: new Set(['INCOMPLETE', 'COMPLETED']),
  AI_SUGGESTION: new Set(['GENERATED', 'UNRESOLVED']),
  TASK: new Set(['COMPLETED', 'APPROVED', 'REJECTED'])
};

function getAllowedConditionFieldDef(
  targetObject: string,
  triggerType: string,
  field: string
): ConditionFieldDef | null {
  const def = CONDITION_FIELD_CONFIG[targetObject]?.[field] ?? null;
  if (!def) return null;

  if (targetObject === 'USER' && field === 'status') {
    return {
      ...def,
      enumValues:
        triggerType === 'CREATION' ? ['INVITED'] : ['ACTIVE', 'INACTIVE']
    };
  }

  return def;
}

function isAssignmentField(targetObject: string, field: string): boolean {
  if (targetObject === 'USER') return field === 'assignedClientId';
  if (targetObject === 'PATIENT') {
    return field === 'assignedDspId' || field === 'assignedCareCoordinatorId';
  }
  if (targetObject === 'CARE_COORDINATOR') return field === 'assignedClientId';
  return false;
}

function getAssignmentRelationTargetForField(
  targetObject: string,
  field: string
): 'USER' | 'PATIENT' | 'CARE_COORDINATOR' | null {
  if (
    field === 'assignedClientId' &&
    (targetObject === 'USER' || targetObject === 'CARE_COORDINATOR')
  ) {
    return 'PATIENT';
  }
  if (targetObject === 'PATIENT' && field === 'assignedDspId') return 'USER';
  if (targetObject === 'PATIENT' && field === 'assignedCareCoordinatorId') {
    return 'CARE_COORDINATOR';
  }
  return null;
}

function sanitizeWorkflowNodeForContext(
  node: Node,
  targetObject: string,
  triggerType: string,
  targetChanged: boolean
): Node {
  const clearMergeTags = (value: string): string => stripMergeTags(value);
  const clearMergeTagsFromProperties = (
    source: Record<string, unknown>,
    keys: string[]
  ): Record<string, unknown> => {
    const next = { ...source };
    keys.forEach((key) => {
      if (typeof next[key] !== 'string') return;
      next[key] = clearMergeTags(String(next[key] ?? ''));
    });
    return next;
  };

  const properties =
    (node.data?.properties as Record<string, unknown> | undefined) ?? {};

  if (node.type === 'trigger' && targetChanged) {
    return {
      ...node,
      data: {
        ...node.data,
        properties: clearMergeTagsFromProperties(properties, ['description'])
      }
    };
  }

  if (node.type === 'condition') {
    if (targetChanged) {
      return {
        ...node,
        data: {
          ...node.data,
          properties: {
            ...properties,
            field: '',
            operator: '',
            value: '',
            valueLabel: ''
          }
        }
      };
    }

    const field = String(properties.field ?? '');
    const operator = String(properties.operator ?? '');
    const value = String(properties.value ?? '');
    const fieldDef = getAllowedConditionFieldDef(
      targetObject,
      triggerType,
      field
    );
    if (!fieldDef) {
      return {
        ...node,
        data: {
          ...node.data,
          properties: {
            ...properties,
            field: '',
            operator: '',
            value: '',
            valueLabel: ''
          }
        }
      };
    }

    const allowedOperators = CONDITION_OPERATORS[fieldDef.inputType] ?? [];
    const valueInvalid =
      fieldDef.inputType === 'enum' &&
      value &&
      !(fieldDef.enumValues ?? []).includes(value);
    return {
      ...node,
      data: {
        ...node.data,
        properties: {
          ...properties,
          ...(operator && !allowedOperators.includes(operator)
            ? { operator: '', value: '', valueLabel: '' }
            : valueInvalid
              ? { value: '', valueLabel: '' }
              : {})
        }
      }
    };
  }

  if (node.type === 'update-record') {
    const field = String(properties.field ?? '');
    const allowed = UPDATABLE_FIELDS[targetObject]?.some(
      (f) => f.value === field
    );
    if (targetChanged || (field && !allowed)) {
      return {
        ...node,
        data: {
          ...node.data,
          properties: {
            ...properties,
            field: '',
            value: '',
            valueLabel: ''
          }
        }
      };
    }
  }

  if (node.type === 'create-notification' && targetChanged) {
    return {
      ...node,
      data: {
        ...node.data,
        properties: {
          ...clearMergeTagsFromProperties(properties, [
            'title',
            'message',
            'description'
          ]),
          assignee: '',
          assigneeUserIds: []
        }
      }
    };
  }

  if (node.type === 'create-action-item' && targetChanged) {
    return {
      ...node,
      data: {
        ...node.data,
        properties: {
          ...clearMergeTagsFromProperties(properties, [
            'title',
            'details',
            'description'
          ]),
          assignee: '',
          assigneeGroupId: '',
          assigneeUserIds: []
        }
      }
    };
  }

  if (node.type === 'assign-forms' && targetChanged) {
    return {
      ...node,
      data: {
        ...node.data,
        properties: defaultAssignFormsProperties()
      }
    };
  }

  if (node.type === 'send-message' && targetChanged) {
    return {
      ...node,
      data: {
        ...node.data,
        properties: clearMergeTagsFromProperties(properties, [
          'message',
          'conversationName',
          'description'
        ])
      }
    };
  }

  return node;
}

const TIMING_OPTION_VALUES = [
  { value: 'delay', labelKey: 'delay' },
  { value: 'specific_time', labelKey: 'specificTime' }
] as const;

const SCHEDULE_TIMINGS: ReadonlySet<string> = new Set(
  TIMING_OPTION_VALUES.map((o) => o.value)
);
const SCHEDULE_ACTIVATION_LEAD_MINUTES = 5;
const SCHEDULE_ACTIVATION_LEAD_MS = SCHEDULE_ACTIVATION_LEAD_MINUTES * 60_000;
const WORKFLOW_ERROR_TOAST_ID = 'workflow-builder-error';

function formatDateTimeLocal(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function minimumScheduleStartDateTime(now = new Date()): Date {
  const min = new Date(now.getTime() + SCHEDULE_ACTIVATION_LEAD_MS);
  if (min.getSeconds() > 0 || min.getMilliseconds() > 0) {
    min.setMinutes(min.getMinutes() + 1);
  }
  min.setSeconds(0, 0);
  return min;
}

function workflowErrorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === 'object') {
    const response = (error as { response?: { data?: unknown } }).response;
    const data = response?.data;
    if (data && typeof data === 'object') {
      const message = (data as { message?: unknown }).message;
      if (typeof message === 'string' && message.trim()) return message;
      if (Array.isArray(message)) return message.filter(Boolean).join(', ');
    }
    const message = (error as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim()) return message;
  }
  return fallback;
}

function showWorkflowError(message: string) {
  toast.error(message, { toastId: WORKFLOW_ERROR_TOAST_ID });
}

function defaultScheduleExecuteAt(): string {
  return formatDateTimeLocal(minimumScheduleStartDateTime());
}

function hasScheduleActivationLeadTime(value: unknown): boolean {
  if (typeof value !== 'string' || !value.trim()) return false;
  const date = new Date(value);
  return (
    !Number.isNaN(date.getTime()) &&
    date.getTime() >= minimumScheduleStartDateTime().getTime()
  );
}

function parseDateTimeLocal(value: string): Date | null {
  if (!value.trim()) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatScheduleDateTimeDisplay(value: string): string {
  const date = parseDateTimeLocal(value);
  if (!date) return '';

  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(
    date.getMonth() + 1
  )}/${date.getFullYear()}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function sameCalendarDate(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addMonths(date: Date, amount: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1);
}

function monthGridDates(monthDate: Date): Date[] {
  const first = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
  const mondayFirstOffset = (first.getDay() + 6) % 7;
  const start = new Date(first);
  start.setDate(first.getDate() - mondayFirstOffset);

  return Array.from({ length: 42 }, (_, i) => {
    const date = new Date(start);
    date.setDate(start.getDate() + i);
    return date;
  });
}

const SCHEDULE_PICKER_WIDTH = 357;
const SCHEDULE_PICKER_HEIGHT = 303;

function parseScheduleDelayDuration(raw: string): number {
  const input = raw.trim().toLowerCase();
  if (!input) return 0;

  const unitMs: Record<string, number> = {
    ms: 1,
    millisecond: 1,
    milliseconds: 1,
    s: 1000,
    sec: 1000,
    secs: 1000,
    second: 1000,
    seconds: 1000,
    m: 60_000,
    min: 60_000,
    mins: 60_000,
    minute: 60_000,
    minutes: 60_000,
    h: 3_600_000,
    hr: 3_600_000,
    hrs: 3_600_000,
    hour: 3_600_000,
    hours: 3_600_000,
    d: 86_400_000,
    day: 86_400_000,
    days: 86_400_000
  };

  const matches = [
    ...input.matchAll(
      /(\d+(?:\.\d+)?)\s*(milliseconds?|millisecond|ms|seconds?|second|secs?|sec|s|minutes?|minute|mins?|min|m|hours?|hour|hrs?|hr|h|days?|day|d)\b/g
    )
  ];

  if (matches.length === 0 && /^\d+(?:\.\d+)?$/.test(input)) {
    return Number(input) * unitMs.minute;
  }

  return matches.reduce((sum, match) => {
    const amount = Number(match[1]);
    const ms = unitMs[match[2]];
    return Number.isFinite(amount) && ms ? sum + amount * ms : sum;
  }, 0);
}

/* ─── small sub-components ─────────────────────────────────────────────────── */
function FieldLabel({
  label,
  children,
  labelClassName,
  isRequired = false,
  error
}: {
  label: string;
  children: React.ReactNode;
  labelClassName?: string;
  isRequired?: boolean;
  error?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <span
        className={clsx(
          'text-11px font-semibold text-muted-foreground',
          labelClassName
        )}
      >
        {label}
        {isRequired ? <span className="text-red-500 ml-0.5">*</span> : null}
      </span>
      {children}
      {error ? (
        <p className="text-10px text-red-600 dark:text-red-400 leading-snug">
          {error}
        </p>
      ) : null}
    </div>
  );
}

const inputCls =
  'w-full border border-border rounded-lg px-2.5 py-1.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primarylight';

function ScheduleDateTimePicker({
  value,
  onChange
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation(['workflows', 'common']);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [draftDate, setDraftDate] = useState<Date | null>(
    () =>
      parseDateTimeLocal(value) ??
      parseDateTimeLocal(defaultScheduleExecuteAt())
  );
  const [viewMonth, setViewMonth] = useState(
    () => draftDate ?? minimumScheduleStartDateTime()
  );
  const [pickerPosition, setPickerPosition] = useState({ top: 0, left: 0 });

  const updatePickerPosition = useCallback(() => {
    const rect = wrapperRef.current?.getBoundingClientRect();
    if (!rect) return;

    const viewportPadding = 8;
    const maxLeft = window.innerWidth - SCHEDULE_PICKER_WIDTH - viewportPadding;
    const left = Math.min(
      Math.max(viewportPadding, rect.right - SCHEDULE_PICKER_WIDTH),
      Math.max(viewportPadding, maxLeft)
    );
    const belowTop = rect.bottom + 4;
    const aboveTop = rect.top - SCHEDULE_PICKER_HEIGHT - 4;
    const top =
      belowTop + SCHEDULE_PICKER_HEIGHT <= window.innerHeight - viewportPadding
        ? belowTop
        : Math.max(viewportPadding, aboveTop);

    setPickerPosition({ top, left });
  }, []);

  useEffect(() => {
    if (!open) return;

    const parsed = parseDateTimeLocal(value);
    const fallback = parseDateTimeLocal(defaultScheduleExecuteAt());
    const nextDraft = parsed ?? fallback;
    setDraftDate(nextDraft);
    setViewMonth(nextDraft ?? minimumScheduleStartDateTime());
    updatePickerPosition();
  }, [open, updatePickerPosition, value]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;

      if (!(target instanceof Node)) return;

      if (!wrapperRef.current?.contains(target)) {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('resize', updatePickerPosition);
    window.addEventListener('scroll', updatePickerPosition, true);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('resize', updatePickerPosition);
      window.removeEventListener('scroll', updatePickerPosition, true);
    };
  }, [open, updatePickerPosition]);

  const today = startOfLocalDay(new Date());
  const selectedDate = draftDate ?? minimumScheduleStartDateTime();
  const selectedHour = selectedDate.getHours();
  const selectedMinute = selectedDate.getMinutes();
  const dates = monthGridDates(viewMonth);
  const monthLabel = viewMonth.toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric'
  });

  const normalizeDraft = (date: Date): Date => {
    const min = minimumScheduleStartDateTime();
    return date.getTime() <= min.getTime() ? min : date;
  };

  const commitDraft = () => {
    if (
      !draftDate ||
      !hasScheduleActivationLeadTime(formatDateTimeLocal(draftDate))
    ) {
      return;
    }
    onChange(formatDateTimeLocal(draftDate));
    setOpen(false);
  };

  const cancelDraft = () => {
    const parsed = parseDateTimeLocal(value);
    setDraftDate(parsed ?? parseDateTimeLocal(defaultScheduleExecuteAt()));
    setOpen(false);
  };

  const selectDate = (date: Date) => {
    if (startOfLocalDay(date).getTime() < today.getTime()) return;
    const next = new Date(date);
    next.setHours(selectedHour, selectedMinute, 0, 0);
    setDraftDate(normalizeDraft(next));
    setViewMonth(date);
  };

  const selectHour = (hour: number) => {
    const next = new Date(selectedDate);
    next.setHours(hour, selectedMinute, 0, 0);
    setDraftDate(normalizeDraft(next));
  };

  const selectMinute = (minute: number) => {
    const next = new Date(selectedDate);
    next.setMinutes(minute, 0, 0);
    setDraftDate(normalizeDraft(next));
  };

  const isHourDisabled = (hour: number): boolean => {
    const min = minimumScheduleStartDateTime();
    if (!sameCalendarDate(selectedDate, min)) return false;
    return hour < min.getHours();
  };

  const isMinuteDisabled = (minute: number): boolean => {
    const min = minimumScheduleStartDateTime();
    if (!sameCalendarDate(selectedDate, min)) return false;
    if (selectedHour < min.getHours()) return true;
    if (selectedHour > min.getHours()) return false;
    return minute < min.getMinutes();
  };

  const canConfirm =
    draftDate !== null &&
    hasScheduleActivationLeadTime(formatDateTimeLocal(draftDate));

  return (
    <div ref={wrapperRef} className="relative">
      <Button
        variant="none"
        className={clsx(
          inputCls,
          'relative flex min-h-[34px] cursor-pointer items-center bg-input-background pr-9 text-left justify-start!'
        )}
        onClick={() => {
          updatePickerPosition();
          setOpen((prev) => !prev);
        }}
      >
        <span className={clsx(!value && 'text-muted-foreground')}>
          {formatScheduleDateTimeDisplay(value) ||
            t('builder.placeholders.selectDateTime')}
        </span>
        <Icon
          name="calendar"
          className="absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground"
        />
      </Button>

      {open && (
        <div
          className="fixed z-9999 h-[303px] w-[357px] overflow-hidden rounded-sm bg-card text-xs shadow-dropdown"
          style={{ top: pickerPosition.top, left: pickerPosition.left }}
        >
          <div className="flex h-[266px]">
            <div className="flex w-[240px] flex-col px-3 pt-3">
              <div className="mb-2 flex items-center justify-between">
                <Button
                  variant="none"
                  className="cursor-pointer font-semibold text-foreground p-0!"
                  onClick={() => setViewMonth(new Date())}
                >
                  {monthLabel}
                </Button>
                <div className="flex items-center gap-4 text-lg leading-none">
                  <Button
                    variant="none"
                    className="cursor-pointer text-primary hover:text-primary/80 font-bold p-0!"
                    onClick={() => setViewMonth((date) => addMonths(date, -1))}
                    aria-label={t('builder.schedule.previousMonth')}
                  >
                    ↑
                  </Button>
                  <Button
                    variant="none"
                    className="cursor-pointer text-primary hover:text-primary/80 font-bold p-0!"
                    onClick={() => setViewMonth((date) => addMonths(date, 1))}
                    aria-label={t('builder.schedule.nextMonth')}
                  >
                    ↓
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-7 text-center text-[12px] font-medium text-foreground">
                {(
                  ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const
                ).map((day) => (
                  <div key={day} className="py-1">
                    {t(`builder.schedule.weekdaysShort.${day}`)}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-y-1 text-center text-[12px]">
                {dates.map((date) => {
                  const disabled =
                    startOfLocalDay(date).getTime() < today.getTime();
                  const outsideMonth = date.getMonth() !== viewMonth.getMonth();
                  const selected =
                    draftDate !== null && sameCalendarDate(date, draftDate);

                  return (
                    <Button
                      key={date.toISOString()}
                      variant="none"
                      isDisabled={disabled}
                      parentClassName="mx-auto"
                      className={clsx(
                        'my-0.5 flex h-6 w-6 p-0! cursor-pointer items-center justify-center rounded-sm! border text-[12px]! transition-transform duration-150',
                        selected
                          ? 'border-primary bg-primary text-primary-foreground scale-115! font-semibold'
                          : 'border-transparent text-muted-foreground hover:border-primary hover:bg-primary/10',
                        outsideMonth && 'text-muted-foreground',
                        disabled &&
                          'cursor-not-allowed text-muted-foreground/50 hover:border-transparent hover:bg-transparent'
                      )}
                      onClick={() => selectDate(date)}
                    >
                      {date.getDate()}
                    </Button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-1 border-l border-border">
              <div className="scroll-disable w-1/2 overflow-y-auto py-2">
                {Array.from({ length: 24 }, (_, hour) => {
                  const disabled = isHourDisabled(hour);
                  return (
                    <Button
                      key={hour}
                      variant="none"
                      isDisabled={disabled}
                      parentClassName="mx-auto"
                      className={clsx(
                        'mb-1 flex h-9 w-12 p-0! cursor-pointer items-center justify-center rounded-sm! text-sm!',
                        selectedHour === hour
                          ? 'bg-primary text-primary-foreground'
                          : 'text-foreground hover:bg-primary/10',
                        disabled &&
                          'cursor-not-allowed text-muted-foreground/50 hover:bg-transparent'
                      )}
                      onClick={() => selectHour(hour)}
                    >
                      {String(hour).padStart(2, '0')}
                    </Button>
                  );
                })}
              </div>

              <div className="scroll-disable w-1/2 overflow-y-auto py-2">
                {Array.from({ length: 60 }, (_, minute) => {
                  const disabled = isMinuteDisabled(minute);
                  return (
                    <Button
                      key={minute}
                      variant="none"
                      isDisabled={disabled}
                      parentClassName="mx-auto"
                      className={clsx(
                        'mb-1 flex h-9 w-12 p-0! cursor-pointer items-center justify-center rounded-sm! text-sm!',
                        selectedMinute === minute
                          ? 'border border-primary bg-primary text-primary-foreground'
                          : 'border border-transparent text-foreground hover:bg-primary/10',
                        disabled &&
                          'cursor-not-allowed text-muted-foreground/50 hover:bg-transparent'
                      )}
                      onClick={() => selectMinute(minute)}
                    >
                      {String(minute).padStart(2, '0')}
                    </Button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex h-[37px] items-center justify-between px-3 text-[12px]">
            <Button
              variant="none"
              className="cursor-pointer text-primary hover:underline p-0!"
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
            >
              {t('builder.schedule.clear')}
            </Button>
            <div className="flex items-center gap-3">
              <Button
                variant="none"
                className="cursor-pointer text-primary hover:underline p-0!"
                onClick={cancelDraft}
              >
                {t('buttons.cancel', { ns: 'common' })}
              </Button>
              <Button
                variant="none"
                isDisabled={!canConfirm}
                className="cursor-pointer font-semibold text-primary hover:underline disabled:cursor-not-allowed disabled:text-muted-foreground/50 disabled:no-underline p-0!"
                onClick={commitDraft}
              >
                {t('builder.schedule.ok')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Matches native workflow inputs: gray border, rounded-lg, compact row, primarylight focus ring. */
const notifyUsersMultiSelectStyles: StylesConfig<OptionTypeGlobal, true> = {
  control: (_base, state) => ({
    minHeight: 38,
    borderRadius: 8,
    border: `1px solid var(--border)`,
    background: 'var(--input-background)',
    color: 'var(--foreground)',
    boxShadow: state.isFocused ? '0 0 0 1px var(--primary)' : 'none',
    outline: 'none',
    '&:hover': { borderColor: 'var(--border)' }
  }),
  valueContainer: (base) => ({
    ...base,
    padding: '6px 10px',
    gap: 4
  }),
  input: (base) => ({
    ...base,
    margin: 0,
    padding: 0,
    color: 'var(--foreground)'
  }),
  placeholder: (base) => ({
    ...base,
    fontSize: '0.875rem',
    lineHeight: '1.25rem',
    color: 'var(--muted-foreground)'
  }),
  multiValue: (base) => ({
    ...base,
    background: 'color-mix(in srgb, var(--primary) 10%, transparent)',
    color: 'var(--primary)',
    borderRadius: 6
  }),
  multiValueLabel: (base) => ({
    ...base,
    color: 'var(--primary)',
    fontSize: '0.75rem',
    padding: '1px 4px',
    fontWeight: 500
  }),
  multiValueRemove: (base) => ({
    ...base,
    color: 'var(--primary)',
    borderRadius: '0 6px 6px 0',
    ':hover': {
      backgroundColor: 'color-mix(in srgb, var(--primary) 20%, transparent)',
      color: 'var(--primary)'
    }
  }),
  menu: (base) => ({
    ...base,
    background: 'var(--card)',
    border: '1px solid var(--border)',
    boxShadow: '0 4px 12px rgba(0,0,0,0.15)'
  }),
  menuList: (base) => ({
    ...base,
    padding: 0
  }),
  option: (base, state) => ({
    ...base,
    backgroundColor: state.isSelected
      ? 'var(--primary)'
      : state.isFocused
        ? 'color-mix(in srgb, var(--primary) 10%, transparent)'
        : 'transparent',
    color: state.isSelected
      ? 'var(--primary-foreground)'
      : state.isFocused
        ? 'var(--primary)'
        : 'var(--foreground)',
    cursor: 'pointer',
    '&:hover': {
      backgroundColor: state.isSelected
        ? 'var(--primary)'
        : 'color-mix(in srgb, var(--primary) 10%, transparent)',
      color: state.isSelected ? 'var(--primary-foreground)' : 'var(--primary)'
    }
  }),
  singleValue: (base) => ({
    ...base,
    color: 'var(--foreground)'
  }),
  dropdownIndicator: (base) => ({
    ...base,
    padding: '0 8px 0 4px',
    color: 'var(--muted-foreground)'
  })
};

function normalizeUserOptionsResponse(data: unknown): Array<{
  id: string;
  firstName?: string;
  lastName?: string;
  email?: string;
}> {
  if (Array.isArray(data)) {
    return data as Array<{
      id: string;
      firstName?: string;
      lastName?: string;
      email?: string;
    }>;
  }
  if (
    data &&
    typeof data === 'object' &&
    Array.isArray((data as { data?: unknown }).data)
  ) {
    return normalizeUserOptionsResponse((data as { data: unknown }).data);
  }
  if (
    data &&
    typeof data === 'object' &&
    Array.isArray((data as { rows?: unknown }).rows)
  ) {
    return (
      data as {
        rows: Array<{
          id: string;
          firstName?: string;
          lastName?: string;
          email?: string;
        }>;
      }
    ).rows;
  }
  return [];
}

function userToSelectOption(u: {
  id: string;
  firstName?: string;
  lastName?: string;
  email?: string;
}): OptionTypeGlobal {
  const name = `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim();
  return {
    value: u.id,
    label: name || u.email || u.id
  };
}

function normalizeEntityOptionsResponse(data: unknown): Array<{
  id: string;
  firstName?: string;
  lastName?: string;
  name?: string;
  email?: string;
}> {
  if (Array.isArray(data)) {
    return data as Array<{
      id: string;
      firstName?: string;
      lastName?: string;
      name?: string;
      email?: string;
    }>;
  }
  if (data && typeof data === 'object') {
    const candidate =
      (data as { data?: unknown }).data ?? (data as { rows?: unknown }).rows;
    if (candidate) return normalizeEntityOptionsResponse(candidate);
  }
  return [];
}

function entityToSelectOption(entity: {
  id: string;
  firstName?: string;
  lastName?: string;
  name?: string;
  email?: string;
}): OptionTypeGlobal {
  const fullName = `${entity.firstName ?? ''} ${entity.lastName ?? ''}`.trim();
  return {
    value: entity.id,
    label: fullName || entity.name || entity.email || entity.id
  };
}

function formatEnumValueLabel(value: string): string {
  const labelOverrides: Record<string, string> = {
    DSP: 'DSP',
    CARE_COORDINATOR: 'Care Coordinator',
    SUPERADMIN: 'Super Admin',
    USER_ROLES: 'User Roles',
    INDIVIDUAL_USER: 'Individual User'
  };
  if (labelOverrides[value]) return labelOverrides[value];
  return value
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

/* ─── condition value input ────────────────────────────────────────────────── */
function ConditionValueInput({
  fieldDef,
  value,
  onChange,
  relationOptions = []
}: {
  fieldDef: ConditionFieldDef;
  value: string;
  onChange: (v: string, label?: string) => void;
  relationOptions?: OptionTypeGlobal[];
}) {
  const { t } = useTranslation('workflows');

  switch (fieldDef.inputType) {
    case 'enum': {
      const enumOptions =
        fieldDef.enumValues?.map((v) => ({
          value: v,
          label: fieldDef.enumLabels?.[v] ?? formatEnumValueLabel(v)
        })) ?? [];
      return (
        <Select<
          FieldValues,
          OptionTypeGlobal,
          false,
          GroupBase<OptionTypeGlobal>
        >
          options={enumOptions}
          value={enumOptions.find((o) => o.value === value) ?? null}
          onChange={(val) => {
            const option = val as OptionTypeGlobal | null;
            onChange(option?.value ?? '', option?.label);
          }}
          placeholder={t('builder.placeholders.selectValue')}
          isSearchable={false}
          className="rounded-lg! border-border!"
          parentClassName="!gap-0 w-full"
          menuPlacement="top"
        />
      );
    }
    case 'boolean': {
      const booleanOptions = [
        { value: 'true', label: t('builder.boolean.yes') },
        { value: 'false', label: t('builder.boolean.no') }
      ];
      return (
        <Select<
          FieldValues,
          OptionTypeGlobal,
          false,
          GroupBase<OptionTypeGlobal>
        >
          options={booleanOptions}
          value={booleanOptions.find((o) => o.value === value) ?? null}
          onChange={(val) => {
            const option = val as OptionTypeGlobal | null;
            onChange(option?.value ?? '', option?.label);
          }}
          placeholder={t('builder.placeholders.select')}
          isSearchable={false}
          className="rounded-lg! border-border!"
          parentClassName="!gap-0 w-full"
          menuPlacement="top"
        />
      );
    }
    case 'timestamp':
      return (
        <input
          type="datetime-local"
          className={inputCls}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    case 'integer':
      return (
        <input
          type="number"
          className={inputCls}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={t('builder.placeholders.enterNumber')}
        />
      );
    case 'uuid_fk':
      return (
        <Select<
          FieldValues,
          OptionTypeGlobal,
          false,
          GroupBase<OptionTypeGlobal>
        >
          options={relationOptions}
          value={relationOptions.find((o) => o.value === value) ?? null}
          onChange={(val) => {
            const option = val as OptionTypeGlobal | null;
            onChange(option?.value ?? '', option?.label);
          }}
          placeholder={t('builder.placeholders.selectValue')}
          isSearchable
          className="rounded-lg! border-border!"
          parentClassName="!gap-0 w-full"
          menuPlacement="top"
        />
      );
    case 'varchar':
    default:
      return (
        <input
          className={inputCls}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={t('builder.placeholders.enterValue')}
        />
      );
  }
}

/* ─── status badge ─────────────────────────────────────────────────────────── */
const STATUS_BADGE: Record<string, string> = {
  DRAFT:
    'bg-yellow-100 border-yellow-300 text-yellow-700 dark:bg-yellow-900/40 dark:border-yellow-700 dark:text-yellow-400',
  ACTIVE:
    'bg-green-100 border-green-300 text-green-700 dark:bg-green-900/40 dark:border-green-700 dark:text-green-400',
  INACTIVE: 'bg-muted text-muted-foreground border-border'
};

/* ─── main component ───────────────────────────────────────────────────────── */
type Props = {
  workflowId: string | 'new';
  onClose: () => void;
  onSaved: (id: string) => void;
  /** Refetch workflow list (e.g. after save-and-close from unsaved modal). */
  invalidateWorkflowList: () => void;
};

const WorkflowBuilder = ({
  workflowId,
  onClose,
  onSaved,
  invalidateWorkflowList
}: Props) => {
  const { t } = useTranslation(['workflows', 'common']);
  const isNew = workflowId === 'new';
  const { data: workflowData, isLoading } = useGetWorkflow(workflowId, !isNew);

  const [name, setName] = useState(() => {
    const formatted = formatDateTime(new Date().toISOString());

    return t('builder.defaultWorkflowName', { timestamp: formatted });
  });
  const [description, setDescription] = useState('');
  const [targetObject, setTargetObject] = useState('VISIT');
  const [triggerType, setTriggerType] = useState('CREATION');
  const [status, setStatus] = useState<string>('DRAFT');
  const { data: workflowVariablesPayload } = useGetWorkflowVariables(
    targetObject,
    true
  );

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState(false);
  const { isDrawerSidebar: isNarrowLayout } = useResponsiveLayout();
  const [discardModalOpen, setDiscardModalOpen] = useState(false);

  // Edge deletion confirmation
  const [edgeToDelete, setEdgeToDelete] = useState<Edge | null>(null);
  const [logsModalOpen, setLogsModalOpen] = useState(false);
  /** When true, show inline required-field errors on steps (after save/activate validation). */
  const [workflowValidationAttempted, setWorkflowValidationAttempted] =
    useState(false);

  // Outside recipients warning modal states
  const [isOutsideModalOpen, setIsOutsideModalOpen] = useState(false);
  const [outsideRecipients, setOutsideRecipients] = useState<
    Array<{ id: string; name: string; email: string; nodeId: string }>
  >([]);
  const [checkedRecipientsState, setCheckedRecipientsState] = useState<
    Record<string, boolean>
  >({});
  const [pendingSaveAction, setPendingSaveAction] = useState<
    ((customNodes?: Node[]) => unknown) | null
  >(null);

  const perm = usePermission('WORKFLOWS');

  const priorityOptions = useMemo(
    () =>
      PRIORITY_OPTION_VALUES.map((option) => ({
        value: option.value,
        label: t(`builder.priority.${option.labelKey}`)
      })),
    [t]
  );

  const taskActionOptions = useMemo(
    () =>
      TASK_ACTION_OPTION_VALUES.map((option) => ({
        value: option.value,
        label: t(`builder.taskAction.${option.labelKey}`)
      })),
    [t]
  );

  const assigneeOptions = useMemo(
    () =>
      ASSIGNEE_OPTION_VALUES.map((option) => ({
        value: option.value,
        label: t(`builder.assignee.${option.labelKey}`)
      })),
    [t]
  );

  const timingOptions = useMemo(
    () =>
      TIMING_OPTION_VALUES.map((option) => ({
        value: option.value,
        label: t(`builder.timing.${option.labelKey}`)
      })),
    [t]
  );

  const translatedTargetOptions = useMemo(
    () =>
      WORKFLOW_TARGET_OPTIONS.map((option) => ({
        ...option,
        label: t(`targets.${option.value}`, { defaultValue: option.label })
      })),
    [t]
  );

  const deletionUpdateRecordError = t('builder.errors.deletionUpdateRecord');

  const dirty = useRef(false);
  const prevWorkflowContext = useRef({ targetObject, triggerType });
  const hydratingWorkflowContext = useRef<{
    workflowId: string;
    targetObject: string;
    triggerType: string;
  } | null>(null);
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const reactFlowInstance = useRef<
    import('@xyflow/react').ReactFlowInstance | null
  >(null);
  const canvasViewFittedFor = useRef<string | null>(null);
  const fieldInsertersRef = useRef<
    Record<string, (variableKey: string) => void>
  >({});
  const [activeVariableFieldKey, setActiveVariableFieldKey] = useState<
    string | null
  >(null);

  const fitWorkflowCanvasView = useCallback(() => {
    const instance = reactFlowInstance.current;
    if (!instance || nodes.length === 0) return;
    if (!isNew) return;
    const isOnlyTriggerNode =
      nodes.length === 1 && nodes[0]?.type === 'trigger';
    if (isOnlyTriggerNode) return;
    void instance.fitView(getWorkflowCanvasFitOptions());
  }, [isNew, nodes]);

  const { mutateAsync: createWf, isPending: creating } = useCreateWorkflow();
  const { mutateAsync: updateWf, isPending: updating } = useUpdateWorkflow();
  const { mutateAsync: updateStatus, isPending: activating } =
    useUpdateWorkflowStatus();
  const { data: notificationTemplateResponse } = useGetNotificationTemplates({
    page: 1,
    limit: 200,
    isActive: true,
    sortColumn: 'name',
    sortOrder: 'ASC'
  });
  const {
    data: notificationTemplateAvailability = [],
    isLoading: notificationAvailabilityLoading
  } = useGetNotificationTemplateAvailability();
  const { data: tags = [], isError: isTagsError } = useGetTags();

  /* load existing workflow */
  useEffect(() => {
    if (isNew) {
      setNodes(defaultNewNodes());
      setEdges([]);
      return;
    }
    if (
      workflowData &&
      typeof workflowData === 'object' &&
      'id' in workflowData
    ) {
      if (dirty.current) return;
      const wf = workflowData as unknown as WorkflowDTO;
      hydratingWorkflowContext.current = {
        workflowId: wf.id,
        targetObject: wf.targetObject,
        triggerType: wf.triggerType
      };
      prevWorkflowContext.current = {
        targetObject: wf.targetObject,
        triggerType: wf.triggerType
      };
      setName(wf.name);
      setDescription(wf.description ?? '');
      setTargetObject(wf.targetObject);
      setTriggerType(wf.triggerType);
      setStatus((wf as WorkflowDTO & { status?: string }).status ?? 'DRAFT');
      const { nodes: n, edges: e } = workflowDtoToFlow(wf);
      setNodes(n);
      setEdges(e);
      dirty.current = false;
    }
  }, [isNew, workflowData, setNodes, setEdges]);

  /* Anchor viewport once per workflow load (trigger at top when it is the only step). */
  useEffect(() => {
    const viewKey = isNew ? 'new' : workflowId;
    if (canvasViewFittedFor.current === viewKey) return;
    if (nodes.length === 0) return;
    if (!isNew && isLoading) return;

    const frame = requestAnimationFrame(() => {
      fitWorkflowCanvasView();
      canvasViewFittedFor.current = viewKey;
    });
    return () => cancelAnimationFrame(frame);
  }, [workflowId, isNew, isLoading, nodes.length, fitWorkflowCanvasView]);

  const onConnect = useCallback(
    (params: Connection) => {
      if (!params.source || !params.target) return;

      const sourceNode = nodes.find((node) => node.id === params.source);
      const targetNode = nodes.find((node) => node.id === params.target);
      if (!sourceNode || !targetNode) return;

      setEdges((eds) => {
        if (connectionCreatesCycle(eds, params.source!, params.target!)) {
          toast.error(t('builder.errors.loopConnections'), {
            toastId: 'workflow-loop-connection-error'
          });
          return eds;
        }

        const outgoing = outgoingEdgesOf(params.source!, eds);
        if (sourceNode.type !== 'condition' && outgoing.length >= 1) {
          toast.error(t('builder.errors.singleNextStep'), {
            toastId: 'workflow-single-next-step-error'
          });
          return eds;
        }

        let nextLabel: 'TRUE' | 'FALSE' | '' = '';
        if (sourceNode.type === 'condition') {
          if (outgoing.length >= 2) {
            toast.error(t('builder.errors.conditionTwoBranches'), {
              toastId: 'workflow-condition-branch-limit-error'
            });
            return eds;
          }

          const used = new Set(
            outgoing
              .map((edge) =>
                normalizeBranchLabel(
                  edge.label ??
                    (edge.data as { label?: unknown } | undefined)?.label
                )
              )
              .filter(Boolean)
          );
          if (!used.has('TRUE')) nextLabel = 'TRUE';
          else if (!used.has('FALSE')) nextLabel = 'FALSE';
          else {
            toast.error(t('builder.errors.conditionBranchesUsed'), {
              toastId: 'workflow-condition-branch-duplicate-error'
            });
            return eds;
          }
        }

        dirty.current = true;
        return addEdge(
          {
            ...params,
            type: 'deletable',
            animated: true,
            style: { strokeWidth: 2 },
            ...(nextLabel
              ? { label: nextLabel, data: { label: nextLabel } }
              : {})
          } as Edge,
          eds
        );
      });

      if (
        sourceNode?.type === 'assign-group' &&
        (targetNode?.type === 'create-notification' ||
          targetNode?.type === 'create-action-item')
      ) {
        setNodes((nds) =>
          nds.map((node) => {
            if (node.id !== targetNode.id) return node;
            return {
              ...node,
              data: {
                ...node.data,
                properties: {
                  ...((node.data?.properties as Record<string, unknown>) ?? {}),
                  assignee: ASSIGNED_GROUP_ASSIGNEE,
                  assigneeUserIds: []
                }
              }
            };
          })
        );
      }
    },
    [nodes, setEdges, setNodes]
  );

  const requestDeleteEdge = useCallback(
    (edgeId: string) => {
      const edge = edges.find((e) => e.id === edgeId) || null;
      setEdgeToDelete(edge);
    },
    [edges]
  );

  const edgesWithDelete = useMemo<Edge[]>(() => {
    return edges.map((e) => ({
      ...e,
      type: 'deletable',
      data: {
        ...e.data,
        onDeleteRequest: requestDeleteEdge
      }
    }));
  }, [edges, requestDeleteEdge]);

  /* sync trigger-level state into node data so previews use business labels. */
  useEffect(() => {
    setNodes((nds) => {
      let changed = false;
      const nextNodes = nds.map((n) => {
        const currentProperties =
          (n.data?.properties as Record<string, unknown> | undefined) ?? {};
        const nodeHasTarget = n.data?.targetObject === targetObject;
        const triggerPropertiesMatch =
          n.type !== 'trigger' ||
          (currentProperties.targetObject === targetObject &&
            currentProperties.triggerType === triggerType &&
            currentProperties.description === description);
        if (nodeHasTarget && triggerPropertiesMatch) return n;
        changed = true;
        const baseData = {
          ...n.data,
          targetObject
        };
        if (n.type !== 'trigger') {
          return {
            ...n,
            data: baseData
          };
        }
        return {
          ...n,
          data: {
            ...baseData,
            properties: {
              ...((n.data?.properties as Record<string, unknown>) ?? {}),
              targetObject,
              triggerType,
              description
            }
          }
        };
      });
      return changed ? nextNodes : nds;
    });
  }, [targetObject, triggerType, description, setNodes]);

  /* selected node */
  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedId) ?? null,
    [nodes, selectedId]
  );

  /* condition helpers driven by target object */
  const conditionFields = useMemo(() => {
    return CONDITION_FIELD_CONFIG[targetObject] ?? {};
  }, [targetObject]);

  const currentFieldDef: ConditionFieldDef | null = useMemo(() => {
    if (!selectedNode || selectedNode.type !== 'condition') return null;
    const field = ((selectedNode.data?.properties as Record<string, unknown>)
      ?.field ?? '') as string;
    return getAllowedConditionFieldDef(targetObject, triggerType, field);
  }, [selectedNode, targetObject, triggerType]);

  const availableOperators: string[] = useMemo(() => {
    if (!currentFieldDef) {
      return [
        'equals',
        'not_equals',
        'contains',
        'greater_than',
        'less_than',
        'is_empty',
        'is_not_empty'
      ];
    }
    return CONDITION_OPERATORS[currentFieldDef.inputType] ?? [];
  }, [currentFieldDef]);

  /* updatable fields for update-record step */
  const updateFieldOptions = useMemo(
    () =>
      (UPDATABLE_FIELDS[targetObject] ?? []).map((field) => ({
        ...field,
        label: workflowFieldLabel(field.value, targetObject)
      })),
    [targetObject, t]
  );

  const taskTypeOptions = useMemo(
    () =>
      (
        ['SHIFT', 'DOCUMENTATION', 'CARE_PLAN', 'FORM', 'FOLLOW_UP'] as const
      ).map((value) => ({
        value,
        label: t(`builder.taskTypes.${value}`)
      })),
    [t]
  );

  const triggerOptions = useMemo(() => {
    const supported = SUPPORTED_TRIGGERS_BY_TARGET[targetObject];
    return WORKFLOW_TRIGGER_OPTIONS.filter((option) =>
      supported ? supported.has(option.value) : true
    ).map((option) => ({
      ...option,
      label: t(`triggers.${option.value}`, { defaultValue: option.label })
    }));
  }, [targetObject, t]);

  useEffect(() => {
    if (!triggerOptions.some((option) => option.value === triggerType)) {
      setTriggerType(triggerOptions[0]?.value ?? 'CREATION');
    }
  }, [triggerOptions, triggerType]);

  useEffect(() => {
    const hydrating = hydratingWorkflowContext.current;
    if (
      hydrating &&
      hydrating.workflowId === workflowId &&
      (targetObject !== hydrating.targetObject ||
        triggerType !== hydrating.triggerType)
    ) {
      return;
    }
    if (
      hydrating &&
      hydrating.workflowId === workflowId &&
      targetObject === hydrating.targetObject &&
      triggerType === hydrating.triggerType
    ) {
      hydratingWorkflowContext.current = null;
      prevWorkflowContext.current = { targetObject, triggerType };
      return;
    }

    const prev = prevWorkflowContext.current;
    const targetChanged = prev.targetObject !== targetObject;
    const triggerChanged = prev.triggerType !== triggerType;
    if (!targetChanged && !triggerChanged) return;

    setNodes((nds) =>
      nds.map((node) =>
        sanitizeWorkflowNodeForContext(
          node,
          targetObject,
          triggerType,
          targetChanged
        )
      )
    );
    prevWorkflowContext.current = { targetObject, triggerType };
    dirty.current = true;
  }, [targetObject, triggerType, setNodes]);

  const relationOptionQueries = useQueries({
    queries: [
      {
        queryKey: userQueryKeyMap.userList({
          userType: USER_ROLE.DSP,
          status: 'ACTIVE',
          optionsOnly: 'true'
        }),
        queryFn: async () =>
          userRepository.getUserList({
            userType: USER_ROLE.DSP,
            status: 'ACTIVE',
            optionsOnly: 'true'
          })
      },
      {
        queryKey: patientQueryKeyMap.patientList({
          optionsOnly: true,
          columns: ['id', 'firstName', 'lastName']
        }),
        queryFn: async () =>
          patientRepository.getPatientList({
            optionsOnly: true,
            columns: ['id', 'firstName', 'lastName']
          })
      },
      {
        queryKey: careCoordinatorQueryKeyMap.list({
          limit: 1000,
          columns: ['id', 'firstName', 'lastName', 'email']
        }),
        queryFn: async () =>
          careCoordinatorRepository.getList({
            limit: 1000,
            columns: ['id', 'firstName', 'lastName', 'email']
          })
      }
    ]
  });

  const relationOptionsByTarget = useMemo(() => {
    return {
      USER: normalizeEntityOptionsResponse(relationOptionQueries[0].data).map(
        entityToSelectOption
      ),
      PATIENT: normalizeEntityOptionsResponse(
        relationOptionQueries[1].data
      ).map(entityToSelectOption),
      CARE_COORDINATOR: normalizeEntityOptionsResponse(
        relationOptionQueries[2].data
      ).map(entityToSelectOption),
      TAG: (tags as TagDto[]).map((tag) => ({
        value: tag.id,
        label: tag.label
      }))
    };
  }, [
    relationOptionQueries[0].data,
    relationOptionQueries[1].data,
    relationOptionQueries[2].data,
    tags
  ]);

  const updateRecordField = useMemo(() => {
    if (selectedNode?.type !== 'update-record') return '';
    return String(
      (selectedNode.data?.properties as Record<string, unknown>)?.field ?? ''
    );
  }, [selectedNode]);

  const updateRecordAssignmentRelationTarget = useMemo(
    () => getAssignmentRelationTargetForField(targetObject, updateRecordField),
    [targetObject, updateRecordField]
  );

  const updateRecordAssignmentOptions = useMemo(() => {
    return updateRecordAssignmentRelationTarget
      ? (relationOptionsByTarget[updateRecordAssignmentRelationTarget] ?? [])
      : [];
  }, [relationOptionsByTarget, updateRecordAssignmentRelationTarget]);

  const relationOptionErrorsByTarget = useMemo(
    () => ({
      USER: relationOptionQueries[0].isError,
      PATIENT: relationOptionQueries[1].isError,
      CARE_COORDINATOR: relationOptionQueries[2].isError,
      TAG: isTagsError
    }),
    [
      relationOptionQueries[0].isError,
      relationOptionQueries[1].isError,
      relationOptionQueries[2].isError,
      isTagsError
    ]
  );

  useEffect(() => {
    setNodes((nds) => {
      let changed = false;
      const nextNodes = nds.map((node) => {
        if (node.type !== 'condition' && node.type !== 'update-record') {
          return node;
        }
        const properties =
          (node.data?.properties as Record<string, unknown> | undefined) ?? {};
        const field = String(properties.field ?? '');
        const value = String(properties.value ?? '');
        if (!field || !value) return node;

        const relationTarget =
          node.type === 'condition'
            ? conditionFields[field]?.relationTarget
            : getAssignmentRelationTargetForField(targetObject, field);
        if (!relationTarget) return node;

        const label = relationOptionsByTarget[relationTarget]?.find(
          (option) => option.value === value
        )?.label;
        if (!label || properties.valueLabel === label) return node;

        changed = true;
        return {
          ...node,
          data: {
            ...node.data,
            properties: {
              ...properties,
              valueLabel: label
            }
          }
        };
      });
      return changed ? nextNodes : nds;
    });
  }, [conditionFields, relationOptionsByTarget, setNodes, targetObject]);

  const assigneeRoleForPicker = useMemo(() => {
    if (
      selectedNode?.type !== 'create-notification' &&
      selectedNode?.type !== 'create-action-item'
    )
      return '';
    return String(
      (selectedNode.data?.properties as Record<string, unknown>)?.assignee ?? ''
    );
  }, [selectedNode]);

  const assigneePickerEnabled =
    assigneeRoleForPicker === USER_ROLE.ADMIN ||
    assigneeRoleForPicker === USER_ROLE.DSP ||
    assigneeRoleForPicker === USER_ROLE.CARE_COORDINATOR ||
    assigneeRoleForPicker === USER_ROLE.SUPERADMIN;

  const assigneeUserListQueries = useQueries({
    queries: [
      {
        queryKey: userQueryKeyMap.userList({
          userType: USER_ROLE.DSP,
          status: 'ACTIVE',
          optionsOnly: 'true'
        }),
        queryFn: async () =>
          userRepository.getUserList({
            userType: USER_ROLE.DSP,
            status: 'ACTIVE',
            optionsOnly: 'true'
          })
      },
      {
        queryKey: userQueryKeyMap.userList({
          userType: USER_ROLE.ADMIN,
          optionsOnly: 'true'
        }),
        queryFn: async () =>
          userRepository.getUserList({
            userType: USER_ROLE.ADMIN,
            optionsOnly: 'true'
          })
      },
      {
        queryKey: userQueryKeyMap.userList({
          userType: USER_ROLE.SUPERADMIN,
          optionsOnly: 'true'
        }),
        queryFn: async () =>
          userRepository.getUserList({
            userType: USER_ROLE.SUPERADMIN,
            optionsOnly: 'true'
          })
      },
      {
        queryKey: userQueryKeyMap.userList({
          userType: USER_ROLE.CARE_COORDINATOR,
          optionsOnly: 'true'
        }),
        queryFn: async () =>
          userRepository.getUserList({
            userType: USER_ROLE.CARE_COORDINATOR,
            optionsOnly: 'true'
          })
      }
    ]
  });

  const allUsersMap = useMemo(() => {
    const map = new Map<
      string,
      { id: string; firstName?: string; lastName?: string; email?: string }
    >();
    [0, 1, 2, 3].forEach((i) => {
      const payload = assigneeUserListQueries[i].data;
      const normalized = normalizeUserOptionsResponse(payload);
      normalized.forEach((u) => {
        if (u.id) {
          map.set(u.id, {
            id: u.id,
            firstName: u.firstName,
            lastName: u.lastName,
            email: u.email
          });
        }
      });
    });
    return map;
  }, [assigneeUserListQueries]);

  const assigneeUserOptions = useMemo(() => {
    const dspPayload = assigneeUserListQueries[0].data;
    const adminPayload = assigneeUserListQueries[1].data;
    const superPayload = assigneeUserListQueries[2].data;
    const careCoordinatorPayload = assigneeUserListQueries[3].data;

    if (assigneeRoleForPicker === USER_ROLE.DSP) {
      return normalizeUserOptionsResponse(dspPayload).map(userToSelectOption);
    }
    if (assigneeRoleForPicker === USER_ROLE.CARE_COORDINATOR) {
      return normalizeUserOptionsResponse(careCoordinatorPayload).map(
        userToSelectOption
      );
    }
    if (assigneeRoleForPicker === USER_ROLE.ADMIN) {
      const merged = [
        ...normalizeUserOptionsResponse(adminPayload),
        ...normalizeUserOptionsResponse(superPayload)
      ];
      const seen = new Set<string>();
      return merged
        .filter((u) => {
          if (!u?.id || seen.has(u.id)) return false;
          seen.add(u.id);
          return true;
        })
        .map(userToSelectOption);
    }
    if (assigneeRoleForPicker === USER_ROLE.SUPERADMIN) {
      return normalizeUserOptionsResponse(superPayload).map(userToSelectOption);
    }
    return [];
  }, [
    assigneeRoleForPicker,
    assigneeUserListQueries[0].data,
    assigneeUserListQueries[1].data,
    assigneeUserListQueries[2].data,
    assigneeUserListQueries[3].data
  ]);

  const assigneeUserPickerLoading =
    assigneePickerEnabled &&
    (assigneeRoleForPicker === USER_ROLE.DSP
      ? assigneeUserListQueries[0].isFetching
      : assigneeRoleForPicker === USER_ROLE.CARE_COORDINATOR
        ? assigneeUserListQueries[3].isFetching
        : assigneeRoleForPicker === USER_ROLE.SUPERADMIN
          ? assigneeUserListQueries[2].isFetching
          : assigneeUserListQueries[1].isFetching ||
            assigneeUserListQueries[2].isFetching);

  const { data: groupListResponse, isLoading: groupsLoading } = useGetGroupList(
    {
      status: 'active',
      limit: 200,
      page: 1
    }
  );

  const groupOptions = useMemo(() => {
    const rows =
      (groupListResponse as PaginatedData<GroupDTO> | undefined)?.rows ?? [];
    return rows.map((g) => ({
      value: g.id as string,
      label: (g.name as string) ?? (g.id as string)
    }));
  }, [groupListResponse]);

  const notificationTemplates = useMemo(() => {
    const rows =
      (
        notificationTemplateResponse as
          | PaginatedData<NotificationTemplateDTO>
          | undefined
      )?.rows ?? [];
    return rows.filter((template) => template.isActive);
  }, [notificationTemplateResponse]);

  const notificationTemplateOptions = useMemo(
    () =>
      notificationTemplates.map((template) => ({
        value: String(template.id),
        label: `${template.name} (${(template.channels?.length
          ? template.channels
          : template.channel
            ? [template.channel]
            : []
        ).join(', ')})`
      })),
    [notificationTemplates]
  );

  const notificationAvailabilityRows = useMemo(
    () =>
      Array.isArray(notificationTemplateAvailability)
        ? (notificationTemplateAvailability as Partial<NotificationTemplateAvailabilityDTO>[])
        : [],
    [notificationTemplateAvailability]
  );

  const upstreamAssignGroupForSelectedAssigneeStep = useMemo(() => {
    if (
      selectedNode?.type !== 'create-notification' &&
      selectedNode?.type !== 'create-action-item'
    ) {
      return null;
    }
    return findUpstreamAssignGroup(nodes, edges, selectedNode.id);
  }, [edges, nodes, selectedNode]);

  const selectedAlertConditionFields = useMemo(() => {
    if (selectedNode?.type !== 'create-notification') return [];
    return findUpstreamConditionFields(nodes, edges, selectedNode.id);
  }, [edges, nodes, selectedNode]);

  const templateFilterTargetObject = useMemo(() => {
    const triggerNode = nodes.find((node) => node.type === 'trigger');
    const properties =
      (triggerNode?.data?.properties as Record<string, unknown> | undefined) ??
      {};
    return String(properties.targetObject || targetObject);
  }, [nodes, targetObject]);

  const filteredNotificationTemplateOptions = useMemo(() => {
    return notificationTemplateOptions.filter((option) =>
      isTemplateAvailableForFields(
        notificationAvailabilityRows,
        templateFilterTargetObject,
        selectedAlertConditionFields,
        option.value
      )
    );
  }, [
    notificationAvailabilityRows,
    notificationTemplateOptions,
    selectedAlertConditionFields,
    templateFilterTargetObject
  ]);

  const tagOverrideTagOptions = useMemo<OptionTypeGlobal[]>(
    () =>
      (tags as TagDto[]).map((tag) => ({
        value: tag.id,
        label: tag.label
      })),
    [tags]
  );

  /** Fields a reminder can wait on ("until filled out"), per the API's allow-list. */
  const reminderStopFieldOptions = useMemo<OptionTypeGlobal[]>(() => {
    const fieldTarget = reminderStopFieldTarget(targetObject);
    return Object.keys(CONDITION_FIELD_CONFIG[fieldTarget] ?? {}).map(
      (field) => ({
        value: field,
        label: workflowFieldLabel(field, fieldTarget)
      })
    );
  }, [targetObject, t]);

  const reminderStopConditionOptions = useMemo<OptionTypeGlobal[]>(
    () => [
      { value: '', label: t('builder.reminderStop.conditions.NONE') },
      ...REMINDER_STOP_CONDITIONS.map((condition) => ({
        value: condition,
        label: t(`builder.reminderStop.conditions.${condition}`)
      }))
    ],
    [t]
  );

  const assignedGroupAssigneeOption = useMemo(() => {
    if (!upstreamAssignGroupForSelectedAssigneeStep) return null;
    const groupLabel =
      groupOptions.find(
        (option) =>
          option.value === upstreamAssignGroupForSelectedAssigneeStep.groupId
      )?.label ?? upstreamAssignGroupForSelectedAssigneeStep.groupId;
    return {
      value: ASSIGNED_GROUP_ASSIGNEE,
      label: t('builder.assignee.assignedGroup', { group: groupLabel })
    };
  }, [groupOptions, upstreamAssignGroupForSelectedAssigneeStep, t]);

  const createAlertAssigneeOptions = useMemo(() => {
    const options = [{ value: 'DSP', label: 'DSP' }, ...assigneeOptions];
    return assignedGroupAssigneeOption
      ? [assignedGroupAssigneeOption, ...options]
      : options;
  }, [assignedGroupAssigneeOption, assigneeOptions]);

  const createTaskAssigneeOptions = useMemo(() => {
    return [{ value: 'DSP', label: 'DSP' }];
  }, []);

  const assignFormsEnabledForWorkflow =
    triggerType === 'CREATION' && targetObject === 'PATIENT';

  const { data: formTemplatesPayload, isLoading: assignFormsLoading } =
    useFormTemplateList(
      { status: 'PUBLISHED' },
      { enabled: assignFormsEnabledForWorkflow }
    );

  const publishedFormTemplates = useMemo<FormTemplateDTO[]>(() => {
    const payload = formTemplatesPayload as
      | FormTemplateDTO[]
      | { data?: FormTemplateDTO[] }
      | undefined;
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    return [];
  }, [formTemplatesPayload]);

  const assignFormsFormOptions = useMemo(() => {
    return publishedFormTemplates
      .filter((template) => template.templateType === 'GENERIC_FORM')
      .map((template) => ({
        value: template.id,
        label: template.name
      }));
  }, [publishedFormTemplates]);

  const assigneeUserIdsSelected = useMemo(() => {
    if (
      selectedNode?.type !== 'create-notification' &&
      selectedNode?.type !== 'create-action-item'
    )
      return [] as string[];
    const raw = (selectedNode.data?.properties as Record<string, unknown>)
      ?.assigneeUserIds;
    if (!Array.isArray(raw)) return [];
    return raw.filter((x): x is string => typeof x === 'string');
  }, [selectedNode]);

  const selectedAssigneeUserOptions = useMemo(() => {
    if (assigneeUserIdsSelected.length === 0) return [];
    const byValue = new Map(
      assigneeUserOptions.map((o) => [o.value, o] as const)
    );
    return assigneeUserIdsSelected.map((id) => {
      return byValue.get(id) ?? { value: id, label: id };
    });
  }, [assigneeUserIdsSelected, assigneeUserOptions]);

  /* add a new node to the canvas — accepts an optional drop position */
  const addNode = useCallback(
    (type: keyof typeof nodeTypes, dropPosition?: { x: number; y: number }) => {
      if (type === 'update-record') {
        if (triggerType === 'DELETION') {
          showWorkflowError(deletionUpdateRecordError);
          return;
        }
        if (updateFieldOptions.length === 0) {
          showWorkflowError(t('builder.errors.noUpdatableFields'));
          return;
        }
      }
      dirty.current = true;
      const maxOrder = nodes.reduce(
        (m, n) => Math.max(m, (n.data?.sortOrder as number) ?? 0),
        0
      );
      const id = crypto.randomUUID();
      setNodes((nds) => [
        ...nds,
        {
          id,
          type,
          position: dropPosition ?? {
            x: 260 + nds.length * 50,
            y: 100 + nds.length * 40
          },
          data: {
            label: getNodeSubtitle(type, t),
            properties:
              type === 'schedule'
                ? { timing: 'delay' }
                : type === 'assign-forms'
                  ? defaultAssignFormsProperties()
                  : {},
            sortOrder: maxOrder + 1
          }
        }
      ]);
      setSelectedId(id);
    },
    [nodes, setNodes, triggerType, t, deletionUpdateRecordError]
  );

  const screenToFlowPosition = useCallback((pos: { x: number; y: number }) => {
    return (
      reactFlowInstance.current?.screenToFlowPosition(pos) ?? { x: 0, y: 0 }
    );
  }, []);

  const {
    ghost: paletteDragGhost,
    onPalettePointerDown,
    consumeClickIfDragged
  } = usePalettePointerDrag({
    canvasRef: reactFlowWrapper,
    screenToFlowPosition,
    onDrop: addNode
  });

  /* patch selected node's data */
  const patch = (partial: {
    label?: string;
    properties?: Record<string, unknown>;
  }) => {
    if (!selectedId) return;
    dirty.current = true;
    const selected = nodes.find((n) => n.id === selectedId);
    if (selected?.type === 'send-message') {
      setWorkflowValidationAttempted(false);
    }
    setNodes((nds) =>
      nds.map((n) => {
        if (n.id !== selectedId) return n;
        const merged = {
          ...((n.data?.properties as Record<string, unknown>) ?? {}),
          ...(partial.properties ?? {})
        };
        return {
          ...n,
          data: {
            ...n.data,
            ...(partial.label !== undefined ? { label: partial.label } : {}),
            properties: merged
          }
        };
      })
    );
  };

  /* helpers */
  const propStr = (key: string) =>
    String(
      (selectedNode?.data?.properties as Record<string, unknown>)?.[key] ?? ''
    );

  const workflowVariables = useMemo<WorkflowVariableDTO[]>(() => {
    const payload = workflowVariablesPayload as
      | { variables?: WorkflowVariableDTO[]; data?: unknown }
      | WorkflowVariableDTO[]
      | undefined;
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.variables)) return payload.variables;
    const nested = payload?.data as
      | { variables?: WorkflowVariableDTO[] }
      | WorkflowVariableDTO[]
      | undefined;
    if (Array.isArray(nested)) return nested;
    if (Array.isArray(nested?.variables)) return nested.variables;
    return [];
  }, [workflowVariablesPayload]);

  const workflowVariablesByGroup = useMemo(() => {
    const grouped = new Map<string, WorkflowVariableDTO[]>();
    workflowVariables.forEach((variable) => {
      const group = variable.group || t('builder.variables');
      grouped.set(group, [...(grouped.get(group) ?? []), variable]);
    });
    return [...grouped.entries()];
  }, [workflowVariables, t]);

  const registerFieldInserter = useCallback(
    (fieldKey: string, inserter: (variableKey: string) => void) => {
      fieldInsertersRef.current[fieldKey] = inserter;
    },
    []
  );

  const insertVariableFromPanel = useCallback(
    (variableKey: string) => {
      const hasFocusedField = Boolean(activeVariableFieldKey);
      const displayKey = getDisplayVariableKey(variableKey, targetObject);
      const copiedTag = `{{${variableKey}}}`;
      const displayTag = `{{${displayKey}}}`;
      const copiedMessage =
        displayTag === copiedTag
          ? t('builder.toast.copied', { tag: copiedTag })
          : t('builder.toast.copiedWithDisplay', {
              tag: copiedTag,
              displayTag
            });
      void navigator.clipboard
        .writeText(copiedTag)
        .then(() =>
          toast.info(
            hasFocusedField
              ? copiedMessage
              : t('builder.toast.copiedPasteHint', { message: copiedMessage })
          )
        )
        .catch(() => toast.info(t('builder.errors.copyVariableFailed')));
    },
    [activeVariableFieldKey, targetObject, t]
  );

  useEffect(() => {
    if (
      (selectedNode?.type !== 'create-notification' &&
        selectedNode?.type !== 'create-action-item') ||
      !upstreamAssignGroupForSelectedAssigneeStep
    ) {
      return;
    }

    const properties =
      (selectedNode.data?.properties as Record<string, unknown> | undefined) ??
      {};
    if (properties.assignee) return;

    dirty.current = true;
    setNodes((nds) =>
      nds.map((node) => {
        if (node.id !== selectedNode.id) return node;
        return {
          ...node,
          data: {
            ...node.data,
            properties: {
              ...((node.data?.properties as Record<string, unknown>) ?? {}),
              assignee: ASSIGNED_GROUP_ASSIGNEE,
              assigneeUserIds: []
            }
          }
        };
      })
    );
  }, [selectedNode, setNodes, upstreamAssignGroupForSelectedAssigneeStep]);

  /* client-side validation */
  const validate = (): string | null => {
    if (!name.trim()) return t('builder.validation.nameRequired');
    if (!SUPPORTED_TRIGGERS_BY_TARGET[targetObject]?.has(triggerType)) {
      return t('builder.validation.unsupportedTrigger', {
        target: workflowTargetLabel(targetObject),
        trigger: workflowTriggerLabel(triggerType)
      });
    }
    const triggerNode = nodes.find((n) => n.type === 'trigger');
    if (!triggerNode) return t('builder.validation.requiresTrigger');
    const nonTrigger = nodes.filter((n) => n.type !== 'trigger');
    if (nonTrigger.length === 0) return t('builder.validation.addActionStep');
    const actionNodes = nodes.filter((n) => isActionNodeType(n.type));
    if (actionNodes.length === 0) {
      return t('builder.validation.addActionBesidesConditions');
    }

    if (graphHasCycle(nodes, edges)) {
      return t('builder.errors.loopConnections');
    }

    if (!edges.some((edge) => edge.source === triggerNode.id)) {
      return t('builder.validation.connectTrigger');
    }

    const reachable = reachableFrom(triggerNode.id, edges);
    const disconnected = nonTrigger.find((n) => !reachable.has(n.id));
    if (disconnected) {
      const label =
        (disconnected.data?.label as string) ||
        t('builder.validation.untitled');
      return t('builder.validation.stepMustConnect', { label });
    }

    const danglingSchedule = nodes.find(
      (n) =>
        n.type === 'schedule' && !edges.some((edge) => edge.source === n.id)
    );
    if (danglingSchedule) {
      const label =
        (danglingSchedule.data?.label as string) ||
        t('builder.validation.scheduledAction');
      return t('builder.validation.scheduleMustConnect', { label });
    }

    for (const node of nodes) {
      const outgoing = outgoingEdgesOf(node.id, edges);
      const label =
        (node.data?.label as string) || t('builder.validation.step');

      if (node.type !== 'condition' && outgoing.length > 1) {
        return t('builder.validation.stepSingleConnection', { label });
      }

      if (node.type === 'condition') {
        if (outgoing.length === 0) {
          return t('builder.validation.conditionNeedsBranch', { label });
        }
        if (outgoing.length > 2) {
          return t('builder.validation.conditionMaxBranches', { label });
        }
        if (outgoing.length === 2) {
          const labels = outgoing.map((edge) =>
            normalizeBranchLabel(
              edge.label ??
                (edge.data as { label?: unknown } | undefined)?.label
            )
          );
          if (labels.some((branch) => !branch)) {
            return t('builder.validation.conditionNeedsLabels', { label });
          }
          if (new Set(labels).size !== labels.length) {
            return t('builder.validation.conditionDuplicateLabels', { label });
          }
        }
      }
    }

    const assignGroupWithoutAssigneeStep =
      findAssignGroupWithoutReachableAssigneeStep(nodes, edges);
    if (assignGroupWithoutAssigneeStep) {
      const label =
        (assignGroupWithoutAssigneeStep.data?.label as string) ||
        t('builder.validation.assignGroup');
      return t('builder.validation.assignGroupNeedsDownstream', { label });
    }

    const reachableAction = actionNodes.some((n) => reachable.has(n.id));
    if (!reachableAction) {
      return t('builder.validation.actionFromTrigger');
    }

    const selfBlockingAssignment = findSelfBlockingAssignmentCondition(
      nodes,
      targetObject,
      t
    );
    if (selfBlockingAssignment) return selfBlockingAssignment;

    for (const n of nodes) {
      const label =
        (n.data?.label as string) || t('builder.validation.untitled');
      const p = (n.data?.properties as Record<string, unknown>) ?? {};

      if (n.type === 'condition') {
        const field = String(p.field ?? '');
        const operator = String(p.operator ?? '');
        const fieldDef = getAllowedConditionFieldDef(
          targetObject,
          triggerType,
          field
        );
        if (!p.field || !p.operator) {
          return t('builder.validation.conditionIncomplete', { label });
        }
        if (!fieldDef) {
          return t('builder.validation.conditionFieldUnavailable', {
            label,
            target: workflowTargetLabel(targetObject)
          });
        }
        if (
          !(CONDITION_OPERATORS[fieldDef.inputType] ?? []).includes(operator)
        ) {
          return t('builder.validation.conditionInvalidOperator', {
            label,
            field: workflowFieldLabel(field, targetObject)
          });
        }
        const unary = ['is_empty', 'is_not_empty'].includes(
          p.operator as string
        );
        if (!unary && (p.value === undefined || p.value === '')) {
          return t('builder.validation.conditionValueRequired', { label });
        }
        if (
          !unary &&
          fieldDef.inputType === 'enum' &&
          !(fieldDef.enumValues ?? []).includes(String(p.value))
        ) {
          return t('builder.validation.conditionInvalidValue', {
            label,
            field: workflowFieldLabel(field, targetObject)
          });
        }
        if (
          !unary &&
          fieldDef.inputType === 'uuid_fk' &&
          !String(p.valueLabel ?? '').trim()
        ) {
          return t('builder.validation.conditionNeedsSelection', {
            label,
            field: workflowFieldLabel(field, targetObject)
          });
        }
      }

      if (n.type === 'send-message') {
        const message = String(p.message ?? '').trim();
        if (!message) {
          return t('builder.validation.sendMessageNeedsMessage', { label });
        }
        const roleIds = normalizeRecipientRoleIds(p.recipientRoleIds);
        const userIds = normalizeRecipientUserIds(p.recipientUserIds);
        if (roleIds.length === 0 && userIds.length === 0) {
          return t('builder.validation.sendMessageNeedsRecipient', { label });
        }
      }

      if (n.type === 'create-notification') {
        const upstreamGroup = findUpstreamAssignGroup(nodes, edges, n.id);
        const effectiveAssignee =
          String(p.assignee ?? '') ||
          (upstreamGroup ? ASSIGNED_GROUP_ASSIGNEE : '');
        if (!effectiveAssignee) {
          return t('builder.validation.alertNeedsAssignee', { label });
        }
        if (effectiveAssignee === ASSIGNED_GROUP_ASSIGNEE && !upstreamGroup) {
          return t('builder.validation.alertAssignedGroupUpstream', { label });
        }
        if (!p.templateId && (!p.title || !(p.title as string).trim())) {
          return t('builder.validation.alertNeedsTitle', { label });
        }
        if (!p.templateId && (!p.message || !(p.message as string).trim())) {
          return t('builder.validation.alertNeedsMessage', { label });
        }
        if (p.templateId) {
          const upstreamConditionFields = findUpstreamConditionFields(
            nodes,
            edges,
            n.id
          );
          if (notificationAvailabilityLoading) {
            return t('builder.validation.templateAvailabilityLoading');
          }
          if (
            !isTemplateAvailableForFields(
              notificationAvailabilityRows,
              templateFilterTargetObject,
              upstreamConditionFields,
              String(p.templateId)
            )
          ) {
            return t('builder.validation.alertTemplateMismatch', { label });
          }
        }
        const alertOverrideError = validateTagOverrides(
          p.tagOverrides,
          'template'
        );
        if (alertOverrideError) {
          return t(`builder.validation.tagOverride.${alertOverrideError}`, {
            label
          });
        }
        const overrideTemplateIds = Array.isArray(p.tagOverrides)
          ? (p.tagOverrides as { templateId?: unknown }[])
              .map((override) => String(override?.templateId ?? '').trim())
              .filter(Boolean)
          : [];
        if (overrideTemplateIds.length > 0) {
          if (notificationAvailabilityLoading) {
            return t('builder.validation.templateAvailabilityLoading');
          }
          const upstreamConditionFields = findUpstreamConditionFields(
            nodes,
            edges,
            n.id
          );
          const mismatch = overrideTemplateIds.some(
            (overrideTemplateId) =>
              !isTemplateAvailableForFields(
                notificationAvailabilityRows,
                templateFilterTargetObject,
                upstreamConditionFields,
                overrideTemplateId
              )
          );
          if (mismatch) {
            return t('builder.validation.alertTemplateMismatch', { label });
          }
        }
        const explicitUsers = Array.isArray(p.assigneeUserIds)
          ? p.assigneeUserIds.filter((id) => typeof id === 'string' && id)
          : [];
        if (
          effectiveAssignee === USER_ROLE.DSP &&
          targetObject !== 'USER' &&
          targetObject !== 'VISIT' &&
          explicitUsers.length === 0
        ) {
          return t('builder.validation.alertDspScope', { label });
        }
        if (
          effectiveAssignee === USER_ROLE.CARE_COORDINATOR &&
          explicitUsers.length === 0
        ) {
          return t('builder.validation.alertCareCoordinatorUsers', { label });
        }
      }

      if (n.type === 'create-action-item') {
        const upstreamGroup = findUpstreamAssignGroup(nodes, edges, n.id);
        const effectiveAssignee =
          String(p.assignee ?? '') ||
          (upstreamGroup ? ASSIGNED_GROUP_ASSIGNEE : '');
        if (!effectiveAssignee) {
          return t('builder.validation.taskNeedsAssignee', { label });
        }
        if (effectiveAssignee === ASSIGNED_GROUP_ASSIGNEE && !upstreamGroup) {
          return t('builder.validation.taskAssignedGroupUpstream', { label });
        }
        if (
          (effectiveAssignee === ASSIGNED_GROUP_ASSIGNEE ||
            isDirectGroupAssignee(effectiveAssignee)) &&
          Array.isArray(p.assigneeUserIds) &&
          p.assigneeUserIds.length > 0
        ) {
          return t('builder.validation.taskNoUsersWithGroup', { label });
        }
        if (
          effectiveAssignee === DIRECT_GROUP_ASSIGNEE &&
          !String(p.assigneeGroupId ?? '').trim()
        ) {
          return t('builder.validation.taskNeedsGroup', { label });
        }
        const title = String(p.title ?? '').trim();
        if (!title) {
          return t('builder.validation.taskNeedsTitle', { label });
        }
        const priority = String(p.priority ?? 'medium').toLowerCase();
        if (!['low', 'medium', 'high', 'urgent'].includes(priority)) {
          return t('builder.validation.taskInvalidPriority', { label });
        }
      }

      if (n.type === 'assign-forms') {
        if (triggerType !== 'CREATION' || targetObject !== 'PATIENT') {
          return t('builder.validation.assignFormsClientOnly', { label });
        }
        const templateId =
          typeof p.templateId === 'string'
            ? p.templateId.trim()
            : Array.isArray(p.templateIds)
              ? String(p.templateIds[0] ?? '').trim()
              : '';
        if (!templateId) {
          return t('builder.validation.assignFormsNeedsForm', { label });
        }

        const assignToDsps = getAssignToAssociatedDsps(p);
        const templateType = String(p.templateType ?? 'GENERIC_FORM');
        if (templateType !== 'GENERIC_FORM') {
          return t('builder.validation.assignFormsGenericOnly', { label });
        }
        if (assignToDsps) {
          continue;
        }

        const assigneeRoles = normalizeAssignFormsAssigneeRoles(
          p.assigneeRoles
        );
        if (assigneeRoles.length === 0) {
          return t('builder.validation.assignFormsNeedsUserType', { label });
        }

        const assigneeSelections = normalizeAssignFormsAssigneeSelections(
          p.assigneeSelections
        );
        for (const role of assigneeRoles) {
          const selections = assigneeSelections[role] ?? [];
          if (selections.length === 0) {
            return t('builder.validation.assignFormsNeedsSelections', {
              label,
              role
            });
          }
        }
      }

      if (n.type === 'assign-group') {
        if (!p.groupId) {
          return t('builder.validation.assignGroupNeedsGroup', { label });
        }
      }

      if (n.type === 'update-record') {
        if (triggerType === 'DELETION') {
          return deletionUpdateRecordError;
        }
        if (updateFieldOptions.length === 0) {
          return t('builder.validation.updateRecordNoFields', { label });
        }
        const field = String(p.field ?? '');
        if (!p.field) {
          return t('builder.validation.updateRecordNeedsField', { label });
        }
        if (!UPDATABLE_FIELDS[targetObject]?.some((f) => f.value === field)) {
          return t('builder.validation.updateRecordInvalidField', {
            label,
            target: workflowTargetLabel(targetObject)
          });
        }
        if (isAssignmentField(targetObject, field)) {
          if (p.value === undefined || p.value === '') {
            return t('builder.validation.updateRecordNeedsRecord', { label });
          }
          if (!String(p.valueLabel ?? '').trim()) {
            return t('builder.validation.updateRecordNeedsFromList', { label });
          }
          continue;
        }
        if (p.value === undefined || p.value === '') {
          return t('builder.validation.updateRecordNeedsValue', { label });
        }
      }

      if (n.type === 'schedule') {
        const timing = (p.timing as string) || 'delay';
        if (!SCHEDULE_TIMINGS.has(timing)) {
          return t('builder.validation.scheduleInvalidTiming', { label });
        }
        if (timing === 'delay') {
          if (!p.delayDuration) {
            return t('builder.validation.scheduleNeedsDelay', { label });
          }
          if (
            parseScheduleDelayDuration(String(p.delayDuration)) <
            SCHEDULE_ACTIVATION_LEAD_MS
          ) {
            return t('builder.validation.scheduleMinDelay', {
              label,
              minutes: SCHEDULE_ACTIVATION_LEAD_MINUTES
            });
          }
        }
        if (timing === 'specific_time') {
          const executeAt = String(p.executeAt ?? '').trim();
          const runAt = new Date(executeAt);
          if (!executeAt || Number.isNaN(runAt.getTime())) {
            return t('builder.validation.scheduleNeedsTime', { label });
          }
          if (!hasScheduleActivationLeadTime(executeAt)) {
            return t('builder.validation.scheduleMinLeadTime', {
              label,
              minutes: SCHEDULE_ACTIVATION_LEAD_MINUTES
            });
          }
        }
        if (p.repeatUntilResolved) {
          if (Number(p.repeatIntervalMinutes) < 1) {
            return t('builder.validation.scheduleMinInterval', { label });
          }
          if (p.maxAttempts && Number(p.maxAttempts) < 1) {
            return t('builder.validation.scheduleMinAttempts', { label });
          }
        }
        const stopError = validateReminderStopConfig(p);
        if (stopError) {
          return t(`builder.validation.reminderStop.${stopError}`, { label });
        }
        if (
          String(p.stopCondition ?? '') === 'UNTIL_FIELD_FILLED' &&
          !reminderStopFieldOptions.some(
            (option) => option.value === String(p.stopField ?? '')
          )
        ) {
          return t('builder.validation.reminderStop.fieldNotAllowed', {
            label
          });
        }
        const scheduleOverrideError = validateTagOverrides(
          p.tagOverrides,
          'interval'
        );
        if (scheduleOverrideError) {
          return t(`builder.validation.tagOverride.${scheduleOverrideError}`, {
            label
          });
        }
      }
    }
    return null;
  };

  /** Persist workflow; returns id or null. */
  const saveWorkflow = async (
    options: { skipValidation?: boolean; customNodes?: Node[] } = {}
  ): Promise<string | null> => {
    if (!options.skipValidation) {
      const err = validate();
      if (err) {
        setWorkflowValidationAttempted(true);
        showWorkflowError(err);
        return null;
      }
      setWorkflowValidationAttempted(false);
    }

    try {
      const activeNodes = options.customNodes ?? nodes;
      const nodesForSave = activeNodes.map((node) => {
        if (
          node.type !== 'create-notification' &&
          node.type !== 'create-action-item'
        ) {
          return node;
        }
        const properties =
          (node.data?.properties as Record<string, unknown> | undefined) ?? {};
        if (properties.assignee) return node;

        const upstreamGroup = findUpstreamAssignGroup(
          activeNodes,
          edges,
          node.id
        );
        if (!upstreamGroup) return node;

        return {
          ...node,
          data: {
            ...node.data,
            properties: {
              ...properties,
              assignee: ASSIGNED_GROUP_ASSIGNEE,
              assigneeUserIds: []
            }
          }
        };
      });
      const { steps, connections } = flowToSavePayload(nodesForSave, edges);
      const normalizedSteps = steps.map((step) => {
        const properties = { ...step.properties };
        const field = String(properties.field ?? '');
        if (
          step.type === 'UPDATE_RECORD' &&
          isAssignmentField(targetObject, field)
        ) {
          return {
            ...step,
            properties: {
              ...properties,
              assignmentAction: 'ASSIGN'
            }
          };
        }
        delete properties.assignmentAction;
        return { ...step, properties };
      });
      const payload = {
        name: name.trim(),
        description,
        targetObject,
        triggerType,
        steps: normalizedSteps,
        connections
      };
      if (isNew) {
        const res = (await createWf(payload)) as { data?: { id?: string } };
        const id = res?.data?.id;
        if (!id) {
          showWorkflowError(t('builder.errors.createdNoId'));
          onClose();
          return null;
        }
        dirty.current = false;
        onSaved(id);
        return id;
      }
      await updateWf({ id: workflowId, data: payload });
      dirty.current = false;
      onSaved(workflowId);
      return workflowId;
    } catch (error) {
      const msg = workflowErrorMessage(error, t('builder.errors.saveFailed'));
      if (/Send Message step/i.test(msg)) {
        setWorkflowValidationAttempted(true);
      }
      showWorkflowError(msg);
      return null;
    }
  };

  const checkOutsideRecipientsAndProceed = (
    onConfirmAction: (customNodes?: Node[]) => Promise<unknown> | unknown
  ) => {
    const list: Array<{
      id: string;
      name: string;
      email: string;
      nodeId: string;
    }> = [];

    nodes.forEach((node) => {
      if (node.type !== 'create-notification') return;
      const p = (node.data?.properties as Record<string, unknown>) ?? {};
      if (!p.templateId) return;

      const template = notificationTemplates.find(
        (t) => String(t.id) === String(p.templateId)
      );
      if (!template) return;

      const channels =
        template.channels || (template.channel ? [template.channel] : []);
      const isEmail = channels.some((c) => String(c).toLowerCase() === 'email');
      if (!isEmail) return;

      const userIds = Array.isArray(p.assigneeUserIds) ? p.assigneeUserIds : [];
      const usersToInspect: Array<{
        id: string;
        firstName?: string;
        lastName?: string;
        email?: string;
      }> = [];

      if (userIds.length > 0) {
        userIds.forEach((uid) => {
          const user = allUsersMap.get(uid);
          if (user) {
            usersToInspect.push(user);
          }
        });
      } else {
        // Leave empty to notify everyone in this role
        const role = String(p.assignee || '');
        if (role) {
          // Find all active users of this role in the queries
          const dspPayload = assigneeUserListQueries[0].data;
          const adminPayload = assigneeUserListQueries[1].data;
          const superPayload = assigneeUserListQueries[2].data;
          const careCoordinatorPayload = assigneeUserListQueries[3].data;

          let normalized: Array<{
            id?: string;
            firstName?: string;
            lastName?: string;
            email?: string;
          }> = [];
          if (role === USER_ROLE.DSP) {
            normalized = normalizeUserOptionsResponse(dspPayload);
          } else if (role === USER_ROLE.CARE_COORDINATOR) {
            normalized = normalizeUserOptionsResponse(careCoordinatorPayload);
          } else if (role === USER_ROLE.ADMIN) {
            normalized = [
              ...normalizeUserOptionsResponse(adminPayload),
              ...normalizeUserOptionsResponse(superPayload)
            ];
          }

          normalized.forEach((u) => {
            if (u.id) {
              usersToInspect.push({
                id: u.id,
                firstName: u.firstName,
                lastName: u.lastName,
                email: u.email
              });
            }
          });
        }
      }

      usersToInspect.forEach((user) => {
        const email = user.email || '';
        if (email && !email.toLowerCase().endsWith('@rgoregon.com')) {
          const name =
            [user.firstName, user.lastName].filter(Boolean).join(' ') || email;
          list.push({
            id: user.id,
            name,
            email,
            nodeId: node.id
          });
        }
      });
    });

    if (list.length > 0) {
      setOutsideRecipients(list);
      const defaultState: Record<string, boolean> = {};
      list.forEach((r) => {
        defaultState[`${r.nodeId}-${r.id}`] = true;
      });
      setCheckedRecipientsState(defaultState);
      setPendingSaveAction(() => onConfirmAction);
      setIsOutsideModalOpen(true);
    } else {
      void onConfirmAction();
    }
  };

  const handleSave = async (customNodes?: Node[]) => {
    const savedId = await saveWorkflow({ customNodes });
    if (savedId) toast.success(t('builder.toast.saved'));
  };

  /** Figma: primary CTA — save first when new/dirty, then set ACTIVE (or deactivate). */
  const handleActivateFlow = async (customNodes?: Node[]) => {
    if (status === 'ACTIVE') {
      if (isNew) return;
      try {
        await updateStatus({
          id: workflowId,
          data: { status: 'INACTIVE' }
        });
        setStatus('INACTIVE');
        toast.success(t('builder.toast.deactivated'));
        onSaved(workflowId);
      } catch (error) {
        showWorkflowError(
          workflowErrorMessage(error, t('builder.errors.deactivateFailed'))
        );
      }
      return;
    }

    const err = validate();
    if (err) {
      setWorkflowValidationAttempted(true);
      showWorkflowError(err);
      return;
    }
    setWorkflowValidationAttempted(false);

    let targetId: string | null = null;
    if (isNew || dirty.current || customNodes) {
      targetId = await saveWorkflow({ skipValidation: true, customNodes });
      if (!targetId) return;
    } else {
      targetId = workflowId;
    }

    try {
      await updateStatus({
        id: targetId,
        data: { status: 'ACTIVE' }
      });
      setStatus('ACTIVE');
      toast.success(t('builder.toast.activated'));
      onSaved(targetId);
    } catch (error) {
      showWorkflowError(
        workflowErrorMessage(error, t('builder.errors.activateFailed'))
      );
    }
  };

  const handleCancel = () => {
    if (dirty.current) {
      setDiscardModalOpen(true);
      return;
    }
    onClose();
  };

  const handleConfirmDiscard = () => {
    setDiscardModalOpen(false);
    dirty.current = false;
    onClose();
  };

  /** Save content (and keep DRAFT status) then close — only for new/DRAFT workflows. */
  const [draftSaving, setDraftSaving] = useState(false);
  const handleSaveAsDraftAndClose = async (customNodes?: Node[]) => {
    setDraftSaving(true);
    try {
      const savedId = await saveWorkflow({ customNodes });
      if (!savedId) return;
      dirty.current = false;
      setDiscardModalOpen(false);
      invalidateWorkflowList();
      onClose();
    } finally {
      setDraftSaving(false);
    }
  };

  /** Save content (keep current ACTIVE/INACTIVE status) then close. */
  const [contentSaving, setContentSaving] = useState(false);
  const handleSaveAndClose = async (customNodes?: Node[]) => {
    setContentSaving(true);
    try {
      const savedId = await saveWorkflow({ customNodes });
      if (!savedId) return;
      dirty.current = false;
      setDiscardModalOpen(false);
      invalidateWorkflowList();
      onClose();
    } finally {
      setContentSaving(false);
    }
  };

  /* true when status is DRAFT or the workflow is brand-new */
  const isDraftOrNew = isNew || status === 'DRAFT';

  const saving = creating || updating;
  const busy = saving || isLoading;

  /* step + connection counters (includes trigger) */
  const stepCount = nodes.length;
  const connCount = edges.length;

  /* ─── render ────────────────────────────────────────────────────────────── */
  return (
    <div className="flex min-w-0 flex-col gap-3 min-h-[min(70vh,560px)] xl:h-[calc(100dvh-7rem)] xl:min-h-[560px]">
      {/* ── TOP BAR ─────────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-2 bg-card px-3 sm:px-5 py-3 rounded-20px shadow-sm lg:flex-row lg:items-center lg:gap-3">
        <div className="flex min-w-0 w-full items-center gap-2 overflow-hidden sm:gap-3">
          <Button
            variant="none"
            onClick={handleCancel}
            className="inline-flex items-center justify-center p-1.5! rounded-lg! hover:bg-muted transition-colors text-muted-foreground shrink-0"
          >
            <Icon name="backarrow" className="h-4 w-4 shrink-0" />
          </Button>

          <div className="hidden sm:block w-px h-5 bg-Graymedium shrink-0" />

          <Icon
            name="workflow"
            className="w-5 h-5 text-primarylight shrink-0 hidden xs:block"
          />

          <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
            {editingName ? (
              <input
                autoFocus
                className="border-b border-primarylight text-sm sm:text-base font-semibold text-foreground bg-transparent outline-none min-w-0 w-full max-w-full"
                value={name}
                onChange={(e) => {
                  dirty.current = true;
                  setName(e.target.value);
                }}
                onBlur={() => setEditingName(false)}
                onKeyDown={(e) => e.key === 'Enter' && setEditingName(false)}
              />
            ) : (
              <Button
                variant="none"
                parentClassName="min-w-0 flex-1 overflow-hidden"
                className="text-sm! sm:text-base! font-semibold text-foreground hover:text-primarylight transition-colors flex items-center gap-1.5! group min-w-0 max-w-full"
                onClick={() => setEditingName(true)}
              >
                <span className="truncate">{name}</span>
                <Icon
                  name="edit"
                  className="w-3.5 h-3.5 shrink-0 opacity-60 sm:opacity-0 sm:group-hover:opacity-60 transition-opacity"
                />
              </Button>
            )}

            <span
              className={clsx(
                'text-11px font-semibold px-2 py-0.5 rounded-full border shrink-0',
                STATUS_BADGE[status] ?? STATUS_BADGE['DRAFT']
              )}
            >
              {t(`status.${status}`, { defaultValue: status })}
            </span>
          </div>

          <span className="hidden xl:inline text-xs text-muted-foreground shrink-0">
            {t('builder.stepCount', { count: stepCount })} &middot;{' '}
            {t('builder.connectionCount', { count: connCount })}
          </span>
        </div>

        <div className="flex w-full flex-wrap items-center justify-end gap-2 border-t border-border/60 pt-2 sm:gap-3 lg:w-auto lg:shrink-0 lg:border-0 lg:pt-0 lg:ml-auto">
          <Button
            variant="none"
            onClick={handleCancel}
            className="inline-flex items-center gap-1.5! px-2! py-2! text-sm! font-medium leading-none text-foreground hover:bg-muted rounded-md! transition-colors shrink-0"
          >
            <Icon name="close" className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden lg:inline">{t('builder.cancel')}</span>
          </Button>
          <Button
            variant="none"
            onClick={() =>
              checkOutsideRecipientsAndProceed((freshNodes) =>
                handleSave(freshNodes)
              )
            }
            isDisabled={busy}
            className="rounded-md! gap-1.5! px-3! py-2! text-sm! font-medium! leading-none shadow-none border border-primary bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            <Icon name="doc" className="h-3.5 w-3.5 shrink-0" />
            {saving ? t('builder.saving') : t('builder.save')}
          </Button>
          {!isNew &&
            perm.canView &&
            (status === 'ACTIVE' || status === 'INACTIVE') && (
              <Button
                variant="none"
                tooltip={t('builder.executionHistory')}
                aria-label={t('builder.executionHistory')}
                onClick={() => setLogsModalOpen(true)}
                isDisabled={busy}
                className="inline-flex cursor-pointer items-center justify-center p-2! rounded-md! border border-border text-foreground bg-card hover:bg-muted/50 transition-colors disabled:cursor-not-allowed"
              >
                <Icon name="timer" className="h-3.5 w-3.5 shrink-0" />
              </Button>
            )}
          <Button
            variant={status === 'ACTIVE' ? 'danger' : 'filled'}
            onClick={() =>
              checkOutsideRecipientsAndProceed((freshNodes) =>
                handleActivateFlow(freshNodes)
              )
            }
            isDisabled={isLoading || activating || busy}
            className={clsx(
              'rounded-md! gap-1.5! px-3! py-2! text-sm! font-medium! leading-none shadow-none',
              status !== 'ACTIVE' &&
                'bg-primary! border-primary! text-primary-foreground! hover:bg-primary/90!'
            )}
          >
            <Icon name="power" className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">
              {activating
                ? t('builder.updating')
                : status === 'ACTIVE'
                  ? t('builder.deactivate')
                  : t('builder.activateFlow')}
            </span>
          </Button>
        </div>
      </div>

      {/* ── LOADING OVERLAY ─────────────────────────────────────────────── */}
      {!isNew && isLoading && (
        <div className="flex-1 flex items-center justify-center bg-card rounded-20px shadow-sm">
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-3 border-primarylight border-t-transparent rounded-full animate-spin" />
            <span className="text-sm text-muted-foreground">
              {t('builder.loading')}
            </span>
          </div>
        </div>
      )}

      {/* ── BODY ────────────────────────────────────────────────────────── */}
      {(isNew || !isLoading) && (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-y-auto xl:flex-row xl:overflow-hidden">
          {/* Flow elements — mobile: horizontal scroll row; desktop: left sidebar */}
          <div
            className={clsx(
              'order-1 shrink-0 bg-card rounded-20px shadow-sm p-3 sm:p-4 flex flex-col gap-2 min-w-0 max-w-full',
              isNarrowLayout ? '' : 'w-56 overflow-y-auto'
            )}
          >
            <div className="text-11px font-bold text-muted-foreground uppercase tracking-wider mb-1 shrink-0">
              {t('builder.flowElements')}
            </div>
            <div
              className={clsx(
                'gap-2',
                isNarrowLayout
                  ? 'flex w-full min-w-0 max-w-full overflow-x-auto overflow-y-hidden overscroll-x-contain touch-pan-x pb-2 snap-x snap-mandatory [scrollbar-width:thin]'
                  : 'flex flex-col min-h-0 flex-1'
              )}
            >
              {STEP_PALETTE.map((p) => {
                const cfg = NODE_CONFIG[p.type];
                const updateRecordDisabled =
                  p.type === 'update-record' &&
                  (triggerType === 'DELETION' ||
                    updateFieldOptions.length === 0);
                const assignFormsDisabled =
                  p.type === 'assign-forms' && !assignFormsEnabledForWorkflow;
                const elementDisabled =
                  updateRecordDisabled || assignFormsDisabled;
                return (
                  <Button
                    key={p.type}
                    variant="none"
                    isDisabled={elementDisabled}
                    tooltip={
                      updateRecordDisabled
                        ? triggerType === 'DELETION'
                          ? t('builder.palette.unavailableDeletion')
                          : t('builder.palette.noUpdatableFields')
                        : assignFormsDisabled
                          ? t('builder.palette.assignFormsClientOnly')
                          : undefined
                    }
                    onPointerDown={(e) => {
                      if (elementDisabled) return;
                      onPalettePointerDown(p.type, e);
                    }}
                    onClick={() => {
                      if (elementDisabled) return;
                      if (consumeClickIfDragged()) return;
                      addNode(p.type);
                    }}
                    parentClassName={clsx(
                      isNarrowLayout
                        ? 'w-[min(200px,78vw)] shrink-0 snap-start flex-none'
                        : 'w-full'
                    )}
                    className={clsx(
                      'flex items-start! gap-3! p-3! rounded-xl! border-2 transition-all text-left justify-start! hover:shadow-md h-full',
                      p.type === 'condition' &&
                        'bg-blue-100 text-blue-700 dark:text-blue-400 border-blue-300 hover:bg-blue-200',
                      p.type === 'update-record' &&
                        'bg-green-100 text-green-700 dark:text-green-400 border-green-300 hover:bg-green-200',
                      p.type === 'create-notification' &&
                        'bg-red-100 text-red-700 dark:text-red-400 border-red-300 hover:bg-red-200',
                      p.type === 'create-action-item' &&
                        'bg-cyan-100 text-cyan-700 dark:text-cyan-400 border-cyan-300 hover:bg-cyan-200',
                      p.type === 'assign-forms' &&
                        'bg-indigo-100 text-indigo-700 dark:text-indigo-400 border-indigo-300 hover:bg-indigo-200',
                      p.type === 'send-message' &&
                        'bg-teal-100 text-teal-700 dark:text-teal-400 border-teal-300 hover:bg-teal-200',
                      p.type === 'assign-group' &&
                        'bg-orange-100 text-orange-700 border-orange-300 hover:bg-orange-200',
                      p.type === 'schedule' &&
                        'bg-pink-100 text-pink-700 border-pink-300 hover:bg-pink-200',
                      elementDisabled &&
                        'opacity-50 cursor-not-allowed hover:shadow-none'
                    )}
                  >
                    <div className="mt-0.5 shrink-0">{cfg?.icon}</div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium mb-0.5">
                        {getNodeSubtitle(p.type, t)}
                      </div>
                      <div className="text-xs opacity-80 leading-tight">
                        {t(`builder.palette.${p.descriptionKey}`)}
                      </div>
                      {updateRecordDisabled && (
                        <div className="mt-1 text-11px leading-tight">
                          {t('builder.palette.unavailableDeletion')}
                        </div>
                      )}
                    </div>
                  </Button>
                );
              })}
            </div>
          </div>

          {/* Properties — mobile: below elements; desktop: right column */}
          <div
            className={clsx(
              'order-2 shrink-0 bg-card rounded-20px shadow-sm flex flex-col overflow-hidden min-w-0 w-full',
              isNarrowLayout
                ? 'max-h-[min(42vh,380px)]'
                : 'xl:order-3 xl:w-72 xl:max-h-none'
            )}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-border shrink-0">
              <span className="text-base font-bold text-foreground">
                {t('builder.properties')}
              </span>
              {selectedId && (
                <Button
                  variant="none"
                  onClick={() => setSelectedId(null)}
                  className="p-1! rounded-md! text-muted-foreground/60 hover:text-muted-foreground hover:bg-muted transition-colors"
                  tooltip={t('builder.closePanel')}
                  aria-label={t('builder.closeProperties')}
                >
                  <Icon name="close" className="w-4 h-4" />
                </Button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4 min-h-0">
              {!selectedNode && (
                <div className="flex flex-col items-center justify-center h-full gap-3 py-8">
                  <Icon name="workflow" className="w-10 h-10 text-border" />
                  <p className="text-sm text-muted-foreground text-center leading-snug">
                    {t('builder.selectStepHint')}
                  </p>
                </div>
              )}

              {selectedNode && (
                <div className="flex flex-col gap-4">
                  <FieldLabel
                    label={t('builder.fields.stepName')}
                    labelClassName="!text-sm !font-semibold !text-foreground"
                  >
                    <input
                      className={inputCls}
                      value={(selectedNode.data?.label as string) ?? ''}
                      onChange={(e) => patch({ label: e.target.value })}
                      placeholder={t('builder.placeholders.enterStepName')}
                    />
                  </FieldLabel>

                  <FieldLabel
                    label={t('builder.fields.elementType')}
                    labelClassName="!text-sm !font-semibold !text-foreground"
                  >
                    {(() => {
                      const cfg =
                        NODE_CONFIG[selectedNode.type ?? ''] ??
                        NODE_CONFIG.condition;
                      return (
                        <span
                          className={clsx(
                            'inline-flex items-center gap-1.5 text-sm font-semibold px-2.5 py-1.5 rounded-md border',
                            selectedNode.type === 'trigger' &&
                              'bg-purple-100 text-purple-700 border-purple-200 dark:bg-purple-900/40 dark:text-purple-400 dark:border-purple-800',
                            selectedNode.type === 'condition' &&
                              'bg-blue-100 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-700 dark:bg-blue-900/40 dark:border-blue-800',
                            selectedNode.type === 'update-record' &&
                              'bg-green-100 text-green-700 dark:text-green-400 border-green-200 dark:border-green-700 dark:bg-green-900/40  dark:border-green-800',
                            selectedNode.type === 'create-notification' &&
                              'bg-red-100 text-red-700 dark:text-red-400 border-red-200 dark:border-red-700 dark:bg-red-900/40  dark:border-red-800',
                            selectedNode.type === 'create-action-item' &&
                              'bg-cyan-100 text-cyan-700 dark:text-cyan-400 border-cyan-200 dark:border-cyan-700 dark:bg-cyan-900/40 dark:border-cyan-800',
                            selectedNode.type === 'send-message' &&
                              'bg-teal-100 text-teal-700 dark:text-teal-400 border-teal-200 dark:border-teal-700 dark:bg-teal-900/40 dark:border-teal-800',
                            selectedNode.type === 'assign-group' &&
                              'bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-900/40 dark:text-orange-400 dark:border-orange-800',
                            selectedNode.type === 'schedule' &&
                              'bg-pink-100 text-pink-700 border-pink-200 dark:bg-pink-900/40 dark:text-pink-400 dark:border-pink-800'
                          )}
                        >
                          {cfg?.icon}
                          {getNodeSubtitle(selectedNode.type ?? '', t)}
                        </span>
                      );
                    })()}
                  </FieldLabel>

                  <div className="border-t border-border" />

                  {/* ── TRIGGER fields ──────────────────────────────────── */}
                  {selectedNode.type === 'trigger' && (
                    <>
                      <FieldLabel
                        label={t('builder.fields.targetObject')}
                        labelClassName="!text-sm !font-semibold !text-foreground"
                      >
                        <Select<
                          FieldValues,
                          OptionTypeGlobal,
                          false,
                          GroupBase<OptionTypeGlobal>
                        >
                          options={translatedTargetOptions}
                          value={
                            translatedTargetOptions.find(
                              (o) => o.value === targetObject
                            ) ?? null
                          }
                          onChange={(val) => {
                            const v = val as OptionTypeGlobal | null;
                            if (!v?.value) return;
                            dirty.current = true;
                            const nextTargetObject = v.value;
                            const nextDescription = stripMergeTags(description);
                            setDescription(nextDescription);
                            setNodes((nds) => {
                              return nds.map((node) =>
                                sanitizeWorkflowNodeForContext(
                                  node,
                                  nextTargetObject,
                                  triggerType,
                                  true
                                )
                              );
                            });
                            hydratingWorkflowContext.current = null;
                            setTargetObject(v.value);
                          }}
                          placeholder={t('builder.placeholders.selectObject')}
                          isSearchable={false}
                          className="rounded-lg! border-border!"
                          parentClassName="!gap-0 w-full"
                        />
                      </FieldLabel>
                      <FieldLabel
                        label={t('builder.fields.triggerType')}
                        labelClassName="!text-sm !font-semibold !text-foreground"
                      >
                        <Select<
                          FieldValues,
                          OptionTypeGlobal,
                          false,
                          GroupBase<OptionTypeGlobal>
                        >
                          options={triggerOptions}
                          value={
                            triggerOptions.find(
                              (o) => o.value === triggerType
                            ) ?? null
                          }
                          onChange={(val) => {
                            const v = val as OptionTypeGlobal | null;
                            if (!v?.value) return;
                            dirty.current = true;
                            setTriggerType(v.value);
                          }}
                          placeholder={t('builder.placeholders.selectTrigger')}
                          isSearchable={false}
                          className="rounded-lg! border-border!"
                          parentClassName="!gap-0 w-full"
                        />
                      </FieldLabel>
                      <FieldLabel
                        label={t('builder.fields.description')}
                        labelClassName="!text-sm !font-semibold !text-foreground"
                      >
                        <textarea
                          className={clsx(
                            inputCls,
                            'min-h-[80px] resize-y placeholder:text-muted-foreground placeholder:italic'
                          )}
                          rows={3}
                          value={description}
                          onChange={(e) => {
                            dirty.current = true;
                            setDescription(e.target.value);
                          }}
                          placeholder={t('builder.placeholders.addNotes')}
                        />
                      </FieldLabel>
                    </>
                  )}

                  {/* ── CONDITION fields ────────────────────────────────── */}
                  {selectedNode.type === 'condition' && (
                    <>
                      {(() => {
                        const fieldOptions = Object.entries(
                          conditionFields
                        ).map(([key]) => ({
                          value: key,
                          label: workflowFieldLabel(key, targetObject)
                        }));
                        return (
                          <FieldLabel label={t('builder.fields.field')}>
                            <Select<
                              FieldValues,
                              OptionTypeGlobal,
                              false,
                              GroupBase<OptionTypeGlobal>
                            >
                              options={fieldOptions}
                              value={
                                fieldOptions.find(
                                  (o) => o.value === propStr('field')
                                ) ?? null
                              }
                              onChange={(val) => {
                                const option = val as OptionTypeGlobal | null;
                                patch({
                                  properties: {
                                    field: option?.value ?? '',
                                    operator: '',
                                    value: '',
                                    valueLabel: ''
                                  }
                                });
                              }}
                              placeholder={t(
                                'builder.placeholders.selectField'
                              )}
                              isSearchable={false}
                              className="rounded-lg! border-border!"
                              parentClassName="!gap-0 w-full"
                            />
                          </FieldLabel>
                        );
                      })()}

                      {propStr('field') &&
                        (() => {
                          const operatorOptions = availableOperators.map(
                            (op) => ({
                              value: op,
                              label: t(`builder.operators.${op}`, {
                                defaultValue: OPERATOR_LABELS[op] ?? op
                              })
                            })
                          );
                          return (
                            <FieldLabel label={t('builder.fields.operator')}>
                              <Select<
                                FieldValues,
                                OptionTypeGlobal,
                                false,
                                GroupBase<OptionTypeGlobal>
                              >
                                options={operatorOptions}
                                value={
                                  operatorOptions.find(
                                    (o) => o.value === propStr('operator')
                                  ) ?? null
                                }
                                onChange={(val) => {
                                  const option = val as OptionTypeGlobal | null;
                                  const operator = option?.value ?? '';
                                  patch({
                                    properties: {
                                      operator,
                                      ...(!operator ||
                                      ['is_empty', 'is_not_empty'].includes(
                                        operator
                                      )
                                        ? { value: '', valueLabel: '' }
                                        : {})
                                    }
                                  });
                                }}
                                placeholder={t(
                                  'builder.placeholders.selectOperator'
                                )}
                                isSearchable={false}
                                className="rounded-lg! border-border!"
                                parentClassName="!gap-0 w-full"
                              />
                            </FieldLabel>
                          );
                        })()}

                      {propStr('field') &&
                        propStr('operator') &&
                        !['is_empty', 'is_not_empty'].includes(
                          propStr('operator')
                        ) && (
                          <FieldLabel label={t('builder.fields.value')}>
                            {currentFieldDef ? (
                              <ConditionValueInput
                                fieldDef={currentFieldDef}
                                value={propStr('value')}
                                relationOptions={
                                  currentFieldDef.relationTarget
                                    ? relationOptionsByTarget[
                                        currentFieldDef.relationTarget
                                      ]
                                    : []
                                }
                                onChange={(v, label) =>
                                  patch({
                                    properties: {
                                      value: v,
                                      valueLabel: label ?? ''
                                    }
                                  })
                                }
                              />
                            ) : (
                              <input
                                className={inputCls}
                                value={propStr('value')}
                                onChange={(e) =>
                                  patch({
                                    properties: { value: e.target.value }
                                  })
                                }
                                placeholder={t(
                                  'builder.placeholders.enterValue'
                                )}
                              />
                            )}
                            {currentFieldDef?.relationTarget &&
                              relationOptionErrorsByTarget[
                                currentFieldDef.relationTarget
                              ] && (
                                <p className="text-10px text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/40 rounded-lg px-3 py-2 border border-red-100 dark:border-red-800">
                                  We could not load this list. Please try again
                                  before saving the workflow.
                                </p>
                              )}
                          </FieldLabel>
                        )}
                    </>
                  )}

                  {/* ── UPDATE RECORD fields ────────────────────────────── */}
                  {selectedNode.type === 'update-record' && (
                    <>
                      <FieldLabel label={t('builder.fields.fieldToUpdate')}>
                        <Select<
                          FieldValues,
                          OptionTypeGlobal,
                          false,
                          GroupBase<OptionTypeGlobal>
                        >
                          options={updateFieldOptions}
                          value={
                            updateFieldOptions.find(
                              (o) => o.value === propStr('field')
                            ) ?? null
                          }
                          onChange={(val) => {
                            const option = val as OptionTypeGlobal | null;
                            patch({
                              properties: {
                                field: option?.value ?? '',
                                value: '',
                                valueLabel: ''
                              }
                            });
                          }}
                          placeholder={t('builder.placeholders.selectField')}
                          isSearchable={false}
                          className="rounded-lg! border-border!"
                          parentClassName="!gap-0 w-full"
                        />
                      </FieldLabel>
                      {isAssignmentField(targetObject, propStr('field')) ? (
                        <FieldLabel
                          label={t('builder.fields.assignRelatedRecord')}
                        >
                          <Select
                            options={updateRecordAssignmentOptions}
                            value={
                              updateRecordAssignmentOptions.find(
                                (option) => option.value === propStr('value')
                              ) ?? null
                            }
                            onChange={(val) => {
                              const option = val as OptionTypeGlobal | null;
                              patch({
                                properties: {
                                  value: option?.value ?? '',
                                  valueLabel: option?.label ?? ''
                                }
                              });
                            }}
                            placeholder={t(
                              'builder.placeholders.selectRelatedRecord'
                            )}
                            isClearable
                            parentClassName="!gap-0 w-full"
                          />
                          {updateRecordAssignmentRelationTarget &&
                            relationOptionErrorsByTarget[
                              updateRecordAssignmentRelationTarget
                            ] && (
                              <p className="text-10px text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/40 rounded-lg px-3 py-2 border border-red-100 dark:border-red-800">
                                We could not load this related record list.
                                Please try again before saving the workflow.
                              </p>
                            )}
                        </FieldLabel>
                      ) : (
                        <FieldLabel label={t('builder.fields.newValue')}>
                          {(() => {
                            const fieldKey = propStr('field');
                            const fieldDef = conditionFields[fieldKey];
                            if (fieldDef?.inputType === 'enum') {
                              const enumValues =
                                fieldKey === 'status' &&
                                (targetObject === 'USER' ||
                                  targetObject === 'CARE_COORDINATOR')
                                  ? (fieldDef.enumValues ?? []).filter(
                                      (value) => value !== 'INVITED'
                                    )
                                  : (fieldDef.enumValues ?? []);
                              const enumOptions = enumValues.map((v) => ({
                                value: v,
                                label:
                                  fieldDef.enumLabels?.[v] ??
                                  formatEnumValueLabel(v)
                              }));
                              return (
                                <Select<
                                  FieldValues,
                                  OptionTypeGlobal,
                                  false,
                                  GroupBase<OptionTypeGlobal>
                                >
                                  options={enumOptions}
                                  value={
                                    enumOptions.find(
                                      (o) => o.value === propStr('value')
                                    ) ?? null
                                  }
                                  onChange={(val) => {
                                    const option =
                                      val as OptionTypeGlobal | null;
                                    patch({
                                      properties: { value: option?.value ?? '' }
                                    });
                                  }}
                                  placeholder={t(
                                    'builder.placeholders.selectValue'
                                  )}
                                  isSearchable={false}
                                  className="rounded-lg! border-border!"
                                  parentClassName="!gap-0 w-full"
                                />
                              );
                            }
                            if (fieldDef?.inputType === 'boolean') {
                              const booleanOptions = [
                                {
                                  value: 'true',
                                  label: t('builder.boolean.yes')
                                },
                                {
                                  value: 'false',
                                  label: t('builder.boolean.no')
                                }
                              ];
                              return (
                                <Select<
                                  FieldValues,
                                  OptionTypeGlobal,
                                  false,
                                  GroupBase<OptionTypeGlobal>
                                >
                                  options={booleanOptions}
                                  value={
                                    booleanOptions.find(
                                      (o) => o.value === propStr('value')
                                    ) ?? null
                                  }
                                  onChange={(val) => {
                                    const option =
                                      val as OptionTypeGlobal | null;
                                    patch({
                                      properties: { value: option?.value ?? '' }
                                    });
                                  }}
                                  placeholder={t('builder.placeholders.select')}
                                  isSearchable={false}
                                  className="rounded-lg! border-border!"
                                  parentClassName="!gap-0 w-full"
                                />
                              );
                            }
                            return (
                              <input
                                className={inputCls}
                                value={propStr('value')}
                                onChange={(e) =>
                                  patch({
                                    properties: { value: e.target.value }
                                  })
                                }
                                placeholder={t(
                                  'builder.placeholders.enterNewValue'
                                )}
                              />
                            );
                          })()}
                        </FieldLabel>
                      )}
                    </>
                  )}

                  {/* ── CREATE ALERT fields ─────────────────────────────── */}
                  {selectedNode.type === 'create-notification' && (
                    <>
                      <FieldLabel label={t('builder.fields.priority')}>
                        <Select<
                          FieldValues,
                          OptionTypeGlobal,
                          false,
                          GroupBase<OptionTypeGlobal>
                        >
                          options={priorityOptions}
                          value={
                            priorityOptions.find(
                              (o) =>
                                o.value === (propStr('priority') || 'medium')
                            ) ?? null
                          }
                          onChange={(val) => {
                            const option = val as OptionTypeGlobal | null;
                            patch({
                              properties: {
                                priority: option?.value ?? 'medium'
                              }
                            });
                          }}
                          placeholder={t('builder.placeholders.selectPriority')}
                          isSearchable={false}
                          className="rounded-lg! border-border!"
                          parentClassName="!gap-0 w-full"
                        />
                      </FieldLabel>
                      <FieldLabel label={t('builder.fields.assignee')}>
                        <Select<
                          FieldValues,
                          OptionTypeGlobal,
                          false,
                          GroupBase<OptionTypeGlobal>
                        >
                          options={createAlertAssigneeOptions}
                          value={
                            createAlertAssigneeOptions.find(
                              (o) => o.value === propStr('assignee')
                            ) ?? null
                          }
                          onChange={(val) => {
                            const option = val as OptionTypeGlobal | null;
                            const nextAssignee = option?.value ?? '';
                            const currentAssignee = propStr('assignee');
                            if (
                              selectedNode &&
                              currentAssignee === ASSIGNED_GROUP_ASSIGNEE &&
                              nextAssignee !== ASSIGNED_GROUP_ASSIGNEE
                            ) {
                              dirty.current = true;
                              setEdges((eds) =>
                                eds.filter((edge) => {
                                  if (edge.target !== selectedNode.id) {
                                    return true;
                                  }
                                  return (
                                    nodes.find(
                                      (node) => node.id === edge.source
                                    )?.type !== 'assign-group'
                                  );
                                })
                              );
                            }
                            patch({
                              properties: {
                                assignee: nextAssignee,
                                assigneeUserIds: []
                              }
                            });
                          }}
                          placeholder={t('builder.placeholders.selectAssignee')}
                          isSearchable={false}
                          className="rounded-lg! border-border!"
                          parentClassName="!gap-0 w-full"
                        />
                      </FieldLabel>
                      {assigneePickerEnabled && (
                        <FieldLabel label={t('builder.fields.notifyUsers')}>
                          <Select
                            placeholder={
                              assigneeUserPickerLoading
                                ? t('loading')
                                : t('builder.placeholders.selectUsers')
                            }
                            isMulti
                            isClearable
                            isDisabled={assigneeUserPickerLoading}
                            options={assigneeUserOptions}
                            value={selectedAssigneeUserOptions}
                            onChange={(value) => {
                              const arr =
                                (value as OptionTypeGlobal[] | null) ?? [];
                              patch({
                                properties: {
                                  assigneeUserIds: arr.map((o) => o.value)
                                }
                              });
                            }}
                            StylesConfig={notifyUsersMultiSelectStyles}
                            parentClassName="!gap-0 w-full"
                          />
                          <p className="text-10px text-muted-foreground mt-0.5 leading-snug">
                            {t('builder.hints.notifyUsersEmpty')}
                          </p>
                        </FieldLabel>
                      )}
                      <FieldLabel
                        label={t('builder.fields.notificationTemplate')}
                      >
                        <Select
                          placeholder={t(
                            'builder.placeholders.optionalTemplate'
                          )}
                          isClearable
                          options={filteredNotificationTemplateOptions}
                          value={
                            filteredNotificationTemplateOptions.find(
                              (option) => option.value === propStr('templateId')
                            ) ?? null
                          }
                          onChange={(value) => {
                            const option = value as OptionTypeGlobal | null;
                            patch({
                              properties: {
                                templateId: option?.value ?? ''
                              }
                            });
                          }}
                          parentClassName="!gap-0 w-full"
                        />
                        <p className="text-10px text-muted-foreground mt-0.5 leading-snug">
                          {selectedAlertConditionFields.length
                            ? t('builder.hints.templateFilteredByCondition')
                            : t('builder.hints.templateFilteredByTarget', {
                                target: workflowTargetLabel(
                                  templateFilterTargetObject
                                )
                              })}
                        </p>
                      </FieldLabel>
                      <WorkflowTagOverridesEditor
                        mode="template"
                        value={
                          (
                            selectedNode.data?.properties as
                              | Record<string, unknown>
                              | undefined
                          )?.tagOverrides
                        }
                        onChange={(next) =>
                          patch({ properties: { tagOverrides: next } })
                        }
                        tagOptions={tagOverrideTagOptions}
                        templateOptions={filteredNotificationTemplateOptions}
                        inputClassName={inputCls}
                      />
                      <WorkflowVariableTextField
                        label={t('builder.fields.alertTitle')}
                        value={propStr('title')}
                        onChange={(nextValue) =>
                          patch({ properties: { title: nextValue } })
                        }
                        variables={workflowVariables}
                        placeholder={t('builder.placeholders.alertTitle')}
                        inputClassName={inputCls}
                        onFocusField={() =>
                          setActiveVariableFieldKey('alertTitle')
                        }
                        onRegisterInserter={(inserter) =>
                          registerFieldInserter('alertTitle', inserter)
                        }
                      />
                      <WorkflowVariableTextField
                        label={t('builder.fields.alertMessage')}
                        value={propStr('message')}
                        onChange={(nextValue) =>
                          patch({ properties: { message: nextValue } })
                        }
                        variables={workflowVariables}
                        placeholder={t('builder.placeholders.alertMessage')}
                        multiline
                        rows={3}
                        inputClassName={inputCls}
                        onFocusField={() =>
                          setActiveVariableFieldKey('alertMessage')
                        }
                        onRegisterInserter={(inserter) =>
                          registerFieldInserter('alertMessage', inserter)
                        }
                      />
                    </>
                  )}

                  {/* ── CREATE ACTION ITEM fields ─────────────────────────────── */}
                  {selectedNode.type === 'create-action-item' && (
                    <>
                      <FieldLabel label={t('builder.fields.priority')}>
                        <Select<
                          FieldValues,
                          OptionTypeGlobal,
                          false,
                          GroupBase<OptionTypeGlobal>
                        >
                          options={priorityOptions}
                          value={
                            priorityOptions.find(
                              (o) =>
                                o.value === (propStr('priority') || 'medium')
                            ) ?? null
                          }
                          onChange={(val) => {
                            const option = val as OptionTypeGlobal | null;
                            patch({
                              properties: {
                                priority: option?.value ?? 'medium'
                              }
                            });
                          }}
                          placeholder={t('builder.placeholders.selectPriority')}
                          isSearchable={false}
                          className="rounded-lg! border-border!"
                          parentClassName="!gap-0 w-full"
                        />
                      </FieldLabel>
                      <FieldLabel label={t('builder.fields.taskAction')}>
                        <Select<
                          FieldValues,
                          OptionTypeGlobal,
                          false,
                          GroupBase<OptionTypeGlobal>
                        >
                          options={taskActionOptions}
                          value={
                            taskActionOptions.find(
                              (o) => o.value === (propStr('taskAction') || '')
                            ) ?? taskActionOptions[0]
                          }
                          onChange={(val) => {
                            const option = val as OptionTypeGlobal | null;
                            patch({
                              properties: {
                                taskAction: option?.value ?? '',
                                escalationType:
                                  option?.value === 'APPROVE_REJECT_SHIFT'
                                    ? 'INCOMPLETE_SHIFT_ESCALATION'
                                    : ''
                              }
                            });
                          }}
                          placeholder={t(
                            'builder.placeholders.selectTaskAction'
                          )}
                          isSearchable={false}
                          className="rounded-lg! border-border!"
                          parentClassName="!gap-0 w-full"
                        />
                      </FieldLabel>
                      <FieldLabel label={t('builder.fields.assignee')}>
                        <Select<
                          FieldValues,
                          OptionTypeGlobal,
                          false,
                          GroupBase<OptionTypeGlobal>
                        >
                          options={createTaskAssigneeOptions}
                          value={(() => {
                            const assignee = propStr('assignee');
                            if (isDirectGroupAssignee(assignee)) {
                              return (
                                createTaskAssigneeOptions.find(
                                  (o) => o.value === DIRECT_GROUP_ASSIGNEE
                                ) ?? null
                              );
                            }
                            return (
                              createTaskAssigneeOptions.find(
                                (o) => o.value === assignee
                              ) ?? null
                            );
                          })()}
                          onChange={(val) => {
                            const option = val as OptionTypeGlobal | null;
                            const nextAssignee = option?.value ?? '';
                            const currentAssignee = propStr('assignee');
                            const currentGroupId = propStr('assigneeGroupId');
                            if (
                              selectedNode &&
                              currentAssignee === ASSIGNED_GROUP_ASSIGNEE &&
                              nextAssignee !== ASSIGNED_GROUP_ASSIGNEE
                            ) {
                              dirty.current = true;
                              setEdges((eds) =>
                                eds.filter((edge) => {
                                  if (edge.target !== selectedNode.id) {
                                    return true;
                                  }
                                  return (
                                    nodes.find(
                                      (node) => node.id === edge.source
                                    )?.type !== 'assign-group'
                                  );
                                })
                              );
                            }
                            patch({
                              properties: {
                                assignee: nextAssignee,
                                assigneeGroupId:
                                  nextAssignee === DIRECT_GROUP_ASSIGNEE
                                    ? currentGroupId
                                    : '',
                                assigneeUserIds: []
                              }
                            });
                          }}
                          placeholder={t('builder.placeholders.selectAssignee')}
                          isSearchable={false}
                          className="rounded-lg! border-border!"
                          parentClassName="!gap-0 w-full"
                        />
                      </FieldLabel>
                      {propStr('assignee') === DIRECT_GROUP_ASSIGNEE && (
                        <FieldLabel label={t('builder.fields.group')}>
                          <Select<
                            FieldValues,
                            OptionTypeGlobal,
                            false,
                            GroupBase<OptionTypeGlobal>
                          >
                            options={groupOptions}
                            value={
                              groupOptions.find(
                                (o) =>
                                  o.value ===
                                  getDirectGroupAssigneeIdFromProperties(
                                    (selectedNode?.data?.properties as Record<
                                      string,
                                      unknown
                                    >) ?? {}
                                  )
                              ) ?? null
                            }
                            onChange={(val) => {
                              const option = val as OptionTypeGlobal | null;
                              patch({
                                properties: {
                                  assigneeGroupId: option?.value ?? ''
                                }
                              });
                            }}
                            placeholder={
                              groupsLoading
                                ? t('builder.placeholders.loadingGroups')
                                : t('builder.placeholders.selectGroup')
                            }
                            isDisabled={groupsLoading}
                            isSearchable
                            className="rounded-lg! border-border!"
                            parentClassName="!gap-0 w-full"
                          />
                        </FieldLabel>
                      )}
                      {assigneePickerEnabled && (
                        <FieldLabel label={t('builder.fields.assignUsers')}>
                          <Select
                            placeholder={
                              assigneeUserPickerLoading
                                ? t('loading')
                                : t('builder.placeholders.selectUsers')
                            }
                            isMulti
                            isClearable
                            isDisabled={assigneeUserPickerLoading}
                            options={assigneeUserOptions}
                            value={selectedAssigneeUserOptions}
                            onChange={(value) => {
                              const arr =
                                (value as OptionTypeGlobal[] | null) ?? [];
                              patch({
                                properties: {
                                  assigneeUserIds: arr.map((o) => o.value)
                                }
                              });
                            }}
                            StylesConfig={notifyUsersMultiSelectStyles}
                            parentClassName="!gap-0 w-full"
                          />
                          <p className="text-10px text-muted-foreground mt-0.5 leading-snug">
                            {t('builder.hints.assignUsersEmpty')}
                          </p>
                        </FieldLabel>
                      )}
                      <FieldLabel label={t('builder.fields.taskType')}>
                        <Select<
                          FieldValues,
                          OptionTypeGlobal,
                          false,
                          GroupBase<OptionTypeGlobal>
                        >
                          options={taskTypeOptions}
                          value={
                            taskTypeOptions.find(
                              (o) => o.value === propStr('taskType')
                            ) ?? null
                          }
                          onChange={(val) => {
                            const option = val as OptionTypeGlobal | null;
                            patch({
                              properties: {
                                taskType: option?.value ?? ''
                              }
                            });
                          }}
                          placeholder={t('builder.placeholders.selectTaskType')}
                          isClearable
                          isSearchable={false}
                          className="rounded-lg! border-border!"
                          parentClassName="!gap-0 w-full"
                        />
                      </FieldLabel>
                      <CheckboxField
                        id="requiresVerification"
                        label={t('builder.fields.requiresAdminVerification')}
                        parentClassName="mt-2 mb-2"
                        labelClass="text-sm! font-medium! text-foreground!"
                        isChecked={
                          (
                            selectedNode?.data?.properties as Record<
                              string,
                              unknown
                            >
                          )?.requiresVerification === true ||
                          propStr('requiresVerification') === 'true'
                        }
                        onChange={(e) => {
                          patch({
                            properties: {
                              requiresVerification: e.target.checked
                            }
                          });
                        }}
                      />
                      <CheckboxField
                        id="sendAutoNotifications"
                        label={t('builder.fields.sendLifecycleNotifications')}
                        parentClassName="mt-2 mb-2"
                        labelClass="text-sm! font-medium! text-foreground!"
                        isDefaultChecked={true}
                        isChecked={
                          propStr('sendAutoNotifications') === '' ||
                          (
                            selectedNode?.data?.properties as Record<
                              string,
                              unknown
                            >
                          )?.sendAutoNotifications === true ||
                          propStr('sendAutoNotifications') === 'true'
                        }
                        onChange={(e) => {
                          patch({
                            properties: {
                              sendAutoNotifications: e.target.checked
                            }
                          });
                        }}
                      />
                      <WorkflowVariableTextField
                        label={t('builder.fields.taskTitle')}
                        value={propStr('title')}
                        onChange={(nextValue) =>
                          patch({ properties: { title: nextValue } })
                        }
                        variables={workflowVariables}
                        placeholder={t('builder.placeholders.taskTitle')}
                        inputClassName={inputCls}
                        onFocusField={() =>
                          setActiveVariableFieldKey('taskTitle')
                        }
                        onRegisterInserter={(inserter) =>
                          registerFieldInserter('taskTitle', inserter)
                        }
                      />
                      <WorkflowVariableTextField
                        label={t('builder.fields.taskDetails')}
                        value={propStr('details')}
                        onChange={(nextValue) =>
                          patch({ properties: { details: nextValue } })
                        }
                        variables={workflowVariables}
                        placeholder={t('builder.placeholders.taskDetails')}
                        multiline
                        rows={3}
                        inputClassName={inputCls}
                        onFocusField={() =>
                          setActiveVariableFieldKey('taskDetails')
                        }
                        onRegisterInserter={(inserter) =>
                          registerFieldInserter('taskDetails', inserter)
                        }
                      />
                    </>
                  )}
                  {selectedNode.type === 'assign-forms' &&
                    (() => {
                      const assignProps =
                        (selectedNode.data?.properties as Record<
                          string,
                          unknown
                        >) ?? {};
                      const assignToDsps =
                        getAssignToAssociatedDsps(assignProps);
                      const assigneeRoles = normalizeAssignFormsAssigneeRoles(
                        assignProps.assigneeRoles
                      );
                      const assigneeSelections =
                        normalizeAssignFormsAssigneeSelections(
                          assignProps.assigneeSelections
                        );
                      return (
                        <>
                          <FieldLabel label={t('builder.fields.form')}>
                            <Select
                              isClearable
                              isSearchable
                              isDisabled={
                                !assignFormsEnabledForWorkflow ||
                                assignFormsLoading
                              }
                              options={assignFormsFormOptions}
                              value={
                                assignFormsFormOptions.find(
                                  (option) =>
                                    option.value ===
                                    String(assignProps.templateId ?? '')
                                ) ?? null
                              }
                              onChange={(value) => {
                                const option = value as OptionTypeGlobal | null;
                                patch({
                                  properties: {
                                    templateType: 'GENERIC_FORM',
                                    templateId: option?.value ?? '',
                                    templateLabel: option?.label ?? ''
                                  }
                                });
                              }}
                              placeholder={
                                !assignFormsEnabledForWorkflow
                                  ? t('builder.placeholders.clientCreationOnly')
                                  : assignFormsLoading
                                    ? t('builder.placeholders.loadingForms')
                                    : t('builder.placeholders.selectForm')
                              }
                              parentClassName="!gap-0 w-full"
                            />
                          </FieldLabel>
                          <CheckboxField
                            id="assignToAssociatedDsps"
                            label={t('builder.fields.assignToAllDsps')}
                            parentClassName="mt-1 mb-1"
                            labelClass="text-sm! font-medium! text-foreground!"
                            isChecked={assignToDsps}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              if (checked) {
                                patch({
                                  properties: {
                                    assignToAssociatedDsps: true,
                                    templateType: 'GENERIC_FORM',
                                    templateId: '',
                                    templateLabel: '',
                                    assigneeRoles: [],
                                    assigneeSelections: {}
                                  }
                                });
                              } else {
                                patch({
                                  properties: {
                                    ...userModeAssignFormsDefaults(),
                                    templateId: '',
                                    templateLabel: ''
                                  }
                                });
                              }
                            }}
                          />
                          {!assignToDsps ? (
                            <WorkflowAssignFormsRecipientSelector
                              assigneeRoles={assigneeRoles}
                              assigneeSelections={assigneeSelections}
                              onRolesChange={(nextRoles) =>
                                patch({
                                  properties: { assigneeRoles: nextRoles }
                                })
                              }
                              onSelectionsChange={(nextSelections) =>
                                patch({
                                  properties: {
                                    assigneeSelections: nextSelections
                                  }
                                })
                              }
                              multiSelectStyles={notifyUsersMultiSelectStyles}
                              isDisabled={!assignFormsEnabledForWorkflow}
                            />
                          ) : null}
                          <p className="text-10px text-muted-foreground mt-0.5 leading-snug">
                            {assignToDsps
                              ? t('builder.hints.assignFormsAllDsps')
                              : t('builder.hints.assignFormsUserTypes')}
                          </p>
                        </>
                      );
                    })()}

                  {/* ── SEND MESSAGE fields ─────────────────────────────── */}
                  {selectedNode.type === 'send-message' &&
                    (() => {
                      const sendProps =
                        (selectedNode.data?.properties as Record<
                          string,
                          unknown
                        >) ?? {};
                      const sendRoleIds = normalizeRecipientRoleIds(
                        sendProps.recipientRoleIds
                      );
                      const sendUserIds = normalizeRecipientUserIds(
                        sendProps.recipientUserIds
                      );
                      const sendMessage = propStr('message').trim();
                      const showFieldErrors = workflowValidationAttempted;
                      const messageMissing = !sendMessage;

                      return (
                        <>
                          <FieldLabel
                            label={t('builder.fields.conversationName')}
                          >
                            <input
                              className={inputCls}
                              value={propStr('conversationName')}
                              onChange={(e) =>
                                patch({
                                  properties: {
                                    conversationName: e.target.value
                                  }
                                })
                              }
                              placeholder={t(
                                'builder.placeholders.enterConversationName'
                              )}
                            />
                            <p className="text-10px text-muted-foreground mt-0.5 leading-snug">
                              {t('builder.hints.conversationNameEmpty')}
                            </p>
                          </FieldLabel>
                          <WorkflowRecipientSelector
                            recipientRoleIds={sendRoleIds}
                            recipientUserIds={sendUserIds}
                            onRolesChange={(recipientRoleIds) =>
                              patch({ properties: { recipientRoleIds } })
                            }
                            onUsersChange={(recipientUserIds) =>
                              patch({ properties: { recipientUserIds } })
                            }
                            multiSelectStyles={notifyUsersMultiSelectStyles}
                            inputCls={inputCls}
                            showFieldErrors={showFieldErrors}
                          />
                          <WorkflowVariableTextField
                            label={t('builder.fields.message')}
                            value={propStr('message')}
                            onChange={(nextValue) =>
                              patch({
                                properties: { message: nextValue }
                              })
                            }
                            variables={workflowVariables}
                            placeholder={t('builder.placeholders.enterMessage')}
                            multiline
                            rows={3}
                            isRequired
                            error={
                              showFieldErrors && messageMissing
                                ? t('builder.errors.messageRequired')
                                : undefined
                            }
                            inputClassNameWhenError="border-red-500 focus:ring-red-500/40"
                            inputClassName={inputCls}
                            onFocusField={() =>
                              setActiveVariableFieldKey('sendMessage')
                            }
                            onRegisterInserter={(inserter) =>
                              registerFieldInserter('sendMessage', inserter)
                            }
                          />
                          <FieldLabel label={t('builder.fields.description')}>
                            <textarea
                              className={clsx(inputCls, 'resize-none')}
                              rows={2}
                              value={propStr('description')}
                              onChange={(e) =>
                                patch({
                                  properties: { description: e.target.value }
                                })
                              }
                              placeholder={t('builder.placeholders.addNotes')}
                            />
                          </FieldLabel>
                        </>
                      );
                    })()}

                  {/* ── ASSIGN GROUP fields ─────────────────────────────── */}
                  {selectedNode.type === 'assign-group' && (
                    <FieldLabel label={t('builder.fields.group')}>
                      <Select
                        options={groupOptions}
                        value={
                          groupOptions.find(
                            (o) => o.value === propStr('groupId')
                          ) ?? null
                        }
                        onChange={(val) => {
                          const v = val as OptionTypeGlobal | null;
                          patch({
                            properties: { groupId: v?.value ?? '' }
                          });
                        }}
                        placeholder={
                          groupsLoading
                            ? t('builder.placeholders.loadingGroups')
                            : t('builder.placeholders.selectGroup')
                        }
                        isDisabled={groupsLoading}
                        isSearchable
                        isClearable
                        className="rounded-lg! border-border!"
                        parentClassName="!gap-0 w-full"
                      />
                      <p className="text-10px text-muted-foreground/60 mt-0.5">
                        {t('builder.hints.assignGroupDownstream')}
                      </p>
                    </FieldLabel>
                  )}

                  {/* ── SCHEDULE fields ─────────────────────────────────── */}
                  {selectedNode.type === 'schedule' && (
                    <>
                      <FieldLabel label={t('builder.fields.timing')}>
                        <Select<
                          FieldValues,
                          OptionTypeGlobal,
                          false,
                          GroupBase<OptionTypeGlobal>
                        >
                          options={timingOptions}
                          value={
                            timingOptions.find(
                              (o) =>
                                o.value ===
                                (SCHEDULE_TIMINGS.has(propStr('timing'))
                                  ? propStr('timing')
                                  : 'delay')
                            ) ?? null
                          }
                          onChange={(val) => {
                            const option = val as OptionTypeGlobal | null;
                            const timing = option?.value ?? 'delay';
                            patch({
                              properties: {
                                timing,
                                ...(timing === 'specific_time' &&
                                !propStr('executeAt')
                                  ? { executeAt: defaultScheduleExecuteAt() }
                                  : {})
                              }
                            });
                          }}
                          placeholder={t('builder.placeholders.selectTiming')}
                          isSearchable={false}
                          className="rounded-lg! border-border!"
                          parentClassName="!gap-0 w-full"
                        />
                      </FieldLabel>
                      {(SCHEDULE_TIMINGS.has(propStr('timing'))
                        ? propStr('timing')
                        : 'delay') === 'delay' && (
                        <FieldLabel label={t('builder.fields.delayDuration')}>
                          <input
                            className={inputCls}
                            value={propStr('delayDuration')}
                            onChange={(e) =>
                              patch({
                                properties: { delayDuration: e.target.value }
                              })
                            }
                            placeholder={t('builder.placeholders.delayExample')}
                          />
                        </FieldLabel>
                      )}
                      {(SCHEDULE_TIMINGS.has(propStr('timing'))
                        ? propStr('timing')
                        : 'delay') === 'specific_time' && (
                        <FieldLabel label={t('builder.fields.executeAt')}>
                          <ScheduleDateTimePicker
                            value={propStr('executeAt')}
                            onChange={(executeAt) => {
                              patch({
                                properties: { executeAt }
                              });
                            }}
                          />
                          {propStr('executeAt') &&
                            !hasScheduleActivationLeadTime(
                              propStr('executeAt')
                            ) && (
                              <p className="text-10px text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/40 rounded-lg px-3 py-2 border border-red-100 dark:border-red-800">
                                {t('builder.hints.executeAtTooSoon', {
                                  minutes: SCHEDULE_ACTIVATION_LEAD_MINUTES
                                })}
                              </p>
                            )}
                        </FieldLabel>
                      )}
                      <label className="flex cursor-pointer items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          className="accent-primarybtn"
                          checked={Boolean(
                            selectedNode.data?.properties &&
                            (
                              selectedNode.data.properties as Record<
                                string,
                                unknown
                              >
                            ).repeatUntilResolved
                          )}
                          onChange={(e) =>
                            patch({
                              properties: {
                                repeatUntilResolved: e.target.checked,
                                ...(e.target.checked &&
                                !propStr('repeatIntervalMinutes')
                                  ? { repeatIntervalMinutes: 10 }
                                  : {}),
                                ...(e.target.checked
                                  ? {}
                                  : {
                                      ...stopConditionPatch(''),
                                      tagOverrides: []
                                    })
                              }
                            })
                          }
                        />
                        {t('builder.fields.repeatUntilResolved')}
                      </label>
                      {Boolean(
                        selectedNode.data?.properties &&
                        (
                          selectedNode.data.properties as Record<
                            string,
                            unknown
                          >
                        ).repeatUntilResolved
                      ) && (
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          <FieldLabel
                            label={t('builder.fields.repeatEveryMinutes')}
                          >
                            <input
                              type="number"
                              min={1}
                              className={inputCls}
                              value={propStr('repeatIntervalMinutes')}
                              onChange={(e) =>
                                patch({
                                  properties: {
                                    repeatIntervalMinutes: e.target.value
                                  }
                                })
                              }
                            />
                          </FieldLabel>
                          <FieldLabel label={t('builder.fields.maxAttempts')}>
                            <input
                              type="number"
                              min={1}
                              className={inputCls}
                              value={propStr('maxAttempts')}
                              onChange={(e) =>
                                patch({
                                  properties: { maxAttempts: e.target.value }
                                })
                              }
                              placeholder={t('builder.placeholders.noLimit')}
                            />
                          </FieldLabel>
                          <FieldLabel
                            label={t('builder.fields.quietHoursStart')}
                          >
                            <input
                              type="time"
                              className={inputCls}
                              value={propStr('quietHoursStart')}
                              onChange={(e) =>
                                patch({
                                  properties: {
                                    quietHoursStart: e.target.value
                                  }
                                })
                              }
                            />
                          </FieldLabel>
                          <FieldLabel label={t('builder.fields.quietHoursEnd')}>
                            <input
                              type="time"
                              className={inputCls}
                              value={propStr('quietHoursEnd')}
                              onChange={(e) =>
                                patch({
                                  properties: { quietHoursEnd: e.target.value }
                                })
                              }
                            />
                          </FieldLabel>
                        </div>
                      )}
                      {Boolean(
                        selectedNode.data?.properties &&
                        (
                          selectedNode.data.properties as Record<
                            string,
                            unknown
                          >
                        ).repeatUntilResolved
                      ) && (
                        <>
                          <FieldLabel
                            label={t('builder.reminderStop.stopCondition')}
                          >
                            <Select<
                              FieldValues,
                              OptionTypeGlobal,
                              false,
                              GroupBase<OptionTypeGlobal>
                            >
                              options={reminderStopConditionOptions}
                              value={
                                reminderStopConditionOptions.find(
                                  (o) => o.value === propStr('stopCondition')
                                ) ?? reminderStopConditionOptions[0]
                              }
                              onChange={(val) => {
                                const option = val as OptionTypeGlobal | null;
                                patch({
                                  properties: stopConditionPatch(
                                    (option?.value ?? '') as
                                      | ReminderStopCondition
                                      | ''
                                  )
                                });
                              }}
                              isSearchable={false}
                              className="rounded-lg! border-border!"
                              parentClassName="!gap-0 w-full"
                            />
                          </FieldLabel>
                          {propStr('stopCondition') === 'UNTIL_FIELD_FILLED' && (
                            <FieldLabel
                              label={t('builder.reminderStop.stopField')}
                            >
                              <Select<
                                FieldValues,
                                OptionTypeGlobal,
                                false,
                                GroupBase<OptionTypeGlobal>
                              >
                                options={reminderStopFieldOptions}
                                value={
                                  reminderStopFieldOptions.find(
                                    (o) => o.value === propStr('stopField')
                                  ) ?? null
                                }
                                onChange={(val) => {
                                  const option = val as OptionTypeGlobal | null;
                                  patch({
                                    properties: {
                                      stopField: option?.value ?? ''
                                    }
                                  });
                                }}
                                placeholder={t('builder.placeholders.selectField')}
                                className="rounded-lg! border-border!"
                                parentClassName="!gap-0 w-full"
                              />
                            </FieldLabel>
                          )}
                          {propStr('stopCondition') === 'AFTER_N_TIMES' && (
                            <FieldLabel
                              label={t('builder.reminderStop.stopAfterCount')}
                            >
                              <input
                                type="number"
                                min={1}
                                step={1}
                                className={inputCls}
                                value={propStr('stopAfterCount')}
                                onChange={(e) =>
                                  patch({
                                    properties: {
                                      stopAfterCount:
                                        e.target.value === ''
                                          ? ''
                                          : Number(e.target.value)
                                    }
                                  })
                                }
                              />
                            </FieldLabel>
                          )}
                          {propStr('stopCondition') === 'AT_DATETIME' && (
                            <FieldLabel label={t('builder.reminderStop.stopAt')}>
                              <input
                                type="datetime-local"
                                className={inputCls}
                                value={isoToDateTimeLocal(propStr('stopAt'))}
                                onChange={(e) =>
                                  patch({
                                    properties: {
                                      stopAt: dateTimeLocalToIso(e.target.value)
                                    }
                                  })
                                }
                              />
                            </FieldLabel>
                          )}
                          <WorkflowTagOverridesEditor
                            mode="interval"
                            value={
                              (
                                selectedNode.data?.properties as
                                  | Record<string, unknown>
                                  | undefined
                              )?.tagOverrides
                            }
                            onChange={(next) =>
                              patch({ properties: { tagOverrides: next } })
                            }
                            tagOptions={tagOverrideTagOptions}
                            inputClassName={inputCls}
                          />
                        </>
                      )}
                      <p className="text-10px text-muted-foreground bg-muted/50 rounded-lg px-3 py-2 border border-border">
                        {t('builder.hints.recurringReminders')}
                      </p>
                    </>
                  )}

                  <div className="border-t border-border" />
                  <div className="flex flex-col gap-2">
                    <div className="text-sm font-medium text-muted-foreground">
                      {t('builder.variables')}
                    </div>
                    {workflowVariablesByGroup.length === 0 ? (
                      <p className="text-11px text-muted-foreground">
                        {t('builder.noVariables')}
                      </p>
                    ) : (
                      <div className="flex flex-col gap-2">
                        {workflowVariablesByGroup.map(([group, vars]) => (
                          <div
                            key={group}
                            className="rounded-lg border border-border p-2"
                          >
                            <div className="text-11px font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                              {translateVariableGroup(group, targetObject, t)}
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {vars.map((variable) => {
                                const displayKey = getDisplayVariableKey(
                                  variable.key,
                                  targetObject
                                );
                                const label = workflowVariableLabel(
                                  variable,
                                  targetObject,
                                  t
                                );
                                return (
                                  <button
                                    key={variable.key}
                                    type="button"
                                    onClick={() =>
                                      insertVariableFromPanel(variable.key)
                                    }
                                    className="cursor-pointer rounded-md border border-border bg-muted/50 px-2 py-1 text-11px text-muted-foreground hover:bg-muted transition-colors max-w-full break-all text-left"
                                    title={t('builder.copyVariable', {
                                      tag: `{{${displayKey}}}`
                                    })}
                                  >
                                    {label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* ── UNIVERSAL DESCRIPTION (all non-trigger nodes) ───── */}
                  {selectedNode.type !== 'trigger' && (
                    <>
                      <div className="border-t border-border" />
                      <FieldLabel label={t('builder.fields.description')}>
                        <textarea
                          className={clsx(inputCls, 'resize-none')}
                          rows={3}
                          value={propStr('description')}
                          onChange={(e) =>
                            patch({
                              properties: { description: e.target.value }
                            })
                          }
                          placeholder={t('builder.placeholders.addNotes')}
                        />
                      </FieldLabel>
                    </>
                  )}

                  {/* remove node */}
                  {selectedNode.type !== 'trigger' && (
                    <Button
                      variant="none"
                      onClick={() => {
                        setNodes((nds) =>
                          nds.filter((n) => n.id !== selectedId)
                        );
                        setEdges((eds) =>
                          eds.filter(
                            (e) =>
                              e.source !== selectedId && e.target !== selectedId
                          )
                        );
                        setSelectedId(null);
                      }}
                      onPointerDown={(e) => e.stopPropagation()}
                      parentClassName="w-full"
                      className="mt-2 flex min-h-11 items-center justify-center gap-2! rounded-lg! border border-border bg-transparent py-3! text-sm! text-muted-foreground transition-colors touch-manipulation hover:border-red-300 hover:bg-red-50 hover:text-red-600 dark:hover:border-red-800/50 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                    >
                      <Icon name="delete" className="w-4 h-4" />
                      {t('builder.removeStep')}
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Canvas — mobile: large area at bottom; desktop: centre column */}
          <div
            ref={reactFlowWrapper}
            className={clsx(
              'order-3 relative flex-1 bg-card rounded-20px shadow-sm overflow-hidden min-w-0 xl:order-2 touch-none overscroll-none',
              isNarrowLayout ? 'min-h-[min(65vh,560px)]' : 'min-h-[400px]'
            )}
          >
            {isNarrowLayout && (
              <p className="pointer-events-none absolute top-2 left-3 right-3 z-10 text-center text-10px text-muted-foreground/80">
                {t('builder.canvasMobileHint')}
              </p>
            )}
            <ReactFlow
              nodes={nodes}
              edges={edgesWithDelete}
              onNodesChange={(changes) => {
                const hasMutation = changes.some(
                  (c) => c.type !== 'select' && c.type !== 'dimensions'
                );
                if (hasMutation) dirty.current = true;

                const MAX_EDGE_LENGTH = 1000;
                const dragChanges = changes.filter(
                  (c) => c.type === 'position' && c.position
                );

                if (dragChanges.length > 0) {
                  dragChanges.forEach((change) => {
                    if (change.type === 'position' && change.position) {
                      const nodeId = change.id;
                      const newPos = change.position;

                      const connectedEdges = edgesWithDelete.filter(
                        (e) => e.source === nodeId || e.target === nodeId
                      );

                      connectedEdges.forEach((edge) => {
                        const connectedNodeId =
                          edge.source === nodeId ? edge.target : edge.source;
                        const connectedNode = nodes.find(
                          (n) => n.id === connectedNodeId
                        );

                        if (connectedNode) {
                          const dx = newPos.x - connectedNode.position.x;
                          const dy = newPos.y - connectedNode.position.y;
                          const distance = Math.sqrt(dx * dx + dy * dy);

                          if (distance > MAX_EDGE_LENGTH) {
                            const scale = MAX_EDGE_LENGTH / distance;
                            change.position = {
                              x: connectedNode.position.x + dx * scale,
                              y: connectedNode.position.y + dy * scale
                            };
                          }
                        }
                      });
                    }
                  });
                }

                onNodesChange(changes);
              }}
              onEdgesChange={(changes) => {
                if (changes.length) dirty.current = true;
                onEdgesChange(changes);
              }}
              onConnect={onConnect}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              onNodeClick={(_, n) => setSelectedId(n.id)}
              onPaneClick={() => setSelectedId(null)}
              onEdgeClick={(_, edge) => setEdgeToDelete(edge)}
              onNodesDelete={(deleted) => {
                if (deleted.some((n) => n.id === selectedId))
                  setSelectedId(null);
              }}
              onInit={(instance) => {
                reactFlowInstance.current = instance;
                if (nodes.length > 0) {
                  requestAnimationFrame(() => fitWorkflowCanvasView());
                }
              }}
              className="rounded-20px workflow-builder-flow"
              deleteKeyCode={null}
              zoomOnPinch
              preventScrolling
              panOnDrag={[1, 2]}
              connectOnClick
              nodesConnectable
              nodeClickDistance={8}
              autoPanOnNodeDrag
              style={
                {
                  '--xy-edge-stroke-width': 2,
                  '--xy-connectionline-stroke-width': 2
                } as CSSProperties
              }
              defaultEdgeOptions={{
                type: 'deletable',
                animated: true,
                style: { strokeWidth: 2 }
              }}
              proOptions={{ hideAttribution: true }}
            >
              <Background
                variant={BackgroundVariant.Dots}
                gap={20}
                size={1}
                color="var(--border)"
              />
            </ReactFlow>
          </div>
        </div>
      )}

      <Modal
        isOpen={discardModalOpen}
        onClose={() => setDiscardModalOpen(false)}
        hideCloseButton
        parentClassName="z-[100]"
        contentClassName="py-6 px-6"
        footerClassName="px-6"
        // Buttons render inside `.modalFooterInnerRG`, which is a row with
        // `align-items: center` and already draws the divider.
        footerInnerClassName="flex-col items-stretch! gap-2.5"
        footer={
          isDraftOrNew ? (
            <>
              <Button
                variant="outline"
                title={
                  draftSaving ? t('builder.saving') : t('builder.saveAsDraft')
                }
                onClick={() =>
                  checkOutsideRecipientsAndProceed((freshNodes) =>
                    handleSaveAsDraftAndClose(freshNodes)
                  )
                }
                isLoading={draftSaving}
                className="w-full rounded-10px font-semibold! border-yellow-400! text-yellow-700! hover:bg-yellow-50!"
              />
              <Button
                variant="outline"
                title={t('builder.continueEditing')}
                onClick={() => setDiscardModalOpen(false)}
                isDisabled={draftSaving}
                className="w-full rounded-10px font-semibold!"
              />
              <Button
                variant="danger"
                title={t('builder.discardChanges')}
                onClick={handleConfirmDiscard}
                isDisabled={draftSaving}
                className="w-full rounded-10px font-semibold!"
              />
            </>
          ) : (
            <>
              <Button
                variant="none"
                title={
                  contentSaving ? t('builder.saving') : t('builder.saveChanges')
                }
                onClick={() =>
                  checkOutsideRecipientsAndProceed((freshNodes) =>
                    handleSaveAndClose(freshNodes)
                  )
                }
                isLoading={contentSaving}
                className="w-full rounded-10px font-semibold! border border-primary bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              />
              <Button
                variant="outline"
                title={t('builder.continueEditing')}
                onClick={() => setDiscardModalOpen(false)}
                isDisabled={contentSaving}
                className="w-full rounded-10px font-semibold!"
              />
              <Button
                variant="danger"
                title={t('builder.discardChanges')}
                onClick={handleConfirmDiscard}
                isDisabled={contentSaving}
                className="w-full rounded-10px font-semibold!"
              />
            </>
          )
        }
      >
        <div className="flex flex-col items-center text-center gap-5">
          <div className="w-16 h-16 rounded-full flex items-center justify-center bg-amber-50 dark:bg-amber-900/40">
            <Icon
              name="alerttriangle"
              className="icon-wrapper w-7 h-7 text-amber-500"
            />
          </div>
          <div className="flex flex-col items-center gap-2">
            <h3 className="text-xl font-semibold text-muted-foreground">
              {t('builder.unsavedChanges')}
            </h3>
            <p className="text-sm text-muted-foreground/70 leading-relaxed max-w-xs">
              {isDraftOrNew
                ? t('builder.unsavedDraftDescription')
                : t('builder.unsavedDescription')}
            </p>
          </div>
        </div>
      </Modal>

      {paletteDragGhost && (
        <div
          className="fixed z-300 pointer-events-none opacity-90"
          style={{
            left: paletteDragGhost.x,
            top: paletteDragGhost.y,
            transform: 'translate(-50%, -50%)'
          }}
          aria-hidden
        >
          <div className="flex items-start gap-3 p-3 rounded-xl border-2 border-primary/40 shadow-lg bg-card min-w-[180px] max-w-[220px]">
            <div className="shrink-0">
              {NODE_CONFIG[paletteDragGhost.type]?.icon}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-medium text-foreground">
                {getNodeSubtitle(paletteDragGhost.type, t)}
              </div>
              <div className="text-xs text-muted-foreground">
                {t('builder.releaseOnCanvas')}
              </div>
            </div>
          </div>
        </div>
      )}

      <Modal
        isOpen={isOutsideModalOpen}
        onClose={() => {
          setIsOutsideModalOpen(false);
          setPendingSaveAction(null);
        }}
        hideCloseButton
        parentClassName="z-[100]"
        contentClassName="py-6 px-6"
        footerClassName="px-6"
        footerInnerClassName="flex-col items-stretch! gap-3 sm:flex-row sm:items-center!"
        footer={
          <>
            <Button
              variant="outline"
              title={t('buttons.cancel', { ns: 'common' })}
              onClick={() => {
                setIsOutsideModalOpen(false);
                setPendingSaveAction(null);
              }}
              parentClassName="w-full sm:flex-1"
              className="w-full rounded-10px font-semibold!"
            />
            <Button
              variant="filled"
              title={t('builder.yesProceed')}
              onClick={() => {
                const unchecked = outsideRecipients.filter(
                  (r) => !checkedRecipientsState[`${r.nodeId}-${r.id}`]
                );

                const updatedNodes = nodes.map((node) => {
                  const uncheckedForThisNode = unchecked
                    .filter((r) => r.nodeId === node.id)
                    .map((r) => r.id);

                  if (uncheckedForThisNode.length === 0) return node;

                  const p =
                    (node.data?.properties as Record<string, unknown>) ?? {};
                  const currentIds = Array.isArray(p.assigneeUserIds)
                    ? p.assigneeUserIds
                    : [];

                  let newIds: string[] = [];
                  if (currentIds.length > 0) {
                    newIds = currentIds.filter(
                      (id) => !uncheckedForThisNode.includes(id)
                    );
                  } else {
                    const role = String(p.assignee || '');
                    let roleUsers: string[] = [];
                    if (role) {
                      const dspPayload = assigneeUserListQueries[0].data;
                      const adminPayload = assigneeUserListQueries[1].data;
                      const superPayload = assigneeUserListQueries[2].data;
                      const careCoordinatorPayload =
                        assigneeUserListQueries[3].data;

                      let normalized: Array<{ id?: string }> = [];
                      if (role === USER_ROLE.DSP) {
                        normalized = normalizeUserOptionsResponse(dspPayload);
                      } else if (role === USER_ROLE.CARE_COORDINATOR) {
                        normalized = normalizeUserOptionsResponse(
                          careCoordinatorPayload
                        );
                      } else if (role === USER_ROLE.ADMIN) {
                        normalized = [
                          ...normalizeUserOptionsResponse(adminPayload),
                          ...normalizeUserOptionsResponse(superPayload)
                        ];
                      }
                      roleUsers = normalized
                        .map((u) => u.id)
                        .filter((id): id is string => !!id);
                    }
                    newIds = roleUsers.filter(
                      (id) => !uncheckedForThisNode.includes(id)
                    );
                  }

                  return {
                    ...node,
                    data: {
                      ...node.data,
                      properties: {
                        ...p,
                        assigneeUserIds: newIds
                      }
                    }
                  };
                });

                setIsOutsideModalOpen(false);
                setPendingSaveAction(null);
                setNodes(updatedNodes);
                void pendingSaveAction?.(updatedNodes);
              }}
              parentClassName="w-full sm:flex-1"
              className="w-full rounded-10px font-semibold! bg-primary! border-primary! text-primary-foreground! hover:bg-primary/90!"
            />
          </>
        }
      >
        <div className="flex flex-col items-center gap-5">
          <div className="w-16 h-16 rounded-full flex items-center justify-center bg-amber-50 dark:bg-amber-900/40">
            <Icon
              name="alerttriangle"
              className="icon-wrapper w-7 h-7 text-amber-500"
            />
          </div>
          <div className="text-center space-y-2">
            <h3 className="text-lg font-bold text-foreground">
              {t('builder.outsideOrgTitle')}
            </h3>
            <p className="text-sm text-muted-foreground max-w-sm">
              {t('builder.outsideOrgDescription')}
            </p>
          </div>
          <div className="w-full border border-border rounded-xl bg-muted/20 overflow-hidden">
            <div className="max-h-48 overflow-y-auto divide-y divide-border scrollbar-thin">
              {outsideRecipients.map((rec) => {
                const isChecked =
                  checkedRecipientsState[`${rec.nodeId}-${rec.id}`] ?? true;
                return (
                  <label
                    key={`${rec.nodeId}-${rec.id}`}
                    className="flex items-center gap-3 px-4 py-3 hover:bg-muted/40 cursor-pointer select-none"
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={(e) => {
                        setCheckedRecipientsState((prev) => ({
                          ...prev,
                          [`${rec.nodeId}-${rec.id}`]: e.target.checked
                        }));
                      }}
                      className="checkbox_icon h-4.5 w-4.5 rounded cursor-pointer"
                    />
                    <div className="flex flex-col min-w-0 text-left">
                      <span className="text-sm font-semibold text-foreground truncate">
                        {rec.name}
                      </span>
                      <span className="text-xs text-muted-foreground truncate">
                        {rec.email}
                      </span>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      </Modal>

      <DeleteModal
        isOpen={!!edgeToDelete}
        onClose={() => setEdgeToDelete(null)}
        onConfirm={() => {
          if (!edgeToDelete) return;
          dirty.current = true;
          setEdges((eds) => eds.filter((e) => e.id !== edgeToDelete.id));
          setEdgeToDelete(null);
        }}
        title={t('builder.removeConnection')}
        description={t('builder.removeConnectionDescription')}
        confirmButtonText={t('builder.yesRemove')}
        cancelButtonText={t('builder.noCancel')}
        iconName="delete"
        parentClassName="z-[100]"
      />

      <WorkflowLogsModal
        workflowId={isNew ? null : workflowId}
        workflowName={name}
        isOpen={logsModalOpen}
        onClose={() => setLogsModalOpen(false)}
        canRetry={perm.canEdit}
      />
    </div>
  );
};

export default WorkflowBuilder;

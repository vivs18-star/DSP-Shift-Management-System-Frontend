import { useEffect, useMemo, type ReactNode } from 'react';

import { useGetGroupById } from '@api/group';
import { useGetManyUserByIds } from '@api/user';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import {
  Handle,
  Position,
  type NodeProps,
  useReactFlow,
  useUpdateNodeInternals
} from '@xyflow/react';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import i18n from '@/i18n';

import {
  WORKFLOW_ASSIGN_FORMS_ALL,
  WORKFLOW_ASSIGN_FORMS_ALL_LABELS,
  WORKFLOW_ASSIGN_FORMS_ROLE,
  getAssignToAssociatedDsps,
  normalizeAssignFormsAssigneeRoles,
  normalizeAssignFormsAssigneeSelections
} from '../../constants/assignFormsRecipients';
import {
  workflowFieldLabel,
  workflowOperatorLabel
} from '../../constants/conditionFields';
import {
  WORKFLOW_RECIPIENT_ROLE,
  normalizeRecipientRoleIds
} from '../../constants/workflowRecipients';
import { workflowTargetLabel } from '../../constants/workflowTargets';
import { workflowTriggerLabel } from '../../constants/workflowTriggers';

import type { GroupDTO } from '@api/types/group.dto';
import type { UserDTO } from '@api/types/user.dto';

const ASSIGNEE_PREVIEW_LABEL: Record<string, string> = {
  DSP: 'DSP',
  ADMIN: 'Admin',
  CARE_COORDINATOR: 'Care Coordinator',
  ALL_USERS: 'All Users'
};

const RECIPIENT_ROLE_PREVIEW_LABEL: Record<string, string> = {
  [WORKFLOW_RECIPIENT_ROLE.ALL_USERS]: 'All Users',
  [WORKFLOW_RECIPIENT_ROLE.DSP]: 'DSP',
  [WORKFLOW_RECIPIENT_ROLE.ADMIN]: 'Admin',
  [WORKFLOW_RECIPIENT_ROLE.CARE_COORDINATOR]: 'Care Coordinator'
};
const ASSIGNED_GROUP_ASSIGNEE = 'ASSIGNED_GROUP';
const DIRECT_GROUP_ASSIGNEE = 'GROUP';
const GROUP_ASSIGNEE_PREFIX = 'GROUP:';
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isUuidLikeString(value: string): boolean {
  return UUID_REGEX.test(value.trim());
}

function extractDirectGroupAssigneeId(
  assigneeRaw: string,
  properties?: Record<string, unknown>
): string | null {
  const normalized = assigneeRaw.trim();
  if (normalized.toUpperCase().startsWith(GROUP_ASSIGNEE_PREFIX)) {
    const groupId = normalized.slice(GROUP_ASSIGNEE_PREFIX.length).trim();
    return groupId || null;
  }
  if (normalized.toUpperCase() !== DIRECT_GROUP_ASSIGNEE) return null;
  const groupId =
    typeof properties?.assigneeGroupId === 'string'
      ? properties.assigneeGroupId.trim()
      : '';
  return groupId || null;
}

/** Visual dot size; outer handle is larger for touch hit-testing (v12). */
const HANDLE_HIT_PX = 28;

function WorkflowConnectHandle({
  type,
  position
}: {
  type: 'source' | 'target';
  position: Position;
}) {
  const stopBubble = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  return (
    <Handle
      type={type}
      position={position}
      className="workflow-connect-handle"
      style={{
        width: HANDLE_HIT_PX,
        height: HANDLE_HIT_PX,
        minWidth: HANDLE_HIT_PX,
        minHeight: HANDLE_HIT_PX,
        background: 'transparent',
        border: 'none',
        zIndex: 40
      }}
      onPointerDown={stopBubble}
      onTouchStart={stopBubble}
      onClick={stopBubble}
    >
      <span
        className="workflow-connect-handle-dot pointer-events-none absolute left-1/2 top-1/2 block h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card"
        aria-hidden
      />
    </Handle>
  );
}

function userPreviewName(
  u: Pick<UserDTO, 'id' | 'firstName' | 'lastName' | 'email'>
) {
  const n = `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim();
  return n || u.email || u.id;
}

function normalizeManyUsersPayload(data: unknown): UserDTO[] {
  if (Array.isArray(data)) return data as UserDTO[];
  if (
    data &&
    typeof data === 'object' &&
    Array.isArray((data as { data?: unknown }).data)
  ) {
    return (data as { data: UserDTO[] }).data;
  }
  return [];
}

function formatPreviewLabel(value: string): string {
  const spaced = value
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .trim();

  if (!spaced) return value;

  return spaced
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

function formatPreviewValue(value: unknown): ReactNode {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') {
    return i18n.t(value ? 'builder.boolean.yes' : 'builder.boolean.no', {
      ns: 'workflows',
      defaultValue: value ? 'Yes' : 'No'
    });
  }
  if (typeof value === 'number' || typeof value === 'bigint')
    return String(value);
  if (typeof value === 'string') {
    if (isUuidLikeString(value)) return '—';
    return formatPreviewLabel(value);
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return '—';
    return value.map((item) => formatPreviewValue(item)).join(', ');
  }
  return String(value).replace(/_/g, ' ');
}

function findConditionFieldLabel(field: string, targetObject?: string): string {
  return workflowFieldLabel(field, targetObject);
}

function findUpdateFieldLabel(field: string, targetObject?: string): string {
  return workflowFieldLabel(field, targetObject);
}

function buildWorkflowStepPreview(
  type: string,
  props: Record<string, unknown>,
  targetObject?: string
): Array<[string, ReactNode]> {
  if (type === 'trigger') {
    return (
      [
        ['targetObject', workflowTargetLabel(String(props.targetObject ?? ''))],
        ['triggerType', workflowTriggerLabel(String(props.triggerType ?? ''))]
      ] as Array<[string, ReactNode]>
    ).filter(([, value]) => value !== '—');
  }

  const field = String(props.field ?? '');
  if (type === 'condition' && field) {
    const operator = String(props.operator ?? '');
    const operatorNeedsValue =
      operator && !['is_empty', 'is_not_empty'].includes(operator);
    const value = operatorNeedsValue ? props.valueLabel || props.value : '';
    return [
      ['field', findConditionFieldLabel(field, targetObject)],
      ...(operator ? [['operator', workflowOperatorLabel(operator)]] : []),
      ...(value ? [['value', formatPreviewValue(value)]] : [])
    ] as Array<[string, ReactNode]>;
  }

  if (type === 'update-record' && field) {
    const value = props.valueLabel || props.value;
    return [
      ['field', findUpdateFieldLabel(field, targetObject)],
      ...(value ? [['newValue', formatPreviewValue(value)]] : [])
    ] as Array<[string, ReactNode]>;
  }

  return Object.entries(props)
    .filter(
      ([key, v]) =>
        key !== 'valueLabel' && v !== undefined && v !== '' && v !== null
    )
    .slice(0, 2)
    .map(
      ([key, value]) => [key, formatPreviewValue(value)] as [string, ReactNode]
    );
}

function CreateAlertNodePreview({
  properties
}: {
  properties: Record<string, unknown>;
}) {
  const { t } = useTranslation('workflows');
  const assigneeRaw = String(properties.assignee ?? '').trim();
  const directGroupId = extractDirectGroupAssigneeId(assigneeRaw, properties);
  const assigneeUserIds = Array.isArray(properties.assigneeUserIds)
    ? (properties.assigneeUserIds as unknown[]).filter(
        (x): x is string => typeof x === 'string' && x.length > 0
      )
    : [];

  const { data: groupData, isFetching: isGroupFetching } = useGetGroupById(
    directGroupId ?? '',
    !!directGroupId
  );

  const assigneeDisplay = useMemo(() => {
    if (!assigneeRaw) return '—';
    if (assigneeRaw === ASSIGNED_GROUP_ASSIGNEE)
      return t('builder.preview.assignedGroup');
    if (directGroupId) {
      if (isGroupFetching) return t('builder.preview.groupLoading');
      const groupName = (groupData as GroupDTO | undefined)?.name?.trim();
      return groupName
        ? `${t('builder.preview.group')}: ${groupName}`
        : t('builder.preview.group');
    }
    return t(`recipients.roles.${assigneeRaw}`, {
      defaultValue: ASSIGNEE_PREVIEW_LABEL[assigneeRaw] || assigneeRaw
    });
  }, [assigneeRaw, directGroupId, groupData, isGroupFetching, t]);

  const { data: usersPayload, isFetching } = useGetManyUserByIds(
    {
      ids: assigneeUserIds,
      columns: ['id', 'firstName', 'lastName', 'email']
    },
    assigneeUserIds.length > 0
  );

  const notifyNamesDisplay = useMemo(() => {
    if (assigneeUserIds.length === 0) return null;
    if (isFetching) return t('builder.preview.loading');
    const users = normalizeManyUsersPayload(usersPayload);
    const byId = new Map(users.map((u) => [u.id, userPreviewName(u)]));
    return assigneeUserIds
      .map((id) => byId.get(id) ?? t('builder.preview.unknownUser'))
      .join(', ');
  }, [assigneeUserIds, usersPayload, isFetching, t]);

  const hasSecondLine = assigneeUserIds.length > 0;

  if (!assigneeRaw && assigneeUserIds.length === 0) return null;

  return (
    <>
      <div className="border-t border-border mx-3" />
      <div className="px-3 py-2 flex flex-col gap-0.5">
        <div className="text-xs text-muted-foreground">
          <span className="font-medium text-foreground">
            {t('builder.preview.assignee')}:
          </span>{' '}
          {assigneeDisplay}
        </div>
        {hasSecondLine && notifyNamesDisplay !== null && (
          <div className="text-xs text-muted-foreground wrap-break-word line-clamp-3">
            <span className="font-medium text-foreground">
              {t('builder.preview.notify')}:
            </span>{' '}
            {notifyNamesDisplay}
          </div>
        )}
      </div>
    </>
  );
}

function SendMessageNodePreview({
  properties
}: {
  properties: Record<string, unknown>;
}) {
  const { t } = useTranslation('workflows');
  const conversationName = String(properties.conversationName ?? '').trim();
  const roleIds = normalizeRecipientRoleIds(properties.recipientRoleIds);
  const userIds = Array.isArray(properties.recipientUserIds)
    ? (properties.recipientUserIds as unknown[]).filter(
        (x): x is string => typeof x === 'string' && x.length > 0
      )
    : [];

  const rolesDisplay =
    roleIds
      .map((r) =>
        t(`recipients.roles.${r}`, {
          defaultValue: RECIPIENT_ROLE_PREVIEW_LABEL[r] ?? r
        })
      )
      .join(', ') || '—';

  if (!conversationName && roleIds.length === 0 && userIds.length === 0) {
    return null;
  }

  return (
    <>
      <div className="border-t border-border mx-3" />
      <div className="px-3 py-2 flex flex-col gap-0.5">
        {conversationName ? (
          <div className="text-xs text-muted-foreground">
            <span className="font-medium text-foreground">
              {t('builder.preview.conversation')}:
            </span>{' '}
            {conversationName}
          </div>
        ) : null}
        <div className="text-xs text-muted-foreground">
          <span className="font-medium text-foreground">
            {t('builder.preview.recipients')}:
          </span>{' '}
          {rolesDisplay}
          {userIds.length > 0
            ? ` ${t('builder.preview.userCount', { count: userIds.length })}`
            : ''}
        </div>
      </div>
    </>
  );
}

function AssignFormsNodePreview({
  properties
}: {
  properties: Record<string, unknown>;
}) {
  const { t } = useTranslation('workflows');
  const templateLabel = String(properties.templateLabel ?? '').trim();
  const assignToDsps = getAssignToAssociatedDsps(properties);

  let assigneeSummary = t('builder.preview.allAssociatedDsps');
  if (!assignToDsps) {
    const assigneeRoles = normalizeAssignFormsAssigneeRoles(
      properties.assigneeRoles
    );
    const assigneeSelections = normalizeAssignFormsAssigneeSelections(
      properties.assigneeSelections
    );

    assigneeSummary =
      assigneeRoles.length === 0
        ? '—'
        : assigneeRoles
            .map((role) => {
              const selections = assigneeSelections[role] ?? [];
              if (
                selections.length === 0 ||
                selections.includes(WORKFLOW_ASSIGN_FORMS_ALL)
              ) {
                return WORKFLOW_ASSIGN_FORMS_ALL_LABELS[role];
              }
              const count = selections.filter(
                (id) => id !== WORKFLOW_ASSIGN_FORMS_ALL
              ).length;
              const roleLabel =
                role === WORKFLOW_ASSIGN_FORMS_ROLE.DSP
                  ? 'DSP'
                  : role === WORKFLOW_ASSIGN_FORMS_ROLE.ADMIN
                    ? 'Admin'
                    : 'Care Coordinator';
              return count > 0 ? `${count} ${roleLabel}(s)` : '—';
            })
            .join(', ');
  }

  return (
    <>
      <div className="border-t border-border mx-3" />
      <div className="px-3 py-2 flex flex-col gap-0.5">
        <div className="text-xs text-muted-foreground">
          <span className="font-medium text-foreground">
            {t('builder.fields.form')}:
          </span>{' '}
          {templateLabel || '—'}
        </div>
        <div className="text-xs text-muted-foreground">
          <span className="font-medium text-foreground">
            {t('builder.fields.assignee')}:
          </span>{' '}
          {assigneeSummary}
        </div>
      </div>
    </>
  );
}

function AssignGroupNodePreview({
  properties
}: {
  properties: Record<string, unknown>;
}) {
  const { t } = useTranslation('workflows');
  const groupId = String(properties.groupId ?? '').trim();

  const { data: groupData, isFetching } = useGetGroupById(groupId, !!groupId);

  if (!groupId) return null;

  const groupName = isFetching
    ? t('builder.preview.loading')
    : ((groupData as GroupDTO | undefined)?.name ??
      t('builder.preview.unknownUser'));

  return (
    <>
      <div className="border-t border-border mx-3" />
      <div className="px-3 py-2 flex flex-col gap-0.5">
        <div className="text-xs text-muted-foreground">
          <span className="font-medium text-foreground">
            {t('builder.preview.group')}:
          </span>{' '}
          {groupName}
        </div>
      </div>
    </>
  );
}

function MessageBubbleIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden
      width={20}
      height={20}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M8 10h8M8 14h5M21 12c0 4.418-4.03 8-9 8a9.86 9.86 0 01-2.255-.26L3 20l1.395-4.185C3.512 14.42 3 13.246 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
      />
    </svg>
  );
}

/* Lightning bolt — used for event trigger (matches Properties panel) */
function EventTriggerIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden
      width={20}
      height={20}
    >
      <path
        fillRule="evenodd"
        d="M14.615 1.595a.75.75 0 01.359.852L12.982 9.75h7.268a.75.75 0 01.548 1.262l-10.5 11.25a.75.75 0 01-1.272-.71l1.992-7.302H3.75a.75.75 0 01-.548-1.262l10.5-11.25a.75.75 0 011.137-.089z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function TaskCheckIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden
      width={20}
      height={20}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
      />
    </svg>
  );
}

/* ─── per-type config ──────────────────────────────────────────────────────── */
export const NODE_CONFIG: Record<
  string,
  { accent: string; icon: ReactNode; subtitle: string }
> = {
  trigger: {
    accent: 'border-l-4 border-l-purple-500 bg-purple-50 dark:bg-purple-950/50',
    icon: (
      <EventTriggerIcon className="w-5 h-5 text-purple-600 dark:text-purple-400" />
    ),
    subtitle: 'Event Trigger'
  },
  condition: {
    accent: 'border-l-4 border-l-blue-500 bg-blue-50 dark:bg-blue-950/50',
    icon: (
      <Icon
        name="filter"
        className="w-5 h-5 text-blue-600 dark:text-blue-400"
      />
    ),
    subtitle: 'Field Condition'
  },
  'update-record': {
    accent: 'border-l-4 border-l-green-500 bg-green-50 dark:bg-green-950/50',
    icon: (
      <Icon
        name="edit"
        className="w-5 h-5 text-green-600 dark:text-green-400"
      />
    ),
    subtitle: 'Update Record'
  },
  'create-notification': {
    accent: 'border-l-4 border-l-red-500 bg-red-50 dark:bg-red-950/50',
    icon: (
      <Icon
        name="alerttriangle"
        className="w-5 h-5 text-red-600 dark:text-red-400"
      />
    ),
    subtitle: 'Create Alert'
  },
  'create-action-item': {
    accent: 'border-l-4 border-l-cyan-500 bg-cyan-50 dark:bg-cyan-950/50',
    icon: (
      <TaskCheckIcon className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
    ),
    subtitle: 'Create Task'
  },
  'assign-forms': {
    accent: 'border-l-4 border-l-indigo-500 bg-indigo-50 dark:bg-indigo-950/50',
    icon: (
      <Icon
        name="doc"
        className="w-5 h-5 text-indigo-600 dark:text-indigo-400"
      />
    ),
    subtitle: 'Assign Forms'
  },
  'send-message': {
    accent: 'border-l-4 border-l-teal-500 bg-teal-50 dark:bg-teal-950/50',
    icon: (
      <MessageBubbleIcon className="w-5 h-5 text-teal-600 dark:text-teal-400" />
    ),
    subtitle: 'Send Message'
  },
  'assign-group': {
    accent: 'border-l-4 border-l-orange-500 bg-orange-50 dark:bg-orange-950/50',
    icon: (
      <Icon
        name="users"
        className="w-5 h-5 text-orange-600 dark:text-orange-400"
      />
    ),
    subtitle: 'Assign to Group'
  },
  schedule: {
    accent: 'border-l-4 border-l-pink-500 bg-pink-50 dark:bg-pink-950/50',
    icon: (
      <Icon
        name="calendar"
        className="w-5 h-5 text-pink-600 dark:text-pink-400"
      />
    ),
    subtitle: 'Scheduled Action'
  }
};

/* ─── shared card ──────────────────────────────────────────────────────────── */
function NodeCard({
  id,
  type,
  data,
  hasTarget = false,
  hasSource = false,
  selected = false
}: {
  id: string;
  type: string;
  data?: Record<string, unknown>;
  hasTarget?: boolean;
  hasSource?: boolean;
  selected?: boolean;
}) {
  const { t } = useTranslation('workflows');
  const cfg = NODE_CONFIG[type] ?? NODE_CONFIG.condition;
  const { setNodes, setEdges } = useReactFlow();
  const updateNodeInternals = useUpdateNodeInternals();

  const nodeKey =
    type === 'update-record'
      ? 'updateRecord'
      : type === 'create-notification'
        ? 'createNotification'
        : type === 'create-action-item'
          ? 'createActionItem'
          : type === 'assign-forms'
            ? 'assignForms'
            : type === 'send-message'
              ? 'sendMessage'
              : type === 'assign-group'
                ? 'assignGroup'
                : type;
  const subtitle = t(`builder.nodes.${nodeKey}`, {
    defaultValue: cfg?.subtitle ?? type
  });
  const label = (data?.label as string) || subtitle || type;
  const props = (data?.properties as Record<string, unknown>) ?? {};
  const targetObject = String(data?.targetObject ?? props.targetObject ?? '');

  const previewEntries = buildWorkflowStepPreview(type, props, targetObject);

  useEffect(() => {
    updateNodeInternals(id);
  }, [
    id,
    updateNodeInternals,
    label,
    previewEntries.length,
    hasSource,
    hasTarget
  ]);

  const removeNode = (e: React.SyntheticEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (type === 'trigger') return;
    setNodes((nds) => nds.filter((n) => n.id !== id));
    setEdges((eds) =>
      eds.filter((edge) => edge.source !== id && edge.target !== id)
    );
  };

  return (
    <div
      className={clsx(
        'relative overflow-visible rounded-xl shadow-md border border-border bg-card min-w-[200px] max-w-[240px] transition-all select-none',
        hasSource && 'pb-1',
        hasTarget && 'pt-0.5',
        cfg.accent,
        selected && 'ring-2 ring-primarylight shadow-lg scale-[1.02]'
      )}
    >
      <div
        className="workflow-node-drag-handle pointer-events-none absolute inset-x-0 top-0 z-10 flex h-6 cursor-grab items-center justify-center gap-1 opacity-0"
        aria-hidden
      >
        <span className="inline-block h-0.5 w-3 rounded-full bg-muted-foreground/40" />
        <span className="inline-block h-0.5 w-3 rounded-full bg-muted-foreground/40" />
        <span className="inline-block h-0.5 w-3 rounded-full bg-muted-foreground/40" />
      </div>
      {hasTarget && (
        <WorkflowConnectHandle type="target" position={Position.Top} />
      )}

      <div className="flex items-start justify-between gap-2 px-3 pt-3 pb-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="shrink-0">{cfg.icon}</div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-foreground leading-tight truncate">
              {label}
            </div>
            <div className="text-xs text-muted-foreground">{subtitle}</div>
          </div>
        </div>
        {type !== 'trigger' && (
          <Button
            variant="none"
            onClick={removeNode}
            onPointerDown={(e) => e.stopPropagation()}
            parentClassName="relative z-30 shrink-0"
            className="nodrag nopan flex min-h-11 min-w-11 items-center justify-center rounded! p-2! text-muted-foreground/60 hover:bg-red-100 hover:text-red-500 dark:hover:bg-red-950/60 dark:hover:text-red-400 transition-colors touch-manipulation"
            tooltip={t('builder.preview.removeStep')}
          >
            <Icon name="delete" className="w-4 h-4" />
          </Button>
        )}
      </div>

      {type === 'create-notification' ? (
        <CreateAlertNodePreview properties={props} />
      ) : type === 'send-message' ? (
        <SendMessageNodePreview properties={props} />
      ) : type === 'create-action-item' ? (
        <CreateAlertNodePreview properties={props} />
      ) : type === 'assign-forms' ? (
        <AssignFormsNodePreview properties={props} />
      ) : type === 'assign-group' ? (
        <AssignGroupNodePreview properties={props} />
      ) : (
        previewEntries.length > 0 && (
          <>
            <div className="border-t border-border mx-3" />
            <div className="px-3 py-2 flex flex-col gap-0.5">
              {previewEntries.map(([k, v]) => {
                const keyLabel = t(`builder.fields.${k}`, {
                  defaultValue: formatPreviewLabel(k)
                });
                return (
                  <div key={k} className="text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">
                      {keyLabel}:
                    </span>{' '}
                    {v}
                  </div>
                );
              })}
            </div>
          </>
        )
      )}

      {hasSource && (
        <WorkflowConnectHandle type="source" position={Position.Bottom} />
      )}
    </div>
  );
}

/* ─── individual exports ───────────────────────────────────────────────────── */
export function TriggerNode({ id, data, selected }: NodeProps) {
  return (
    <NodeCard
      id={id}
      type="trigger"
      data={data as Record<string, unknown>}
      selected={selected}
      hasSource
    />
  );
}

export function ConditionNode({ id, data, selected }: NodeProps) {
  return (
    <NodeCard
      id={id}
      type="condition"
      data={data as Record<string, unknown>}
      selected={selected}
      hasTarget
      hasSource
    />
  );
}

export function UpdateRecordNode({ id, data, selected }: NodeProps) {
  return (
    <NodeCard
      id={id}
      type="update-record"
      data={data as Record<string, unknown>}
      selected={selected}
      hasTarget
      hasSource
    />
  );
}

export function CreateAlertNode({ id, data, selected }: NodeProps) {
  return (
    <NodeCard
      id={id}
      type="create-notification"
      data={data as Record<string, unknown>}
      selected={selected}
      hasTarget
      hasSource
    />
  );
}

export function SendMessageNode({ id, data, selected }: NodeProps) {
  return (
    <NodeCard
      id={id}
      type="send-message"
      data={data as Record<string, unknown>}
      selected={selected}
      hasTarget
      hasSource
    />
  );
}

export function AssignGroupNode({ id, data, selected }: NodeProps) {
  return (
    <NodeCard
      id={id}
      type="assign-group"
      data={data as Record<string, unknown>}
      selected={selected}
      hasTarget
      hasSource
    />
  );
}

export function ScheduleNode({ id, data, selected }: NodeProps) {
  return (
    <NodeCard
      id={id}
      type="schedule"
      data={data as Record<string, unknown>}
      selected={selected}
      hasTarget
      hasSource
    />
  );
}

export function AssignFormsNode({ id, data, selected }: NodeProps) {
  return (
    <NodeCard
      id={id}
      type="assign-forms"
      data={data as Record<string, unknown>}
      selected={selected}
      hasTarget
      hasSource
    />
  );
}

export function CreateActionItemNode({ id, data, selected }: NodeProps) {
  return (
    <NodeCard
      id={id}
      type="create-action-item"
      data={data as Record<string, unknown>}
      selected={selected}
      hasTarget
      hasSource
    />
  );
}

import {
  cloneElement,
  isValidElement,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from 'react';

import { useGetRoles } from '@api/roles';
import { UserDTO } from '@api/types/user.dto';
import {
  StepResultDTO,
  WorkflowConnectionDTO,
  WorkflowDTO,
  WorkflowLogDTO,
  WorkflowStepDTO
} from '@api/types/workflow.dto';
import { useGetManyUserByIds } from '@api/user';
import { useGetWorkflow } from '@api/workflow';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { formatDateTime12Hour } from '@/helper/dateUtils';
import { formatRoleDisplayName } from '@/helper/roleDisplayName';
import i18n from '@/i18n';

import { workflowFieldLabel } from '../constants/conditionFields';
import { workflowTargetLabel } from '../constants/workflowTargets';
import { workflowTriggerLabel } from '../constants/workflowTriggers';
import { stepTypeToRfType } from '../utils/workflowFlowTransform';

import { NODE_CONFIG } from './nodes/workflowNodes';

import type { RoleDto } from '@api/repositories/roles';

type DetailTab = 'steps' | 'trigger' | 'raw';

const STEP_TYPE_I18N_KEYS: Record<string, string> = {
  TRIGGER: 'builder.nodes.trigger',
  CONDITION: 'builder.nodes.condition',
  UPDATE_RECORD: 'builder.nodes.updateRecord',
  CREATE_NOTIFICATION: 'builder.nodes.createNotification',
  CREATE_ACTION_ITEM: 'builder.nodes.createActionItem',
  ASSIGN_FORMS: 'builder.nodes.assignForms',
  SEND_MESSAGE: 'builder.nodes.sendMessage',
  ASSIGN_GROUP: 'builder.nodes.assignGroup',
  SCHEDULE: 'builder.nodes.schedule'
};

function wt(key: string, options?: Record<string, unknown>): string {
  return String(i18n.t(key, { ns: 'workflows', ...options }));
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuidString(s: string): boolean {
  return UUID_RE.test(s.trim());
}

function userDisplayName(
  u: Pick<UserDTO, 'firstName' | 'lastName' | 'email' | 'id'>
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

function normalizeRolesPayload(data: unknown): RoleDto[] {
  if (Array.isArray(data)) return data as RoleDto[];
  if (
    data &&
    typeof data === 'object' &&
    Array.isArray((data as { data?: unknown }).data)
  ) {
    return (data as { data: RoleDto[] }).data;
  }
  return [];
}

function collectUserIdsFromTriggerContext(
  data: Record<string, unknown>
): string[] {
  const found = new Set<string>();
  const maybeAdd = (k: string, val: unknown) => {
    if (isUserReferenceKey(k)) {
      addUserIdsFromValue(found, val);
    }
  };

  const walk = (node: unknown) => {
    if (node === null || node === undefined) return;
    if (typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    const o = node as Record<string, unknown>;
    for (const [k, v] of Object.entries(o)) {
      maybeAdd(k, v);
      walk(v);
    }
  };

  walk(data);
  return [...found];
}

function isUserReferenceKey(key: string): boolean {
  return (
    /^(created|updated|modified)_?by$/i.test(key) ||
    /(^|_|\b)user_?ids?$/i.test(key) ||
    /userids?$/i.test(key)
  );
}

function isRoleReferenceKey(key: string): boolean {
  return /^role_?id$/i.test(key);
}

function addUserIdsFromValue(found: Set<string>, value: unknown) {
  if (typeof value === 'string' && isUuidString(value)) {
    found.add(value.trim());
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item) => addUserIdsFromValue(found, item));
  }
}

function collectUserIdsFromStepProperties(
  properties: Record<string, unknown>
): string[] {
  const found = new Set<string>();
  for (const [key, value] of Object.entries(properties)) {
    if (isUserReferenceKey(key)) {
      addUserIdsFromValue(found, value);
    }
  }
  return [...found];
}

function formatDuration(
  triggeredAt: string,
  completedAt: string | null | undefined
): string {
  if (!completedAt) return '—';
  const a = new Date(triggeredAt).getTime();
  const b = new Date(completedAt).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return '—';
  const ms = b - a;
  if (ms < 1000) return `${ms}ms`;
  const totalSeconds = Math.round(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}

const statusPill = (status: string) =>
  clsx(
    'px-3 py-1 rounded-full text-11px font-semibold leading-4 inline-block capitalize',
    status === 'SUCCESS' &&
      'bg-green-100 border border-green-300 text-green-700 dark:text-green-400 dark:bg-green-900/40 dark:border-green-700 dark:text-green-400',
    status === 'FAILED' &&
      'bg-red-100 border border-red-300 text-red-700 dark:text-red-400 dark:bg-red-900/40 dark:border-red-700 dark:text-red-400',
    status === 'SKIPPED' &&
      'bg-amber-100 border border-amber-300 text-amber-800 dark:text-amber-300 dark:bg-amber-900/40 dark:border-amber-700 dark:text-amber-400',
    (status === 'SCHEDULED' || status === 'WAITING') &&
      'bg-blue-100 border border-blue-300 text-blue-700 dark:text-blue-400 dark:bg-blue-900/40 dark:border-blue-700 dark:text-blue-400'
  );

const SENSITIVE_KEY_RE =
  /token|password|secret|credential|hash|salt|apikey|api_key|reset_pass|resetpass/i;

function isSensitiveKey(key: string): boolean {
  return SENSITIVE_KEY_RE.test(key);
}

function formatContextKey(key: string): string {
  if (/^assigneeUserIds$/i.test(key)) return wt('builder.fields.notifyUsers');
  if (/^delayDuration$/i.test(key)) return wt('builder.fields.delayDuration');
  if (/^executeAt$/i.test(key)) return wt('builder.fields.executeAt');
  if (isRoleReferenceKey(key)) return wt('logs.detail.role');

  const spaced = key
    .replace(/([A-Z])/g, ' $1')
    .replace(/_/g, ' ')
    .trim();
  if (!spaced) return key;
  return spaced
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

function formatDisplayString(value: string): string {
  return value.replace(/_/g, ' ');
}

function looksLikeIsoDateString(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}(T|$)/.test(s.trim());
}

function formatUserReferenceValue(
  value: unknown,
  userNames?: Record<string, string>
): ReactNode {
  const displayName = (id: string) =>
    userNames?.[id] ?? wt('logs.detail.unknownUser');

  if (typeof value === 'string') {
    return displayName(value);
  }

  if (Array.isArray(value)) {
    const names = value
      .filter((v): v is string => typeof v === 'string')
      .map(displayName);
    return names.length > 0 ? names.join(', ') : '—';
  }

  return formatContextValue(value);
}

function formatRoleReferenceValue(
  value: unknown,
  roleNames?: Record<string, string>
): ReactNode {
  if (typeof value === 'string') {
    return roleNames?.[value] ?? wt('logs.detail.unknownRole');
  }

  if (Array.isArray(value)) {
    const names = value
      .filter((v): v is string => typeof v === 'string')
      .map((id) => roleNames?.[id] ?? wt('logs.detail.unknownRole'));
    return names.length > 0 ? names.join(', ') : '—';
  }

  return formatContextValue(value);
}

function formatStepPropertyValue(
  key: string,
  value: unknown,
  userNames?: Record<string, string>,
  targetObject?: string
): ReactNode {
  if (value === null || value === undefined) return '—';
  const k = key.toLowerCase();
  if (k === 'targetobject' || k === 'target_object') {
    return workflowTargetLabel(String(value));
  }
  if (k === 'triggertype' || k === 'trigger_type') {
    return workflowTriggerLabel(String(value));
  }
  if (k === 'field') {
    return workflowFieldLabel(String(value), targetObject);
  }
  if (k === 'timing') {
    if (value === 'delay') return wt('builder.timing.delay');
    if (value === 'specific_time') return wt('builder.timing.specificTime');
  }
  if (k === 'assignmenttype') {
    if (value === 'CLIENT') return wt('targets.PATIENT');
    if (value === 'DSP') return wt('targets.USER');
    if (value === 'CARE_COORDINATOR') return wt('targets.CARE_COORDINATOR');
  }
  if (k === 'action') {
    if (value === 'ASSIGN') return wt('logs.detail.assign');
    if (value === 'REMOVE') return wt('logs.detail.remove');
  }
  if (isUserReferenceKey(key)) {
    return formatUserReferenceValue(value, userNames);
  }
  return formatContextValue(value, key, userNames);
}

type TriggerContextMaps = {
  userNames?: Record<string, string>;
  roleNames?: Record<string, string>;
};

type TriggerContextDisplayRow = {
  key: string;
  label: string;
  value: ReactNode;
  sortIndex: number;
};

type ChangedFieldEntry = {
  field: string;
  oldValue: unknown;
  newValue: unknown;
};

type TriggerContextEntry = {
  sectionKey: string;
  sectionVal: unknown;
  rows: TriggerContextDisplayRow[] | null;
};

const TRIGGER_CONTEXT_FIELD_ORDER: Record<string, string[]> = {
  user: [
    'firstName',
    'first_name',
    'lastName',
    'last_name',
    'email',
    'phone',
    'roleId',
    'role_id',
    'role',
    'status',
    'createdAt',
    'created_at',
    'createdBy',
    'created_by',
    'updatedAt',
    'updated_at',
    'updatedBy',
    'updated_by',
    'deletedAt',
    'deleted_at',
    'deletedBy',
    'deleted_by'
  ]
};

function normalizedContextKey(key: string): string {
  return key.replace(/_/g, '').toLowerCase();
}

function contextFieldSortIndex(sectionKey: string, fieldKey: string): number {
  const order = TRIGGER_CONTEXT_FIELD_ORDER[sectionKey.toLowerCase()];
  if (!order) return Number.MAX_SAFE_INTEGER;
  const normalizedField = normalizedContextKey(fieldKey);
  const index = order.findIndex(
    (orderedKey) => normalizedContextKey(orderedKey) === normalizedField
  );
  return index < 0 ? Number.MAX_SAFE_INTEGER : index;
}

function isEmptyContextValue(value: unknown): boolean {
  return value === undefined || value === null || value === '';
}

function isTechnicalContextKey(key: string): boolean {
  const normalized = normalizedContextKey(key);
  return (
    normalized === 'id' ||
    normalized.endsWith('uuid') ||
    normalized.endsWith('logid') ||
    normalized.endsWith('workflowid') ||
    normalized.endsWith('executionid') ||
    normalized.endsWith('tenantid')
  );
}

function isUnresolvedIdField(key: string, value: unknown): boolean {
  if (isUserReferenceKey(key) || isRoleReferenceKey(key)) return false;
  const normalized = normalizedContextKey(key);
  if (!normalized.endsWith('id') && !normalized.endsWith('ids')) return false;
  if (typeof value === 'string') return isUuidString(value);
  if (Array.isArray(value)) {
    return value.some((item) => typeof item === 'string' && isUuidString(item));
  }
  return true;
}

function hasReadableTriggerContextValue(
  key: string,
  value: unknown,
  maps: TriggerContextMaps
): boolean {
  if (isEmptyContextValue(value) || isSensitiveKey(key)) return false;
  if (isTechnicalContextKey(key)) return false;
  if (isRoleReferenceKey(key)) {
    return typeof value === 'string' && Boolean(maps.roleNames?.[value]);
  }
  if (isUserReferenceKey(key)) return true;
  return !isUnresolvedIdField(key, value);
}

function formatTriggerContextValue(
  key: string,
  value: unknown,
  maps: TriggerContextMaps
): ReactNode {
  if (isRoleReferenceKey(key)) {
    return formatRoleReferenceValue(value, maps.roleNames);
  }
  if (isUserReferenceKey(key)) {
    return formatContextValue(value, key, maps.userNames);
  }
  return formatContextValue(value, key, maps.userNames);
}

function formatRoleLabel(value: string): string {
  const normalized = value.trim().toUpperCase();
  if (normalized === 'DSP') return wt('recipients.roles.DSP');
  if (normalized === 'ADMIN') return wt('recipients.roles.ADMIN');
  if (normalized === 'SUPERADMIN') return wt('builder.assignee.superadmin');
  if (normalized === 'CARE_COORDINATOR')
    return wt('recipients.roles.CARE_COORDINATOR');
  return formatDisplayString(value);
}

function getRoleLabelFromContext(
  sectionValue: Record<string, unknown>,
  maps: TriggerContextMaps
): string | null {
  const role = sectionValue.role;
  if (typeof role === 'string' && role.trim()) {
    return formatRoleLabel(role);
  }
  if (role && typeof role === 'object' && !Array.isArray(role)) {
    const roleObj = role as Record<string, unknown>;
    const name = roleObj.name;
    const slug = roleObj.slug;
    if (typeof name === 'string' && name.trim()) return formatRoleLabel(name);
    if (typeof slug === 'string' && slug.trim()) return formatRoleLabel(slug);
  }

  const roleId = sectionValue.roleId ?? sectionValue.role_id;
  if (typeof roleId === 'string') {
    return maps.roleNames?.[roleId] ?? null;
  }

  return null;
}

function formatTriggerContextSectionLabel(
  sectionKey: string,
  sectionVal: unknown,
  maps: TriggerContextMaps,
  targetObject?: string
): string {
  const normalizedSection = normalizedContextKey(sectionKey);
  if (normalizedSection === 'visit') return wt('targets.VISIT');
  if (normalizedSection === 'patient') return wt('targets.PATIENT');
  if (normalizedSection === 'carecoordinator')
    return wt('targets.CARE_COORDINATOR');
  if (
    normalizedSection === 'user' &&
    sectionVal !== null &&
    typeof sectionVal === 'object' &&
    !Array.isArray(sectionVal)
  ) {
    return (
      getRoleLabelFromContext(sectionVal as Record<string, unknown>, maps) ??
      (targetObject === 'USER' ? wt('targets.USER') : wt('logs.detail.user'))
    );
  }
  return formatContextKey(sectionKey);
}

function getTriggerContextRows(
  sectionKey: string,
  sectionValue: Record<string, unknown>,
  maps: TriggerContextMaps
): TriggerContextDisplayRow[] {
  return Object.entries(sectionValue)
    .filter(([key, value]) => hasReadableTriggerContextValue(key, value, maps))
    .map(([key, value], originalIndex) => ({
      key,
      label: formatContextKey(key),
      value: formatTriggerContextValue(key, value, maps),
      sortIndex: contextFieldSortIndex(sectionKey, key) * 1000 + originalIndex
    }))
    .sort((a, b) => a.sortIndex - b.sortIndex);
}

function getChangedFieldEntries(
  value: unknown,
  targetObject?: string
): ChangedFieldEntry[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
  return Object.entries(value as Record<string, unknown>)
    .map(([field, change]) => {
      if (!change || typeof change !== 'object' || Array.isArray(change)) {
        return null;
      }
      const record = change as Record<string, unknown>;
      return {
        field,
        oldValue: record.oldValue,
        newValue: record.newValue
      };
    })
    .filter((entry): entry is ChangedFieldEntry => entry !== null)
    .sort((a, b) =>
      workflowFieldLabel(a.field, targetObject).localeCompare(
        workflowFieldLabel(b.field, targetObject)
      )
    );
}

function ChangedFieldsTable({
  entries,
  targetObject,
  userNames
}: {
  entries: ChangedFieldEntry[];
  targetObject?: string;
  userNames?: Record<string, string>;
}) {
  if (entries.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide border-b border-border pb-1">
        {wt('logs.detail.changedFields')}
      </div>
      <div className="rounded-lg border border-border overflow-hidden bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-left font-semibold">
                {wt('logs.detail.field')}
              </th>
              <th className="px-3 py-2 text-left font-semibold">
                {wt('logs.detail.oldValue')}
              </th>
              <th className="px-3 py-2 text-left font-semibold">
                {wt('logs.detail.newValue')}
              </th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr
                key={entry.field}
                className="border-t border-border first:border-t-0"
              >
                <td className="px-3 py-2 align-top text-muted-foreground font-medium">
                  {workflowFieldLabel(entry.field, targetObject)}
                </td>
                <td className="px-3 py-2 align-top text-muted-foreground wrap-break-word">
                  {formatContextValue(entry.oldValue, entry.field, userNames)}
                </td>
                <td className="px-3 py-2 align-top text-muted-foreground wrap-break-word">
                  {formatContextValue(entry.newValue, entry.field, userNames)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function formatContextValue(
  value: unknown,
  fieldKey?: string,
  userNames?: Record<string, string>
): ReactNode {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean')
    return value ? wt('builder.boolean.yes') : wt('builder.boolean.no');
  if (typeof value === 'number' || typeof value === 'bigint')
    return String(value);
  if (typeof value === 'string') {
    if (fieldKey && isUserReferenceKey(fieldKey)) {
      return userNames?.[value] ?? wt('logs.detail.unknownUser');
    }
    if (looksLikeIsoDateString(value)) {
      return formatDateTime12Hour(value);
    }
    return formatDisplayString(value);
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return '—';
    if (fieldKey && isUserReferenceKey(fieldKey)) {
      const names = value
        .filter((v): v is string => typeof v === 'string')
        .map((id) => userNames?.[id] ?? wt('logs.detail.unknownUser'));
      return names.length > 0 ? names.join(', ') : '—';
    }
    if (value.every((v) => typeof v !== 'object' || v === null)) {
      return value.map((v) => formatDisplayString(String(v))).join(', ');
    }
    return (
      <pre className="text-11px font-mono text-foreground whitespace-pre-wrap wrap-break-word max-h-32 overflow-auto bg-muted/50 rounded p-2 border border-border">
        {JSON.stringify(value, null, 2)}
      </pre>
    );
  }
  if (typeof value === 'object') {
    return (
      <pre className="text-11px font-mono text-foreground whitespace-pre-wrap wrap-break-word max-h-40 overflow-auto bg-muted/50 rounded p-2 border border-border">
        {JSON.stringify(value, null, 2)}
      </pre>
    );
  }
  return String(value);
}

function ExecutionPayloadCard({
  title,
  payload
}: {
  title: string;
  payload: unknown;
}) {
  if (payload === undefined || payload === null || payload === '') return null;
  const value =
    typeof payload === 'string' ? payload : JSON.stringify(payload, null, 2);
  return (
    <div className="rounded-lg border border-border bg-card p-2 text-xs text-muted-foreground whitespace-pre-wrap">
      <div className="text-10px font-semibold text-muted-foreground uppercase mb-1">
        {title}
      </div>
      <pre className="m-0 whitespace-pre-wrap wrap-break-word text-muted-foreground">
        {value}
      </pre>
    </div>
  );
}

function StepPropertiesTable({
  title,
  properties,
  userNames,
  targetObject
}: {
  title?: string;
  properties: Record<string, unknown>;
  userNames?: Record<string, string>;
  targetObject?: string;
}) {
  const entries = Object.entries(properties).filter(
    ([key, v]) =>
      key !== 'valueLabel' &&
      key !== 'assignmentAction' &&
      v !== undefined &&
      v !== '' &&
      v !== null
  );
  if (entries.length === 0) return null;

  return (
    <div className="flex flex-col gap-1">
      {title ? (
        <div className="text-10px font-semibold text-muted-foreground uppercase tracking-wide">
          {title}
        </div>
      ) : null}
      <div className="rounded-lg border border-border overflow-hidden bg-card">
        <table className="w-full text-xs">
          <tbody>
            {entries.map(([k, v]) => (
              <tr key={k} className="border-b border-border last:border-b-0">
                <td className="px-3 py-2 align-top text-muted-foreground font-medium w-[36%] max-w-[180px]">
                  {formatContextKey(k)}
                </td>
                <td className="px-3 py-2 align-top text-muted-foreground wrap-break-word">
                  {k === 'value' && typeof properties.valueLabel === 'string'
                    ? properties.valueLabel
                    : isUserReferenceKey(k)
                      ? formatContextValue(v, k, userNames)
                      : formatStepPropertyValue(k, v, userNames, targetObject)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function TriggerContextReadable({
  data,
  userNames,
  roleNames,
  targetObject
}: {
  data: Record<string, unknown>;
  userNames?: Record<string, string>;
  roleNames?: Record<string, string>;
  targetObject?: string;
}) {
  const maps = { userNames, roleNames };
  const changedFieldEntries = getChangedFieldEntries(
    data.changedFields,
    targetObject
  );
  const entries: TriggerContextEntry[] = Object.entries(data)
    .filter(([sectionKey]) => {
      const normalized = normalizedContextKey(sectionKey);
      return normalized !== 'changedfields' && normalized !== 'previousrecord';
    })
    .map<TriggerContextEntry | null>(([sectionKey, sectionVal]) => {
      if (
        sectionVal !== null &&
        typeof sectionVal === 'object' &&
        !Array.isArray(sectionVal)
      ) {
        const rows = getTriggerContextRows(
          sectionKey,
          sectionVal as Record<string, unknown>,
          maps
        );
        return rows.length > 0 ? { sectionKey, sectionVal, rows } : null;
      }

      return hasReadableTriggerContextValue(sectionKey, sectionVal, maps)
        ? { sectionKey, sectionVal, rows: null }
        : null;
    })
    .filter((entry): entry is TriggerContextEntry => entry !== null);
  if (entries.length === 0 && changedFieldEntries.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {wt('logs.detail.noData')}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <ChangedFieldsTable
        entries={changedFieldEntries}
        targetObject={targetObject}
        userNames={userNames}
      />
      {entries.map(({ sectionKey, sectionVal, rows }) => (
        <div key={sectionKey} className="flex flex-col gap-2">
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide border-b border-border pb-1">
            {formatTriggerContextSectionLabel(
              sectionKey,
              sectionVal,
              maps,
              targetObject
            )}
          </div>
          {rows ? (
            <div className="rounded-lg border border-border overflow-hidden bg-card">
              <table className="w-full text-sm">
                <tbody>
                  {rows.map((row) => (
                    <tr
                      key={row.key}
                      className="border-b border-border last:border-b-0"
                    >
                      <td className="px-3 py-2 align-top text-muted-foreground font-medium w-[38%] max-w-[200px]">
                        {row.label}
                      </td>
                      <td className="px-3 py-2 align-top text-muted-foreground wrap-break-word">
                        {row.value}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="pl-1">
              {formatTriggerContextValue(sectionKey, sectionVal, maps)}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function StepTypeIcon({ stepType }: { stepType: string }) {
  const rfType = stepTypeToRfType(stepType);
  const cfg = NODE_CONFIG[rfType] ?? NODE_CONFIG['condition'];
  const icon = cfg.icon;
  if (isValidElement(icon)) {
    return (
      <span className="shrink-0 inline-flex [&_svg]:w-4 [&_svg]:h-4 [&_.w-5]:w-4! [&_.h-5]:h-4!">
        {cloneElement(icon, {
          className: clsx(
            (icon.props as { className?: string }).className,
            '!w-4 !h-4 shrink-0'
          )
        } as { className?: string })}
      </span>
    );
  }
  return (
    <Icon name="workflow" className="w-4 h-4 text-muted-foreground shrink-0" />
  );
}

function findFailedStepIndex(
  status: string,
  stepResults: StepResultDTO[]
): number {
  if (status !== 'FAILED') return -1;
  for (let i = stepResults.length - 1; i >= 0; i--) {
    if (!stepResults[i].skipped) return i;
  }
  return -1;
}

function isWorkflowDTO(value: unknown): value is WorkflowDTO {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const r = value as Record<string, unknown>;
  return (
    typeof r.id === 'string' &&
    typeof r.name === 'string' &&
    typeof r.targetObject === 'string' &&
    typeof r.triggerType === 'string' &&
    typeof r.status === 'string' &&
    typeof r.createdAt === 'string' &&
    typeof r.updatedAt === 'string'
  );
}

const EMPTY_TRIGGER_CONTEXT: Record<string, unknown> = {};

function workflowDtoFromQuery(resp: unknown): WorkflowDTO | null {
  if (!resp || typeof resp !== 'object') return null;
  const r = resp as Record<string, unknown>;
  if (isWorkflowDTO(resp) && !('success' in r && 'data' in r)) {
    return resp;
  }
  const d = r.data;
  if (isWorkflowDTO(d)) {
    return d;
  }
  return null;
}

function sortedWorkflowSteps(steps: WorkflowStepDTO[]): WorkflowStepDTO[] {
  return [...steps].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
}

/** Normalize step `type` strings from API / builder / engine for comparisons */
function canonicalStepType(t: string | undefined): string {
  if (!t) return '';
  const u = String(t).trim().toUpperCase().replace(/-/g, '_');
  if (u === 'FIELD_CONDITION') return 'CONDITION';
  return u;
}

function typesMatchDef(a: string | undefined, b: string | undefined): boolean {
  return canonicalStepType(a) === canonicalStepType(b);
}

/**
 * Non-trigger steps in graph edge order from the trigger (falls back to sortOrder-only).
 */
function executionOrderNonTriggerSteps(
  steps: WorkflowStepDTO[],
  connections: WorkflowConnectionDTO[] | undefined
): WorkflowStepDTO[] {
  const sorted = sortedWorkflowSteps(steps);
  const trigger = sorted.find((s) => canonicalStepType(s.type) === 'TRIGGER');
  const fallback = sorted.filter(
    (s) => canonicalStepType(s.type) !== 'TRIGGER'
  );

  if (!trigger?.id || !connections?.length) {
    return fallback;
  }

  const byId = new Map<string, WorkflowStepDTO>();
  for (const s of sorted) {
    if (s.id) byId.set(s.id, s);
  }

  const outgoing = new Map<string, string[]>();
  for (const c of connections) {
    const from = c.fromStepId;
    const to = c.toStepId;
    if (!from || !to) continue;
    if (!outgoing.has(from)) outgoing.set(from, []);
    outgoing.get(from)!.push(to);
  }

  for (const [, outs] of outgoing) {
    outs.sort((a, b) => {
      const sa = byId.get(a)?.sortOrder ?? 0;
      const sb = byId.get(b)?.sortOrder ?? 0;
      return sa - sb;
    });
  }

  const ordered: WorkflowStepDTO[] = [];
  const seen = new Set<string>();

  const walk = (id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    const node = byId.get(id);
    if (!node) return;
    if (canonicalStepType(node.type) !== 'TRIGGER') {
      ordered.push(node);
    }
    for (const to of outgoing.get(id) ?? []) {
      walk(to);
    }
  };

  walk(trigger.id);

  for (const s of fallback) {
    if (s.id && !seen.has(s.id)) {
      ordered.push(s);
    }
  }

  return ordered;
}

/**
 * Aligns execution log step rows with saved workflow definitions.
 * Log `stepId` often differs from `WorkflowStepDTO.id`. Fallbacks:
 * type + label → nth same canonical type → unique label → execution-order chain with type preference.
 */
function findWorkflowStepDefinition(
  step: StepResultDTO,
  resultIndex: number,
  workflowSteps: WorkflowStepDTO[],
  firstIsTriggerInResults: boolean,
  syntheticTriggerPrepended: boolean,
  allResults: StepResultDTO[],
  connections: WorkflowConnectionDTO[] | undefined
): WorkflowStepDTO | undefined {
  if (workflowSteps.length === 0) return undefined;

  const sorted = sortedWorkflowSteps(workflowSteps);

  const matchingDef = (
    def: WorkflowStepDTO | undefined
  ): WorkflowStepDTO | undefined =>
    def && typesMatchDef(def.type, step.type) ? def : undefined;

  const byId = sorted.find((s) => s.id === step.stepId);
  const rId = matchingDef(byId);
  if (rId) return rId;

  const typeLabelMatches = sorted.filter(
    (s) => typesMatchDef(s.type, step.type) && s.label === step.label
  );
  const typeLabelOrdBefore = allResults
    .slice(0, resultIndex)
    .filter(
      (s) => typesMatchDef(s.type, step.type) && s.label === step.label
    ).length;
  const rLabelOrd = matchingDef(typeLabelMatches[typeLabelOrdBefore]);
  if (rLabelOrd) return rLabelOrd;

  const sameTypeBefore = allResults
    .slice(0, resultIndex)
    .filter((s) => typesMatchDef(s.type, step.type)).length;
  const sameTypeSorted = sorted.filter((s) => typesMatchDef(s.type, step.type));
  const rOrd = matchingDef(sameTypeSorted[sameTypeBefore]);
  if (rOrd) return rOrd;

  const labelMatches = sorted.filter((s) => s.label === step.label);
  if (labelMatches.length === 1) {
    const rLu = matchingDef(labelMatches[0]);
    if (rLu) return rLu;
  }

  let chain: WorkflowStepDTO[];
  if (firstIsTriggerInResults) {
    chain = sorted;
  } else if (syntheticTriggerPrepended) {
    chain = executionOrderNonTriggerSteps(workflowSteps, connections);
  } else {
    chain = sorted.filter((s) => canonicalStepType(s.type) !== 'TRIGGER');
  }

  const at = chain[resultIndex];
  const rAlign = matchingDef(at);
  if (rAlign) return rAlign;

  for (let i = resultIndex; i < chain.length; i++) {
    if (typesMatchDef(chain[i].type, step.type)) {
      return matchingDef(chain[i]);
    }
  }
  for (let i = 0; i < resultIndex; i++) {
    if (typesMatchDef(chain[i].type, step.type)) {
      return matchingDef(chain[i]);
    }
  }

  return matchingDef(at);
}

type TraceRow =
  | {
      kind: 'trigger';
      rowKey: string;
      definition: WorkflowStepDTO;
      displayNumber: number;
    }
  | {
      kind: 'result';
      rowKey: string;
      step: StepResultDTO;
      resultIndex: number;
      definition: WorkflowStepDTO | undefined;
      displayNumber: number;
    };

type Props = {
  log: WorkflowLogDTO;
  workflowId: string;
  onBack: () => void;
  onRetryClick: () => void;
  canRetry: boolean;
};

const WorkflowLogDetail = ({
  log,
  workflowId,
  onBack,
  onRetryClick,
  canRetry
}: Props) => {
  const { t } = useTranslation('workflows');
  const tabItems = useMemo(
    (): { key: DetailTab; label: string }[] => [
      { key: 'trigger', label: t('logs.detail.triggerContext') },
      { key: 'steps', label: t('logs.detail.stepTrace') },
      { key: 'raw', label: t('logs.detail.rawJson') }
    ],
    [t]
  );
  const stepResults: StepResultDTO[] = useMemo(
    () => (Array.isArray(log.stepResults) ? log.stepResults : []),
    [log.stepResults]
  );

  const { data: workflowResp } = useGetWorkflow(
    workflowId,
    Boolean(workflowId)
  );

  const workflow = workflowDtoFromQuery(workflowResp ?? undefined);
  const workflowSteps = useMemo(() => workflow?.steps ?? [], [workflow?.steps]);

  const traceRows: TraceRow[] = useMemo(() => {
    const triggerDef = workflowSteps.find(
      (s) => canonicalStepType(s.type) === 'TRIGGER'
    );
    const firstIsTrigger =
      stepResults.length > 0 &&
      canonicalStepType(stepResults[0]?.type) === 'TRIGGER';
    const syntheticTriggerPrepended = Boolean(triggerDef && !firstIsTrigger);

    const rows: TraceRow[] = [];
    let n = 0;

    if (syntheticTriggerPrepended && triggerDef) {
      n += 1;
      rows.push({
        kind: 'trigger',
        rowKey: `trigger:${triggerDef.id ?? 'header'}`,
        definition: triggerDef,
        displayNumber: n
      });
    }

    stepResults.forEach((step, resultIndex) => {
      n += 1;
      rows.push({
        kind: 'result',
        rowKey: `result:${step.stepId}:${resultIndex}`,
        step,
        resultIndex,
        definition: findWorkflowStepDefinition(
          step,
          resultIndex,
          workflowSteps,
          firstIsTrigger,
          syntheticTriggerPrepended,
          stepResults,
          workflow?.connections
        ),
        displayNumber: n
      });
    });

    return rows;
  }, [workflowSteps, stepResults, workflow?.connections]);

  const [activeTab, setActiveTab] = useState<DetailTab>('trigger');
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [rawCopied, setRawCopied] = useState(false);

  const failedResultIndex = useMemo(
    () => findFailedStepIndex(log.status, stepResults),
    [log.status, stepResults]
  );

  const failedRowKey = useMemo(() => {
    if (failedResultIndex < 0) return null;
    const row = traceRows.find(
      (r) => r.kind === 'result' && r.resultIndex === failedResultIndex
    );
    return row?.rowKey ?? null;
  }, [traceRows, failedResultIndex]);

  useEffect(() => {
    setActiveTab('trigger');
    const next = new Set<string>();
    if (failedRowKey) next.add(failedRowKey);
    setExpandedRows(next);
  }, [log.id, log.status, stepResults, failedRowKey]);

  const totalSteps = traceRows.length;
  const successCount = traceRows.filter((row) => {
    if (row.kind === 'trigger') return true;
    if (row.resultIndex === failedResultIndex && log.status === 'FAILED') {
      return false;
    }
    return !row.step.skipped && !row.step.haltBranch;
  }).length;
  const scheduledCount = stepResults.filter(
    (s) =>
      canonicalStepType(s.type) === 'SCHEDULE' &&
      Boolean(s.haltBranch) &&
      Boolean(s.scheduledFor || s.scheduledJobId)
  ).length;
  const skippedCount = stepResults.filter((s) => s.skipped).length;
  const failedRunCount = log.status === 'FAILED' ? 1 : 0;

  const triggerCtx = (log.triggerContext ?? EMPTY_TRIGGER_CONTEXT) as Record<
    string,
    unknown
  >;
  const hasTriggerContext = Object.keys(triggerCtx).length > 0;

  const userIdsForHistory = useMemo(() => {
    const found = new Set<string>();

    if (hasTriggerContext) {
      collectUserIdsFromTriggerContext(triggerCtx).forEach((id) =>
        found.add(id)
      );
    }

    traceRows.forEach((row) => {
      if (!row.definition?.properties) return;
      collectUserIdsFromStepProperties(
        row.definition.properties as Record<string, unknown>
      ).forEach((id) => found.add(id));
    });

    return [...found];
  }, [triggerCtx, hasTriggerContext, traceRows]);

  const { data: usersPayload } = useGetManyUserByIds(
    {
      ids: userIdsForHistory,
      columns: ['id', 'firstName', 'lastName', 'email']
    },
    userIdsForHistory.length > 0
  );

  const userNames = useMemo(() => {
    const map: Record<string, string> = {};
    const users = normalizeManyUsersPayload(usersPayload);
    for (const u of users) {
      if (u.id) map[u.id] = userDisplayName(u);
    }
    return map;
  }, [usersPayload]);

  const { data: rolesPayload } = useGetRoles();

  const roleNames = useMemo(() => {
    const map: Record<string, string> = {};
    const roles = normalizeRolesPayload(rolesPayload);
    for (const role of roles) {
      if (role.id) {
        map[role.id] =
          formatRoleDisplayName(role.name, role.slug) || role.slug || role.id;
      }
    }
    return map;
  }, [rolesPayload]);

  const toggleRow = useCallback((rowKey: string) => {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(rowKey)) next.delete(rowKey);
      else next.add(rowKey);
      return next;
    });
  }, []);

  const rawJson = useMemo(() => JSON.stringify(log, null, 2), [log]);

  const copyRawJson = useCallback(() => {
    void navigator.clipboard.writeText(rawJson).then(() => {
      setRawCopied(true);
      window.setTimeout(() => setRawCopied(false), 2000);
    });
  }, [rawJson]);

  const stepTypeLabel = (type: string) => {
    const key = STEP_TYPE_I18N_KEYS[type];
    return key ? t(key) : formatContextKey(type);
  };

  return (
    <div className="flex flex-col gap-4 min-h-0 overflow-y-auto pr-1">
      <div className="flex items-center gap-3 flex-wrap shrink-0">
        <Button
          variant="none"
          onClick={onBack}
          aria-label={t('logs.detail.backToList')}
          className="cursor-pointer inline-flex items-center justify-center p-1.5! rounded-lg! text-primarylight hover:bg-muted transition-colors"
        >
          <Icon name="backarrow" className="w-4 h-4" />
        </Button>
        <span className="text-sm text-muted-foreground/60">
          {formatDateTime12Hour(log.triggeredAt)}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className={statusPill(log.status)}>
          {t(`logs.tabs.${log.status}`, {
            defaultValue: formatDisplayString(log.status ?? '')
          })}
        </span>
        <span className="text-muted-foreground">
          {t('logs.detail.duration')}:{' '}
          <span className="font-medium">
            {formatDuration(log.triggeredAt, log.completedAt)}
          </span>
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 shrink-0">
        <div className="rounded-xl border border-border bg-card px-3 py-2">
          <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">
            {t('logs.detail.steps')}
          </div>
          <div className="text-lg font-semibold text-muted-foreground tabular-nums">
            {totalSteps}
          </div>
        </div>
        <div className="rounded-xl border border-green-300 bg-green-100/40 dark:border-green-700 dark:bg-green-900/30 px-3 py-2">
          <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">
            {t('logs.tabs.SUCCESS')}
          </div>
          <div className="text-lg font-semibold text-green-700 dark:text-green-400 tabular-nums">
            {successCount}
          </div>
        </div>
        <div className="rounded-xl border border-red-200 dark:border-red-700 bg-red-50 dark:bg-red-900/40/80 px-3 py-2">
          <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">
            {t('logs.tabs.FAILED')}
          </div>
          <div className="text-lg font-semibold text-red-600 dark:text-red-400 tabular-nums">
            {failedRunCount}
          </div>
        </div>
        <div className="rounded-xl border border-blue-200 dark:border-blue-700 bg-blue-50 dark:bg-blue-900/40/70 px-3 py-2">
          <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">
            {t('logs.tabs.SCHEDULED')}
          </div>
          <div className="text-lg font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
            {scheduledCount}
          </div>
        </div>
        <div className="rounded-xl border border-amber-200 dark:border-amber-700 bg-amber-50 dark:bg-amber-900/40/60 px-3 py-2">
          <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">
            {t('logs.tabs.SKIPPED')}
          </div>
          <div className="text-lg font-semibold text-amber-800 dark:text-amber-300 tabular-nums">
            {skippedCount}
          </div>
        </div>
      </div>

      {log.errorMessage && log.status === 'FAILED' ? (
        <div className="rounded-lg border border-red-200 dark:border-red-700 bg-red-50 dark:bg-red-900/40 px-3 py-2 text-sm text-red-800 dark:text-red-400 shrink-0">
          <span className="font-semibold">{t('logs.detail.error')}: </span>
          {log.errorMessage}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2 border-b border-border pb-2 shrink-0">
        {tabItems.map((tab) => (
          <Button
            key={tab.key}
            variant="none"
            onClick={() => setActiveTab(tab.key)}
            className={clsx(
              'px-3! py-1.5! rounded-lg! text-sm! font-medium transition-colors border cursor-pointer',
              activeTab === tab.key
                ? 'bg-primarylight text-white border-primarylight'
                : 'bg-card text-muted-foreground border-border hover:bg-muted/50'
            )}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {activeTab === 'steps' && (
        <div className="flex flex-col gap-2 min-h-0">
          {traceRows.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t('logs.detail.noStepResults')}
            </p>
          ) : (
            <ul className="flex flex-col gap-2 list-none p-0 m-0">
              {traceRows.map((row) => {
                if (row.kind === 'trigger') {
                  const { definition: def, displayNumber, rowKey } = row;
                  const expanded = expandedRows.has(rowKey);
                  const props =
                    (def.properties as Record<string, unknown>) ?? {};

                  return (
                    <li
                      key={rowKey}
                      className="border border-border rounded-xl bg-card overflow-hidden"
                    >
                      <Button
                        variant="none"
                        onClick={() => toggleRow(rowKey)}
                        parentClassName="w-full"
                        className="cursor-pointer flex items-center gap-2! px-3! py-2.5! text-left justify-start! hover:bg-muted/50/80 transition-colors"
                      >
                        <span className="inline-flex w-7 shrink-0 items-center gap-1">
                          <span
                            className="w-2 h-2 rounded-full shrink-0 bg-green-600 dark:bg-green-500"
                            aria-hidden
                          />
                          <span
                            className={clsx(
                              'inline-flex w-4 h-4 shrink-0 items-center justify-center text-muted-foreground transition-transform',
                              expanded ? 'rotate-0' : '-rotate-90'
                            )}
                          >
                            <Icon
                              name="downarrow"
                              className="w-2.5 h-1.5 shrink-0"
                            />
                          </span>
                        </span>
                        <StepTypeIcon stepType="TRIGGER" />
                        <span className="font-semibold text-sm text-muted-foreground shrink-0">
                          #{displayNumber}
                        </span>
                        <span className="font-medium text-sm text-foreground min-w-0 flex-1 truncate">
                          {def.label || t('logs.detail.triggerFallback')}
                        </span>
                        <span className="text-muted-foreground text-xs shrink-0 hidden sm:inline">
                          (TRIGGER)
                        </span>
                        <span className="text-10px font-semibold px-2 py-0.5 rounded-full border shrink-0 bg-green-100 border-green-300 text-green-700 dark:bg-green-900/40 dark:border-green-700 dark:text-green-400">
                          {t('logs.tabs.SUCCESS')}
                        </span>
                      </Button>
                      {expanded ? (
                        <div className="border-t border-border bg-muted/50/50 px-3 py-3 text-sm space-y-3">
                          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs">
                            <div className="flex gap-2">
                              <dt className="text-muted-foreground font-medium shrink-0">
                                {t('logs.detail.type')}
                              </dt>
                              <dd className="text-muted-foreground">
                                {stepTypeLabel('TRIGGER')}
                              </dd>
                            </div>
                            {def.id ? (
                              <div className="flex gap-2 sm:col-span-2">
                                <dt className="text-muted-foreground font-medium shrink-0">
                                  {t('logs.detail.stepId')}
                                </dt>
                                <dd className="text-muted-foreground font-mono break-all">
                                  {def.id}
                                </dd>
                              </div>
                            ) : null}
                          </dl>
                          <StepPropertiesTable
                            title={t('logs.detail.stepProperties')}
                            properties={props}
                            userNames={userNames}
                            targetObject={workflow?.targetObject}
                          />
                        </div>
                      ) : null}
                    </li>
                  );
                }

                const s = row.step;
                const { resultIndex, displayNumber, rowKey, definition } = row;
                const expanded = expandedRows.has(rowKey);
                const isFailedStep =
                  resultIndex === failedResultIndex && log.status === 'FAILED';
                const isHalted = Boolean(s.haltBranch);
                const isSkipped = Boolean(s.skipped);
                const isScheduledStep =
                  canonicalStepType(s.type) === 'SCHEDULE' &&
                  isHalted &&
                  Boolean(s.scheduledFor || s.scheduledJobId);
                const dotColor = isFailedStep
                  ? 'bg-red-500'
                  : isSkipped || isHalted
                    ? 'bg-amber-500'
                    : 'bg-green-600 dark:bg-green-500';
                let rowBadge = t('logs.tabs.SUCCESS');
                let rowBadgeClass =
                  'bg-green-100 border-green-300 text-green-700 dark:text-green-400 dark:bg-green-900/40 dark:border-green-700 dark:text-green-400';
                if (isSkipped) {
                  rowBadge = t('logs.tabs.SKIPPED');
                  rowBadgeClass =
                    'bg-amber-50 dark:bg-amber-900/40 border-amber-200 dark:border-amber-700 text-amber-900 dark:text-amber-300';
                } else if (isHalted) {
                  rowBadge = isScheduledStep
                    ? t('logs.tabs.SCHEDULED')
                    : t('logs.tabs.HALTED');
                  rowBadgeClass =
                    'bg-amber-50 dark:bg-amber-900/40 border-amber-200 dark:border-amber-700 text-amber-900 dark:text-amber-300';
                } else if (isFailedStep) {
                  rowBadge = t('logs.tabs.FAILED');
                  rowBadgeClass =
                    'bg-red-100 border-red-200 dark:border-red-700 text-red-800 dark:text-red-400';
                }

                return (
                  <li
                    key={rowKey}
                    className="border border-border rounded-xl bg-card overflow-hidden"
                  >
                    <Button
                      variant="none"
                      onClick={() => toggleRow(rowKey)}
                      parentClassName="w-full"
                      className="cursor-pointer flex items-center gap-2! px-3! py-2.5! text-left justify-start! hover:bg-muted/50/80 transition-colors"
                    >
                      <span className="inline-flex w-7 shrink-0 items-center gap-1">
                        <span
                          className={clsx(
                            'w-2 h-2 rounded-full shrink-0',
                            dotColor
                          )}
                          aria-hidden
                        />
                        <span
                          className={clsx(
                            'inline-flex w-4 h-4 shrink-0 items-center justify-center text-muted-foreground transition-transform',
                            expanded ? 'rotate-0' : '-rotate-90'
                          )}
                        >
                          <Icon
                            name="downarrow"
                            className="w-2.5 h-1.5 shrink-0"
                          />
                        </span>
                      </span>
                      <StepTypeIcon stepType={s.type} />
                      <span className="font-semibold text-sm text-muted-foreground shrink-0">
                        #{displayNumber}
                      </span>
                      <span className="font-medium text-sm text-foreground min-w-0 flex-1 truncate">
                        {s.label || s.type}
                      </span>
                      <span className="text-muted-foreground text-xs shrink-0 hidden sm:inline">
                        ({s.type})
                      </span>
                      <span
                        className={clsx(
                          'text-10px font-semibold px-2 py-0.5 rounded-full border shrink-0',
                          rowBadgeClass
                        )}
                      >
                        {rowBadge}
                      </span>
                    </Button>
                    {expanded ? (
                      <div className="border-t border-border bg-muted/50/50 px-3 py-3 text-sm space-y-3">
                        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs">
                          <div className="flex gap-2">
                            <dt className="text-muted-foreground font-medium shrink-0">
                              {t('logs.detail.type')}
                            </dt>
                            <dd className="text-muted-foreground">
                              {stepTypeLabel(s.type)}
                            </dd>
                          </div>
                          <div className="flex gap-2 sm:col-span-2">
                            <dt className="text-muted-foreground font-medium shrink-0">
                              {t('logs.detail.stepId')}
                            </dt>
                            <dd className="text-muted-foreground font-mono break-all">
                              {s.stepId}
                            </dd>
                          </div>
                        </dl>
                        {definition ? (
                          <StepPropertiesTable
                            title={t('logs.detail.stepProperties')}
                            properties={
                              (definition.properties as Record<
                                string,
                                unknown
                              >) ?? {}
                            }
                            userNames={userNames}
                            targetObject={workflow?.targetObject}
                          />
                        ) : (
                          <p className="text-xs text-amber-900 dark:text-amber-300/90 bg-amber-50 dark:bg-amber-900/40 border border-amber-200 dark:border-amber-700 rounded-lg px-3 py-2">
                            {t('logs.detail.noMatchingStep', { type: s.type })}
                          </p>
                        )}
                        {isSkipped ? (
                          <p className="text-xs text-amber-800 dark:text-amber-300">
                            {t('logs.detail.skippedPrevious')}
                          </p>
                        ) : null}
                        {isHalted && !isSkipped ? (
                          <p className="text-xs text-amber-800 dark:text-amber-300">
                            {isScheduledStep
                              ? t('logs.detail.scheduledFor', {
                                  when: s.scheduledFor
                                    ? formatDateTime12Hour(s.scheduledFor)
                                    : t('logs.detail.laterExecution')
                                })
                              : t('logs.detail.branchStopped')}
                          </p>
                        ) : null}
                        {s.detail ? (
                          <div className="rounded-lg border border-border bg-card p-2 text-xs text-muted-foreground whitespace-pre-wrap">
                            <div className="text-10px font-semibold text-muted-foreground uppercase mb-1">
                              {t('logs.detail.outputDetail')}
                            </div>
                            {s.detail}
                          </div>
                        ) : null}
                        <ExecutionPayloadCard
                          title={t('logs.detail.template')}
                          payload={s.template}
                        />
                        <ExecutionPayloadCard
                          title={t('logs.detail.resolvedOutput')}
                          payload={s.resolved}
                        />
                        {isFailedStep && log.errorMessage ? (
                          <div className="rounded-lg border border-red-200 dark:border-red-700 bg-red-50 dark:bg-red-900/40 px-3 py-2 text-xs text-red-800 dark:text-red-400">
                            <span className="font-semibold">
                              {t('logs.detail.error')}:{' '}
                            </span>
                            {log.errorMessage}
                          </div>
                        ) : null}
                        {canRetry && isFailedStep ? (
                          <div>
                            <Button
                              variant="outline"
                              className="rounded-md! text-sm!"
                              isIconFirst
                              icon={<Icon name="reset" className="w-4 h-4" />}
                              title={t('logs.detail.retryFromHereTitle')}
                              onClick={(e) => {
                                e.stopPropagation();
                                onRetryClick();
                              }}
                            >
                              {t('logs.detail.retryFromHere')}
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {activeTab === 'trigger' &&
        (hasTriggerContext ? (
          <TriggerContextReadable
            data={triggerCtx}
            userNames={userNames}
            roleNames={roleNames}
            targetObject={workflow?.targetObject}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            {t('logs.detail.noTriggerContext')}
          </p>
        ))}

      {activeTab === 'raw' && (
        <div className="flex flex-col gap-2">
          <div className="flex justify-end">
            <Button
              variant="outline"
              className="text-sm! rounded-md!"
              onClick={copyRawJson}
            >
              {rawCopied ? t('logs.detail.copied') : t('logs.detail.copy')}
            </Button>
          </div>
          <div className="bg-muted/50 rounded-lg border border-border p-4 font-mono text-[11px] overflow-auto max-h-[min(50vh,420px)]">
            <pre className="text-muted-foreground whitespace-pre-wrap wrap-break-word m-0">
              {rawJson}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};

export default WorkflowLogDetail;

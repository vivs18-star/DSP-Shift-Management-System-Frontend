import React from 'react';

import { UserDTO } from '@api/types/user.dto';
import ClientFormSectionHeading from '@features/admin/Clients/components/ClientFormSectionHeading';
import Icon from '@lib/Common/Icon';
import Tooltip from '@lib/Common/Tooltip';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import {
  normalizeUserStateCounties,
  parseHomeCountyFromUser,
  parseHomeStateFromUser
} from '@/constants/userStateCounties';

const TRUNCATED_LIST_LIMIT = 3;

function parseCommaSeparatedList(raw?: string | null): string[] {
  if (!raw?.trim()) return [];
  return raw
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
}

/** Comma-separated location or tag-like display values (deduped, order preserved). */
export function listItemsFromCommaField(raw?: string | null): string[] {
  return uniqueOrdered(parseCommaSeparatedList(raw));
}

function uniqueOrdered(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const key = item.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

export function resolveViewUserStateItems(user: UserDTO): string[] {
  const home = parseHomeStateFromUser(user);
  if (home) return [home];

  const fromJson = normalizeUserStateCounties(user.stateCounties ?? undefined);
  if (fromJson.length > 0) {
    return uniqueOrdered(fromJson.map((entry) => entry.state));
  }

  return uniqueOrdered(parseCommaSeparatedList(user.state));
}

export function resolveViewUserCountyItems(user: UserDTO): string[] {
  const home = parseHomeCountyFromUser(user);
  if (home) return [home];

  const fromJson = normalizeUserStateCounties(user.stateCounties ?? undefined);
  if (fromJson.length > 0) {
    return uniqueOrdered(fromJson.flatMap((entry) => entry.counties));
  }

  return uniqueOrdered(parseCommaSeparatedList(user.county));
}

export function TruncatedDetailListField({
  label,
  items,
  emptyLabel
}: {
  label: string;
  items: string[];
  emptyLabel: string;
}) {
  const { t } = useTranslation('common');

  if (items.length === 0) {
    return <UserDetailField label={label} value={emptyLabel} muted />;
  }

  if (items.length <= TRUNCATED_LIST_LIMIT) {
    return <UserDetailField label={label} value={items.join(', ')} />;
  }

  const visible = items.slice(0, TRUNCATED_LIST_LIMIT);
  const hiddenCount = items.length - TRUNCATED_LIST_LIMIT;
  const summary = `${visible.join(', ')}, ${t('moreCount', { count: hiddenCount })}`;

  return (
    <div className="flex flex-col gap-1 min-w-0">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <Tooltip
        allowInModal
        placement="bottom-start"
        className="bg-primarybtn text-white rounded-lg p-2.5 shadow-2xl max-w-sm"
        content={
          <div className="flex max-h-64 min-w-48 flex-col items-stretch gap-1 overflow-y-auto pr-1 [scrollbar-width:thin]">
            {items.map((item, index) => (
              <span
                key={`${index}-${item}`}
                className="text-xs leading-4 text-white"
              >
                {item}
              </span>
            ))}
          </div>
        }
      >
        <span
          tabIndex={0}
          className="text-sm font-semibold text-foreground cursor-default line-clamp-2"
        >
          {summary}
        </span>
      </Tooltip>
    </div>
  );
}

export function UserModalSectionHeading({ title }: { title: string }) {
  return <ClientFormSectionHeading title={title} className="mb-1" />;
}

export function UserDetailField({
  label,
  value,
  muted
}: {
  label: string;
  value: React.ReactNode;
  muted?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1 min-w-0">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <span
        className={clsx(
          'text-sm break-words',
          muted
            ? 'font-medium text-muted-foreground'
            : 'font-semibold text-foreground'
        )}
      >
        {value ?? '—'}
      </span>
    </div>
  );
}

export function ViewUserModalTitle({
  title,
  badgeLabel
}: {
  title: string;
  badgeLabel: string;
}) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <h3 className="truncate text-base font-semibold leading-6 text-foreground sm:text-lg">
        {title}
      </h3>
      <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-medium text-muted-foreground">
        <Icon name="lock" className="icon-wrapper w-3.5 h-3.5" />
        {badgeLabel}
      </span>
    </div>
  );
}

export function UserViewOnlyFooter({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2 border-t border-border pt-4 text-xs text-muted-foreground">
      <Icon name="info" className="icon-wrapper w-4 h-4 shrink-0 mt-0.5" />
      <p>{message}</p>
    </div>
  );
}

export function UserModalRoleHint({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-1.5 text-xs text-muted-foreground -mt-1">
      <Icon name="info" className="icon-wrapper w-3.5 h-3.5 shrink-0 mt-0.5" />
      <span>{children}</span>
    </p>
  );
}

export function AssignedClientPills({
  clientIds,
  labelById
}: {
  clientIds: string[];
  labelById: Map<string, string>;
}) {
  if (!clientIds.length) {
    return null;
  }

  return (
    <div className="flex flex-wrap gap-2">
      {clientIds.map((id) => (
        <span
          key={id}
          className="inline-flex items-center rounded-md border border-border bg-muted/50 px-2.5 py-1 text-xs font-medium text-foreground"
        >
          {labelById.get(id) ?? id}
        </span>
      ))}
    </div>
  );
}

import { USER_ROLE } from '@api/types/user.dto';
import { formatRoleDisplayName } from '@helper/roleDisplayName';

import type { SupportTicketAssignee } from '@api/types/supportTickets.dto';
import type { OptionTypeGlobal } from '@lib/Common/Select';

export type SupportTicketAssigneeOption = OptionTypeGlobal & {
  kind?: 'user' | 'group';
  roleName?: string;
  roleSlug?: string;
  email?: string;
  /** True when another user shares the same display name. */
  isAmbiguousName?: boolean;
  isCurrentUser?: boolean;
};

type BuildAssigneeOptionsConfig = {
  currentUserId?: string;
  /** Translated suffix marking the signed-in user, e.g. "You". */
  currentUserLabel?: string;
};

const ASSIGNEE_ROLE_CHIP_STYLES: Record<string, string> = {
  DSP: 'bg-dsp-qa-messages-icon/12 text-primary ring-1 ring-inset ring-dsp-qa-messages-icon/30 dark:bg-dsp-qa-messages-icon/22 dark:text-foreground dark:ring-dsp-qa-messages-icon/40',
  CARE_COORDINATOR:
    'bg-accent-warm/16 text-primary ring-1 ring-inset ring-accent-warm/35 dark:bg-accent-warm/18 dark:text-foreground dark:ring-accent-warm/40',
  ADMIN:
    'bg-dsp-stat-blue/12 text-primary ring-1 ring-inset ring-dsp-stat-blue/30 dark:bg-dsp-stat-blue/18 dark:text-foreground dark:ring-dsp-stat-blue/40',
  SUPERADMIN:
    'bg-primary/10 text-primary ring-1 ring-inset ring-primary/25 dark:bg-dsp-link/15 dark:text-dsp-link dark:ring-dsp-link/30',
  GROUP:
    'bg-dsp-cta/12 text-primary ring-1 ring-inset ring-dsp-cta/30 dark:bg-dsp-link/15 dark:text-dsp-link dark:ring-dsp-link/30',
  CLIENT:
    'bg-info/16 text-primary ring-1 ring-inset ring-info/35 dark:bg-info/22 dark:text-foreground dark:ring-info/40'
};

const INELIGIBLE_ASSIGNEE_ROLE_SLUGS = new Set<string>([
  USER_ROLE.DSP,
  USER_ROLE.CARE_COORDINATOR
]);

export const isEligibleSupportTicketAssignee = (roleSlug?: string | null) => {
  const slug = roleSlug?.toUpperCase() ?? '';
  if (!slug) return false;
  if (slug === USER_ROLE.ADMIN || slug === USER_ROLE.SUPERADMIN) {
    return true;
  }
  return !INELIGIBLE_ASSIGNEE_ROLE_SLUGS.has(slug);
};

export const getAssigneeRoleChipClass = (roleSlug?: string): string => {
  const slug = roleSlug?.toUpperCase() ?? '';
  return (
    ASSIGNEE_ROLE_CHIP_STYLES[slug] ??
    'bg-muted text-muted-foreground ring-1 ring-inset ring-border dark:bg-muted/50 dark:text-foreground/70'
  );
};

export const getAssigneeRoleLabel = (
  roleName?: string,
  roleSlug?: string
): string => formatRoleDisplayName(roleName, roleSlug);

const getDisplayName = (user: SupportTicketAssignee): string =>
  `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() ||
  user.email ||
  String(user.id ?? '');

export const buildAssigneeOptions = (
  rawUsers: SupportTicketAssignee[],
  { currentUserId, currentUserLabel = 'You' }: BuildAssigneeOptionsConfig = {}
): SupportTicketAssigneeOption[] => {
  // The assignee payload is not validated; a non-list or null entries must
  // not crash the ticket detail page that builds these options (#1071).
  const users = Array.isArray(rawUsers)
    ? rawUsers.filter(
        (user): user is SupportTicketAssignee =>
          typeof user === 'object' && user !== null
      )
    : [];

  const nameCounts = users.reduce<Record<string, number>>((counts, user) => {
    const name = getDisplayName(user).toLowerCase();
    counts[name] = (counts[name] ?? 0) + 1;
    return counts;
  }, {});

  const options = users.map((user) => {
    const name = getDisplayName(user);
    const isGroup = user.kind === 'group' || user.role?.slug === 'GROUP';
    const isCurrentUser =
      !isGroup && Boolean(currentUserId) && user.id === currentUserId;
    // Same-named users (common with seeded accounts) are indistinguishable in
    // the queue and picker, so fall back to the email to tell them apart.
    const isAmbiguousName =
      !isGroup && (nameCounts[name.toLowerCase()] ?? 0) > 1;

    const suffix = isCurrentUser
      ? ` (${currentUserLabel})`
      : isAmbiguousName && user.email
        ? ` (${user.email})`
        : '';

    return {
      label: `${name}${suffix}`,
      value: user.id,
      kind: isGroup ? ('group' as const) : ('user' as const),
      roleName: user.role?.name,
      roleSlug: user.role?.slug,
      email: user.email ?? undefined,
      isAmbiguousName,
      isCurrentUser
    };
  });

  // Groups first, then self, then everyone else.
  return options.sort((a, b) => {
    if (a.kind === 'group' && b.kind !== 'group') return -1;
    if (b.kind === 'group' && a.kind !== 'group') return 1;
    return Number(b.isCurrentUser) - Number(a.isCurrentUser);
  });
};

/** Match assignee/requester selects by label, email, or role — not label alone. */
export const filterAssigneeOption = (
  option: { data: SupportTicketAssigneeOption | OptionTypeGlobal },
  rawInput: string
): boolean => {
  if (!rawInput) return true;
  const data = option.data as SupportTicketAssigneeOption;
  const query = rawInput.toLowerCase();
  const label = data.label?.toLowerCase() ?? '';
  const email = data.email?.toLowerCase() ?? '';
  const roleName = data.roleName?.toLowerCase() ?? '';
  const roleSlug = data.roleSlug?.toLowerCase() ?? '';
  return (
    label.includes(query) ||
    email.includes(query) ||
    roleName.includes(query) ||
    roleSlug.includes(query)
  );
};

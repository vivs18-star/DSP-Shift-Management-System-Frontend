import type { OptionTypeGlobal } from '@lib/Common/Select';

export type WorkflowUserOptionRow = {
  id: string;
  firstName?: string;
  lastName?: string;
  email?: string;
};

export function normalizeUserOptionsResponse(
  data: unknown
): WorkflowUserOptionRow[] {
  if (Array.isArray(data)) {
    return data as WorkflowUserOptionRow[];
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
    return (data as { rows: WorkflowUserOptionRow[] }).rows;
  }
  return [];
}

export function userToSelectOption(u: WorkflowUserOptionRow): OptionTypeGlobal {
  const name = `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim();
  return {
    value: u.id,
    label: name || u.email || u.id
  };
}

export function dedupeUserOptions(
  users: WorkflowUserOptionRow[]
): WorkflowUserOptionRow[] {
  const seen = new Set<string>();
  return users.filter((u) => {
    if (!u.id || seen.has(u.id)) return false;
    seen.add(u.id);
    return true;
  });
}

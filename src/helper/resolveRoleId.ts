import type { RoleDto } from '@api/repositories/roles';

/** Map a role slug (system or custom) to the org role UUID. */
export function resolveRoleIdBySlug(
  slug: string | undefined | null,
  roles: RoleDto[] | undefined
): string | undefined {
  if (!slug?.trim() || !roles?.length) return undefined;
  const normalized = slug.trim();
  return roles.find((role) => role.slug === normalized)?.id;
}

/** Resolve multiple slugs to role UUIDs (unknown slugs are skipped). */
export function resolveRoleIdsBySlugs(
  slugs: string[],
  roles: RoleDto[] | undefined
): string[] {
  if (!roles?.length || !slugs.length) return [];
  const out: string[] = [];
  for (const slug of slugs) {
    const id = resolveRoleIdBySlug(slug, roles);
    if (id) out.push(id);
  }
  return out;
}

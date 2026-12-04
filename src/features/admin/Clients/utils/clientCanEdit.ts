/**
 * Reads the `canEdit` flag returned by `GET /patient/:id` (the View Client
 * response). The API resolves it from the caller's role and RBAC
 * `CLIENTS.canEdit`; it drives whether the View Client screen shows its Edit
 * button. Anything other than an explicit `true` (missing flag, older API,
 * unexpected payload) hides the button.
 */
export function resolveClientCanEdit(payload: unknown): boolean {
  if (!payload || typeof payload !== 'object') return false;
  const outer = payload as Record<string, unknown>;
  const record =
    outer.data && typeof outer.data === 'object' && !Array.isArray(outer.data)
      ? (outer.data as Record<string, unknown>)
      : outer;
  return record.canEdit === true;
}

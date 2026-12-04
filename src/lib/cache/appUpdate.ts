/**
 * Defers hard reloads when the API (or deploy) version changes mid-session.
 * Callers signal a pending update; the UI banner / navigation / idle path
 * applies it via {@link applyPendingAppUpdate}.
 */

type Listener = (pending: boolean) => void;

const listeners = new Set<Listener>();
const dirtyFormKeys = new Set<string>();

let updatePending = false;

export function isAppUpdatePending(): boolean {
  return updatePending;
}

export function subscribeAppUpdatePending(listener: Listener): () => void {
  listeners.add(listener);
  listener(updatePending);
  return () => {
    listeners.delete(listener);
  };
}

function emit(): void {
  for (const listener of listeners) {
    listener(updatePending);
  }
}

/** Mark that a newer app/API build is available — do not reload yet. */
export function signalAppUpdateAvailable(): void {
  if (updatePending) return;
  updatePending = true;
  emit();
}

/**
 * Opt-in dirty tracking so idle auto-reload does not wipe mid-form work.
 * Keys are arbitrary (route id, form name). Clear on unmount with dirty=false.
 */
export function setAppFormDirty(key: string, dirty: boolean): void {
  if (dirty) dirtyFormKeys.add(key);
  else dirtyFormKeys.delete(key);
}

export function hasDirtyAppForms(): boolean {
  return dirtyFormKeys.size > 0;
}

export function isLikelyEditingForm(): boolean {
  const el = document.activeElement;
  if (!el || el === document.body || el === document.documentElement) {
    return false;
  }
  if (
    el instanceof HTMLInputElement ||
    el instanceof HTMLTextAreaElement ||
    el instanceof HTMLSelectElement
  ) {
    return true;
  }
  if ((el as HTMLElement).isContentEditable) return true;
  return Boolean(
    (el as HTMLElement).closest?.('form, [role="dialog"], [data-rg-form]')
  );
}

/** Purge caches and reload. Idempotent per tab session once apply starts. */
export async function applyPendingAppUpdate(
  purgeAndReload: () => Promise<void>
): Promise<void> {
  if (!updatePending) return;
  updatePending = false;
  emit();
  await purgeAndReload();
}

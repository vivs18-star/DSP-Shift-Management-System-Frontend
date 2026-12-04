/**
 * Runs the pre-mount cache bootstrap without ever leaving the page white
 * (#1123).
 *
 * `main.tsx` used to `await bootstrapAppCache()` and simply stop when it
 * rejected (unreadable storage, a failing Cache Storage / service worker call)
 * or when it returned `false` because it asked for a reload that the browser
 * never carried out (webviews, blocked reloads, a reload racing a navigation).
 * In every one of those cases React was never mounted: no sidebar, header or
 * page, just an empty white viewport on whatever route was opened, e.g.
 * `/dsp/current-shift`.
 *
 * This resolves once the app should mount:
 * - right away when the bootstrap says so,
 * - right away when the bootstrap throws (log and mount the current build),
 * - after `hangTimeoutMs` when the bootstrap never settles,
 * - after `reloadGraceMs` when a reload was requested but the page is still
 *   here; a reload that does happen unloads the page before this fires.
 */
export type WaitForBootstrapOptions = {
  /** How long a requested reload may take before mounting anyway. */
  reloadGraceMs?: number;
  /** How long the bootstrap may hang before mounting anyway. */
  hangTimeoutMs?: number;
  onError?: (error: unknown) => void;
};

export const BOOTSTRAP_RELOAD_GRACE_MS = 5_000;
export const BOOTSTRAP_HANG_TIMEOUT_MS = 10_000;

const delay = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

export async function waitForBootstrap(
  bootstrap: () => Promise<boolean>,
  {
    reloadGraceMs = BOOTSTRAP_RELOAD_GRACE_MS,
    hangTimeoutMs = BOOTSTRAP_HANG_TIMEOUT_MS,
    onError
  }: WaitForBootstrapOptions = {}
): Promise<void> {
  let hangTimer: ReturnType<typeof setTimeout> | undefined;
  const hang = new Promise<'timeout'>((resolve) => {
    hangTimer = setTimeout(() => resolve('timeout'), hangTimeoutMs);
  });

  let outcome: 'mount' | 'reload' | 'timeout';
  try {
    outcome = await Promise.race([
      bootstrap().then((shouldMount) =>
        shouldMount ? ('mount' as const) : ('reload' as const)
      ),
      hang
    ]);
  } catch (error) {
    onError?.(error);
    return;
  } finally {
    clearTimeout(hangTimer);
  }

  if (outcome === 'reload') {
    await delay(reloadGraceMs);
  }
}

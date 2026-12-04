import { registerSW } from 'virtual:pwa-register';

import { signalAppUpdateAvailable } from '@/lib/cache/appUpdate';
import {
  CHUNK_ERROR_PATTERN,
  isChunkLoadError
} from '@/lib/cache/chunkLoadError';
import { canAttemptReload, markReloadAttempt } from '@/lib/cache/reloadGuard';
import { isNativeApp } from '@/platform';

const BUILD_ID_KEY = 'rg-build-id';
const CHUNK_RELOAD_KEY = 'rg-chunk-reload-attempted';
const BUILD_RELOAD_KEY = 'rg-build-reload-attempted';
const BFCACHE_RELOAD_KEY = 'rg-bfcache-reload-attempted';
const API_VERSION_RELOAD_KEY = 'rg-api-version-reload-attempted';
const LATEST_BUILD_RELOAD_KEY = 'rg-latest-build-reload-attempted';
const LATEST_BUILD_CHECK_TIMEOUT_MS = 2000;
const ENTRY_SCRIPT_SELECTOR = 'script[type="module"][src*="/assets/"]';

export function getAppBuildId(): string {
  return import.meta.env.VITE_APP_BUILD_ID ?? 'dev';
}

async function deleteAllCaches(): Promise<void> {
  if (!('caches' in window)) return;
  const keys = await caches.keys();
  await Promise.all(keys.map((key) => caches.delete(key)));
}

async function unregisterServiceWorkers(): Promise<void> {
  if (!('serviceWorker' in navigator)) return;
  const registrations = await navigator.serviceWorker.getRegistrations();
  await Promise.all(registrations.map((reg) => reg.unregister()));
}

/** Wipe Workbox/runtime caches and optionally unregister SW (new deploy). */
export async function purgeStaleAppCaches(options?: {
  unregisterServiceWorker?: boolean;
}): Promise<void> {
  await deleteAllCaches();
  if (options?.unregisterServiceWorker) {
    await unregisterServiceWorkers();
  }
}

/**
 * Purge caches and reload once per tab session so a stale route chunk is
 * fetched from the current deploy. Also called by the route error boundary,
 * because a lazy route that fails to load is caught by React and never
 * reaches the global `unhandledrejection` listener below.
 */
export async function recoverFromStaleAssets(): Promise<void> {
  // Offline: cannot fetch replacement chunks — keep cached assets for DSP shift flows.
  if (!navigator.onLine) {
    return;
  }
  // Time-boxed guard (#1071): blocks a reload loop, but a later deploy in the
  // same tab can still recover instead of stranding the user on the error
  // screen for the rest of the session.
  if (!canAttemptReload(CHUNK_RELOAD_KEY)) {
    return;
  }
  markReloadAttempt(CHUNK_RELOAD_KEY);
  await purgeStaleAppCaches({ unregisterServiceWorker: true });
  window.location.reload();
}

function setupChunkLoadRecovery(): void {
  // Vite reports a route's JS/CSS preload that failed after a deploy here
  // before the lazy import rejects (#1071). Start the reload onto the current
  // build right away; the error still reaches the route boundary, which asks
  // for the same (guarded) recovery.
  window.addEventListener('vite:preloadError', () => {
    void recoverFromStaleAssets();
  });

  window.addEventListener('unhandledrejection', (event) => {
    if (!isChunkLoadError(event.reason)) return;
    event.preventDefault();
    void recoverFromStaleAssets();
  });

  window.addEventListener(
    'error',
    (event) => {
      if (!event.message || !CHUNK_ERROR_PATTERN.test(event.message)) return;
      void recoverFromStaleAssets();
    },
    true
  );
}

function setupServiceWorkerUpdates(): void {
  if (!import.meta.env.PROD) return;

  registerSW({
    immediate: true,
    onRegisteredSW(_swUrl: string, registration?: ServiceWorkerRegistration) {
      if (!registration) return;

      const checkForUpdate = () => {
        void registration.update();
      };

      checkForUpdate();
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          checkForUpdate();
        }
      });
      window.setInterval(checkForUpdate, 60 * 60 * 1000);
    },
    onOfflineReady() {
      // offline shell ready
    }
  });
}

/**
 * Called by the Axios response interceptor when the API's `X-App-Version`
 * header changes mid-session — indicates a backend (and likely frontend)
 * deploy happened while the user had the app open.
 *
 * Does **not** reload immediately (that wiped mid-form work). Signals an
 * "Update available" banner; {@link applyReloadForNewVersion} runs on
 * explicit Reload, navigation, or idle with no dirty form.
 */
export function reloadForNewVersion(): void {
  if (isNativeApp() || !navigator.onLine) return;
  if (sessionStorage.getItem(API_VERSION_RELOAD_KEY)) return;
  signalAppUpdateAvailable();
}

/** Purge caches + SW and reload once per tab session (user opted in / safe). */
export async function applyReloadForNewVersion(): Promise<void> {
  if (isNativeApp() || !navigator.onLine) return;
  if (sessionStorage.getItem(API_VERSION_RELOAD_KEY)) {
    window.location.reload();
    return;
  }
  sessionStorage.setItem(API_VERSION_RELOAD_KEY, '1');
  await purgeStaleAppCaches({ unregisterServiceWorker: true });
  window.location.reload();
}

function entryScriptPath(doc: Document): string | null {
  const src = doc
    .querySelector<HTMLScriptElement>(ENTRY_SCRIPT_SELECTOR)
    ?.getAttribute('src');
  if (!src) return null;
  return new URL(src, window.location.origin).pathname;
}

/**
 * The service worker serves its saved index.html before it checks for an
 * update, so the first open after a deploy would run the previous build.
 * Compare against the live index.html (the query string skips the precache)
 * and reload once when they differ.
 */
async function isRunningLatestBuild(): Promise<boolean> {
  if (!import.meta.env.PROD || !navigator.onLine) return true;
  if (!canAttemptReload(LATEST_BUILD_RELOAD_KEY)) return true;

  const current = entryScriptPath(document);
  if (!current) return true;

  const controller = new AbortController();
  const timer = window.setTimeout(
    () => controller.abort(),
    LATEST_BUILD_CHECK_TIMEOUT_MS
  );
  try {
    const res = await fetch(`/index.html?rg-build-check=${Date.now()}`, {
      cache: 'no-store',
      signal: controller.signal
    });
    if (!res.ok) return true;
    const html = await res.text();
    const latest = entryScriptPath(
      new DOMParser().parseFromString(html, 'text/html')
    );
    return !latest || latest === current;
  } catch {
    return true;
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Ensures each deploy busts stale SW/asset caches.
 * Returns false when a reload was triggered (caller should not mount React).
 */
export async function bootstrapAppCache(): Promise<boolean> {
  // Native builds bundle their assets and update through the stores: no service worker or deploy reloads.
  if (isNativeApp()) return true;

  const buildId = getAppBuildId();
  const previousBuildId = localStorage.getItem(BUILD_ID_KEY);

  if (previousBuildId && previousBuildId !== buildId) {
    localStorage.setItem(BUILD_ID_KEY, buildId);
    // One reload per deploy (time-boxed guard, #1071). If reload is ignored
    // (webview) or the new assets still fail, mount anyway instead of a blank
    // screen / loop.
    if (canAttemptReload(BUILD_RELOAD_KEY)) {
      markReloadAttempt(BUILD_RELOAD_KEY);
      await purgeStaleAppCaches({ unregisterServiceWorker: true });
      window.location.reload();
      return false;
    }
  } else {
    localStorage.setItem(BUILD_ID_KEY, buildId);
  }

  if (!(await isRunningLatestBuild())) {
    markReloadAttempt(LATEST_BUILD_RELOAD_KEY);
    await purgeStaleAppCaches({ unregisterServiceWorker: true });
    window.location.reload();
    return false;
  }

  setupChunkLoadRecovery();
  setupServiceWorkerUpdates();

  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    if (sessionStorage.getItem(BFCACHE_RELOAD_KEY)) return;
    sessionStorage.setItem(BFCACHE_RELOAD_KEY, '1');
    void purgeStaleAppCaches().then(() => window.location.reload());
  });

  return true;
}

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PropsWithChildren
} from 'react';

import Button from '@lib/Common/Button';
import { useTranslation } from 'react-i18next';
import { Outlet, useLocation } from 'react-router-dom';

import { applyReloadForNewVersion } from '@/lib/cache/appCacheBootstrap';
import {
  applyPendingAppUpdate,
  hasDirtyAppForms,
  isLikelyEditingForm,
  subscribeAppUpdatePending
} from '@/lib/cache/appUpdate';

/**
 * CSS custom property holding the update banner's rendered height (unset when
 * hidden). Fixed full-screen shells use `top-[var(--app-update-banner-height,0px)]`.
 */
export const APP_UPDATE_BANNER_HEIGHT_VAR = '--app-update-banner-height';

/** Idle this long with no dirty form → apply pending update. */
const IDLE_RELOAD_MS = 90_000;

/**
 * QA/dev trigger: opening any page with `?show-update-banner=1` shows the
 * banner exactly as a real update would, without a pending update. Its Reload
 * does a plain reload (with the parameter removed). No auto-apply on
 * navigation or idle in this preview mode.
 */
export const APP_UPDATE_BANNER_PREVIEW_PARAM = 'show-update-banner';

const isPreviewRequested = (search: string): boolean => {
  const value = new URLSearchParams(search).get(
    APP_UPDATE_BANNER_PREVIEW_PARAM
  );
  return value === '1' || value === 'true';
};

const reloadWithoutPreviewParam = () => {
  const url = new URL(window.location.href);
  url.searchParams.delete(APP_UPDATE_BANNER_PREVIEW_PARAM);
  window.location.replace(url.toString());
};

/**
 * Surfaces API/deploy version changes as an "Update available" banner instead
 * of hard-reloading mid-form. Applies the update when the user clicks Reload,
 * navigates to another route, or sits idle with no dirty form.
 */
export const AppUpdateProvider = ({ children }: PropsWithChildren) => {
  const { t } = useTranslation('common');
  const location = useLocation();
  const [pending, setPending] = useState(false);
  const [applying, setApplying] = useState(false);
  // Read once on mount (the provider wraps every route, so it survives
  // in-app navigation and the preview stays visible on every page).
  const [preview] = useState(() =>
    typeof window === 'undefined'
      ? false
      : isPreviewRequested(location.search || window.location.search)
  );
  const showBanner = pending || preview;
  const locationKeyRef = useRef<string | null>(null);

  useEffect(() => subscribeAppUpdatePending(setPending), []);

  const applyUpdate = useCallback(async () => {
    if (applying) return;
    setApplying(true);
    try {
      await applyPendingAppUpdate(() => applyReloadForNewVersion());
    } catch {
      setApplying(false);
    }
  }, [applying]);

  // Reload once the user leaves the current route (safe; they already navigated).
  // Pathname only: tabs and filters live in the query string on the same page.
  useEffect(() => {
    const key = location.pathname;
    if (locationKeyRef.current === null) {
      locationKeyRef.current = key;
      return;
    }
    if (locationKeyRef.current === key) return;
    locationKeyRef.current = key;
    if (!pending || applying) return;
    void applyUpdate();
  }, [location.pathname, pending, applying, applyUpdate]);

  // Idle + clean form → apply without interrupting typing.
  useEffect(() => {
    if (!pending || applying) return;

    let idleTimer: number | undefined;

    const clearIdle = () => {
      if (idleTimer !== undefined) window.clearTimeout(idleTimer);
      idleTimer = undefined;
    };

    const armIdle = () => {
      clearIdle();
      idleTimer = window.setTimeout(() => {
        if (hasDirtyAppForms() || isLikelyEditingForm()) {
          armIdle();
          return;
        }
        void applyUpdate();
      }, IDLE_RELOAD_MS);
    };

    const onActivity = () => armIdle();

    armIdle();
    const opts: AddEventListenerOptions = { passive: true };
    window.addEventListener('pointerdown', onActivity, opts);
    window.addEventListener('keydown', onActivity, opts);
    window.addEventListener('scroll', onActivity, opts);
    document.addEventListener('visibilitychange', onActivity);

    return () => {
      clearIdle();
      window.removeEventListener('pointerdown', onActivity);
      window.removeEventListener('keydown', onActivity);
      window.removeEventListener('scroll', onActivity);
      document.removeEventListener('visibilitychange', onActivity);
    };
  }, [pending, applying, applyUpdate]);

  // The app shell is `fixed inset-0`, so a banner in document flow cannot push
  // it down. Publish the banner height as a CSS variable the shell (and other
  // top-anchored fixed surfaces) offset their `top` by, so the header is never
  // covered while the banner shows.
  const bannerRef = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const root = document.documentElement;
    const el = bannerRef.current;
    if (!showBanner || !el) {
      root.style.removeProperty(APP_UPDATE_BANNER_HEIGHT_VAR);
      return;
    }
    const publish = () => {
      // offsetHeight is in the element's own CSS pixels (unaffected by the UI
      // scale `zoom` on <html>), which is the unit the shell's `top` uses, so
      // the offset matches the banner at every UI scale. Fall back to the
      // rendered rect where layout metrics are unavailable.
      const measured =
        el.offsetHeight > 0
          ? el.offsetHeight
          : el.getBoundingClientRect().height;
      const height = Math.max(0, Math.ceil(measured));
      root.style.setProperty(APP_UPDATE_BANNER_HEIGHT_VAR, `${height}px`);
    };
    publish();
    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(publish);
      observer.observe(el);
    }
    window.addEventListener('resize', publish);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', publish);
      root.style.removeProperty(APP_UPDATE_BANNER_HEIGHT_VAR);
    };
  }, [showBanner]);

  const onReload = () => {
    if (pending) {
      void applyUpdate();
      return;
    }
    reloadWithoutPreviewParam();
  };

  return (
    <>
      {showBanner ? (
        <div
          ref={bannerRef}
          data-testid="app-update-banner"
          role="status"
          className="sticky top-0 z-[11000] flex flex-wrap items-center justify-center gap-3 border-b border-amber-700/30 bg-amber-50 px-4 py-2 text-sm text-amber-950 dark:border-amber-400/20 dark:bg-amber-950 dark:text-amber-50"
        >
          <span>{t('appUpdate.message')}</span>
          <Button
            type="button"
            variant="filled"
            title={t('appUpdate.reload')}
            isDisabled={applying}
            isLoading={applying}
            onClick={onReload}
            className="!min-h-0 !px-3 !py-1.5 !text-sm"
          />
        </div>
      ) : null}
      {children}
    </>
  );
};

/** Root router layout: banner + nested routes. */
export const AppUpdateLayout = () => (
  <AppUpdateProvider>
    <Outlet />
  </AppUpdateProvider>
);

export default AppUpdateProvider;

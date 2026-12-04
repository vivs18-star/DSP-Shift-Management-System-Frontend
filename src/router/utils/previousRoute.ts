// previousRoute.ts
let previousPath: string | null = null;

export function initPreviousRouteTracker() {
  previousPath = window.location.pathname;

  window.addEventListener('popstate', () => {
    previousPath = window.location.pathname;
  });

  // patch pushState & replaceState
  const pushState = history.pushState;
  const replaceState = history.replaceState;

  history.pushState = function (...args) {
    previousPath = window.location.pathname;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return pushState.apply(history, args as any);
  };

  history.replaceState = function (...args) {
    previousPath = window.location.pathname;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return replaceState.apply(history, args as any);
  };
}

export function getPreviousRoute() {
  return previousPath;
}

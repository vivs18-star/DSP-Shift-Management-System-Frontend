import { useSyncExternalStore } from 'react';

function subscribe(onStoreChange: () => void) {
  const observer = new MutationObserver(onStoreChange);
  observer.observe(document.body, {
    attributes: true,
    attributeFilter: ['class', 'data-modal-open-count']
  });
  return () => observer.disconnect();
}

function getSnapshot() {
  return document.body.classList.contains('modal-open');
}

function getServerSnapshot() {
  return false;
}

export function useIsAnyModalOpen(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

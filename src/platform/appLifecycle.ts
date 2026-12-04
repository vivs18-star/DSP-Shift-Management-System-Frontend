import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

type Unsubscribe = () => void;

/** Fires when the native app returns to the foreground. No-op on web. */
export function onAppResume(callback: () => void): Unsubscribe {
  if (!Capacitor.isNativePlatform()) {
    return () => undefined;
  }

  let removed = false;
  const handlePromise = App.addListener('appStateChange', ({ isActive }) => {
    if (isActive) callback();
  });
  return () => {
    if (removed) return;
    removed = true;
    void handlePromise.then((handle) => handle.remove());
  };
}

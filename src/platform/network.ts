import { Capacitor } from '@capacitor/core';
import { Network } from '@capacitor/network';

type Unsubscribe = () => void;

export async function getNetworkOnline(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) {
    return typeof navigator === 'undefined' ? true : navigator.onLine;
  }
  try {
    const status = await Network.getStatus();
    return status.connected;
  } catch {
    return navigator.onLine;
  }
}

export function onNetworkChange(
  callback: (online: boolean) => void
): Unsubscribe {
  if (!Capacitor.isNativePlatform()) {
    const handleOnline = () => callback(true);
    const handleOffline = () => callback(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }

  let removed = false;
  const handlePromise = Network.addListener('networkStatusChange', (status) =>
    callback(status.connected)
  );
  return () => {
    if (removed) return;
    removed = true;
    void handlePromise.then((handle) => handle.remove());
  };
}

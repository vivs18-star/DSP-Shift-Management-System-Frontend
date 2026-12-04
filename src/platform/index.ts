import { Capacitor } from '@capacitor/core';

export type AppPlatform = 'ios' | 'android' | 'web';

export const isNativeApp = (): boolean => Capacitor.isNativePlatform();

export const getPlatform = (): AppPlatform =>
  Capacitor.getPlatform() as AppPlatform;

export { getNetworkOnline, onNetworkChange } from './network';
export { onAppResume } from './appLifecycle';

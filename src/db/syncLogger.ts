type SyncLogLevel = 'info' | 'warn' | 'error';

type SyncLogEntry = {
  phase: 'upload' | 'download' | 'merge' | 'reconcile' | 'conflict';
  visitId?: string;
  deviceId?: string;
  message: string;
  conflictType?: 'tier1-server-wins' | 'tier2-lww' | 'tier3-user-choice';
  meta?: Record<string, unknown>;
};

function getDeviceId(): string {
  const KEY = 'rg_device_id';
  let id = localStorage.getItem(KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(KEY, id);
  }
  return id;
}

function log(level: SyncLogLevel, entry: SyncLogEntry): void {
  const payload = {
    ...entry,
    deviceId: entry.deviceId ?? getDeviceId(),
    timestamp: new Date().toISOString(),
    level
  };

  if (level === 'error') {
    console.error('[SyncLog]', payload);
  } else if (level === 'warn') {
    console.warn('[SyncLog]', payload);
  } else {
    console.info('[SyncLog]', payload);
  }
}

export const syncLogger = {
  info: (entry: SyncLogEntry) => log('info', entry),
  warn: (entry: SyncLogEntry) => log('warn', entry),
  error: (entry: SyncLogEntry) => log('error', entry),
  getDeviceId
};

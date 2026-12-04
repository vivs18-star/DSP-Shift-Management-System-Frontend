import { useOfflineSync } from '@hooks/useOfflineFormSync';
import { useTranslation } from 'react-i18next';

type SyncState = 'offline' | 'syncing' | 'synced' | 'saved-locally';

function resolveSyncState(ctx: {
  isOnline: boolean;
  isSyncing: boolean;
  synced: boolean;
  reconciled: boolean;
}): SyncState {
  if (!ctx.isOnline) return 'offline';
  if (ctx.isSyncing || !ctx.reconciled) return 'syncing';
  if (ctx.synced) return 'synced';
  return 'saved-locally';
}

const CHIP_STYLES: Record<SyncState, string> = {
  offline: 'bg-amber-100 text-amber-700',
  syncing: 'bg-blue-100 text-blue-700',
  synced: 'bg-green-100 text-green-700',
  'saved-locally': 'bg-gray-100 text-gray-600'
};

const CHIP_LABEL_KEYS: Record<SyncState, string> = {
  offline: 'currentShift.sync.offline',
  syncing: 'currentShift.sync.syncing',
  synced: 'currentShift.sync.synced',
  'saved-locally': 'currentShift.sync.savedLocally'
};

const SyncStatusChip = () => {
  const { t } = useTranslation('dsp');
  const ctx = useOfflineSync();
  const state = resolveSyncState(ctx);

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${CHIP_STYLES[state]}`}
    >
      {state === 'syncing' && (
        <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-blue-500" />
      )}
      {state === 'offline' && (
        <span className="inline-block h-2 w-2 rounded-full bg-amber-500" />
      )}
      {state === 'synced' && (
        <span className="inline-block h-2 w-2 rounded-full bg-green-500" />
      )}
      {t(CHIP_LABEL_KEYS[state])}
    </span>
  );
};

export default SyncStatusChip;

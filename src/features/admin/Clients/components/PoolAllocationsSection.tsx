import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  useGetClientPoolBalances,
  useUpsertPoolAllocations
} from '@api/patient';
import { useGetSystemConfigByCategory } from '@api/systemConfig';
import Button from '@lib/Common/Button';
import { useQueryClient } from '@tanstack/react-query';

import { showToast } from '@/helper';

import type { SystemConfigItem } from '@api/types/systemConfig.dto';

interface PoolAllocationsSectionProps {
  clientId: string;
  disabled?: boolean;
  hideTitle?: boolean;
}

const PoolAllocationsSection = ({
  clientId,
  disabled,
  hideTitle = false
}: PoolAllocationsSectionProps) => {
  const { data: poolConfigs } = useGetSystemConfigByCategory('HOURS_POOL');
  const pools = useMemo(
    () =>
      (poolConfigs as SystemConfigItem[] | undefined)?.filter(
        (p) => p.isActive
      ) ?? [],
    [poolConfigs]
  );

  const queryClient = useQueryClient();
  const { data: balances, isFetching: isBalancesFetching } =
    useGetClientPoolBalances(clientId, undefined, !!clientId);

  const [allocations, setAllocations] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);

  const { mutateAsync: saveAllocations, isPending } =
    useUpsertPoolAllocations();

  useEffect(() => {
    setDirty(false);
    setAllocations({});
  }, [clientId]);

  useEffect(() => {
    if (
      dirty ||
      !pools.length ||
      balances === undefined ||
      isBalancesFetching
    ) {
      return;
    }

    const poolRows = balances.pools ?? [];
    const initial: Record<string, string> = {};
    for (const pool of pools) {
      const key = pool.metadata?.key;
      if (!key) continue;
      const existing = poolRows.find((p) => p.poolKey === key);
      initial[key] = existing ? String(existing.allocated) : '0';
    }
    setAllocations(initial);
  }, [balances, pools, dirty, isBalancesFetching]);

  const handleChange = useCallback((key: string, value: string) => {
    setAllocations((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  }, []);

  const handleSave = useCallback(async () => {
    const entries = Object.entries(allocations).map(([poolKey, val]) => ({
      poolKey,
      monthlyAllocation: Number(val) || 0
    }));
    try {
      await saveAllocations({ clientId, allocations: entries });
      await queryClient.refetchQueries({
        queryKey: ['pool-balances', clientId]
      });
      setDirty(false);
      showToast('Pool allocations saved', 'SUCCESS');
    } catch {
      showToast('Failed to save pool allocations', 'ERROR');
    }
  }, [allocations, clientId, queryClient, saveAllocations]);

  if (!pools?.length) return null;

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-muted/20 p-4">
      <div className="flex items-center justify-between">
        {!hideTitle ? (
          <span className="text-sm font-semibold text-foreground">
            Per-Pool Monthly Allocations
          </span>
        ) : (
          <span />
        )}
        {dirty && (
          <Button
            type="button"
            variant="filled"
            onClick={handleSave}
            isLoading={isPending}
            className="text-xs h-8 px-3"
          >
            Save Pools
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {pools.map((pool) => {
          const key = pool.metadata?.key;
          if (!key) return null;
          const balance = balances?.pools.find((p) => p.poolKey === key);
          return (
            <div key={pool.id} className="flex flex-col gap-1">
              <label className="text-xs font-medium text-muted-foreground">
                {pool.label}
                {pool.metadata?.ratioLabel && (
                  <span className="ml-1 text-muted-foreground/60">
                    ({pool.metadata.ratioLabel as string})
                  </span>
                )}
              </label>
              <input
                type="number"
                min={0}
                step={0.25}
                value={allocations[key] ?? '0'}
                onChange={(e) => handleChange(key, e.target.value)}
                disabled={disabled}
                className="w-full rounded-md border border-border bg-card px-2.5 py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:opacity-50"
              />
              {balance && (
                <span className="text-[10px] text-muted-foreground">
                  Used: {balance.used.toFixed(1)} | Remaining:{' '}
                  {balance.remaining.toFixed(1)}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {balances && (
        <div className="flex gap-4 pt-2 border-t border-border/30 text-xs text-muted-foreground">
          <span>
            <strong>Total Available:</strong>{' '}
            {balances.totalAvailable.toFixed(1)}
          </span>
          <span>
            <strong>Used by RG:</strong> {balances.totalUsedByRg.toFixed(1)}
          </span>
          <span>
            <strong>Available for RG:</strong>{' '}
            {balances.totalAvailableForRg.toFixed(1)}
          </span>
        </div>
      )}
    </div>
  );
};

export default PoolAllocationsSection;

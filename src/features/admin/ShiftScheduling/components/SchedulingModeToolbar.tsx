import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { shiftSchedulingTokens } from '../utils/shiftSchedulingTokens';

import type { SchedulingScopeMode } from '../types';

type Props = {
  scopeMode: SchedulingScopeMode;
  onScopeModeChange: (mode: SchedulingScopeMode) => void;
  clientId: string;
  onClientIdChange: (id: string) => void;
  clientOptions: OptionTypeGlobal[];
  clientsLoading: boolean;
  dspId: string;
  onDspIdChange: (id: string) => void;
  dspOptions: OptionTypeGlobal[];
  dspsLoading: boolean;
};

const SCOPE_MODES: { key: SchedulingScopeMode; label: string }[] = [
  { key: 'client', label: 'By Client' },
  { key: 'dsp', label: 'By DSP' }
];

export default function SchedulingModeToolbar({
  scopeMode,
  onScopeModeChange,
  clientId,
  onClientIdChange,
  clientOptions,
  clientsLoading,
  dspId,
  onDspIdChange,
  dspOptions,
  dspsLoading
}: Props) {
  const { t } = useTranslation('shiftScheduling');

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 shadow-sm">
      <div className={shiftSchedulingTokens.scopeToolbarRow}>
        <div className={shiftSchedulingTokens.scopeToggleGroup}>
          {SCOPE_MODES.map((mode) => (
            <button
              key={mode.key}
              type="button"
              onClick={() => onScopeModeChange(mode.key)}
              className={clsx(
                shiftSchedulingTokens.scopeToggleButton,
                scopeMode === mode.key
                  ? shiftSchedulingTokens.viewPillActive
                  : shiftSchedulingTokens.viewPillIdle
              )}
            >
              {mode.label}
            </button>
          ))}
        </div>

        <div className={shiftSchedulingTokens.scopeSelectWrap}>
          {scopeMode === 'client' ? (
            <Select
              options={clientOptions}
              value={
                clientOptions.find((opt) => opt.value === clientId) ?? null
              }
              onChange={(val) => {
                const option = val as OptionTypeGlobal | null;
                onClientIdChange(option?.value ?? '');
              }}
              placeholder={
                clientsLoading
                  ? t('drawer.loadingClients')
                  : t('drawer.selectClient')
              }
              isLoading={clientsLoading}
              isClearable
              parentClassName="!gap-0 flex h-full w-full items-center"
              portalRootId={true}
            />
          ) : (
            <Select
              options={dspOptions}
              value={dspOptions.find((opt) => opt.value === dspId) ?? null}
              onChange={(val) => {
                const option = val as OptionTypeGlobal | null;
                onDspIdChange(option?.value ?? '');
              }}
              placeholder={
                dspsLoading
                  ? t('drawer.loadingDsps')
                  : t('dspSlotPicker.selectDsp')
              }
              isLoading={dspsLoading}
              isClearable
              parentClassName="!gap-0 flex h-full w-full items-center"
              portalRootId={true}
            />
          )}
        </div>
      </div>
    </div>
  );
}

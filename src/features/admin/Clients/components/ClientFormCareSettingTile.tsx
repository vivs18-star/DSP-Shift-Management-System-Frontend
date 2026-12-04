import type { ReactNode } from 'react';

import clsx from 'clsx';

type ClientFormCareSettingTileProps = {
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  highlighted?: boolean;
  readOnly?: boolean;
  enabledLabel?: string;
  disabledLabel?: string;
  children?: ReactNode;
};

const ClientFormCareSettingTile = ({
  title,
  description,
  checked,
  onChange,
  disabled,
  highlighted,
  readOnly,
  enabledLabel = 'Enabled',
  disabledLabel = 'Disabled',
  children
}: ClientFormCareSettingTileProps) => (
  <div
    className={clsx(
      'rounded-lg border p-3 h-full',
      highlighted || checked
        ? 'border-primary/40 bg-primary/5'
        : 'border-border bg-card'
    )}
  >
    {readOnly ? (
      <div className="flex h-full flex-col gap-2">
        <span
          className={clsx(
            'inline-flex w-fit rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide',
            checked
              ? 'bg-green-500/10 text-green-700 border border-green-500/40'
              : 'bg-primary/10 text-primary border border-primary/25'
          )}
        >
          {checked ? enabledLabel : disabledLabel}
        </span>
        <span className="block text-sm font-medium text-foreground">
          {title}
        </span>
        <span className="block text-xs font-normal leading-snug text-muted-foreground">
          {description}
        </span>
        {children}
      </div>
    ) : (
      <label className="flex h-full cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          className="checkbox_icon mt-0.5 size-4 shrink-0 appearance-none rounded-md border-2 border-border bg-input-background checked:border-primary checked:bg-primary focus:ring-2 focus:ring-primary/30 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
          checked={checked}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-foreground">
            {title}
          </span>
          <span className="mt-1 block text-xs font-normal leading-snug text-muted-foreground">
            {description}
          </span>
          {children}
        </span>
      </label>
    )}
  </div>
);

export default ClientFormCareSettingTile;

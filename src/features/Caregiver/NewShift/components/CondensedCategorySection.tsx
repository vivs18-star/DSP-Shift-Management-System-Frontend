import { useId, useMemo, type ReactNode } from 'react';

import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { groupItemsBySubcategory } from '../utils/shiftCarePlanSubcategories';

import type { ShiftCarePlanItemDTO } from '@api/types/shiftCarePlan.dto';
import type { SystemConfigLookupItem } from '@api/types/systemConfig.dto';

type Props = {
  categoryLabel: string;
  color: string;
  items: ShiftCarePlanItemDTO[];
  options: SystemConfigLookupItem[] | undefined;
  expanded: boolean;
  onToggle: () => void;
  hasInvalid: boolean;
  /** Header text class on the tinted panel background. */
  textClassName: string;
  /** Muted header text class on the tinted panel background. */
  mutedTextClassName: string;
  renderItems: (items: ShiftCarePlanItemDTO[]) => ReactNode;
  /** Shown under the expanded item list (e.g. the section summary field). */
  footer?: ReactNode;
};

/**
 * A condensed care plan category: a collapsed summary row that expands in
 * place into the full item list (accordion), instead of opening a popup.
 * Subcategories, when present, are shown as headings inside the list.
 */
export function CondensedCategorySection({
  categoryLabel,
  color,
  items,
  options,
  expanded,
  onToggle,
  hasInvalid,
  textClassName,
  mutedTextClassName,
  renderItems,
  footer
}: Props) {
  const { t } = useTranslation('dsp');
  const panelId = useId();

  const { hasSubcategories, groups } = useMemo(
    () =>
      groupItemsBySubcategory(
        items,
        options,
        t('newShift.carePlan.ungroupedItems')
      ),
    [items, options, t]
  );

  const pendingCount = items.filter(
    (item) => !item.status || item.status === 'PENDING'
  ).length;

  return (
    <div
      className={clsx(
        'rounded-2xl border',
        hasInvalid
          ? 'border-destructive ring-1 ring-destructive/40'
          : 'border-border'
      )}
      style={{ backgroundColor: color }}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        aria-controls={panelId}
        aria-label={t('newShift.carePlan.condensedOpen', {
          category: categoryLabel
        })}
        className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl p-3 text-left sm:p-4"
      >
        <span
          className={clsx(
            'min-w-0 text-xs font-semibold uppercase tracking-wider',
            hasInvalid ? 'text-destructive' : textClassName
          )}
        >
          {categoryLabel}
        </span>
        <span
          className={clsx(
            'flex shrink-0 items-center gap-2 text-xs',
            hasInvalid ? 'text-destructive' : mutedTextClassName
          )}
        >
          {t('newShift.carePlan.condensedItemCount', {
            count: items.length
          })}
          {pendingCount > 0
            ? ` · ${t('newShift.carePlan.condensedPendingCount', {
                count: pendingCount
              })}`
            : null}
          <Icon
            name="chevronDown"
            className={clsx(
              'h-4 w-4 transition-transform',
              expanded && 'rotate-180'
            )}
          />
        </span>
      </button>
      {expanded ? (
        <div
          id={panelId}
          data-testid="condensed-category-panel"
          className="px-3 pb-3 sm:px-4 sm:pb-4"
        >
          {hasSubcategories ? (
            <div className="flex flex-col gap-4">
              {groups.map((group) => (
                <section key={group.id} className="flex flex-col gap-2">
                  <h6
                    className={clsx(
                      'text-xs font-medium',
                      hasInvalid ? 'text-destructive' : mutedTextClassName
                    )}
                  >
                    {group.label}
                  </h6>
                  <ul className="flex flex-col gap-3">
                    {renderItems(group.items)}
                  </ul>
                </section>
              ))}
            </div>
          ) : (
            <ul className="flex flex-col gap-3">{renderItems(items)}</ul>
          )}
          {footer}
        </div>
      ) : null}
    </div>
  );
}

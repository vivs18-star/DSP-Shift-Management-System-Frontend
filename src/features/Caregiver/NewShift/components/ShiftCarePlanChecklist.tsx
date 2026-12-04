import { useCallback, useEffect, useMemo, useState } from 'react';

import { useGetSystemConfigLookup } from '@api/systemConfig';
import { SystemConfigLookupItem } from '@api/types/systemConfig.dto';
import {
  buildCategorySettingsMap,
  isOneSummaryCategory,
  normalizeCareCategoryKey,
  resolveCarePlanItemRequirements
} from '@constant/carePlanCategorySettings';
import { SYSTEM_CONFIG_CATEGORY } from '@constant/index';
import {
  excludeNonAssignableCarePlanItems,
  optionParentIds
} from '@features/admin/Clients/utils/carePlanAssignable';
import { formatDateTime12Hour } from '@helper/dateUtils';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { carePlanLabelMatches } from '../utils/aiMissingCarePlanHighlight';
import { filterVisibleCarePlanItems } from '../utils/carePlanLinkage';
import { contrastTextOnBackground } from '../utils/contrastTextOnBackground';
import { fuzzyCarePlanMatches } from '../utils/shiftCarePlanSearch';
import {
  getCategoriesMissingSectionSummary,
  isShiftCarePlanItemIncomplete
} from '../utils/shiftCarePlanValidation';

// import { CarePlanItemAuditLogsModal } from './CarePlanItemAuditLogsModal';
import {
  CarePlanItemCompletionModal,
  needsCarePlanCompletionModal
} from './CarePlanItemCompletionModal';
import { ChecklistItemDocumentLinkModal } from './ChecklistItemDocumentLinkModal';
import { CondensedCategorySection } from './CondensedCategorySection';

import type { CarePlanCompletionStatus } from '../useShiftCarePlanAiAssist';
import type { CarePlanDocumentLink } from '@api/types/carePlanDocumentLink.dto';
import type {
  CarePlanAiSuggestionStatus,
  ShiftCarePlanItemDTO,
  ShiftCarePlanItemStatus
} from '@api/types/shiftCarePlan.dto';
type StatusOption = { label: string; value: ShiftCarePlanItemStatus };

// Retired keys stay listed so older snapshots still render a readable label.
/** Category panels use light admin-configured fills in both themes — text stays dark. */
const TINT_PANEL_TEXT = 'text-[#3d332f] dark:text-[#3d332f]';
const TINT_PANEL_TEXT_MUTED = 'text-[#6b5e57] dark:text-[#6b5e57]';

const FALLBACK_CATEGORY_META: Record<string, { label: string; color: string }> =
  {
    CHECKLIST: { label: 'Checklist', color: '#DCFCE7' },
    SUPPORT_NEEDS_ADL_IADL: {
      label: 'Support Needs (ADL/IADL)',
      color: '#FFD6F5'
    },
    IDENTIFIED_RISKS: { label: 'Identified Risks', color: '#FECACA' },
    DESIRED_OUTCOMES_GOALS: {
      label: 'Desired Outcomes/Goals',
      color: '#BFDBFE'
    },
    GOALS: { label: 'Goals', color: '#DBEAFE' },
    SUPPORT_NEEDS: { label: 'Support Needs', color: '#FFC2F2' },
    OTHER: { label: 'Other', color: '#FFFFFF' }
  };

function humanizeCategoryKey(key: string): string {
  return key
    .toLowerCase()
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

type AiAssistHandlers = {
  onGenerate: (
    itemId: string,
    draftComment?: string,
    draftStatus?: CarePlanCompletionStatus
  ) => void;
  onAccept: (
    itemId: string,
    suggestion: string,
    draftStatus?: CarePlanCompletionStatus
  ) => void;
  onReject: (itemId: string) => void;
  onCommentEdited: (itemId: string, comment: string) => void;
  getDisplayStatus: (
    item: ShiftCarePlanItemDTO,
    draftComment: string
  ) => CarePlanAiSuggestionStatus;
  getPendingSuggestion: (itemId: string) => string | null;
  clearPendingSuggestion: (itemId: string) => void;
  statusTags: Record<
    'accepted' | 'rejected' | 'edited' | 'unresolved',
    { label: string; bg: string; text: string }
  >;
  isGeneratingItem: (itemId: string) => boolean;
};

type ItemChangePatch = {
  status: ShiftCarePlanItemStatus;
  comment?: string;
  completedAt?: string | null;
  aiFlags?: ShiftCarePlanItemDTO['aiFlags'];
};

type Props = {
  items: ShiftCarePlanItemDTO[];
  disabled?: boolean;
  highlightIncomplete?: boolean;
  /** AI missingCarePlans labels to highlight on matching checklist rows. */
  highlightLabels?: string[];
  clientId?: string;
  documentLinkBySourceKey?: Map<string, CarePlanDocumentLink>;
  onItemChange: (
    itemId: string,
    patch: ItemChangePatch
  ) => void | Promise<void>;
  aiAssist?: AiAssistHandlers;
  /**
   * Category keys using "One Summary for Entire Section" for this shift
   * (from the snapshot). Items there are checkbox-only with one summary.
   */
  oneSummaryCategories?: readonly string[];
  /** Section summaries keyed by category key. */
  sectionSummaries?: Record<string, string> | null;
  onSectionSummaryChange?: (
    category: string,
    summary: string
  ) => void | Promise<void>;
};

function SectionSummaryField({
  category,
  value,
  required,
  disabled,
  highlightInvalid,
  onSave
}: {
  category: string;
  value: string;
  required: boolean;
  disabled?: boolean;
  highlightInvalid?: boolean;
  onSave?: (category: string, summary: string) => void | Promise<void>;
}) {
  const { t } = useTranslation(['dsp', 'common']);
  const [draft, setDraft] = useState(value);
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    if (!isEditing) setDraft(value);
  }, [value, isEditing]);

  const fieldId = `section-summary-${category}`;
  const showError = highlightInvalid && required && !draft.trim();

  return (
    <div
      className="mt-3 flex flex-col gap-1.5 rounded-xl border border-black/10 bg-white/65 px-3 py-2.5 dark:bg-white/80"
      data-testid={fieldId}
    >
      <label
        htmlFor={fieldId}
        className={clsx(
          'text-sm font-medium',
          showError ? 'text-destructive' : TINT_PANEL_TEXT
        )}
      >
        {t('newShift.carePlan.sectionSummaryPrompt')}
        {required ? <span className="ml-1 text-red-500">*</span> : null}
      </label>
      <textarea
        id={fieldId}
        rows={3}
        value={draft}
        disabled={disabled || !onSave}
        placeholder={t('newShift.carePlan.sectionSummaryPlaceholder')}
        onFocus={() => setIsEditing(true)}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          setIsEditing(false);
          if (draft.trim() !== value.trim()) {
            void onSave?.(category, draft);
          }
        }}
        className={clsx(
          'w-full rounded-lg border bg-white px-3 py-2 text-sm text-[#3d332f] placeholder:text-[#6b5e57]/70 focus:outline-1 focus:outline-primary',
          showError ? 'border-destructive' : 'border-black/15'
        )}
      />
      {showError ? (
        <p className="text-xs text-destructive">
          {t('newShift.carePlan.sectionSummaryRequired')}
        </p>
      ) : null}
    </div>
  );
}

function isCompletionDetailsIncomplete(item: ShiftCarePlanItemDTO): boolean {
  if (item.status === 'PENDING') return false;
  const comment = (item.comment ?? '').trim();
  if (item.commentRequired && !comment) return true;
  if (item.timeRequired && !item.completedAt) return true;
  return false;
}

function ChecklistItemRow({
  item,
  disabled,
  highlightInvalid,
  onItemChange,
  freqLabel,
  aiAssist,
  statusOptions,
  documentLink,
  onOpenDocumentLink,
  categorySettingsByKey,
  categoryBackground,
  checkboxOnly = false
}: {
  item: ShiftCarePlanItemDTO;
  disabled?: boolean;
  highlightInvalid?: boolean;
  onItemChange: Props['onItemChange'];
  freqLabel: string;
  aiAssist?: AiAssistHandlers;
  statusOptions: StatusOption[];
  documentLink?: CarePlanDocumentLink;
  onOpenDocumentLink?: () => void;
  categorySettingsByKey: ReturnType<typeof buildCategorySettingsMap>;
  categoryBackground: string;
  /** "One Summary for Entire Section": plain checkbox, no per-item note. */
  checkboxOnly?: boolean;
}) {
  const { t } = useTranslation(['dsp', 'common']);
  const [completionModalStatus, setCompletionModalStatus] =
    useState<ShiftCarePlanItemStatus | null>(null);

  const isChecked = item.status === 'COMPLETED' || item.status === 'SKIPPED';
  const isRequired = item.isRequired === true;
  const showCompletedSummary =
    !checkboxOnly &&
    item.status !== 'PENDING' &&
    item.status != null &&
    item.status !== '';
  const detailsIncomplete = isCompletionDetailsIncomplete(item);

  const openCompletionModal = (status: ShiftCarePlanItemStatus) => {
    setCompletionModalStatus(status);
  };

  const handleCheckboxChange = (checked: boolean) => {
    const newStatus = checked ? 'COMPLETED' : 'PENDING';
    if (checkboxOnly) {
      void onItemChange(item.id, {
        status: newStatus,
        completedAt: checked ? new Date().toISOString() : null
      });
      return;
    }
    const targetRequirements = resolveCarePlanItemRequirements(
      { ...item, status: newStatus },
      categorySettingsByKey
    );
    if (needsCarePlanCompletionModal(newStatus, targetRequirements)) {
      openCompletionModal(newStatus);
      return;
    }
    void onItemChange(item.id, {
      status: newStatus,
      comment: item.comment || undefined,
      completedAt: checked ? new Date().toISOString() : null
    });
  };

  const displayStatus =
    aiAssist?.getDisplayStatus(item, item.comment ?? '') ?? ('idle' as const);
  const linkTextColor = contrastTextOnBackground(categoryBackground);

  const modalRequirements = completionModalStatus
    ? resolveCarePlanItemRequirements(
        { ...item, status: completionModalStatus },
        categorySettingsByKey
      )
    : null;

  return (
    <li
      className={clsx(
        'flex flex-col gap-2 px-3 py-3',
        highlightInvalid &&
          'rounded-xl bg-destructive/5 ring-1 ring-destructive/70'
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <div className="shrink-0 flex items-center">
          <label className="flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={isChecked}
              onChange={(e) => handleCheckboxChange(e.target.checked)}
              disabled={disabled}
              className={clsx(
                'h-5 w-5 rounded border-2 cursor-pointer transition-colors',
                'focus:ring-2 focus:ring-offset-1',
                isRequired && !isChecked
                  ? 'border-red-500 accent-red-600 focus:ring-red-500/30'
                  : 'border-border accent-primary focus:ring-primary/30',
                highlightInvalid && 'border-destructive'
              )}
            />
          </label>
        </div>
        <div className="min-w-0 flex-1 flex flex-wrap items-center gap-2">
          {documentLink && onOpenDocumentLink ? (
            <button
              type="button"
              onClick={onOpenDocumentLink}
              style={highlightInvalid ? undefined : { color: linkTextColor }}
              className={clsx(
                'inline-flex max-w-full cursor-pointer items-center gap-1.5 text-sm font-medium text-left underline underline-offset-2 hover:opacity-75',
                highlightInvalid && 'text-destructive'
              )}
            >
              <Icon name="link" className="icon-wrapper h-3.5 w-3.5 shrink-0" />
              <span className="min-w-0 truncate">{item.label}</span>
            </button>
          ) : (
            <span
              className={clsx(
                'text-sm font-medium',
                highlightInvalid ? 'text-destructive' : TINT_PANEL_TEXT
              )}
            >
              {item.label}
            </span>
          )}
          {isRequired ? (
            <span className="shrink-0 inline-flex items-center rounded-full bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold text-red-700 dark:bg-red-900/30 dark:text-red-400">
              {t('newShift.carePlan.requiredBadge')}
            </span>
          ) : null}
          <span className={clsx('text-xs', TINT_PANEL_TEXT_MUTED)}>
            {freqLabel}
          </span>
          {aiAssist
            ? (() => {
                if (
                  displayStatus === 'idle' ||
                  displayStatus === 'generating' ||
                  displayStatus === 'error'
                ) {
                  return null;
                }
                const config = aiAssist.statusTags[displayStatus];
                if (!config) return null;
                return (
                  <span
                    className={clsx(
                      'inline-flex items-center rounded-full px-2 py-0.5 text-10px font-semibold uppercase tracking-wide',
                      config.bg,
                      config.text
                    )}
                  >
                    {config.label}
                  </span>
                );
              })()
            : null}
        </div>
      </div>

      {showCompletedSummary ? (
        <div className="flex flex-col gap-2 rounded-xl border border-black/10 bg-white/65 px-3 py-2.5 dark:bg-white/80">
          {item.completedAt ? (
            <p className={clsx('text-xs', TINT_PANEL_TEXT_MUTED)}>
              {t('newShift.carePlan.updated', {
                time: formatDateTime12Hour(item.completedAt)
              })}
            </p>
          ) : null}
          {item.comment?.trim() ? (
            <p
              className={clsx(
                'text-sm whitespace-pre-wrap break-words',
                TINT_PANEL_TEXT
              )}
            >
              {item.comment}
            </p>
          ) : detailsIncomplete ? (
            <p className="text-xs text-amber-800">
              {t('newShift.carePlan.completionDetailsMissing')}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="none"
              title={t('newShift.carePlan.editCompletion')}
              isDisabled={disabled}
              onClick={() => openCompletionModal(item.status)}
              className="py-1.5! px-3! rounded-lg! border! border-dsp-cta! bg-dsp-cta! text-xs! font-semibold! text-on-brand! hover:bg-dsp-cta/90!"
            />
            {/* <Button
              type="button"
              variant="none"
              title={t('newShift.carePlan.viewLogs')}
              isDisabled={disabled}
              onClick={() => onViewLogs(item.id, item.label)}
              className="py-1.5! px-3! text-xs! font-medium !text-dsp-link underline-offset-2 hover:underline"
            /> */}
          </div>
        </div>
      ) : null}
      {/* ) : (
        <div className="flex justify-end">
          <Button
            type="button"
            variant="none"
            title={t('newShift.carePlan.viewLogs')}
            isDisabled={disabled}
            onClick={() => onViewLogs(item.id, item.label)}
            className="py-1.5! px-3! text-xs! font-medium !text-dsp-link underline-offset-2 hover:underline"
          />
        </div>
      )} */}

      {completionModalStatus && modalRequirements ? (
        <CarePlanItemCompletionModal
          isOpen
          item={{
            ...item,
            commentRequired: modalRequirements.commentRequired,
            timeRequired: modalRequirements.timeRequired
          }}
          status={completionModalStatus}
          statusLabel={
            statusOptions.find((o) => o.value === completionModalStatus)?.label
          }
          disabled={disabled}
          aiAssist={aiAssist}
          commentHelpText={modalRequirements.commentHelpText}
          timeHelpText={modalRequirements.timeHelpText}
          onClose={() => setCompletionModalStatus(null)}
          onSave={async (patch) => {
            await onItemChange(item.id, patch);
          }}
        />
      ) : null}
    </li>
  );
}

export function ShiftCarePlanChecklist({
  items,
  disabled,
  highlightIncomplete = false,
  highlightLabels = [],
  clientId,
  documentLinkBySourceKey,
  onItemChange,
  aiAssist,
  oneSummaryCategories,
  sectionSummaries,
  onSectionSummaryChange
}: Props) {
  const { t } = useTranslation(['dsp', 'common']);
  const { data: categoryConfigs } = useGetSystemConfigLookup(
    SYSTEM_CONFIG_CATEGORY.CARE_PLAN_CATEGORY
  );
  const { data: carePlanOptions } = useGetSystemConfigLookup(
    SYSTEM_CONFIG_CATEGORY.CARE_PLAN_OPTION
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCondensedCategories, setExpandedCondensedCategories] =
    useState<ReadonlySet<string>>(() => new Set());
  const toggleCondensedCategory = useCallback((category: string) => {
    setExpandedCondensedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(category)) {
        next.delete(category);
      } else {
        next.add(category);
      }
      return next;
    });
  }, []);
  const aiHighlightLabels = useMemo(
    () => highlightLabels.map((label) => label.trim()).filter(Boolean),
    [highlightLabels]
  );

  const categorySettingsByKey = useMemo(
    () =>
      buildCategorySettingsMap(
        (categoryConfigs as SystemConfigLookupItem[] | undefined) ?? []
      ),
    [categoryConfigs]
  );

  const categoryOrder = useMemo(() => {
    const rows =
      (categoryConfigs as SystemConfigLookupItem[] | undefined) ?? [];
    return [...rows]
      .filter(
        (row) =>
          String(row.metadata?.key ?? '')
            .trim()
            .toUpperCase() !== 'OTHER'
      )
      .sort(
        (a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label)
      )
      .map((row) =>
        String(row.metadata?.key ?? row.label)
          .trim()
          .toUpperCase()
      );
  }, [categoryConfigs]);

  const categoryMetaByKey = useMemo(() => {
    const map = new Map<string, { label: string; color: string }>();
    for (const [key, meta] of Object.entries(FALLBACK_CATEGORY_META)) {
      map.set(key, meta);
    }
    const rows =
      (categoryConfigs as SystemConfigLookupItem[] | undefined) ?? [];
    for (const row of rows) {
      const key = String(row.metadata?.key || '')
        .trim()
        .toUpperCase();
      if (!key) continue;
      map.set(key, {
        label: row.label,
        color: String(
          row.metadata?.color || FALLBACK_CATEGORY_META.CHECKLIST.color
        )
      });
    }
    return map;
  }, [categoryConfigs]);

  const getStatusOptionsForCategory = useCallback(
    (categoryKey: string): StatusOption[] => {
      const settings = categorySettingsByKey.get(categoryKey.toUpperCase());
      const options = settings?.statusOptions;
      if (!options?.length) {
        return [
          { label: t('newShift.carePlan.statusPending'), value: 'PENDING' },
          { label: t('newShift.carePlan.statusCompleted'), value: 'COMPLETED' },
          { label: t('newShift.carePlan.statusSkipped'), value: 'SKIPPED' }
        ];
      }
      return options.map((opt) => ({
        label: opt.label,
        value: opt.key
      }));
    },
    [categorySettingsByKey, t]
  );
  // const [auditModal, setAuditModal] = useState<{
  //   itemId: string;
  //   itemLabel: string;
  // } | null>(null);
  const [documentLinkModal, setDocumentLinkModal] = useState<{
    itemLabel: string;
    documentLink: CarePlanDocumentLink;
  } | null>(null);

  // const handleViewLogs = useCallback((itemId: string, itemLabel: string) => {
  //   setAuditModal({ itemId, itemLabel });
  // }, []);

  const checklistItems = useMemo(() => {
    const options =
      (carePlanOptions as SystemConfigLookupItem[] | undefined) ?? [];
    // "If checked, show": hide linked items until their trigger is checked.
    return filterVisibleCarePlanItems(
      excludeNonAssignableCarePlanItems(items, options),
      options
    );
  }, [items, carePlanOptions]);

  const sorted = useMemo(
    () => [...checklistItems].sort((a, b) => a.label.localeCompare(b.label)),
    [checklistItems]
  );

  const grouped = useMemo(() => {
    const map = new Map<
      string,
      { color: string; label: string; items: ShiftCarePlanItemDTO[] }
    >();
    for (const item of sorted) {
      const category = (item.category || 'CHECKLIST').toUpperCase();
      const meta = categoryMetaByKey.get(category);
      // Global category colors from System Settings are live display metadata;
      // snapshot categoryColor is a stale copy from clock-in / client care supports.
      const color =
        meta?.color ||
        item.categoryColor ||
        FALLBACK_CATEGORY_META.CHECKLIST.color;
      const label = meta?.label || humanizeCategoryKey(category);
      const existing = map.get(category);
      if (existing) {
        existing.items.push(item);
      } else {
        map.set(category, { color, label, items: [item] });
      }
    }
    return [...map.entries()].sort(([aKey], [bKey]) => {
      const aIndex = categoryOrder.indexOf(aKey);
      const bIndex = categoryOrder.indexOf(bKey);
      if (aIndex >= 0 && bIndex >= 0) return aIndex - bIndex;
      if (aIndex >= 0) return -1;
      if (bIndex >= 0) return 1;
      return aKey.localeCompare(bKey);
    });
  }, [sorted, categoryMetaByKey, categoryOrder]);

  const optionsById = useMemo(
    () => new Map((carePlanOptions ?? []).map((row) => [row.id, row])),
    [carePlanOptions]
  );

  const parentLabelOf = useCallback(
    (sourceLabelKey: string) => {
      const option = optionsById.get(sourceLabelKey);
      if (!option) return '';
      return optionParentIds(option)
        .map((parentId) => optionsById.get(parentId)?.label ?? '')
        .filter(Boolean)
        .join(' ');
    },
    [optionsById]
  );

  const visibleGroups = useMemo(() => {
    const query = searchQuery.trim();
    if (!query) return grouped;
    return grouped
      .map(([category, group]) => {
        const categoryMatches = fuzzyCarePlanMatches(
          query,
          group.label,
          category
        );
        const items = categoryMatches
          ? group.items
          : group.items.filter((item) =>
              fuzzyCarePlanMatches(
                query,
                item.label,
                group.label,
                parentLabelOf(item.sourceLabelKey)
              )
            );
        return [category, { ...group, items }] as const;
      })
      .filter(([, group]) => group.items.length > 0);
  }, [grouped, searchQuery, parentLabelOf]);

  const isSectionSummaryCategory = useCallback(
    (category: string | undefined) =>
      isOneSummaryCategory(oneSummaryCategories, category),
    [oneSummaryCategories]
  );

  const sectionState = useMemo(
    () => ({
      oneSummaryCategories: oneSummaryCategories ?? [],
      sectionSummaries: sectionSummaries ?? null
    }),
    [oneSummaryCategories, sectionSummaries]
  );

  const missingSectionSummaryCategories = useMemo(
    () =>
      new Set(
        getCategoriesMissingSectionSummary(
          checklistItems,
          sectionState,
          categorySettingsByKey
        )
      ),
    [checklistItems, sectionState, categorySettingsByKey]
  );

  const sectionSummaryRequired = useCallback(
    (categoryItems: ShiftCarePlanItemDTO[]) =>
      categoryItems.some(
        (groupItem) =>
          resolveCarePlanItemRequirements(
            { ...groupItem, status: 'COMPLETED' },
            categorySettingsByKey
          ).commentRequired
      ),
    [categorySettingsByKey]
  );

  const renderSectionSummary = (
    category: string,
    categoryItems: ShiftCarePlanItemDTO[]
  ) => {
    if (!isSectionSummaryCategory(category)) return null;
    const key = normalizeCareCategoryKey(category);
    return (
      <SectionSummaryField
        category={key}
        value={(sectionSummaries ?? {})[key] ?? ''}
        required={sectionSummaryRequired(categoryItems)}
        disabled={disabled}
        highlightInvalid={
          highlightIncomplete && missingSectionSummaryCategories.has(key)
        }
        onSave={onSectionSummaryChange}
      />
    );
  };

  const renderItemRows = (
    categoryItems: ShiftCarePlanItemDTO[],
    categoryBackground: string
  ) =>
    categoryItems.map((item) => {
      const categoryKey = (item.category || 'CHECKLIST').toUpperCase();
      const checkboxOnly = isSectionSummaryCategory(categoryKey);
      const requirements = resolveCarePlanItemRequirements(
        item,
        categorySettingsByKey
      );
      const effectiveItem: ShiftCarePlanItemDTO = {
        ...item,
        commentRequired: requirements.commentRequired,
        timeRequired: requirements.timeRequired
      };
      const itemAiAssist =
        requirements.aiSummaryAvailable && !checkboxOnly ? aiAssist : undefined;
      const statusOptions = getStatusOptionsForCategory(categoryKey);
      const aiHighlighted = aiHighlightLabels.some((label) =>
        carePlanLabelMatches(label, item.label)
      );

      const freqLabel =
        item.frequencyKind === 'EVERY_N_HOURS' && item.intervalHours
          ? t('newShift.carePlan.frequencyEveryNHours', {
              hours: item.intervalHours
            })
          : item.frequencyKind === 'N_TIMES_PER_DAY' && item.timesPerDay
            ? t('newShift.carePlan.frequencyNTimesPerDay', {
                count: item.timesPerDay
              })
            : item.frequencyKind === 'ONCE_PER_SHIFT'
              ? t('newShift.carePlan.frequencyOncePerShift')
              : item.frequencyKind === 'AT_SHIFT_START'
                ? t('newShift.carePlan.frequencyAtShiftStart')
                : item.frequencyKind === 'AT_SHIFT_END'
                  ? t('newShift.carePlan.frequencyAtShiftEnd')
                  : item.frequencyKind === 'EVERY_X_DAYS'
                    ? t('newShift.carePlan.frequencyEveryXDays', {
                        count: item.intervalDays ?? 1
                      })
                    : item.frequencyKind === 'DAILY'
                      ? t('newShift.carePlan.frequencyDaily')
                      : item.frequencyKind === 'WEEKLY'
                        ? t('newShift.carePlan.frequencyWeekly')
                        : item.frequencyKind;

      return (
        <ChecklistItemRow
          key={item.id}
          item={effectiveItem}
          disabled={disabled}
          highlightInvalid={
            aiHighlighted ||
            (highlightIncomplete &&
              isShiftCarePlanItemIncomplete(
                effectiveItem,
                categorySettingsByKey,
                sectionState.oneSummaryCategories
              ))
          }
          checkboxOnly={checkboxOnly}
          onItemChange={onItemChange}
          freqLabel={String(freqLabel ?? '')}
          aiAssist={itemAiAssist}
          statusOptions={statusOptions}
          categorySettingsByKey={categorySettingsByKey}
          categoryBackground={categoryBackground}
          documentLink={documentLinkBySourceKey?.get(item.sourceLabelKey)}
          onOpenDocumentLink={
            documentLinkBySourceKey?.has(item.sourceLabelKey) && clientId
              ? () => {
                  const link = documentLinkBySourceKey.get(item.sourceLabelKey);
                  if (!link) return;
                  setDocumentLinkModal({
                    itemLabel: item.label,
                    documentLink: link
                  });
                }
              : undefined
          }
        />
      );
    });

  if (sorted.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-4">
      <h4
        className={clsx(
          'text-13px font-semibold uppercase tracking-wider sm:text-sm',
          highlightIncomplete || aiHighlightLabels.length > 0
            ? 'text-destructive'
            : 'text-foreground'
        )}
      >
        {t('newShift.carePlan.shiftCarePlanTitle')}{' '}
        <span className="text-red text-xs font-medium normal-case">
          {t('newShift.carePlan.required')}
        </span>
      </h4>
      <InputField
        type="search"
        placeholder={t('newShift.carePlan.searchPlaceholder')}
        icon="search"
        iconFirst
        iconClassName="text-muted-foreground"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        parentClassName="w-full"
      />
      {aiHighlightLabels.length > 0 ? (
        <div
          className="rounded-xl border border-amber-500/50 bg-amber-50 p-3 text-sm text-foreground dark:bg-amber-950/30"
          data-testid="ai-missing-care-plan-banner"
        >
          <p className="mb-2 font-medium text-amber-800 dark:text-amber-200">
            {t('newShift.missingDocs.missingDocumentation')}
          </p>
          <ul className="space-y-1.5">
            {aiHighlightLabels.map((label) => (
              <li key={label} className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                <span>{label}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {searchQuery.trim() && visibleGroups.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t('newShift.carePlan.searchNoResults')}
        </p>
      ) : null}
      {visibleGroups.map(([category, group]) => {
        const groupHasAiHighlight = group.items.some((groupItem) =>
          aiHighlightLabels.some((label) =>
            carePlanLabelMatches(label, groupItem.label)
          )
        );
        const groupHasInvalid =
          (highlightIncomplete &&
            (group.items.some((groupItem) =>
              isShiftCarePlanItemIncomplete(
                groupItem,
                categorySettingsByKey,
                sectionState.oneSummaryCategories
              )
            ) ||
              missingSectionSummaryCategories.has(
                normalizeCareCategoryKey(category)
              ))) ||
          groupHasAiHighlight;
        const isCondensed =
          !searchQuery.trim() &&
          categorySettingsByKey.get(category)?.condensed === true;
        if (isCondensed) {
          return (
            <CondensedCategorySection
              key={category}
              categoryLabel={group.label}
              color={group.color}
              items={group.items}
              options={carePlanOptions}
              expanded={expandedCondensedCategories.has(category)}
              onToggle={() => toggleCondensedCategory(category)}
              hasInvalid={groupHasInvalid}
              textClassName={TINT_PANEL_TEXT}
              mutedTextClassName={TINT_PANEL_TEXT_MUTED}
              renderItems={(categoryItems) =>
                renderItemRows(categoryItems, group.color)
              }
              footer={renderSectionSummary(category, group.items)}
            />
          );
        }

        return (
          <div
            key={category}
            className={clsx(
              'rounded-2xl border p-3 sm:p-4',
              groupHasInvalid
                ? 'border-destructive ring-1 ring-destructive/40'
                : 'border-border'
            )}
            style={{ backgroundColor: group.color }}
          >
            <h5
              className={clsx(
                'mb-3 text-xs font-semibold uppercase tracking-wider',
                groupHasInvalid ? 'text-destructive' : TINT_PANEL_TEXT
              )}
            >
              {group.label}
            </h5>
            <ul className="flex flex-col gap-3">
              {renderItemRows(group.items, group.color)}
            </ul>
            {renderSectionSummary(
              category,
              grouped.find(([key]) => key === category)?.[1].items ??
                group.items
            )}
          </div>
        );
      })}

      {/* <CarePlanItemAuditLogsModal
        isOpen={Boolean(auditModal)}
        onClose={() => setAuditModal(null)}
        itemId={auditModal?.itemId ?? null}
        itemLabel={auditModal?.itemLabel ?? ''}
      /> */}
      {clientId && documentLinkModal ? (
        <ChecklistItemDocumentLinkModal
          isOpen={Boolean(documentLinkModal)}
          onClose={() => setDocumentLinkModal(null)}
          clientId={clientId}
          itemLabel={documentLinkModal.itemLabel}
          documentLink={documentLinkModal.documentLink}
        />
      ) : null}
    </div>
  );
}

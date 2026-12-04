import type { TFunction } from 'i18next';

/**
 * Keys are namespace-qualified so they still resolve when the caller's `t`
 * defaults to another namespace (a bare key would fall back to the raw key).
 */
export const translateSidebarLabel = (
  t: TFunction<'sidebar'>,
  labelKey: string
) => t(`sidebar:${labelKey}` as never, { defaultValue: labelKey });

export const translateSidebarSection = (
  t: TFunction<'sidebar'>,
  sectionKey: string
) =>
  t(`sidebar:sections.${sectionKey}` as never, {
    defaultValue: sectionKey
  });

export const translateSidebarShortLabel = (
  t: TFunction<'sidebar'>,
  labelKey: string
) =>
  t(`sidebar:short.${labelKey}` as never, {
    defaultValue: translateSidebarLabel(t, labelKey)
  });

import { NOTIFICATION_AVAILABILITY_FIELD_CONFIG } from '@features/admin/Workflows/constants/conditionFields';

import type { NotificationCatalogModuleDTO } from '@api/types/notificationTemplate.dto';

export type NotificationCatalogFieldEntry = {
  label: string;
  /** Section the API files the field under (e.g. "Checklist"). */
  section?: string;
};

/** module → field → entry */
export type NotificationFieldCatalog = Record<
  string,
  Record<string, NotificationCatalogFieldEntry>
>;

/** Local fallback, used until (or if) `GET /notification-templates/catalog` responds. */
export const FALLBACK_NOTIFICATION_FIELD_CATALOG: NotificationFieldCatalog =
  Object.fromEntries(
    Object.entries(NOTIFICATION_AVAILABILITY_FIELD_CONFIG)
      .filter(([, fields]) => Object.keys(fields).length > 0)
      .map(([module, fields]) => [
        module,
        Object.fromEntries(
          Object.entries(fields).map(([field, def]) => [
            field,
            { label: def.label }
          ])
        )
      ])
  );

const isCatalogModule = (value: unknown): value is NotificationCatalogModuleDTO =>
  !!value &&
  typeof value === 'object' &&
  typeof (value as NotificationCatalogModuleDTO).module === 'string' &&
  Array.isArray((value as NotificationCatalogModuleDTO).fields);

/**
 * Turns the API catalog into a lookup map. Falls back to the bundled catalog
 * when the response is missing or empty so the picker keeps working.
 */
export function buildNotificationFieldCatalog(
  data: unknown
): NotificationFieldCatalog {
  if (!Array.isArray(data)) return FALLBACK_NOTIFICATION_FIELD_CATALOG;
  const catalog: NotificationFieldCatalog = {};
  for (const entry of data) {
    if (!isCatalogModule(entry)) continue;
    const fields: Record<string, NotificationCatalogFieldEntry> = {};
    for (const field of entry.fields) {
      if (!field || typeof field.field !== 'string' || !field.field) continue;
      fields[field.field] = {
        label: field.label || field.field,
        ...(field.section ? { section: field.section } : {})
      };
    }
    if (Object.keys(fields).length > 0) catalog[entry.module] = fields;
  }
  return Object.keys(catalog).length > 0
    ? catalog
    : FALLBACK_NOTIFICATION_FIELD_CATALOG;
}

/**
 * Section to send with `PUT /notification-templates/availability`. The API
 * keys rows by module + section + field, so an existing row keeps its stored
 * section; new rows use the catalog section, then the legacy label.
 */
export function resolveAvailabilitySection(
  catalog: NotificationFieldCatalog,
  module: string,
  field: string,
  existingSection: string | undefined,
  legacySection: string
): string {
  return (
    existingSection?.trim() ||
    catalog[module]?.[field]?.section?.trim() ||
    legacySection
  );
}

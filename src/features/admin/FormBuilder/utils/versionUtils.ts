import type {
  FormField,
  FormFieldType,
  FormTemplateDTO,
  FormTemplateVersionDTO,
  FormTemplateVersionStatus
} from '../api/types';

/**
 * Field types the form renderer can display. Mirrors the API's
 * SUPPORTED_FORM_FIELD_TYPES (form-template-version.util.ts).
 */
export const SUPPORTED_FORM_FIELD_TYPES: ReadonlySet<FormFieldType> =
  new Set<FormFieldType>([
    'text',
    'textarea',
    'number',
    'checkbox',
    'radio',
    'select',
    'date',
    'time',
    'signature',
    'section_header',
    'file_upload',
    'instructions'
  ]);

/** Maximum length the API accepts for version notes. */
export const VERSION_NOTES_MAX_LENGTH = 2000;

export function isSupportedFormFieldType(type: unknown): type is FormFieldType {
  return (
    typeof type === 'string' &&
    SUPPORTED_FORM_FIELD_TYPES.has(type as FormFieldType)
  );
}

/**
 * Whether the renderer can show a field. Honours the API's `supported` flag on
 * version snapshots and falls back to the local list of known types.
 */
export function isRenderableField(
  field: Pick<FormField, 'type' | 'supported'>
) {
  if (field.supported === false) return false;
  return isSupportedFormFieldType(field.type);
}

/** Only draft versions can be discarded (published/retired keep submissions). */
export function canDiscardVersion(status: FormTemplateVersionStatus | string) {
  return status === 'DRAFT';
}

export function hasDraftVersion(versions: FormTemplateVersionDTO[]) {
  return versions.some((v) => v.status === 'DRAFT');
}

/**
 * A new version can be created once the template has been published at least
 * once and no draft version is already open.
 */
export function canCreateNewVersion(
  template: Pick<FormTemplateDTO, 'currentVersion'> | null | undefined,
  versions: FormTemplateVersionDTO[]
) {
  return (
    template != null &&
    template.currentVersion > 0 &&
    !hasDraftVersion(versions)
  );
}

/** Trims notes; empty notes are sent as undefined (not provided). */
export function normalizeVersionNotes(notes: string | null | undefined) {
  const trimmed = (notes ?? '').trim();
  return trimmed === '' ? undefined : trimmed;
}

/** Newest version first. */
export function sortVersionsDesc<T extends { version: number }>(
  versions: T[]
): T[] {
  return [...versions].sort((a, b) => b.version - a.version);
}

export function getVersionStatusClass(status: string) {
  switch (status) {
    case 'PUBLISHED':
      return 'bg-green-100 text-green-800 dark:text-green-300 border-green-200 dark:border-green-700';
    case 'DRAFT':
      return 'bg-yellow-100 text-yellow-800 border-yellow-200';
    default:
      return 'bg-Gray-100 text-muted-foreground border-border';
  }
}

export function getVersionStatusLabelKey(status: string) {
  switch (status) {
    case 'PUBLISHED':
      return 'statusPublished';
    case 'DRAFT':
      return 'statusDraft';
    case 'RETIRED':
      return 'statusRetired';
    default:
      return null;
  }
}

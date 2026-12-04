import type {
  CarePlanStructuredDiffDTO,
  ClientCareChangeFieldDiffDTO
} from '@api/types/careChangeAcknowledgement.dto';
import { useTranslation } from 'react-i18next';

const FIELD_LABEL_KEYS: Record<string, string> = {
  carePlanLabels: 'careChange.fields.carePlanLabels',
  carePlanCustomOptions: 'careChange.fields.carePlanCustomOptions',
  medicationSupportRequired: 'careChange.fields.medicationSupportRequired',
  primaryContactName: 'careChange.fields.primaryContactName',
  primaryContactPhone: 'careChange.fields.primaryContactPhone',
  notes: 'careChange.fields.notes',
  evvException: 'careChange.fields.evvException',
  allowTwoToOneCare: 'careChange.fields.allowTwoToOneCare',
  safeZones: 'careChange.fields.safeZones'
};

type SafeZoneLike = {
  id?: string;
  label?: string;
  address?: string;
};

function normalizeSafeZones(raw: unknown): SafeZoneLike[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && typeof item === 'object')
    .map((item) => item as SafeZoneLike);
}

function formatSafeZoneLine(zone: SafeZoneLike): string {
  const label = String(zone.label ?? '').trim() || 'Safe zone';
  const address = String(zone.address ?? '').trim();
  return address ? `${label} — ${address}` : label;
}

function renderSafeZonesChange(
  oldRaw: unknown,
  newRaw: unknown,
  labels: { added: string; removed: string; modified: string }
) {
  const before = normalizeSafeZones(oldRaw);
  const after = normalizeSafeZones(newRaw);
  const beforeById = new Map(
    before.filter((z) => z.id).map((z) => [String(z.id), z])
  );
  const afterById = new Map(
    after.filter((z) => z.id).map((z) => [String(z.id), z])
  );

  const added = after.filter((z) => !z.id || !beforeById.has(String(z.id)));
  const removed = before.filter((z) => !z.id || !afterById.has(String(z.id)));
  const modified = after.filter((z) => {
    const id = z.id ? String(z.id) : '';
    const prior = id ? beforeById.get(id) : undefined;
    if (!prior) return false;
    return (
      formatSafeZoneLine(prior) !== formatSafeZoneLine(z) ||
      JSON.stringify(prior) !== JSON.stringify(z)
    );
  });

  if (
    added.length === 0 &&
    removed.length === 0 &&
    modified.length === 0 &&
    before.length === 0 &&
    after.length === 0
  ) {
    return (
      <p className="mt-1 text-muted-foreground">
        {before.length === 0 && after.length === 0 ? '—' : 'Updated'}
      </p>
    );
  }

  return (
    <div className="mt-2 space-y-2 text-sm">
      {added.length > 0 ? (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
            {labels.added}
          </p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-foreground">
            {added.map((zone) => (
              <li key={zone.id ?? formatSafeZoneLine(zone)}>
                {formatSafeZoneLine(zone)}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {removed.length > 0 ? (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-destructive">
            {labels.removed}
          </p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-foreground">
            {removed.map((zone) => (
              <li key={zone.id ?? formatSafeZoneLine(zone)}>
                {formatSafeZoneLine(zone)}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {modified.length > 0 ? (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400">
            {labels.modified}
          </p>
          <ul className="mt-1 space-y-2">
            {modified.map((zone) => {
              const prior = zone.id ? beforeById.get(String(zone.id)) : undefined;
              return (
                <li
                  key={zone.id ?? formatSafeZoneLine(zone)}
                  className="rounded-md border border-border bg-muted/20 p-2"
                >
                  <p className="font-medium text-foreground">
                    {String(zone.label ?? 'Safe zone')}
                  </p>
                  {prior ? (
                    <p className="mt-1 text-xs text-muted-foreground">
                      <span className="line-through">
                        {formatSafeZoneLine(prior)}
                      </span>
                      <span className="mx-2">→</span>
                      <span className="text-foreground">
                        {formatSafeZoneLine(zone)}
                      </span>
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-foreground">
                      {formatSafeZoneLine(zone)}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'string') return value.trim() || '—';
  if (typeof value === 'number') return String(value);
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

type CareChangeDiffViewProps = {
  clientName: string;
  changeFields: ClientCareChangeFieldDiffDTO;
  carePlanDiff: CarePlanStructuredDiffDTO | null;
};

export default function CareChangeDiffView({
  clientName,
  changeFields,
  carePlanDiff
}: CareChangeDiffViewProps) {
  const { t } = useTranslation('dsp');
  const otherFields = Object.entries(changeFields).filter(
    ([key]) => key !== 'carePlanLabels'
  );

  return (
    <div className="flex max-h-[min(60vh,420px)] flex-col gap-4 overflow-y-auto pr-1 text-sm">
      <p className="text-muted-foreground">
        {t('careChange.intro', {
          clientName,
          defaultValue:
            'The following information was updated for {{clientName}}. Review each change before acknowledging.'
        })}
      </p>

      {carePlanDiff &&
      (carePlanDiff.added.length > 0 ||
        carePlanDiff.removed.length > 0 ||
        carePlanDiff.modified.length > 0) ? (
        <section className="rounded-xl border border-border bg-muted/30 p-3">
          <h4 className="mb-2 font-semibold text-foreground">
            {t('careChange.carePlanSection', {
              defaultValue: 'Care supports checklist'
            })}
          </h4>
          {carePlanDiff.added.length > 0 ? (
            <div className="mb-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                {t('careChange.added', { defaultValue: 'Added' })}
              </p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-foreground">
                {carePlanDiff.added.map((item) => (
                  <li key={String(item.id ?? item.label)}>
                    {String(item.label ?? 'Item')}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {carePlanDiff.removed.length > 0 ? (
            <div className="mb-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-destructive">
                {t('careChange.removed', { defaultValue: 'Removed' })}
              </p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-foreground">
                {carePlanDiff.removed.map((item) => (
                  <li key={String(item.id ?? item.label)}>
                    {String(item.label ?? 'Item')}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {carePlanDiff.modified.length > 0 ? (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                {t('careChange.modified', { defaultValue: 'Modified' })}
              </p>
              <ul className="mt-2 space-y-3">
                {carePlanDiff.modified.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-lg border border-border bg-card p-2.5"
                  >
                    <p className="font-medium text-foreground">{item.label}</p>
                    <ul className="mt-1 space-y-1 text-xs text-muted-foreground">
                      {Object.entries(item.changes).map(([field, change]) => (
                        <li key={field}>
                          <span className="font-medium text-foreground">
                            {field}:
                          </span>{' '}
                          {formatValue(change.oldValue)} →{' '}
                          {formatValue(change.newValue)}
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}

      {otherFields.length > 0 ? (
        <section className="space-y-3">
          <h4 className="font-semibold text-foreground">
            {t('careChange.otherSection', {
              defaultValue: 'Other client information'
            })}
          </h4>
          {otherFields.map(([field, change]) => (
            <div
              key={field}
              className="rounded-lg border border-border bg-card p-3"
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t(FIELD_LABEL_KEYS[field] ?? field, { defaultValue: field })}
              </p>
              {field === 'safeZones' ? (
                renderSafeZonesChange(change.oldValue, change.newValue, {
                  added: t('careChange.added', { defaultValue: 'Added' }),
                  removed: t('careChange.removed', { defaultValue: 'Removed' }),
                  modified: t('careChange.modified', {
                    defaultValue: 'Modified'
                  })
                })
              ) : (
                <p className="mt-1 whitespace-pre-wrap break-words text-foreground">
                  <span className="text-muted-foreground line-through">
                    {formatValue(change.oldValue)}
                  </span>
                  <span className="mx-2 text-muted-foreground">→</span>
                  <span>{formatValue(change.newValue)}</span>
                </p>
              )}
            </div>
          ))}
        </section>
      ) : null}
    </div>
  );
}

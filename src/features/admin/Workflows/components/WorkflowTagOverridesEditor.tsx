import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import { useTranslation } from 'react-i18next';

import {
  readTagOverrides,
  type NotificationTagOverride
} from '../utils/notificationReminder';

type Props = {
  /**
   * `template`: CREATE_NOTIFICATION — tagged recipients get another template.
   * `interval`: SCHEDULE — a tagged record repeats on another frequency.
   */
  mode: 'template' | 'interval';
  value: unknown;
  onChange: (next: NotificationTagOverride[]) => void;
  tagOptions: OptionTypeGlobal[];
  templateOptions?: OptionTypeGlobal[];
  inputClassName: string;
};

/**
 * Editor for workflow step `tagOverrides` (UnityDspAPI#211). Rows are
 * evaluated top to bottom; the first tag the recipient/record has wins.
 */
const WorkflowTagOverridesEditor = ({
  mode,
  value,
  onChange,
  tagOptions,
  templateOptions = [],
  inputClassName
}: Props) => {
  const { t } = useTranslation('workflows');
  const overrides = readTagOverrides(value);

  const update = (index: number, patch: Partial<NotificationTagOverride>) => {
    onChange(
      overrides.map((override, i) =>
        i === index ? { ...override, ...patch } : override
      )
    );
  };

  const remove = (index: number) => {
    onChange(overrides.filter((_, i) => i !== index));
  };

  const add = () => {
    onChange([...overrides, { tagId: '' }]);
  };

  const usedTagIds = new Set(overrides.map((override) => override.tagId));

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border p-2">
      <div className="text-11px font-semibold text-muted-foreground">
        {mode === 'template'
          ? t('builder.tagOverrides.templateTitle')
          : t('builder.tagOverrides.intervalTitle')}
      </div>
      <p className="text-10px text-muted-foreground leading-snug">
        {mode === 'template'
          ? t('builder.tagOverrides.templateHint')
          : t('builder.tagOverrides.intervalHint')}
      </p>
      {overrides.map((override, index) => {
        const rowTagOptions = tagOptions.filter(
          (option) =>
            option.value === override.tagId || !usedTagIds.has(option.value)
        );
        return (
          <div
            key={`${override.tagId || 'new'}-${index}`}
            className="flex flex-col gap-1.5 rounded-md border border-border bg-muted/30 p-2"
            data-testid="tag-override-row"
          >
            <Select
              placeholder={t('builder.tagOverrides.selectTag')}
              options={rowTagOptions}
              value={
                tagOptions.find((option) => option.value === override.tagId) ??
                null
              }
              onChange={(next) => {
                const option = next as OptionTypeGlobal | null;
                update(index, { tagId: option?.value ?? '' });
              }}
              parentClassName="!gap-0 w-full"
            />
            {mode === 'template' ? (
              <Select
                placeholder={t('builder.tagOverrides.selectTemplate')}
                options={templateOptions}
                value={
                  templateOptions.find(
                    (option) => option.value === override.templateId
                  ) ?? null
                }
                onChange={(next) => {
                  const option = next as OptionTypeGlobal | null;
                  update(index, { templateId: option?.value || undefined });
                }}
                parentClassName="!gap-0 w-full"
              />
            ) : (
              <input
                type="number"
                min={1}
                className={inputClassName}
                aria-label={t('builder.tagOverrides.repeatEveryMinutes')}
                placeholder={t('builder.tagOverrides.repeatEveryMinutes')}
                value={
                  override.repeatIntervalMinutes === undefined
                    ? ''
                    : String(override.repeatIntervalMinutes)
                }
                onChange={(event) =>
                  update(index, {
                    repeatIntervalMinutes:
                      event.target.value === ''
                        ? undefined
                        : Number(event.target.value)
                  })
                }
              />
            )}
            <button
              type="button"
              className="self-end cursor-pointer text-11px text-red-600 hover:underline"
              onClick={() => remove(index)}
            >
              {t('builder.tagOverrides.remove')}
            </button>
          </div>
        );
      })}
      <button
        type="button"
        className="self-start cursor-pointer rounded-md border border-border px-2 py-1 text-11px text-muted-foreground hover:bg-muted"
        onClick={add}
        disabled={tagOptions.length > 0 && usedTagIds.size >= tagOptions.length}
      >
        {t('builder.tagOverrides.add')}
      </button>
    </div>
  );
};

export default WorkflowTagOverridesEditor;

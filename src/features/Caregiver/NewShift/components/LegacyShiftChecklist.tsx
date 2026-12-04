import CheckboxField from '@lib/Common/CheckBox';
import InputField from '@lib/Common/Input';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import VoiceTextField from './VoiceTextField';

import type { NewShiftFormSchemaType } from '@schema/shiftSchema.i18n';
import type { UseFormReturn } from 'react-hook-form';

const CHECKLIST_ROWS = [
  {
    checked: 'clientPresent',
    note: 'clientPresentNote',
    label: 'newShift.clientPresentLabel'
  },
  {
    checked: 'medicationReviewed',
    note: 'medicationReviewedNote',
    label: 'newShift.medicationReviewedLabel'
  },
  {
    checked: 'followUp',
    note: 'followUpNote',
    label: 'newShift.followUpRequiredLabel'
  },
  {
    checked: 'safetyCheck',
    note: 'safetyCheckNote',
    label: 'newShift.safetyCheckCompleteLabel'
  }
] as const;

type LegacyShiftChecklistProps = {
  methods: UseFormReturn<NewShiftFormSchemaType>;
  noteMode: 'text' | 'voice';
  idPrefix: string;
  variant: 'page' | 'modal';
  showHeader?: boolean;
};

const LegacyShiftChecklist = ({
  methods,
  noteMode,
  idPrefix,
  variant,
  showHeader = false
}: LegacyShiftChecklistProps) => {
  const { t } = useTranslation('dsp');
  const {
    watch,
    setValue,
    formState: { errors }
  } = methods;

  return (
    <section
      className={clsx(
        'flex flex-col gap-5 border border-border bg-card p-4 sm:p-5',
        variant === 'modal' ? 'rounded-lg bg-muted/25' : 'rounded-2xl'
      )}
    >
      {showHeader ? (
        <div>
          <h4
            className={clsx(
              'font-semibold text-foreground',
              variant === 'modal'
                ? 'text-lg leading-7'
                : 'text-13px uppercase tracking-wider sm:text-sm'
            )}
          >
            {variant === 'modal'
              ? t('newShift.sections.checklistPreShift')
              : t('newShift.sections.checklist')}
          </h4>
          {variant === 'modal' ? (
            <p className="mt-1 text-xs leading-normal text-muted-foreground">
              {t('newShift.sections.checklistHint')}
            </p>
          ) : null}
        </div>
      ) : null}

      {CHECKLIST_ROWS.map((row) => {
        const isChecked = Boolean(watch(row.checked));
        const noteId = `${idPrefix}-${row.note}`;

        return (
          <div
            key={row.checked}
            className="flex flex-col gap-2 sm:flex-row sm:items-center"
          >
            <CheckboxField
              id={`${idPrefix}-${row.checked}`}
              isChecked={isChecked}
              onChange={(event) => {
                const checked = event.target.checked;
                setValue(row.checked, checked, {
                  shouldValidate: true,
                  shouldDirty: true
                });
                if (!checked) {
                  setValue(row.note, '', {
                    shouldValidate: true,
                    shouldDirty: true
                  });
                }
              }}
              label={t(row.label)}
              className="border-border! checked:border-primary!"
              parentClassName="shrink-0 sm:w-44"
            />
            {isChecked && noteMode === 'text' ? (
              <InputField
                id={noteId}
                name={row.note}
                type="text"
                placeholder={t('newShift.addNote')}
                value={watch(row.note) ?? ''}
                onChange={(event) =>
                  setValue(row.note, event.target.value, {
                    shouldValidate: true,
                    shouldDirty: true
                  })
                }
                error={errors[row.note]?.message}
                parentClassName="w-full sm:w-96"
                inputClassName="h-10! min-h-10! rounded-xl! py-2! text-sm!"
              />
            ) : null}
            {isChecked && noteMode === 'voice' ? (
              <VoiceTextField
                id={noteId}
                name={row.note}
                multiline={false}
                isRequired
                showReset
                placeholder={t('newShift.addNote')}
                value={watch(row.note) ?? ''}
                onChange={(value) =>
                  setValue(row.note, value, {
                    shouldValidate: true,
                    shouldDirty: true
                  })
                }
                error={errors[row.note]?.message}
                parentClassName="w-full min-w-0 sm:flex-1 sm:max-w-xl"
                fieldClassName="h-10 min-h-10 rounded-xl border border-border bg-input-background px-3 py-2 text-sm text-foreground"
              />
            ) : null}
          </div>
        );
      })}
    </section>
  );
};

export default LegacyShiftChecklist;

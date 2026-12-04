import {
  useEffect,
  useMemo,
  useState,
  type ClipboardEvent,
  type KeyboardEvent
} from 'react';

import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import { useTranslation } from 'react-i18next';

import type { FormField } from '../../api/types';

interface PropertiesPanelProps {
  field: FormField | null;
  onUpdateField: (id: string, updates: Partial<FormField>) => void;
  onDeleteField: (id: string) => void;
  readOnly?: boolean;
  /** Sidebar on desktop; stacked below canvas on narrow screens. */
  placement?: 'sidebar' | 'inline';
}

const panelShellClass = (placement: 'sidebar' | 'inline') =>
  placement === 'inline'
    ? 'w-full shrink-0 bg-card border-t border-border pb-20'
    : 'flex h-full w-80 shrink-0 flex-col overflow-hidden bg-card border-l border-border';

const panelContentClass = (placement: 'sidebar' | 'inline') =>
  placement === 'inline'
    ? 'p-4 space-y-4'
    : 'flex-1 overflow-y-auto p-4 space-y-4';

function getOptionsText(field: FormField) {
  return (field.options ?? [])
    .map((o) => (typeof o === 'string' ? o : o.label))
    .join('\n');
}

interface OptionsEditorProps {
  field: FormField;
  onUpdateField: (id: string, updates: Partial<FormField>) => void;
}

function getOptionLimits(field: FormField) {
  switch (field.type) {
    case 'checkbox':
      return { min: 1, max: 5 };
    case 'radio':
      return { min: 2, max: 5 };
    case 'select':
      return { min: 1, max: undefined };
    default:
      return { min: 1, max: undefined };
  }
}

function preventAlphabetKey(event: KeyboardEvent<HTMLInputElement>) {
  if (event.key.length === 1 && /[a-z]/i.test(event.key)) {
    event.preventDefault();
  }
}

function preventAlphabetPaste(event: ClipboardEvent<HTMLInputElement>) {
  if (/[a-z]/i.test(event.clipboardData.getData('text'))) {
    event.preventDefault();
  }
}

const NUMERIC_INPUT_PROPS = {
  inputMode: 'decimal' as const,
  onKeyDown: preventAlphabetKey,
  onPaste: preventAlphabetPaste
};

function openNativePicker(input: HTMLInputElement) {
  try {
    input.showPicker?.();
  } catch {
    // Some browsers only allow showPicker during direct user gestures.
  }
}

const COMPACT_SELECT_STYLES = {
  option: (base: Record<string, unknown>) => ({
    ...base,
    fontSize: '14px',
    padding: '8px 12px'
  }),
  control: (base: Record<string, unknown>) => ({
    ...base,
    minHeight: '40px',
    borderRadius: '4px'
  })
} as const;

const DATE_FORMAT_OPTIONS: OptionTypeGlobal[] = [
  { label: 'MM/DD/YYYY', value: 'MM/DD/YYYY' },
  { label: 'DD/MM/YYYY', value: 'DD/MM/YYYY' },
  { label: 'YYYY-MM-DD', value: 'YYYY-MM-DD' },
  { label: 'MM-DD-YYYY', value: 'MM-DD-YYYY' },
  { label: 'DD-MM-YYYY', value: 'DD-MM-YYYY' }
];

function useFileAcceptOptions(): OptionTypeGlobal[] {
  const { t } = useTranslation('formBuilder');

  return useMemo(
    () => [
      {
        label: t('propertiesPanel.fileTypes.pdf'),
        value: '.pdf,application/pdf'
      },
      {
        label: t('propertiesPanel.fileTypes.wordDoc'),
        value: '.doc,application/msword'
      },
      {
        label: t('propertiesPanel.fileTypes.wordDocx'),
        value:
          '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      },
      {
        label: t('propertiesPanel.fileTypes.excelXls'),
        value: '.xls,application/vnd.ms-excel'
      },
      {
        label: t('propertiesPanel.fileTypes.excelXlsx'),
        value:
          '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      },
      {
        label: t('propertiesPanel.fileTypes.jpeg'),
        value: '.jpg,.jpeg,image/jpeg'
      },
      { label: t('propertiesPanel.fileTypes.png'), value: '.png,image/png' },
      { label: t('propertiesPanel.fileTypes.gif'), value: '.gif,image/gif' },
      { label: t('propertiesPanel.fileTypes.webp'), value: '.webp,image/webp' },
      {
        label: t('propertiesPanel.fileTypes.zip'),
        value: '.zip,application/zip'
      }
    ],
    [t]
  );
}

function getSelectedFileAcceptOptions(
  accept: string | undefined,
  fileAcceptOptions: OptionTypeGlobal[]
) {
  if (!accept) return [];

  const acceptTokens = new Set(
    accept
      .split(',')
      .map((token) => token.trim())
      .filter(Boolean)
  );

  return fileAcceptOptions.filter((option) =>
    option.value
      .split(',')
      .map((token) => token.trim())
      .every((token) => acceptTokens.has(token))
  );
}

function OptionsEditor({ field, onUpdateField }: OptionsEditorProps) {
  const { t } = useTranslation('formBuilder');
  const [optionsText, setOptionsText] = useState(() => getOptionsText(field));
  const optionLimits = getOptionLimits(field);

  useEffect(() => {
    setOptionsText(getOptionsText(field));
  }, [field.id]);

  const parseOptions = (value: string) =>
    value
      .split('\n')
      .map((s) => s.trim())
      .filter((s) => s !== '');

  const handleChange = (value: string) => {
    const nextOptions = parseOptions(value);
    if (
      optionLimits.max !== undefined &&
      nextOptions.length > optionLimits.max
    ) {
      return;
    }

    setOptionsText(value);
    onUpdateField(field.id, {
      options: nextOptions
    });
  };

  const handleBlur = () => {
    const cleanedOptions = parseOptions(optionsText);
    setOptionsText(cleanedOptions.join('\n'));
    onUpdateField(field.id, {
      options: cleanedOptions
    });
  };

  const optionCount = parseOptions(optionsText).length;
  const hasTooFewOptions = optionCount > 0 && optionCount < optionLimits.min;
  const hasDuplicateChoiceOptions =
    (field.type === 'radio' ||
      field.type === 'checkbox' ||
      field.type === 'select') &&
    parseOptions(optionsText).some((option, index, options) => {
      const normalized = option.toLowerCase();
      return (
        options.findIndex((entry) => entry.toLowerCase() === normalized) !==
        index
      );
    });
  const optionHelpText =
    optionLimits.max === undefined
      ? t('propertiesPanel.optionsHelpMin', { min: optionLimits.min })
      : t('propertiesPanel.optionsHelpRange', {
          min: optionLimits.min,
          max: optionLimits.max
        });

  return (
    <>
      <textarea
        value={optionsText}
        onChange={(e) => handleChange(e.target.value)}
        onBlur={handleBlur}
        rows={4}
        placeholder={t('propertiesPanel.oneOptionPerLine')}
        className="w-full px-3 py-2 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary"
      />
      <p
        className={`text-xs mt-1 ${
          hasTooFewOptions || hasDuplicateChoiceOptions
            ? 'text-red-600 dark:text-red-400'
            : 'text-muted-foreground'
        }`}
      >
        {hasTooFewOptions
          ? t('propertiesPanel.addMinOptions', { count: optionLimits.min })
          : hasDuplicateChoiceOptions
            ? t('propertiesPanel.optionsMustBeUnique')
            : optionHelpText}
      </p>
    </>
  );
}

const PropertiesPanel = ({
  field,
  onUpdateField,
  onDeleteField,
  readOnly = false,
  placement = 'sidebar'
}: PropertiesPanelProps) => {
  const { t } = useTranslation('formBuilder');
  const fileAcceptOptions = useFileAcceptOptions();

  const choiceLayoutOptions = useMemo<OptionTypeGlobal[]>(
    () => [
      { label: t('propertiesPanel.layoutVertical'), value: 'vertical' },
      { label: t('propertiesPanel.layoutHorizontal'), value: 'horizontal' }
    ],
    [t]
  );

  const textAlignOptions = useMemo<OptionTypeGlobal[]>(
    () => [
      { label: t('propertiesPanel.alignLeft'), value: 'left' },
      { label: t('propertiesPanel.alignCenter'), value: 'center' },
      { label: t('propertiesPanel.alignRight'), value: 'right' }
    ],
    [t]
  );

  const headingLevelOptions = useMemo<OptionTypeGlobal[]>(
    () => [
      { label: t('propertiesPanel.headingLarge'), value: 'h2' },
      { label: t('propertiesPanel.headingMedium'), value: 'h3' },
      { label: t('propertiesPanel.headingSmall'), value: 'h4' }
    ],
    [t]
  );

  const instructionToneOptions = useMemo<OptionTypeGlobal[]>(
    () => [
      { label: t('propertiesPanel.toneDefault'), value: 'default' },
      { label: t('propertiesPanel.toneInfo'), value: 'info' },
      { label: t('propertiesPanel.toneWarning'), value: 'warning' },
      { label: t('propertiesPanel.toneSuccess'), value: 'success' }
    ],
    [t]
  );

  if (!field) {
    if (placement === 'inline') {
      return null;
    }

    return (
      <div className={panelShellClass('sidebar')}>
        <div className="p-4 border-b border-border">
          <h3 className="text-sm text-foreground">
            {t('propertiesPanel.title')}
          </h3>
        </div>
        <div className="p-4 text-center text-sm text-muted-foreground">
          {t('propertiesPanel.selectField')}
        </div>
      </div>
    );
  }

  if (readOnly) {
    return (
      <div className={panelShellClass(placement)}>
        <div className="p-4 border-b border-border">
          <h3 className="text-sm text-foreground">
            {t('propertiesPanel.title')}
          </h3>
        </div>
        <div className="p-4 space-y-2 text-sm text-muted-foreground">
          <p className="font-medium text-foreground">
            {t('propertiesPanel.readOnly')}
          </p>
          <p>{t('propertiesPanel.readOnlyDescription')}</p>
          <dl className="space-y-1 pt-2 text-xs border-t border-border mt-2">
            <dt className="text-muted-foreground">
              {t('propertiesPanel.label')}
            </dt>
            <dd className="text-foreground">{field.label}</dd>
            <dt className="text-muted-foreground pt-1">
              {t('propertiesPanel.type')}
            </dt>
            <dd className="text-foreground">{field.type}</dd>
            {field.required && (
              <>
                <dt className="text-muted-foreground pt-1">
                  {t('propertiesPanel.required')}
                </dt>
                <dd className="text-foreground">{t('propertiesPanel.yes')}</dd>
              </>
            )}
          </dl>
        </div>
      </div>
    );
  }

  const isLayoutField =
    field.type === 'section_header' || field.type === 'instructions';
  const hasHelpText = field.type !== 'section_header';
  const hasOptions =
    field.type === 'checkbox' ||
    field.type === 'radio' ||
    field.type === 'select';
  const hasPlaceholder =
    field.type === 'text' ||
    field.type === 'textarea' ||
    field.type === 'number' ||
    field.type === 'select';
  const hasLengthValidation =
    field.type === 'text' || field.type === 'textarea';
  const hasNumberValidation = field.type === 'number';
  const hasDateValidation = field.type === 'date';
  const hasTimeValidation = field.type === 'time';
  const hasFileUploadValidation = field.type === 'file_upload';
  const hasSignatureValidation = field.type === 'signature';
  const hasLayoutAppearance =
    field.type === 'section_header' || field.type === 'instructions';
  const hasSectionHeaderAppearance = field.type === 'section_header';
  const hasInstructionsAppearance = field.type === 'instructions';
  const hasChoiceLayout = field.type === 'checkbox' || field.type === 'radio';
  const hasSelectBehavior = field.type === 'select';
  const hasDateFormat = field.type === 'date';

  const updateValidations = (
    updates: NonNullable<FormField['validations']>
  ) => {
    onUpdateField(field.id, {
      validations: {
        ...field.validations,
        ...updates
      }
    });
  };

  const updateAppearance = (updates: NonNullable<FormField['appearance']>) => {
    onUpdateField(field.id, {
      appearance: {
        ...field.appearance,
        ...updates
      }
    });
  };

  const parseOptionalNumber = (value: string) =>
    value === '' ? undefined : Number(value);

  return (
    <div className={panelShellClass(placement)}>
      <div className="p-4 border-b border-border">
        <h3 className="text-sm text-foreground">
          {t('propertiesPanel.title')}
        </h3>
      </div>

      <div className={panelContentClass(placement)}>
        <div>
          <label className="block text-xs text-foreground mb-1.5">
            {t('propertiesPanel.fieldLabel')}
          </label>
          <input
            type="text"
            value={field.label}
            onChange={(e) => onUpdateField(field.id, { label: e.target.value })}
            className="w-full px-3 py-2 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        <div>
          <label className="block text-xs text-foreground mb-1.5">
            {t('propertiesPanel.internalKey')}
          </label>
          <input
            type="text"
            value={field.id}
            disabled
            className="w-full px-3 py-2 border border-border rounded text-sm bg-muted/50 text-muted-foreground cursor-not-allowed"
          />
          <p className="text-xs text-muted-foreground mt-1">
            {t('propertiesPanel.dataMappingHint')}
          </p>
        </div>

        {!isLayoutField && (
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={field.required}
              onChange={(e) =>
                onUpdateField(field.id, { required: e.target.checked })
              }
              className="checkbox_icon w-4 h-4 appearance-none border-2 border-border rounded-md bg-input-background checked:bg-primary checked:border-primary cursor-pointer"
            />
            <label className="text-xs text-foreground">
              {t('propertiesPanel.requiredField')}
            </label>
          </div>
        )}

        {hasHelpText && (
          <div>
            <label className="block text-xs text-foreground mb-1.5">
              {t('propertiesPanel.helpText')}
            </label>
            <textarea
              value={field.helpText ?? ''}
              onChange={(e) =>
                onUpdateField(field.id, {
                  helpText: e.target.value || undefined
                })
              }
              rows={2}
              className="w-full px-3 py-2 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
        )}

        {hasPlaceholder && (
          <div>
            <label className="block text-xs text-foreground mb-1.5">
              {t('propertiesPanel.placeholder')}
            </label>
            <input
              type="text"
              value={field.placeholder ?? ''}
              onChange={(e) =>
                onUpdateField(field.id, {
                  placeholder: e.target.value || undefined
                })
              }
              className="w-full px-3 py-2 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
        )}

        {hasOptions && (
          <div>
            <label className="block text-xs text-foreground mb-1.5">
              {t('propertiesPanel.options')}
            </label>
            <OptionsEditor field={field} onUpdateField={onUpdateField} />
          </div>
        )}

        {hasChoiceLayout && (
          <div>
            <label className="block text-xs text-foreground mb-1.5">
              {t('propertiesPanel.optionLayout')}
            </label>
            <Select
              options={choiceLayoutOptions}
              value={
                choiceLayoutOptions.find(
                  (option) =>
                    option.value ===
                    (field.appearance?.choiceLayout ?? 'vertical')
                ) ?? null
              }
              onChange={(option) =>
                updateAppearance({
                  choiceLayout: String(
                    (option as OptionTypeGlobal | null)?.value ?? 'vertical'
                  ) as NonNullable<FormField['appearance']>['choiceLayout']
                })
              }
              parentClassName="!gap-0"
              portalRootId
              StylesConfig={COMPACT_SELECT_STYLES}
            />
          </div>
        )}

        {hasSelectBehavior && (
          <div className="space-y-2">
            <label className="block text-xs text-foreground">
              {t('propertiesPanel.dropdownBehavior')}
            </label>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={Boolean(field.appearance?.selectMultiple)}
                onChange={(e) =>
                  updateAppearance({
                    selectMultiple: e.target.checked || undefined
                  })
                }
                className="checkbox_icon w-4 h-4 appearance-none border-2 border-border rounded-md bg-input-background checked:bg-primary checked:border-primary cursor-pointer"
              />
              <label className="text-xs text-foreground">
                {t('propertiesPanel.allowMultipleSelections')}
              </label>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={Boolean(field.appearance?.selectSearchable)}
                onChange={(e) =>
                  updateAppearance({
                    selectSearchable: e.target.checked || undefined
                  })
                }
                className="checkbox_icon w-4 h-4 appearance-none border-2 border-border rounded-md bg-input-background checked:bg-primary checked:border-primary cursor-pointer"
              />
              <label className="text-xs text-foreground">
                {t('propertiesPanel.searchableDropdown')}
              </label>
            </div>
          </div>
        )}

        {hasDateFormat && (
          <div>
            <label className="block text-xs text-foreground mb-1.5">
              {t('propertiesPanel.dateFormat')}
            </label>
            <Select
              options={DATE_FORMAT_OPTIONS}
              value={
                DATE_FORMAT_OPTIONS.find(
                  (option) =>
                    option.value ===
                    (field.appearance?.dateFormat ?? 'MM/DD/YYYY')
                ) ?? null
              }
              onChange={(option) =>
                updateAppearance({
                  dateFormat: String(
                    (option as OptionTypeGlobal | null)?.value ?? 'MM/DD/YYYY'
                  ) as NonNullable<FormField['appearance']>['dateFormat']
                })
              }
              parentClassName="!gap-0"
              portalRootId
              StylesConfig={COMPACT_SELECT_STYLES}
            />
            <p className="text-xs text-muted-foreground mt-1">
              {t('propertiesPanel.dateFormatHint')}
            </p>
          </div>
        )}

        {hasLayoutAppearance && (
          <div>
            <label className="block text-xs text-foreground mb-1.5">
              {t('propertiesPanel.textAlignment')}
            </label>
            <Select
              options={textAlignOptions}
              value={
                textAlignOptions.find(
                  (option) =>
                    option.value === (field.appearance?.textAlign ?? 'left')
                ) ?? null
              }
              onChange={(option) =>
                updateAppearance({
                  textAlign: String(
                    (option as OptionTypeGlobal | null)?.value ?? 'left'
                  ) as NonNullable<FormField['appearance']>['textAlign']
                })
              }
              parentClassName="!gap-0"
              portalRootId
              StylesConfig={COMPACT_SELECT_STYLES}
            />
          </div>
        )}

        {hasSectionHeaderAppearance && (
          <div>
            <label className="block text-xs text-foreground mb-1.5">
              {t('propertiesPanel.headingLevel')}
            </label>
            <Select
              options={headingLevelOptions}
              value={
                headingLevelOptions.find(
                  (option) =>
                    option.value === (field.appearance?.headingLevel ?? 'h3')
                ) ?? null
              }
              onChange={(option) =>
                updateAppearance({
                  headingLevel: String(
                    (option as OptionTypeGlobal | null)?.value ?? 'h3'
                  ) as NonNullable<FormField['appearance']>['headingLevel']
                })
              }
              parentClassName="!gap-0"
              portalRootId
              StylesConfig={COMPACT_SELECT_STYLES}
            />
          </div>
        )}

        {hasInstructionsAppearance && (
          <div>
            <label className="block text-xs text-foreground mb-1.5">
              {t('propertiesPanel.instructionStyle')}
            </label>
            <Select
              options={instructionToneOptions}
              value={
                instructionToneOptions.find(
                  (option) =>
                    option.value === (field.appearance?.tone ?? 'default')
                ) ?? null
              }
              onChange={(option) =>
                updateAppearance({
                  tone: String(
                    (option as OptionTypeGlobal | null)?.value ?? 'default'
                  ) as NonNullable<FormField['appearance']>['tone']
                })
              }
              parentClassName="!gap-0"
              portalRootId
              StylesConfig={COMPACT_SELECT_STYLES}
            />
          </div>
        )}

        {hasLengthValidation && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-foreground mb-1.5">
                {t('propertiesPanel.minLength')}
              </label>
              <input
                type="number"
                {...NUMERIC_INPUT_PROPS}
                min={0}
                value={field.validations?.minLength ?? ''}
                onChange={(e) =>
                  updateValidations({
                    minLength: parseOptionalNumber(e.target.value)
                  })
                }
                className="w-full px-3 py-2 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block text-xs text-foreground mb-1.5">
                {t('propertiesPanel.maxLength')}
              </label>
              <input
                type="number"
                {...NUMERIC_INPUT_PROPS}
                min={0}
                value={field.validations?.maxLength ?? ''}
                onChange={(e) =>
                  updateValidations({
                    maxLength: parseOptionalNumber(e.target.value)
                  })
                }
                className="w-full px-3 py-2 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>
        )}

        {hasNumberValidation && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-foreground mb-1.5">
                {t('propertiesPanel.minValue')}
              </label>
              <input
                type="number"
                {...NUMERIC_INPUT_PROPS}
                value={field.validations?.min ?? ''}
                onChange={(e) =>
                  updateValidations({
                    min: parseOptionalNumber(e.target.value)
                  })
                }
                className="w-full px-3 py-2 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block text-xs text-foreground mb-1.5">
                {t('propertiesPanel.maxValue')}
              </label>
              <input
                type="number"
                {...NUMERIC_INPUT_PROPS}
                value={field.validations?.max ?? ''}
                onChange={(e) =>
                  updateValidations({
                    max: parseOptionalNumber(e.target.value)
                  })
                }
                className="w-full px-3 py-2 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>
        )}

        {hasDateValidation && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-foreground mb-1.5">
                {t('propertiesPanel.minDate')}
              </label>
              <input
                type="date"
                value={field.validations?.minDate ?? ''}
                onClick={(e) => openNativePicker(e.currentTarget)}
                onChange={(e) =>
                  updateValidations({
                    minDate: e.target.value || undefined
                  })
                }
                className="w-full px-3 py-2 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
              {field.validations?.minDate && (
                <Button
                  variant="none"
                  onClick={() =>
                    updateValidations({
                      minDate: undefined
                    })
                  }
                  className="text-xs! text-primary mt-1 cursor-pointer"
                >
                  {t('propertiesPanel.clear')}
                </Button>
              )}
            </div>
            <div>
              <label className="block text-xs text-foreground mb-1.5">
                {t('propertiesPanel.maxDate')}
              </label>
              <input
                type="date"
                value={field.validations?.maxDate ?? ''}
                onClick={(e) => openNativePicker(e.currentTarget)}
                onChange={(e) =>
                  updateValidations({
                    maxDate: e.target.value || undefined
                  })
                }
                className="w-full px-3 py-2 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
              {field.validations?.maxDate && (
                <Button
                  variant="none"
                  onClick={() =>
                    updateValidations({
                      maxDate: undefined
                    })
                  }
                  className="text-xs! text-primary mt-1 cursor-pointer"
                >
                  {t('propertiesPanel.clear')}
                </Button>
              )}
            </div>
          </div>
        )}

        {hasTimeValidation && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-foreground mb-1.5">
                  {t('propertiesPanel.minTime')}
                </label>
                <input
                  type="time"
                  value={field.validations?.minTime ?? ''}
                  onClick={(e) => openNativePicker(e.currentTarget)}
                  onChange={(e) =>
                    updateValidations({
                      minTime: e.target.value || undefined
                    })
                  }
                  className="w-full px-3 py-2 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
                {field.validations?.minTime && (
                  <Button
                    variant="none"
                    onClick={() =>
                      updateValidations({
                        minTime: undefined
                      })
                    }
                    className="text-xs! text-primary mt-1 cursor-pointer"
                  >
                    {t('propertiesPanel.clear')}
                  </Button>
                )}
              </div>
              <div>
                <label className="block text-xs text-foreground mb-1.5">
                  {t('propertiesPanel.maxTime')}
                </label>
                <input
                  type="time"
                  value={field.validations?.maxTime ?? ''}
                  onClick={(e) => openNativePicker(e.currentTarget)}
                  onChange={(e) =>
                    updateValidations({
                      maxTime: e.target.value || undefined
                    })
                  }
                  className="w-full px-3 py-2 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
                {field.validations?.maxTime && (
                  <Button
                    variant="none"
                    onClick={() =>
                      updateValidations({
                        maxTime: undefined
                      })
                    }
                    className="text-xs! text-primary mt-1 cursor-pointer"
                  >
                    {t('propertiesPanel.clear')}
                  </Button>
                )}
              </div>
            </div>
            <div>
              <label className="block text-xs text-foreground mb-1.5">
                {t('propertiesPanel.timeStep')}
              </label>
              <input
                type="number"
                {...NUMERIC_INPUT_PROPS}
                min={1}
                step={1}
                value={field.validations?.timeStep ?? ''}
                onChange={(e) =>
                  updateValidations({
                    timeStep: parseOptionalNumber(e.target.value)
                  })
                }
                className="w-full px-3 py-2 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <p className="text-xs text-muted-foreground mt-1">
                {t('propertiesPanel.timeStepHint')}
              </p>
            </div>
          </div>
        )}

        {hasFileUploadValidation && (
          <div className="space-y-3">
            <div>
              <label className="block text-xs text-foreground mb-1.5">
                {t('propertiesPanel.acceptedFileTypes')}
              </label>
              <Select
                isMulti
                isSearchable
                options={fileAcceptOptions}
                value={getSelectedFileAcceptOptions(
                  field.validations?.accept,
                  fileAcceptOptions
                )}
                placeholder={t('propertiesPanel.selectFileTypes')}
                onChange={(selectedOptions) =>
                  updateValidations({
                    accept:
                      selectedOptions.length > 0
                        ? selectedOptions
                            .map((option) => option.value)
                            .join(',')
                        : undefined
                  })
                }
                StylesConfig={{
                  control: (base) => ({
                    ...base,
                    minHeight: '40px',
                    borderRadius: '4px'
                  }),
                  option: (base) => ({
                    ...base,
                    fontSize: '14px',
                    padding: '8px 12px'
                  }),
                  multiValue: (base) => ({
                    ...base,
                    fontSize: '12px'
                  })
                }}
              />
              <p className="text-xs text-muted-foreground mt-1">
                {t('propertiesPanel.fileTypesHint')}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-foreground mb-1.5">
                  {t('propertiesPanel.maxSizeMb')}
                </label>
                <input
                  type="number"
                  {...NUMERIC_INPUT_PROPS}
                  min={1}
                  value={field.validations?.maxFileSizeMb ?? ''}
                  onChange={(e) =>
                    updateValidations({
                      maxFileSizeMb: parseOptionalNumber(e.target.value)
                    })
                  }
                  className="w-full px-3 py-2 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label className="block text-xs text-foreground mb-1.5">
                  {t('propertiesPanel.maxFiles')}
                </label>
                <input
                  type="number"
                  {...NUMERIC_INPUT_PROPS}
                  min={1}
                  value={field.validations?.maxFiles ?? ''}
                  onChange={(e) =>
                    updateValidations({
                      maxFiles: parseOptionalNumber(e.target.value)
                    })
                  }
                  className="w-full px-3 py-2 border border-border rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>
          </div>
        )}

        {hasSignatureValidation && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-foreground mb-1.5">
                {t('propertiesPanel.penColor')}
              </label>
              <input
                type="color"
                value={field.validations?.signatureColor ?? '#000000'}
                onChange={(e) =>
                  updateValidations({
                    signatureColor: e.target.value
                  })
                }
                className="w-full h-10 px-2 py-1 border border-border rounded"
              />
              <Button
                variant="none"
                onClick={() =>
                  updateValidations({
                    signatureColor: undefined
                  })
                }
                className="text-xs! text-primary mt-1 cursor-pointer"
              >
                {t('propertiesPanel.reset')}
              </Button>
            </div>
            <div>
              <label className="block text-xs text-foreground mb-1.5">
                {t('propertiesPanel.background')}
              </label>
              <input
                type="color"
                value={field.validations?.signatureBackground ?? '#ffffff'}
                onChange={(e) =>
                  updateValidations({
                    signatureBackground: e.target.value
                  })
                }
                className="w-full h-10 px-2 py-1 border border-border rounded"
              />
              <Button
                variant="none"
                onClick={() =>
                  updateValidations({
                    signatureBackground: undefined
                  })
                }
                className="text-xs! text-primary hover:underline mt-1"
              >
                {t('propertiesPanel.reset')}
              </Button>
            </div>
          </div>
        )}

        <Button
          variant="none"
          onClick={() => onDeleteField(field.id)}
          onPointerDown={(e) => e.stopPropagation()}
          parentClassName="w-full"
          className="flex min-h-11 items-center justify-center gap-2! px-3! py-3! border border-red-500/40 text-red-600 dark:text-red-400 rounded! text-sm! bg-transparent hover:bg-red-500/10 touch-manipulation"
        >
          <Icon name="delete" className="icon-wrapper w-4 h-4" />
          {t('propertiesPanel.deleteField')}
        </Button>
      </div>
    </div>
  );
};

export default PropertiesPanel;

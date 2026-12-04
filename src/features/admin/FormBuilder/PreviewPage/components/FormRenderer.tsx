import { useEffect, useMemo, useState, type FormEvent } from 'react';

import CustomDatePicker from '@lib/Common/CustomDatePicker';
import FileUpload, { type FileItem } from '@lib/Common/FileUpload';
import Icon from '@lib/Common/Icon';
import SignatureField from '@lib/Common/SignatureCanvas';
import Tooltip from '@lib/Common/Tooltip';
import clsx from 'clsx';
import moment from 'moment';
import { useTranslation } from 'react-i18next';

import { isRenderableField } from '../../utils/versionUtils';

import type {
  FormDateFormat,
  FormField,
  FormSubmissionData,
  FormTemplateSchema
} from '../../api/types';
import type { TFunction } from 'i18next';

interface FormRendererProps {
  schema: FormTemplateSchema;
  formId?: string;
  mode?: 'preview' | 'submit';
  initialValues?: FormSubmissionData;
  isSubmitting?: boolean;
  isSavingDraft?: boolean;
  hideSubmitActions?: boolean;
  /** Keep file upload visible but non-interactive (e.g. DSP training demo). */
  disableFileUpload?: boolean;
  /** Scroll target / highlight ring for linked checklist sections. */
  highlightFieldId?: string | null;
  onSubmit?: (
    data: FormSubmissionData,
    filesByField: Record<string, File[]>
  ) => void;
  onSaveDraft?: (
    data: FormSubmissionData,
    filesByField: Record<string, File[]>
  ) => void;
}

const TEXT_ALIGN_CLASSES = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right'
} as const;

const SECTION_HEADING_CLASSES = {
  h2: 'text-xl font-semibold',
  h3: 'text-base font-semibold',
  h4: 'text-sm font-semibold uppercase tracking-wide'
} as const;

const INSTRUCTION_TONE_CLASSES = {
  default: {
    box: 'bg-muted/30 border-border',
    icon: 'text-muted-foreground stroke-muted-foreground',
    text: 'text-muted-foreground stroke-muted-foreground'
  },
  info: {
    box: 'bg-blue-50 dark:bg-blue-900/40 border-blue-200 dark:border-blue-700',
    icon: 'text-blue-700 stroke-blue-700 dark:text-blue-400 dark:stroke-blue-400',
    text: 'text-blue-800 stroke-blue-800 dark:text-blue-300 dark:stroke-blue-300'
  },
  warning: {
    box: 'bg-amber-50 dark:bg-amber-900/40 border-amber-200 dark:border-amber-700',
    icon: 'text-amber-700 stroke-amber-700',
    text: 'text-amber-800 stroke-amber-800 dark:text-amber-300 dark:stroke-amber-300'
  },
  success: {
    box: 'bg-green-50 dark:bg-green-900/40 border-green-200 dark:border-green-700',
    icon: 'text-green-700 stroke-green-700 dark:text-green-400 dark:stroke-green-400',
    text: 'text-green-800 stroke-green-800 dark:text-green-300 dark:stroke-green-300'
  }
} as const;

const CHOICE_LAYOUT_CLASSES = {
  vertical: 'space-y-2',
  horizontal: 'flex flex-wrap gap-x-5 gap-y-2'
} as const;

const DATE_FORMAT_PLACEHOLDERS = {
  'MM/DD/YYYY': 'mm/dd/yyyy',
  'DD/MM/YYYY': 'dd/mm/yyyy',
  'YYYY-MM-DD': 'yyyy-mm-dd',
  'MM-DD-YYYY': 'mm-dd-yyyy',
  'DD-MM-YYYY': 'dd-mm-yyyy'
} as const;

const FORM_DATE_TO_PICKER_FORMAT: Record<FormDateFormat, string> = {
  'MM/DD/YYYY': 'MM/dd/yyyy',
  'DD/MM/YYYY': 'dd/MM/yyyy',
  'YYYY-MM-DD': 'yyyy-MM-dd',
  'MM-DD-YYYY': 'MM-dd-yyyy',
  'DD-MM-YYYY': 'dd-MM-yyyy'
};

const parseFormDateValue = (value: unknown): Date | null => {
  if (value == null || value === '') return null;
  const parsed = moment(String(value), ['YYYY-MM-DD', moment.ISO_8601], true);
  return parsed.isValid() ? parsed.toDate() : null;
};

const parseFormValidationDate = (value?: string): Date | undefined => {
  if (!value) return undefined;
  const parsed = moment(value, 'YYYY-MM-DD', true);
  return parsed.isValid() ? parsed.toDate() : undefined;
};

const formatFormDateStorage = (date: Date | string): string => {
  const parsed = moment(date);
  return parsed.isValid() ? parsed.format('YYYY-MM-DD') : '';
};

function FieldLabel({
  field,
  className = 'fieldLabelRG flex items-center gap-1'
}: {
  field: FormField;
  className?: string;
}) {
  return (
    <label className={className}>
      <span className="inline-flex">
        {field.label}
        {field.required && <span className="text-red ml-1">*</span>}
      </span>
      {field.helpText && (
        <Tooltip content={<span>{field.helpText}</span>} placement="top">
          <span className="inline-block">
            <Icon
              name="info"
              strokeWidth="2"
              className="icon-wrapper size-[14px] stroke-grey500 cursor-help"
            />
          </span>
        </Tooltip>
      )}
    </label>
  );
}

type FormRendererValue = string | number | boolean | string[];
type FilesByField = Record<string, File[]>;
type FieldErrors = Record<string, string>;

type FormRendererCopy = {
  selectPlaceholder: string;
  multipleSelection: string;
  searchable: string;
  noFilesUploaded: string;
  anyFileType: string;
  singleFile: string;
};

function getOptionLabel(
  option: string | { label?: string; value?: string } | null | undefined
) {
  if (typeof option === 'string') return option;
  return option?.label ?? option?.value ?? '';
}

function getOptionValue(
  option: string | { label?: string; value?: string } | null | undefined
) {
  if (typeof option === 'string') return option;
  return option?.value ?? option?.label ?? '';
}

function isEmptyValue(value: unknown) {
  return (
    value === undefined ||
    value === null ||
    value === '' ||
    (Array.isArray(value) && value.length === 0)
  );
}

function validateForm(
  fields: FormField[],
  values: FormSubmissionData,
  filesByField: FilesByField,
  t: TFunction
) {
  const errors: FieldErrors = {};

  fields.forEach((field) => {
    if (
      field.type === 'section_header' ||
      field.type === 'instructions' ||
      !isRenderableField(field)
    ) {
      return;
    }

    const value = values[field.id];
    if (
      field.required &&
      field.type === 'file_upload' &&
      (filesByField[field.id]?.length ?? 0) === 0 &&
      isEmptyValue(value)
    ) {
      errors[field.id] = t('validation.required', {
        field: field.label,
        ns: 'common'
      });
      return;
    }

    if (field.required && isEmptyValue(value)) {
      errors[field.id] = t('validation.required', {
        field: field.label,
        ns: 'common'
      });
      return;
    }

    if (isEmptyValue(value)) return;

    if (
      (field.type === 'text' || field.type === 'textarea') &&
      typeof value === 'string'
    ) {
      if (
        field.validations?.minLength !== undefined &&
        value.length < field.validations.minLength
      ) {
        errors[field.id] = t('validation.minLength', {
          field: field.label,
          min: field.validations.minLength,
          ns: 'common'
        });
      }
      if (
        field.validations?.maxLength !== undefined &&
        value.length > field.validations.maxLength
      ) {
        errors[field.id] = t('validation.maxLength', {
          field: field.label,
          max: field.validations.maxLength,
          ns: 'common'
        });
      }
    }

    if (field.type === 'number' && typeof value === 'number') {
      if (
        field.validations?.min !== undefined &&
        value < field.validations.min
      ) {
        errors[field.id] = t('validation.minNumber', {
          field: field.label,
          min: field.validations.min,
          ns: 'common'
        });
      }
      if (
        field.validations?.max !== undefined &&
        value > field.validations.max
      ) {
        errors[field.id] = t('validation.maxNumber', {
          field: field.label,
          max: field.validations.max,
          ns: 'common'
        });
      }
    }
  });

  return errors;
}

function ErrorMessage({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-xs text-red-500 mt-1.5">{message}</p>;
}

function renderField(params: {
  field: FormField;
  mode: 'preview' | 'submit';
  value: FormRendererValue | undefined;
  error?: string;
  onChange: (value: FormRendererValue) => void;
  onFilesChange: (files: File[]) => void;
  rendererCopy: FormRendererCopy;
  t: TFunction;
  disableFileUpload?: boolean;
}) {
  const {
    field,
    mode,
    value,
    error,
    onChange,
    onFilesChange,
    rendererCopy,
    t,
    disableFileUpload = false
  } = params;
  const disabled = mode === 'preview';

  if (!isRenderableField(field)) {
    return (
      <div
        role="note"
        data-testid="unsupported-form-field"
        className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg text-sm text-yellow-800"
      >
        {field.label ? (
          <span className="font-medium">{field.label}: </span>
        ) : null}
        {t('renderer.unsupportedFieldType', {
          type: String(field.type ?? 'unknown'),
          ns: 'forms'
        })}
      </div>
    );
  }

  switch (field.type) {
    case 'section_header': {
      const textAlign = field.appearance?.textAlign ?? 'left';
      const headingLevel = field.appearance?.headingLevel ?? 'h3';
      const HeadingTag = headingLevel;

      return (
        <HeadingTag
          className={`text-grey500 pt-1 ${SECTION_HEADING_CLASSES[headingLevel]} ${TEXT_ALIGN_CLASSES[textAlign]}`}
        >
          {field.label}
        </HeadingTag>
      );
    }
    case 'instructions': {
      const textAlign = field.appearance?.textAlign ?? 'left';
      const tone = field.appearance?.tone ?? 'default';
      const toneClasses = INSTRUCTION_TONE_CLASSES[tone];

      return (
        <div
          className={`flex items-start gap-2 p-2 border rounded-lg ${toneClasses.box}`}
        >
          <Icon
            name="info"
            className={`icon-wrapper size-[18px] shrink-0 ${toneClasses.icon}`}
          />
          <p
            className={`text-xs flex-1 relative top-[2px] ${toneClasses.text} ${TEXT_ALIGN_CLASSES[textAlign]}`}
          >
            {field.helpText || field.label}
          </p>
        </div>
      );
    }
    case 'date': {
      const dateFormat = field.appearance?.dateFormat ?? 'MM/DD/YYYY';

      return (
        <div>
          <FieldLabel field={field} />
          <CustomDatePicker
            selected={parseFormDateValue(value)}
            onChange={(date) => {
              if (!date) {
                onChange('');
                return;
              }
              onChange(formatFormDateStorage(date));
            }}
            placeholderText={DATE_FORMAT_PLACEHOLDERS[dateFormat]}
            dateFormat={FORM_DATE_TO_PICKER_FORMAT[dateFormat]}
            minDate={parseFormValidationDate(field.validations?.minDate)}
            maxDate={parseFormValidationDate(field.validations?.maxDate)}
            disabled={disabled}
            isClearable={!field.required && !disabled}
            showIcon
            label=""
            parentClassName="w-full"
            error={error}
            preferOpenBelow={mode === 'submit'}
            scrollIntoViewOnOpen={mode === 'submit'}
          />
        </div>
      );
    }
    case 'text':
    case 'number':
    case 'time':
      return (
        <div>
          <FieldLabel field={field} />
          <input
            type={
              field.type === 'number'
                ? 'number'
                : field.type === 'time'
                  ? 'time'
                  : 'text'
            }
            placeholder={field.placeholder || ''}
            min={
              field.type === 'time'
                ? field.validations?.minTime
                : field.validations?.min
            }
            max={
              field.type === 'time'
                ? field.validations?.maxTime
                : field.validations?.max
            }
            step={
              field.type === 'time' && field.validations?.timeStep
                ? field.validations.timeStep * 60
                : undefined
            }
            value={value == null ? '' : String(value)}
            disabled={disabled}
            onChange={(e) => {
              onChange(
                field.type === 'number'
                  ? e.target.value === ''
                    ? ''
                    : Number(e.target.value)
                  : e.target.value
              );
            }}
            className="inputRG"
          />
          <ErrorMessage message={error} />
        </div>
      );
    case 'textarea':
      return (
        <div>
          <FieldLabel field={field} />
          <textarea
            placeholder={field.placeholder || ''}
            value={typeof value === 'string' ? value : ''}
            disabled={disabled}
            onChange={(e) => onChange(e.target.value)}
            rows={3}
            className="textareaRG"
          />
          <ErrorMessage message={error} />
        </div>
      );
    case 'checkbox':
    case 'radio': {
      const choiceLayout = field.appearance?.choiceLayout ?? 'vertical';

      return (
        <div>
          <FieldLabel field={field} />
          <div className={CHOICE_LAYOUT_CLASSES[choiceLayout]}>
            {(field.options ?? ['Option 1', 'Option 2']).map((option, idx) => {
              const label = getOptionLabel(option);
              const optionValue = getOptionValue(option);
              const selectedValues = Array.isArray(value) ? value : [];
              return (
                <div
                  key={idx}
                  className={`${field.type === 'radio' ? 'radioFieldRG' : 'checkboxFieldRG'}`}
                >
                  <input
                    type={field.type === 'radio' ? 'radio' : 'checkbox'}
                    disabled={disabled}
                    name={field.id}
                    value={optionValue}
                    id={`${field.type === 'radio' ? 'radio' : 'checkbox'}${idx}`}
                    checked={
                      field.type === 'radio'
                        ? value === optionValue
                        : selectedValues.includes(optionValue)
                    }
                    onChange={(e) => {
                      if (field.type === 'radio') {
                        onChange(optionValue);
                        return;
                      }
                      onChange(
                        e.target.checked
                          ? [...selectedValues, optionValue]
                          : selectedValues.filter(
                              (item) => item !== optionValue
                            )
                      );
                    }}
                    className={clsx('', field.type === 'checkbox' && '')}
                  />
                  <label
                    htmlFor={`${field.type === 'radio' ? 'radio' : 'checkbox'}${idx}`}
                    className="checkRadioLabel text-sm text-muted-foreground"
                  >
                    {label}
                  </label>
                </div>
              );
            })}
          </div>
          <ErrorMessage message={error} />
        </div>
      );
    }
    case 'select':
      return (
        <div>
          <FieldLabel field={field} />
          <select
            disabled={disabled}
            multiple={Boolean(field.appearance?.selectMultiple)}
            size={field.appearance?.selectMultiple ? 4 : undefined}
            value={
              field.appearance?.selectMultiple
                ? Array.isArray(value)
                  ? value
                  : []
                : typeof value === 'string'
                  ? value
                  : ''
            }
            onChange={(e) => {
              if (field.appearance?.selectMultiple) {
                onChange(
                  Array.from(e.target.selectedOptions).map(
                    (option) => option.value
                  )
                );
                return;
              }
              onChange(e.target.value);
            }}
            className="selectBoxDefaultRG"
          >
            {!field.appearance?.selectMultiple && (
              <option value="">
                {field.placeholder || rendererCopy.selectPlaceholder}
              </option>
            )}
            {(field.options || []).map((option, idx) => {
              const label = getOptionLabel(option);
              const optionValue = getOptionValue(option);
              return (
                <option key={idx} value={optionValue}>
                  {label}
                </option>
              );
            })}
          </select>
          {(field.appearance?.selectMultiple ||
            field.appearance?.selectSearchable) && (
            <p className="fieldHelpText text-xs text-muted-foreground mt-1">
              {[
                field.appearance?.selectMultiple
                  ? rendererCopy.multipleSelection
                  : '',
                field.appearance?.selectSearchable
                  ? rendererCopy.searchable
                  : ''
              ]
                .filter(Boolean)
                .join(' • ')}
            </p>
          )}
          <ErrorMessage message={error} />
        </div>
      );
    case 'file_upload': {
      const maxFiles = field.validations?.maxFiles;
      const maxFileSizeMb = field.validations?.maxFileSizeMb;
      const accept = field.validations?.accept;

      return (
        <div>
          <FieldLabel field={field} />
          {mode === 'submit' ? (
            <>
              <FileUpload
                multiple={Boolean(maxFiles && maxFiles > 1)}
                NumberOfFileAllowed={maxFiles ?? 1}
                noLimit={maxFiles === undefined}
                accept={accept || '*/*'}
                autoUpload
                disabled={disableFileUpload}
                handelSubmit={(files: FileItem[]) => {
                  if (disableFileUpload) return;
                  onFilesChange(
                    files
                      .map((fileItem) => fileItem.file)
                      .filter((file): file is File => file instanceof File)
                  );
                }}
              />
              {disableFileUpload ? (
                <p className="mt-2 text-xs font-medium text-muted-foreground">
                  Upload is disabled in training
                </p>
              ) : null}
            </>
          ) : (
            <div className="border-2 border-dashed border-border rounded-10px p-6 text-center dark:border-base200 dark:bg-base500">
              <Icon
                name="upload"
                className="w-8 h-8 text-muted-foreground mx-auto mb-2"
              />
              <p className="text-sm text-muted-foreground mb-1">
                {Array.isArray(value) && value.length > 0
                  ? `${value.length} uploaded file${value.length === 1 ? '' : 's'}`
                  : rendererCopy.noFilesUploaded}
              </p>
              {Array.isArray(value) && value.length > 0 && (
                <p className="text-xs text-muted-foreground break-all">
                  {value.join(', ')}
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                {accept || rendererCopy.anyFileType}
              </p>
              <p className="text-xs text-muted-foreground">
                {maxFiles && maxFiles > 1
                  ? `Up to ${maxFiles} files`
                  : rendererCopy.singleFile}
                {maxFileSizeMb ? `, ${maxFileSizeMb} MB max` : ''}
              </p>
            </div>
          )}
          <ErrorMessage message={error} />
        </div>
      );
    }
    case 'signature':
      return (
        <div>
          <FieldLabel field={field} />
          <SignatureField
            value={typeof value === 'string' ? value : ''}
            onChange={onChange}
            previewOnly={disabled}
            error={error}
            name={field.id}
          />
        </div>
      );
    default:
      return (
        <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg text-sm text-yellow-800">
          {t('renderer.unsupportedFieldType', {
            type: field.type,
            ns: 'forms'
          })}
        </div>
      );
  }
}

const FormRenderer = ({
  schema,
  formId,
  mode = 'preview',
  initialValues,
  isSubmitting = false,
  isSavingDraft = false,
  hideSubmitActions = false,
  disableFileUpload = false,
  highlightFieldId = null,
  onSubmit,
  onSaveDraft
}: FormRendererProps) => {
  const { t } = useTranslation(['forms', 'common']);
  const rendererCopy = useMemo<FormRendererCopy>(
    () => ({
      selectPlaceholder: t('renderer.selectPlaceholder'),
      multipleSelection: t('renderer.multipleSelection'),
      searchable: t('renderer.searchable'),
      noFilesUploaded: t('renderer.noFilesUploaded'),
      anyFileType: t('renderer.anyFileType'),
      singleFile: t('renderer.singleFile')
    }),
    [t]
  );
  const initialData = useMemo<FormSubmissionData>(
    () => initialValues ?? {},
    [initialValues]
  );
  const [values, setValues] = useState<FormSubmissionData>(initialData);
  const [filesByField, setFilesByField] = useState<FilesByField>({});
  const [errors, setErrors] = useState<FieldErrors>({});

  useEffect(() => {
    if (!highlightFieldId) return;
    document
      .getElementById(`form-field-${highlightFieldId}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [highlightFieldId, schema]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (mode !== 'submit') return;

    const nextErrors = validateForm(
      schema?.fields ?? [],
      values,
      filesByField,
      t
    );
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    onSubmit?.(values, filesByField);
  };

  return (
    <form id={formId} className="space-y-5" onSubmit={handleSubmit}>
      {(schema?.fields ?? []).map((field) => (
        <div
          key={field.id}
          id={`form-field-${field.id}`}
          className={clsx(
            highlightFieldId === field.id &&
              'rounded-lg ring-2 ring-amber-400 bg-amber-50/40 dark:bg-amber-900/20 p-2 -m-2'
          )}
        >
          {renderField({
            field,
            mode,
            value: values[field.id],
            error: errors[field.id],
            onChange: (value) => {
              setValues((current) => ({ ...current, [field.id]: value }));
              setErrors((current) => ({ ...current, [field.id]: '' }));
            },
            onFilesChange: (files) => {
              setFilesByField((current) => ({
                ...current,
                [field.id]: files
              }));
              setErrors((current) => ({ ...current, [field.id]: '' }));
            },
            rendererCopy,
            t,
            disableFileUpload
          })}
        </div>
      ))}
      {mode === 'submit' && !hideSubmitActions && (
        <div className="flex justify-end gap-2 pt-3">
          {onSaveDraft ? (
            <button
              type="button"
              disabled={isSubmitting || isSavingDraft}
              onClick={() => onSaveDraft(values, filesByField)}
              className="px-4 py-2 border border-mediumDarkBorder text-grey500 rounded-md text-sm disabled:opacity-60 hover:bg-grey100 cursor-pointer dark:border-base200 dark:hover:bg-base200"
            >
              {isSavingDraft ? t('renderer.saving') : t('renderer.saveDraft')}
            </button>
          ) : null}
          <button
            type="submit"
            disabled={isSubmitting || isSavingDraft}
            className="px-4 py-2 bg-primary text-[#ffffff] rounded-md text-sm disabled:opacity-60"
          >
            {isSubmitting ? t('renderer.submitting') : t('renderer.submitForm')}
          </button>
        </div>
      )}
    </form>
  );
};

export default FormRenderer;

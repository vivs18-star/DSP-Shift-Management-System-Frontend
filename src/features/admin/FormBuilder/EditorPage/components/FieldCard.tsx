import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Tooltip from '@lib/Common/Tooltip';
import clsx from 'clsx';

import type { FormField } from '../../api/types';

export function renderFieldPreview(field: FormField) {
  switch (field.type) {
    case 'section_header':
      return (
        <div className="flex items-center gap-2">
          <Icon
            name="doc"
            className="icon-wrapper w-4 h-4 text-muted-foreground"
          />
          <h3 className="text-sm text-foreground">{field.label}</h3>
        </div>
      );
    case 'instructions':
      return (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Icon name="info" className="icon-wrapper w-3.5 h-3.5" />
          <span>{field.label}</span>
        </div>
      );
    case 'textarea':
      return (
        <div>
          <label className="block text-xs text-foreground mb-1.5">
            {field.label}
            {field.required && <span className="text-red-500 ml-1">*</span>}
          </label>
          {field.helpText && (
            <p className="text-xs text-muted-foreground mb-1.5">
              {field.helpText}
            </p>
          )}
          <textarea
            placeholder={field.placeholder}
            className="w-full px-3 py-2 border border-border rounded text-sm"
            rows={3}
            disabled
          />
        </div>
      );
    case 'radio':
    case 'checkbox':
      return (
        <div>
          <label className="block text-xs text-foreground mb-1.5">
            {field.label}
            {field.required && <span className="text-red-500 ml-1">*</span>}
          </label>
          <div className="space-y-2">
            {(field.options?.length
              ? field.options
              : ['Option 1', 'Option 2']
            ).map((option, idx) => {
              const label = typeof option === 'string' ? option : option?.label;
              return (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type={field.type === 'radio' ? 'radio' : 'checkbox'}
                    disabled
                    className={clsx(
                      'w-4 h-4 cursor-pointer',
                      field.type === 'checkbox' && 'checkbox_icon rounded'
                    )}
                  />
                  <span className="text-xs">{label}</span>
                </div>
              );
            })}
          </div>
        </div>
      );
    case 'signature':
      return (
        <div>
          <label className="block text-xs text-foreground mb-1.5">
            {field.label}
            {field.required && <span className="text-red-500 ml-1">*</span>}
          </label>
          <div className="border border-dashed border-border rounded h-24 flex items-center justify-center">
            <Icon
              name="edit"
              className="icon-wrapper w-6 h-6 text-muted-foreground"
            />
          </div>
        </div>
      );
    case 'file_upload':
      return (
        <div>
          <label className="block text-xs text-foreground mb-1.5">
            {field.label}
            {field.required && <span className="text-red-500 ml-1">*</span>}
          </label>
          {field.helpText && (
            <p className="text-xs text-muted-foreground mb-1.5">
              {field.helpText}
            </p>
          )}
          <div className="border border-dashed border-border rounded p-4 text-center">
            <Icon
              name="upload"
              className="icon-wrapper w-6 h-6 text-muted-foreground mx-auto mb-1"
            />
            <span className="text-xs text-muted-foreground">
              Click to upload
            </span>
          </div>
        </div>
      );
    case 'select':
      return (
        <div>
          <label className="block text-xs text-foreground mb-1.5">
            {field.label}
            {field.required && <span className="text-red-500 ml-1">*</span>}
          </label>
          <div className="w-full px-3 py-2 border border-border rounded text-xs text-muted-foreground flex items-center justify-between">
            <span>{field.placeholder || 'Select...'}</span>
            <Icon name="downarrow" className="icon-wrapper w-3 h-3" />
          </div>
        </div>
      );
    default:
      return (
        <div>
          <label className="block text-xs text-foreground mb-1.5">
            {field.label}
            {field.required && <span className="text-red-500 ml-1">*</span>}
          </label>
          {field.helpText && (
            <p className="text-xs text-muted-foreground mb-1.5">
              {field.helpText}
            </p>
          )}
          <input
            type={field.type}
            placeholder={field.placeholder}
            className="w-full px-3 py-2 border border-border rounded text-sm"
            disabled
          />
        </div>
      );
  }
}

interface FieldCardReadOnlyProps {
  field: FormField;
  isSelected: boolean;
  onSelect: () => void;
}

export function FieldCardReadOnly({
  field,
  isSelected,
  onSelect
}: FieldCardReadOnlyProps) {
  return (
    <div
      onClick={onSelect}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onSelect();
      }}
      className={`relative p-3 rounded border cursor-default transition-all ${
        isSelected
          ? 'border-primary bg-primary/5'
          : 'border-border hover:border-primary/30'
      }`}
    >
      <div>{renderFieldPreview(field)}</div>
    </div>
  );
}

interface FieldCardProps {
  field: FormField;
  isSelected: boolean;
  onSelect: () => void;
  onRemove: () => void;
}

const TEXT_ALIGN_CLASSES = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right'
} as const;

const JUSTIFY_CLASSES = {
  left: 'justify-start',
  center: 'justify-center',
  right: 'justify-end'
} as const;

const SECTION_HEADING_CLASSES = {
  h2: 'text-base font-semibold',
  h3: 'text-sm font-semibold',
  h4: 'text-xs font-semibold uppercase tracking-wide'
} as const;

const INSTRUCTION_TONE_CLASSES = {
  default: 'bg-muted/50 border-border text-muted-foreground',
  info: 'bg-blue-100 border-blue-300 text-blue-800 dark:text-blue-300 dark:bg-blue-900/40 dark:border-blue-700 dark:text-blue-400',
  warning:
    'bg-amber-100 border-amber-300 text-amber-800 dark:text-amber-300 dark:bg-amber-900/40 dark:border-amber-700 dark:text-amber-400',
  success:
    'bg-green-100 border-green-300 text-green-800 dark:text-green-300 dark:bg-green-900/40 dark:border-green-700 dark:text-green-400'
} as const;

const CHOICE_LAYOUT_CLASSES = {
  vertical: 'space-y-2',
  horizontal: 'flex flex-wrap gap-x-4 gap-y-2'
} as const;

const DATE_FORMAT_PLACEHOLDERS = {
  'MM/DD/YYYY': 'mm/dd/yyyy',
  'DD/MM/YYYY': 'dd/mm/yyyy',
  'YYYY-MM-DD': 'yyyy-mm-dd',
  'MM-DD-YYYY': 'mm-dd-yyyy',
  'DD-MM-YYYY': 'dd-mm-yyyy'
} as const;

function FieldLabel({ field }: { field: FormField }) {
  return (
    <label className="flex items-center gap-1 text-xs text-foreground mb-1.5">
      <span>
        {field.label}
        {field.required && <span className="text-red-500 ml-1">*</span>}
      </span>
      {field.helpText && (
        <Tooltip content={<span>{field.helpText}</span>} placement="top">
          <span>
            <Icon
              name="info"
              className="icon-wrapper w-3.5 h-3.5 text-muted-foreground cursor-help"
            />
          </span>
        </Tooltip>
      )}
    </label>
  );
}

const FieldCard = ({
  field,
  isSelected,
  onSelect,
  onRemove
}: FieldCardProps) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: field.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
    zIndex: isDragging ? 50 : ('auto' as const)
  };

  const renderFieldPreview = () => {
    switch (field.type) {
      case 'section_header': {
        const textAlign = field.appearance?.textAlign ?? 'left';
        const headingLevel = field.appearance?.headingLevel ?? 'h3';

        return (
          <div
            className={`flex items-center gap-2 ${JUSTIFY_CLASSES[textAlign]}`}
          >
            <Icon
              name="doc"
              className="icon-wrapper w-4 h-4 text-muted-foreground"
            />
            <h3
              className={`${SECTION_HEADING_CLASSES[headingLevel]} text-foreground ${TEXT_ALIGN_CLASSES[textAlign]}`}
            >
              {field.label}
            </h3>
          </div>
        );
      }
      case 'instructions': {
        const textAlign = field.appearance?.textAlign ?? 'left';
        const tone = field.appearance?.tone ?? 'default';

        return (
          <div
            className={`flex items-start gap-2 border rounded p-2 text-xs ${INSTRUCTION_TONE_CLASSES[tone]}`}
          >
            <Icon
              name="info"
              className="icon-wrapper w-3.5 h-3.5 shrink-0 mt-0.5"
            />
            <span className={`flex-1 ${TEXT_ALIGN_CLASSES[textAlign]}`}>
              {field.label}
            </span>
          </div>
        );
      }
      case 'textarea':
        return (
          <div>
            <FieldLabel field={field} />
            <textarea
              placeholder={field.placeholder}
              className="w-full px-3 py-2 border border-border rounded text-sm"
              rows={3}
              disabled
            />
          </div>
        );
      case 'radio':
      case 'checkbox': {
        const choiceLayout = field.appearance?.choiceLayout ?? 'vertical';

        return (
          <div>
            <FieldLabel field={field} />
            <div className={CHOICE_LAYOUT_CLASSES[choiceLayout]}>
              {(field.options ?? ['Option 1', 'Option 2']).map(
                (option, idx) => {
                  const label =
                    typeof option === 'string' ? option : option?.label;
                  return (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type={field.type === 'radio' ? 'radio' : 'checkbox'}
                        disabled
                        className={clsx(
                          'w-4 h-4 cursor-pointer',
                          field.type === 'checkbox' && 'checkbox_icon rounded'
                        )}
                      />
                      <span className="text-xs">{label}</span>
                    </div>
                  );
                }
              )}
            </div>
          </div>
        );
      }
      case 'signature':
        return (
          <div>
            <FieldLabel field={field} />
            <div
              className="border border-dashed border-border rounded h-24 flex items-center justify-center"
              style={{
                backgroundColor:
                  field.validations?.signatureBackground ?? undefined
              }}
            >
              <Icon
                name="edit"
                className="icon-wrapper w-6 h-6 text-muted-foreground"
                style={{ color: field.validations?.signatureColor }}
              />
            </div>
          </div>
        );
      case 'file_upload': {
        const maxFiles = field.validations?.maxFiles;
        const maxFileSizeMb = field.validations?.maxFileSizeMb;
        const accept = field.validations?.accept;

        return (
          <div>
            <FieldLabel field={field} />
            <div className="border border-dashed border-border rounded p-4 text-center">
              <Icon
                name="upload"
                className="icon-wrapper w-6 h-6 text-muted-foreground mx-auto mb-1"
              />
              <span className="text-xs text-muted-foreground">
                Click to upload
              </span>
              <div className="mt-1 space-y-0.5 text-[10px] text-muted-foreground">
                <p>{accept || 'Any file type'}</p>
                <p>
                  {maxFiles && maxFiles > 1
                    ? `Up to ${maxFiles} files`
                    : 'Single file'}
                  {maxFileSizeMb ? `, ${maxFileSizeMb} MB max` : ''}
                </p>
              </div>
            </div>
          </div>
        );
      }
      case 'select':
        return (
          <div>
            <FieldLabel field={field} />
            <div className="w-full px-3 py-2 border border-border rounded text-xs text-muted-foreground flex items-center justify-between">
              <span>{field.placeholder || 'Select...'}</span>
              <Icon name="downarrow" className="icon-wrapper w-3 h-3" />
            </div>
            {(field.appearance?.selectMultiple ||
              field.appearance?.selectSearchable) && (
              <div className="mt-1 flex flex-wrap gap-1">
                {field.appearance?.selectMultiple && (
                  <span className="px-1.5 py-0.5 rounded bg-muted text-[10px] text-muted-foreground">
                    Multi-select
                  </span>
                )}
                {field.appearance?.selectSearchable && (
                  <span className="px-1.5 py-0.5 rounded bg-muted text-[10px] text-muted-foreground">
                    Searchable
                  </span>
                )}
              </div>
            )}
          </div>
        );
      default:
        return (
          <div>
            <FieldLabel field={field} />
            <input
              type={field.type === 'date' ? 'text' : field.type}
              placeholder={
                field.type === 'date'
                  ? DATE_FORMAT_PLACEHOLDERS[
                      field.appearance?.dateFormat ?? 'MM/DD/YYYY'
                    ]
                  : field.placeholder
              }
              min={
                field.type === 'date'
                  ? field.validations?.minDate
                  : field.type === 'time'
                    ? field.validations?.minTime
                    : field.validations?.min
              }
              max={
                field.type === 'date'
                  ? field.validations?.maxDate
                  : field.type === 'time'
                    ? field.validations?.maxTime
                    : field.validations?.max
              }
              step={
                field.type === 'time' && field.validations?.timeStep
                  ? field.validations.timeStep * 60
                  : undefined
              }
              className="w-full px-3 py-2 border border-border rounded text-sm"
              disabled
            />
            {field.type === 'date' && (
              <p className="text-[10px] text-muted-foreground mt-1">
                Format: {field.appearance?.dateFormat ?? 'MM/DD/YYYY'}
              </p>
            )}
          </div>
        );
    }
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={onSelect}
      className={`form-builder-field-card relative p-3 rounded border cursor-pointer transition-all group ${
        isDragging
          ? 'border-primary shadow-lg bg-card scale-[1.02]'
          : isSelected
            ? 'border-primary bg-primary/5'
            : 'border-border hover:border-primary/50'
      }`}
    >
      <div className="mb-1 flex min-h-11 items-center gap-1">
        <div
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          className="form-builder-field-drag-handle flex min-h-11 min-w-11 shrink-0 cursor-grab items-center justify-center rounded p-1.5 opacity-50 transition-opacity active:cursor-grabbing hover:bg-muted group-hover:opacity-100 touch-none select-none"
          title="Drag to move"
        >
          <div className="flex flex-col gap-[3px]">
            <div className="flex gap-[3px]">
              <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/70" />
              <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/70" />
            </div>
            <div className="flex gap-[3px]">
              <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/70" />
              <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/70" />
            </div>
            <div className="flex gap-[3px]">
              <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/70" />
              <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/70" />
            </div>
          </div>
        </div>

        <div className="min-w-0 flex-1" />

        <Button
          variant="none"
          onClick={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onRemove();
          }}
          onPointerDown={(e) => e.stopPropagation()}
          parentClassName="form-field-delete-btn ml-auto shrink-0"
          className="nodrag nopan flex min-h-11 min-w-11 items-center justify-center rounded! p-2! opacity-0 transition-opacity bg-transparent hover:bg-red-500/10 group-hover:opacity-100 touch-manipulation"
          tooltip="Delete field"
        >
          <Icon
            name="delete"
            className="icon-wrapper h-4 w-4 text-red-600 dark:text-red-400"
          />
        </Button>
      </div>

      <div>{renderFieldPreview()}</div>
    </div>
  );
};

export default FieldCard;

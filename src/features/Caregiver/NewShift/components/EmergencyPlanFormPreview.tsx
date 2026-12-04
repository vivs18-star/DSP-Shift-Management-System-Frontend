import { useMemo, useState } from 'react';

import Icon from '@lib/Common/Icon';
import clsx from 'clsx';

import EmergencyAccordion from './EmergencyAccordion';

import type {
  FormField,
  FormSubmissionData,
  FormTemplateSchema
} from '@features/admin/FormBuilder/api/types';

const TEXT_ALIGN_CLASSES = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right'
} as const;

const INSTRUCTION_TONE_CLASSES = {
  default: {
    box: 'bg-muted/30 border-border',
    icon: 'text-muted-foreground',
    text: 'text-muted-foreground'
  },
  info: {
    box: 'bg-blue-50 dark:bg-blue-900/40 border-blue-200 dark:border-blue-700',
    icon: 'text-blue-700 dark:text-blue-400',
    text: 'text-blue-800 dark:text-blue-300'
  },
  warning: {
    box: 'bg-amber-50 dark:bg-amber-900/40 border-amber-200 dark:border-amber-700',
    icon: 'text-amber-700',
    text: 'text-amber-800 dark:text-amber-300'
  },
  success: {
    box: 'bg-green-50 dark:bg-green-900/40 border-green-200 dark:border-green-700',
    icon: 'text-green-700 dark:text-green-400',
    text: 'text-green-800 dark:text-green-300'
  }
} as const;

type FormSectionGroup = {
  id: string;
  title: string;
  fields: FormField[];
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

function resolveChoiceLabels(field: FormField, value: unknown): string | null {
  const options = field.options ?? [];
  if (field.type === 'radio') {
    const match = options.find((o) => getOptionValue(o) === value);
    return match
      ? getOptionLabel(match)
      : typeof value === 'string'
        ? value
        : null;
  }
  if (field.type === 'checkbox' || field.appearance?.selectMultiple) {
    const selected = Array.isArray(value) ? value : [];
    const labels = options
      .filter((o) => selected.includes(getOptionValue(o)))
      .map((o) => getOptionLabel(o));
    return labels.length ? labels.join('\n') : null;
  }
  if (field.type === 'select') {
    if (Array.isArray(value)) {
      const labels = options
        .filter((o) => value.includes(getOptionValue(o)))
        .map((o) => getOptionLabel(o));
      return labels.length ? labels.join(', ') : null;
    }
    const match = options.find((o) => getOptionValue(o) === value);
    return match
      ? getOptionLabel(match)
      : typeof value === 'string'
        ? value
        : null;
  }
  return null;
}

function formatAnswerText(field: FormField, value: unknown): string | null {
  if (isEmptyValue(value)) return null;
  const choice = resolveChoiceLabels(field, value);
  if (choice) return choice;
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') return value.trim() || null;
  if (Array.isArray(value)) return value.map(String).join(', ');
  return String(value);
}

function sectionHasVisibleFields(
  fields: FormField[],
  formData: FormSubmissionData
): boolean {
  return fields.some((field) => {
    if (field.type === 'instructions') {
      return Boolean(field.helpText || field.label);
    }
    return formatAnswerText(field, formData[field.id]) != null;
  });
}

function groupFieldsIntoSections(
  fields: FormField[],
  formData: FormSubmissionData
): FormSectionGroup[] {
  const sorted = [...fields].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const groups: FormSectionGroup[] = [];
  let current: FormSectionGroup = {
    id: 'section-default',
    title: 'Plan steps',
    fields: []
  };

  for (const field of sorted) {
    if (field.type === 'section_header') {
      if (current.fields.length > 0) {
        groups.push(current);
      }
      current = {
        id: field.id,
        title: field.label?.trim() || 'Section',
        fields: []
      };
      continue;
    }
    current.fields.push(field);
  }

  if (current.fields.length > 0) {
    groups.push(current);
  }

  return groups.filter((group) =>
    sectionHasVisibleFields(group.fields, formData)
  );
}

const AnswerCard = ({ field, body }: { field: FormField; body: string }) => (
  <article className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 dark:border-border dark:bg-muted/20">
    <h4 className="text-sm font-semibold leading-snug text-slate-900 dark:text-foreground">
      {field.label}
    </h4>
    {field.helpText ? (
      <p className="mt-1 text-xs text-muted-foreground">{field.helpText}</p>
    ) : null}
    <div className="mt-2 text-sm leading-relaxed whitespace-pre-wrap text-slate-700 dark:text-muted-foreground">
      {body}
    </div>
  </article>
);

const SectionFields = ({
  fields,
  formData
}: {
  fields: FormField[];
  formData: FormSubmissionData;
}) => (
  <div className="flex flex-col gap-3">
    {fields.map((field) => {
      const value = formData[field.id];

      if (field.type === 'instructions') {
        const textAlign = field.appearance?.textAlign ?? 'left';
        const tone = field.appearance?.tone ?? 'default';
        const toneClasses = INSTRUCTION_TONE_CLASSES[tone];
        return (
          <div
            key={field.id}
            className={clsx(
              'flex items-start gap-2 rounded-xl border p-3',
              toneClasses.box
            )}
          >
            <Icon
              name="info"
              className={clsx(
                'icon-wrapper size-[18px] shrink-0',
                toneClasses.icon
              )}
            />
            <p
              className={clsx(
                'text-sm flex-1 leading-relaxed',
                toneClasses.text,
                TEXT_ALIGN_CLASSES[textAlign]
              )}
            >
              {field.helpText || field.label}
            </p>
          </div>
        );
      }

      const body = formatAnswerText(field, value);
      if (!body) return null;

      return <AnswerCard key={field.id} field={field} body={body} />;
    })}
  </div>
);

type EmergencyPlanFormPreviewProps = {
  schema: FormTemplateSchema;
  formData: FormSubmissionData;
};

/**
 * Read-only emergency plan form grouped into accordion sections.
 */
const EmergencyPlanFormPreview = ({
  schema,
  formData
}: EmergencyPlanFormPreviewProps) => {
  const sections = useMemo(
    () => groupFieldsIntoSections(schema.fields ?? [], formData),
    [schema.fields, formData]
  );
  const [expandedSectionId, setExpandedSectionId] = useState<string | null>(
    () => sections[0]?.id ?? null
  );

  if (!sections.length) {
    return null;
  }

  if (sections.length === 1) {
    return <SectionFields fields={sections[0].fields} formData={formData} />;
  }

  return (
    <EmergencyAccordion
      items={sections.map((section) => ({
        id: section.id,
        title: section.title,
        children: <SectionFields fields={section.fields} formData={formData} />
      }))}
      expandedId={expandedSectionId}
      onExpandedChange={setExpandedSectionId}
      allowCollapseAll
    />
  );
};

export default EmergencyPlanFormPreview;

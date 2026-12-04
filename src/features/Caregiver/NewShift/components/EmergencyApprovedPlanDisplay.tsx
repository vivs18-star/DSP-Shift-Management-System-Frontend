import { useEffect, useMemo, useState } from 'react';

import Icon from '@lib/Common/Icon';
import { useTranslation } from 'react-i18next';

import EmergencyAccordion from './EmergencyAccordion';
import EmergencyPlanFormPreview from './EmergencyPlanFormPreview';

import type { ShiftEmergencyQualifiedPlanOptionDTO } from '@api/types/shiftEmergencyReport.dto';
import type {
  FormSubmissionData,
  FormTemplateSchema
} from '@features/admin/FormBuilder/api/types';

type EmergencyApprovedPlanDisplayProps = {
  clientName: string;
  qualifiedPlans: ShiftEmergencyQualifiedPlanOptionDTO[];
};

export const isRenderableEmergencySchema = (
  value: unknown
): value is FormTemplateSchema =>
  Boolean(
    value &&
    typeof value === 'object' &&
    Array.isArray((value as FormTemplateSchema).fields)
  );

function renderPlanBody(
  plan: ShiftEmergencyQualifiedPlanOptionDTO['plan'],
  emptyLabel: string
) {
  const schema = plan.formSubmission?.templateVersion?.schema;
  const formData = (plan.formSubmission?.data ?? {}) as Record<string, unknown>;
  const hasFormSchema = isRenderableEmergencySchema(schema);

  if (hasFormSchema) {
    return (
      <EmergencyPlanFormPreview
        schema={schema}
        formData={formData as FormSubmissionData}
      />
    );
  }

  if (Object.keys(formData).length > 0) {
    return (
      <div className="space-y-2">
        {Object.entries(formData).map(([key, value]) => (
          <div
            key={key}
            className="grid gap-1 border-b border-border py-2 last:border-b-0 sm:grid-cols-[minmax(120px,220px)_1fr]"
          >
            <span className="text-xs font-medium text-muted-foreground">
              {key}
            </span>
            <span className="text-sm text-foreground break-words">
              {typeof value === 'string' || typeof value === 'number'
                ? String(value)
                : JSON.stringify(value)}
            </span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-border bg-card px-4 py-6 text-center text-sm text-muted-foreground">
      {emptyLabel}
    </div>
  );
}

/**
 * Shows approved emergency plan(s) in an accordion (highest match expanded first).
 */
const EmergencyApprovedPlanDisplay = ({
  clientName,
  qualifiedPlans
}: EmergencyApprovedPlanDisplayProps) => {
  const { t } = useTranslation(['dsp', 'systemSettings']);
  const [expandedPlanId, setExpandedPlanId] = useState<string | null>(
    () => qualifiedPlans[0]?.plan.id ?? null
  );

  useEffect(() => {
    setExpandedPlanId(qualifiedPlans[0]?.plan.id ?? null);
  }, [qualifiedPlans]);

  const accordionItems = useMemo(
    () =>
      qualifiedPlans.map((entry) => ({
        id: entry.plan.id,
        title: entry.plan.name,
        subtitle: t('dsp:newShift.sections.reportEmergencyPlanClient', {
          clientName
        }),
        badge:
          entry.matchPercent != null ? (
            <span className="inline-flex items-center rounded-full bg-sky-700/10 px-2 py-0.5 text-xs font-semibold text-sky-900 dark:bg-sky-300/15 dark:text-sky-50">
              {t('dsp:newShift.sections.reportEmergencyPlanMatchPercent', {
                percent: entry.matchPercent
              })}
            </span>
          ) : undefined,
        children: renderPlanBody(
          entry.plan,
          t('systemSettings:emergencyPlans.noSubmittedValues')
        )
      })),
    [qualifiedPlans, clientName, t]
  );

  if (!qualifiedPlans.length) {
    return null;
  }

  const singlePlan = qualifiedPlans.length === 1;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2 rounded-xl border border-sky-100 bg-sky-50/60 px-3 py-2.5 text-sm text-sky-900 dark:border-sky-900/40 dark:bg-sky-950/20 dark:text-sky-100">
        <Icon
          name="info"
          className="icon-wrapper h-4 w-4 shrink-0 text-sky-600"
        />
        <span>{t('dsp:newShift.sections.reportEmergencyPlanOnlyBanner')}</span>
      </div>

      {singlePlan ? (
        <div className="overflow-hidden rounded-2xl border border-sky-200/90 bg-white px-4 py-4 shadow-sm dark:border-border dark:bg-card">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <p className="text-lg font-semibold text-sky-950 dark:text-foreground">
              {qualifiedPlans[0].plan.name}
            </p>
            {qualifiedPlans[0].matchPercent != null ? (
              <span className="inline-flex items-center rounded-full bg-sky-700/10 px-2.5 py-0.5 text-xs font-semibold text-sky-900 dark:bg-sky-300/15 dark:text-sky-50">
                {t('dsp:newShift.sections.reportEmergencyPlanMatchPercent', {
                  percent: qualifiedPlans[0].matchPercent
                })}
              </span>
            ) : null}
          </div>
          <p className="mb-4 text-sm text-sky-800/90 dark:text-muted-foreground">
            {t('dsp:newShift.sections.reportEmergencyPlanClient', {
              clientName
            })}
          </p>
          {accordionItems[0].children}
        </div>
      ) : (
        <EmergencyAccordion
          items={accordionItems}
          expandedId={expandedPlanId}
          onExpandedChange={setExpandedPlanId}
        />
      )}

      <p className="pt-1 text-center text-sm font-medium text-sky-950/80 dark:text-sky-100/80">
        {t('dsp:newShift.sections.reportEmergencyPlanFooter', { clientName })}
      </p>
    </div>
  );
};

export default EmergencyApprovedPlanDisplay;

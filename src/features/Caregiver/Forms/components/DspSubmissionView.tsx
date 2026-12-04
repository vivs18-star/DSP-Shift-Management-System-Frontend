import { useFormSubmissionDetail } from '@features/admin/FormBuilder/api/submission-hooks';
import FormRenderer from '@features/admin/FormBuilder/PreviewPage/components/FormRenderer';
import { useTranslation } from 'react-i18next';

import { formatDateTime12Hour } from '@/helper/dateUtils';

import { useDspFormSubmission } from '../api/hooks';

import type { DspFormTemplateListItem } from '@features/admin/FormBuilder/api/types';

interface DspSubmissionViewProps {
  form: DspFormTemplateListItem;
  onBack: () => void;
}

function formatDateTime(value?: string | null) {
  if (!value) return '-';
  return formatDateTime12Hour(value) || '-';
}

function formatClientName(form: DspFormTemplateListItem): string | null {
  if (!form.client) return null;
  const name = [form.client.firstName, form.client.lastName]
    .filter(Boolean)
    .join(' ')
    .trim();
  return name || null;
}

const DspSubmissionView = ({ form, onBack }: DspSubmissionViewProps) => {
  const { t } = useTranslation(['dsp', 'forms']);
  const isCarePlan = form.template.templateType === 'CARE_PLAN';
  const clientName = formatClientName(form);

  const mySubmissionQuery = useDspFormSubmission(
    form.template.id,
    form.publishedVersion.id,
    !isCarePlan
  );
  const byIdQuery = useFormSubmissionDetail(
    form.submissionId ?? '',
    isCarePlan && Boolean(form.submissionId)
  );

  const submission = isCarePlan ? byIdQuery.data : mySubmissionQuery.data;
  const isLoading = isCarePlan
    ? byIdQuery.isLoading
    : mySubmissionQuery.isLoading;

  const schema =
    submission?.templateVersion?.schema ?? form.publishedVersion.schema;

  return (
    <div className="bg-white border border-mediumDarkBorder rounded-[10px] p-4 dark:bg-base400 dark:border-base200">
      <div className="flex items-center mb-5">
        <div className="w-full">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-semibold text-grey500">
              {form.template.name}
            </h2>
            {isCarePlan ? (
              <span className="inline-flex items-center rounded-md bg-sky-100 text-sky-800 border border-sky-200/60 px-2 py-0.5 text-[10px] font-semibold dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/30">
                {t('forms:typeOptions.carePlan')}
              </span>
            ) : null}
          </div>
          {clientName ? (
            <p className="text-sm text-grey500 mt-1">
              {t('forms:carePlanForClient', { name: clientName })}
            </p>
          ) : null}
          <p className="text-sm text-grey500 mt-1">
            {t('forms.submittedAt', {
              date: formatDateTime(submission?.submittedAt ?? form.submittedAt)
            })}
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="rounded-md border border-mediumDarkBorder px-3 py-2 text-[12px] font-medium text-grey500 cursor-pointer shrink-0 hover:bg-grey100 dark:border-base200 dark:hover:bg-base200"
        >
          {t('forms.backToForms')}
        </button>
      </div>

      {isLoading ? (
        <p className="text-sm text-grey500">{t('forms.loadingSubmission')}</p>
      ) : !submission ? (
        <p className="border border-mediumDarkBorder rounded-md py-3 px-2 text-sm text-grey500">
          {t('forms.noSubmissionFound')}
        </p>
      ) : schema && (schema.fields?.length ?? 0) > 0 ? (
        <FormRenderer
          schema={schema}
          mode="preview"
          initialValues={submission.data}
        />
      ) : (
        <pre className="rounded-lg bg-muted p-4 text-xs text-card-foreground overflow-auto">
          {JSON.stringify(submission.data, null, 2)}
        </pre>
      )}
    </div>
  );
};

export default DspSubmissionView;

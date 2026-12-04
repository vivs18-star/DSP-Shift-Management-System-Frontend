import FormRenderer from '@features/admin/FormBuilder/PreviewPage/components/FormRenderer';
import { DspFormSubmitSkeleton } from '@lib/Common/Skeleton';
import { toast } from '@lib/Common/Toast/toast';
import { useTranslation } from 'react-i18next';

import { useCreateDspFormSubmission, useDspFormSubmission } from '../api/hooks';

import type {
  DspFormTemplateListItem,
  FormSubmissionData,
  FormSubmissionStatus
} from '@features/admin/FormBuilder/api/types';

interface AssignedFormSubmitProps {
  form: DspFormTemplateListItem;
  onBack: () => void;
  onSubmitted: () => void;
}

function buildSubmissionFormData(params: {
  templateId: string;
  templateVersionId?: string;
  status: FormSubmissionStatus;
  data: FormSubmissionData;
  filesByField: Record<string, File[]>;
}) {
  const formData = new FormData();
  formData.append('templateId', params.templateId);
  if (params.templateVersionId) {
    formData.append('templateVersionId', params.templateVersionId);
  }
  formData.append('status', params.status);
  formData.append('data', JSON.stringify(params.data));

  Object.entries(params.filesByField).forEach(([fieldId, files]) => {
    files.forEach((file) => formData.append(fieldId, file));
  });

  return formData;
}

const AssignedFormSubmit = ({
  form,
  onBack,
  onSubmitted
}: AssignedFormSubmitProps) => {
  const { t } = useTranslation(['dsp', 'forms']);
  const version = form.publishedVersion;
  const { data: existingSubmission, isLoading } = useDspFormSubmission(
    form.template.id,
    version.id
  );
  const { mutateAsync: submitForm, isPending } = useCreateDspFormSubmission();

  const saveSubmission = async (
    data: FormSubmissionData,
    filesByField: Record<string, File[]>,
    status: FormSubmissionStatus
  ) => {
    if (!version) return;

    await submitForm(
      buildSubmissionFormData({
        templateId: form.template.id,
        templateVersionId: version.id,
        status,
        data,
        filesByField
      })
    );
  };

  const handleSubmit = async (
    data: FormSubmissionData,
    filesByField: Record<string, File[]>
  ) => {
    try {
      await saveSubmission(data, filesByField, 'SUBMITTED');
      toast.success(t('forms.formSubmittedSuccess'));
      onSubmitted();
    } catch {
      toast.error(t('forms.unableToSubmitForm'));
    }
  };

  const handleSaveDraft = async (
    data: FormSubmissionData,
    filesByField: Record<string, File[]>
  ) => {
    try {
      await saveSubmission(data, filesByField, 'DRAFT');
      toast.success(t('forms.draftSaved'));
    } catch {
      toast.error(t('forms.unableToSaveDraft'));
    }
  };

  return (
    <div className="bg-white border border-mediumDarkBorder rounded-[10px] p-4 dark:border-base200 dark:bg-base500">
      <div className="flex items-center mb-5">
        <div className="w-full">
          <h2 className="text-xl font-semibold text-card-foreground">
            {form.template.name}
          </h2>
          {form.template.description && (
            <p className="text-sm text-muted-foreground mt-1 dark:text-[#ffffff] dark:opacity-80">
              {form.template.description}
            </p>
          )}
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
        <DspFormSubmitSkeleton fieldCount={5} />
      ) : !version.schema || (version.schema.fields?.length ?? 0) === 0 ? (
        <p className="border border-mediumDarkBorder rounded-xl py-2 px-2 text-[14px] text-grey500">
          {t('forms.noFields')}
        </p>
      ) : (
        <FormRenderer
          schema={version.schema}
          mode="submit"
          initialValues={existingSubmission?.data}
          isSubmitting={isPending}
          onSubmit={handleSubmit}
          onSaveDraft={handleSaveDraft}
        />
      )}
    </div>
  );
};

export default AssignedFormSubmit;

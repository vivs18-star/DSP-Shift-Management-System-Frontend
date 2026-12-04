import FormRenderer from '@features/admin/FormBuilder/PreviewPage/components/FormRenderer';
import { useSignedFilePreviewUrl } from '@hooks/useSignedFilePreviewUrl';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import SectionLoader from '@lib/Common/Loader/Spinner';
import Modal from '@lib/Common/Modal';
import { useTranslation } from 'react-i18next';

import type { EmergencyPlanDTO } from '@api/types/emergencyPlan.dto';
import type {
  FormSubmissionData,
  FormTemplateSchema
} from '@features/admin/FormBuilder/api/types';

type ViewEmergencyPlanModalProps = {
  plan: EmergencyPlanDTO | null;
  isOpen: boolean;
  onClose: () => void;
};

const isFormSchema = (value: unknown): value is FormTemplateSchema =>
  Boolean(
    value &&
    typeof value === 'object' &&
    Array.isArray((value as FormTemplateSchema).fields)
  );

const ViewEmergencyPlanModal = ({
  plan,
  isOpen,
  onClose
}: ViewEmergencyPlanModalProps) => {
  const { t } = useTranslation(['systemSettings', 'common']);
  const isDocument = plan?.sourceType === 'DOCUMENT';
  const fileId = isOpen && isDocument ? plan?.fileId : null;
  const { url: previewUrl, isLoading: isPreviewLoading } =
    useSignedFilePreviewUrl(fileId, Boolean(fileId));

  const schema = plan?.formSubmission?.templateVersion?.schema;
  const formData = plan?.formSubmission?.data ?? {};
  const hasFormSchema = isFormSchema(schema);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={plan?.name ?? t('emergencyPlans.viewPlan')}
      width="lg"
      contentClassName="bg-muted/20"
      footer={
        <div className="flex w-full justify-end">
          <Button
            type="button"
            variant="outline"
            title={t('common:buttons.close')}
            onClick={onClose}
            className="rounded-10px!"
          />
        </div>
      }
    >
      {!plan ? null : isDocument ? (
        <div className="flex flex-col gap-3">
          {plan.file?.originalFilename ? (
            <p className="text-sm text-muted-foreground">
              {plan.file.originalFilename}
            </p>
          ) : null}
          {isPreviewLoading ? (
            <div className="flex min-h-[420px] items-center justify-center">
              <SectionLoader />
            </div>
          ) : previewUrl ? (
            <iframe
              title={plan.name}
              src={`${previewUrl}#toolbar=0&navpanes=0&scrollbar=1&view=FitH`}
              className="h-[70vh] w-full rounded-lg border border-border bg-card"
            />
          ) : (
            <div className="rounded-lg border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
              {t('emergencyPlans.previewUnavailable')}
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {plan.template?.name ? (
            <div className="rounded-xl border border-border bg-card px-4 py-3">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t('emergencyPlans.sourceForm')}
              </p>
              <p className="mt-1 text-sm font-semibold text-foreground">
                {plan.template.name}
              </p>
            </div>
          ) : null}

          {hasFormSchema ? (
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="mb-4 flex items-center gap-2">
                <Icon name="doc" className="icon-wrapper h-4 w-4" />
                <h4 className="text-base font-semibold text-foreground">
                  {t('emergencyPlans.submittedAnswers')}
                </h4>
              </div>
              <FormRenderer
                key={plan.id}
                schema={schema}
                mode="preview"
                initialValues={formData as FormSubmissionData}
                hideSubmitActions
                disableFileUpload
              />
            </div>
          ) : Object.keys(formData).length > 0 ? (
            <div className="space-y-2 rounded-xl border border-border bg-card p-4">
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
          ) : (
            <div className="rounded-lg border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
              {t('emergencyPlans.noSubmittedValues')}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
};

export default ViewEmergencyPlanModal;

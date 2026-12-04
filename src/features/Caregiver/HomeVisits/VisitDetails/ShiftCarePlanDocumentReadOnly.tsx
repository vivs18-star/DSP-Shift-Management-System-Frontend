import { useEffect } from 'react';

import {
  useClientCarePlanSubmissions,
  useDspClientCarePlanSubmissions
} from '@features/admin/FormBuilder/api/submission-hooks';
import FormRenderer from '@features/admin/FormBuilder/PreviewPage/components/FormRenderer';
import { getCarePlanForShiftDisplay } from '@features/admin/FormBuilder/utils/carePlanSubmissionUtils';
import { DetailSectionSkeleton } from '@lib/Common/Skeleton';
import { useTranslation } from 'react-i18next';

import type { FormSubmissionDTO } from '@features/admin/FormBuilder/api/types';

type ViewerRole = 'dsp' | 'admin' | 'family';

type Props = {
  clientId?: string;
  shiftStartedAt?: string | null;
  viewerRole: ViewerRole;
  onCarePlanNameResolved?: (carePlanName?: string) => void;
};

function normalizeSubmissions(
  response: FormSubmissionDTO[] | { data?: FormSubmissionDTO[] } | undefined
): FormSubmissionDTO[] {
  if (Array.isArray(response)) return response;
  return response?.data ?? [];
}

function LoadingState() {
  return <DetailSectionSkeleton titleWidth="w-44" contentHeight="h-32" />;
}

export function ShiftCarePlanDocumentReadOnly({
  clientId,
  shiftStartedAt,
  viewerRole,
  onCarePlanNameResolved
}: Props) {
  const { t } = useTranslation('dsp');
  const dspQuery = useDspClientCarePlanSubmissions(
    clientId ?? '',
    Boolean(clientId && viewerRole === 'dsp')
  );
  const adminQuery = useClientCarePlanSubmissions(
    clientId ?? '',
    Boolean(clientId && (viewerRole === 'admin' || viewerRole === 'family'))
  );

  const activeQuery = viewerRole === 'dsp' ? dspQuery : adminQuery;
  const submissions = normalizeSubmissions(
    activeQuery.data as
      | FormSubmissionDTO[]
      | { data?: FormSubmissionDTO[] }
      | undefined
  );
  const carePlan = getCarePlanForShiftDisplay(submissions, shiftStartedAt);
  const carePlanName = carePlan?.template?.name;

  useEffect(() => {
    onCarePlanNameResolved?.(carePlanName);
  }, [carePlanName, onCarePlanNameResolved]);

  if (activeQuery.isLoading) {
    return <LoadingState />;
  }

  return (
    <div className="flex flex-col gap-4 bg-card border border-border p-4 sm:p-5 rounded-2xl">
      <div className="flex flex-col gap-1">
        <h4 className="text-13px sm:text-sm font-semibold text-foreground uppercase tracking-wider">
          {t('visitDetails.documentation.carePlanDocumentTitle')}
        </h4>
        {carePlan?.templateVersion?.version != null && (
          <p className="text-xs text-muted-foreground">
            {t('visitDetails.documentation.carePlanVersion', {
              version: carePlan.templateVersion.version
            })}
          </p>
        )}
      </div>

      {!clientId ? (
        <p className="rounded-xl border border-border bg-muted/30 px-4 py-5 text-13px sm:text-sm text-muted-foreground">
          {t('visitDetails.documentation.patientUnavailable')}
        </p>
      ) : carePlan?.templateVersion?.schema ? (
        <div className="rounded-lg border border-border bg-muted/30 p-3 overflow-y-auto max-h-[50vh]">
          <FormRenderer
            schema={carePlan.templateVersion.schema}
            mode="preview"
            initialValues={carePlan.data}
          />
        </div>
      ) : (
        <p className="rounded-xl border border-border bg-muted/30 px-4 py-5 text-13px sm:text-sm text-muted-foreground">
          {t('visitDetails.documentation.noCarePlanDocument')}
        </p>
      )}
    </div>
  );
}

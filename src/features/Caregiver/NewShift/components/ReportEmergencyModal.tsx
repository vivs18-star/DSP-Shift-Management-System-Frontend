import { useEffect, useRef, useState } from 'react';

import { useCreateShiftEmergencyReport } from '@api/shiftEmergencyReport';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import { useTranslation } from 'react-i18next';

import { showToast } from '@/helper';

import EmergencyApprovedPlanDisplay, {
  isRenderableEmergencySchema
} from './EmergencyApprovedPlanDisplay';
import { useHydratedEmergencyQualifiedPlans } from './useHydratedEmergencyQualifiedPlans';
import VoiceTextField from './VoiceTextField';

import type { ShiftEmergencyActivationResultDTO } from '@api/types/shiftEmergencyReport.dto';

type ReportEmergencyModalProps = {
  isOpen: boolean;
  onClose: () => void;
  visitId: string;
  clientName: string;
};

/** DSP emergency activation: describe situation, show approved plan only (no AI advice). */
const ReportEmergencyModal: React.FC<ReportEmergencyModalProps> = ({
  isOpen,
  onClose,
  visitId,
  clientName
}) => {
  const { t } = useTranslation(['dsp', 'common']);
  const [whatHappened, setWhatHappened] = useState('');
  const [activation, setActivation] =
    useState<ShiftEmergencyActivationResultDTO | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const wasOpenRef = useRef(false);
  const { mutateAsync: createReport, isPending } =
    useCreateShiftEmergencyReport();
  const isBusy = isSubmitting || isPending;

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;
    setWhatHappened('');
    setActivation(null);
  }, [isOpen]);

  const trimmed = whatHappened.trim();
  const canSubmit = trimmed.length > 0 && !isBusy;
  const showingResult = Boolean(activation);

  const handleSubmit = async () => {
    if (!canSubmit || showingResult) return;
    setIsSubmitting(true);
    try {
      const result = await createReport({
        visitId,
        whatHappened: trimmed
      });
      setActivation(result);
    } catch {
      showToast(t('newShift.sections.reportEmergencyError'), 'ERROR');
    } finally {
      setIsSubmitting(false);
    }
  };

  const qualifiedPlans = useHydratedEmergencyQualifiedPlans(activation);

  const plan = qualifiedPlans[0]?.plan ?? activation?.displayedPlan ?? null;
  const hasPlanContent = qualifiedPlans.some((entry) => {
    const schema = entry.plan.formSubmission?.templateVersion?.schema;
    const formData = (entry.plan.formSubmission?.data ?? {}) as Record<
      string,
      unknown
    >;
    return (
      isRenderableEmergencySchema(schema) || Object.keys(formData).length > 0
    );
  });
  const showingApprovedPlan =
    showingResult && qualifiedPlans.length > 0 && hasPlanContent;

  const title = showingApprovedPlan ? (
    <span className="flex items-center gap-2 text-white">
      <Icon name="alerttriangle" className="icon-wrapper h-5 w-5 shrink-0" />
      <span className="truncate">
        {t('newShift.sections.reportEmergencyAssistanceTitle')}
      </span>
    </span>
  ) : showingResult && !plan ? (
    t('newShift.sections.reportEmergencyNoPlanTitle')
  ) : (
    t('newShift.sections.reportEmergency')
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      width={showingApprovedPlan ? 'md' : showingResult && plan ? 'lg' : 'sm'}
      className={showingApprovedPlan ? 'rounded-t-2xl!' : undefined}
      parentTitleClassName={
        showingApprovedPlan
          ? 'rounded-t-2xl border-0! bg-destructive! px-4 py-3.5'
          : undefined
      }
      parentTitleInnerClassName={
        showingApprovedPlan ? 'items-center!' : undefined
      }
      titleClassName={showingApprovedPlan ? 'text-white!' : undefined}
      closeButtonClassName={
        showingApprovedPlan
          ? 'border-white/30! text-white! hover:bg-white/10! hover:text-white!'
          : undefined
      }
      closeButtonIconClassName={showingApprovedPlan ? 'text-white!' : undefined}
      contentClassName={
        showingApprovedPlan
          ? 'bg-slate-100/80 px-4 py-4 dark:bg-muted/30'
          : undefined
      }
      modalBodyRGClassName={
        showingApprovedPlan
          ? 'max-h-[min(78vh,720px)] overflow-y-auto'
          : undefined
      }
      footerClassName={
        showingApprovedPlan ? 'bg-slate-100/80 dark:bg-muted/30' : undefined
      }
      footerInnerClassName="gap-3"
      footer={
        showingResult ? (
          <Button
            type="button"
            variant="filled"
            title={t('common:buttons.ok')}
            onClick={onClose}
            className="ml-auto w-full max-w-[140px] rounded-10px font-medium! sm:w-auto"
          />
        ) : (
          <>
            <Button
              type="button"
              variant="outline"
              title={t('common:buttons.cancel')}
              onClick={onClose}
              isDisabled={isBusy}
              className="w-full rounded-10px font-medium!"
              parentClassName="w-1/2"
            />
            <Button
              type="button"
              variant="filled"
              title={t('newShift.sections.reportEmergencySubmit')}
              isLoading={isBusy}
              isDisabled={!canSubmit}
              onClick={() => void handleSubmit()}
              className="w-full rounded-10px font-medium!"
              parentClassName="w-1/2"
            />
          </>
        )
      }
    >
      {showingResult ? (
        <div className="flex flex-col gap-3 touch-auto">
          {plan && hasPlanContent ? (
            <EmergencyApprovedPlanDisplay
              clientName={clientName}
              qualifiedPlans={qualifiedPlans}
            />
          ) : plan ? (
            <div className="rounded-lg border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
              {t('newShift.sections.reportEmergencyPlanUnavailable')}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 py-4 text-center">
              <Icon
                name="alerttriangle"
                className="icon-wrapper h-8 w-8 text-muted-foreground"
              />
              <p className="text-sm text-muted-foreground">
                {t('newShift.sections.reportEmergencyNoPlanBody')}
              </p>
            </div>
          )}
          {activation?.staffNotified ? (
            <p className="text-xs text-muted-foreground text-center">
              {t('newShift.sections.reportEmergencyStaffNotified')}
            </p>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-col gap-4 touch-auto">
          <p className="text-sm text-muted-foreground">
            {t('newShift.sections.reportEmergencyForClient', { clientName })}
          </p>
          <p className="text-xs text-muted-foreground">
            {t('newShift.sections.reportEmergencyDescribeHint')}
          </p>
          <VoiceTextField
            id="report-emergency-what-happened"
            name="emergencyWhatHappened"
            label={t('newShift.sections.reportEmergencyWhatHappened')}
            placeholder={t(
              'newShift.sections.reportEmergencyWhatHappenedPlaceholder'
            )}
            value={whatHappened}
            onChange={setWhatHappened}
            isRequired
            rows={5}
          />
        </div>
      )}
    </Modal>
  );
};

export default ReportEmergencyModal;

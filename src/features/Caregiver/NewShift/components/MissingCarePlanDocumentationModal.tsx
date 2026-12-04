import React, { useRef } from 'react';

import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import { useTranslation } from 'react-i18next';

import {
  getMissingCarePlanModalDescription,
  shouldShowForceSubmitOnly
} from '../utils/aiValidationSubmitFlow';

import type { AiValidationSubmitResult } from '@api/types/visits.dto';

type MissingCarePlanDocumentationModalProps = {
  isOpen: boolean;
  validation: AiValidationSubmitResult | null;
  isForceSubmitting?: boolean;
  onUpdateDocumentation: () => void;
  onForceSubmit: () => void | Promise<void>;
};

const MissingCarePlanDocumentationModal: React.FC<
  MissingCarePlanDocumentationModalProps
> = ({
  isOpen,
  validation,
  isForceSubmitting = false,
  onUpdateDocumentation,
  onForceSubmit
}) => {
  const { t } = useTranslation(['dsp', 'common']);
  const isForceSubmittingRef = useRef(false);
  const forceSubmitOnly = validation
    ? shouldShowForceSubmitOnly(validation)
    : false;
  const missingPlans = validation?.missingCarePlans ?? [];

  const handleForceSubmit = async () => {
    if (isForceSubmitting || isForceSubmittingRef.current) return;
    isForceSubmittingRef.current = true;

    try {
      await onForceSubmit();
    } finally {
      isForceSubmittingRef.current = false;
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onUpdateDocumentation}
      hideCloseButton
      width="sm"
      parentClassName="z-[110]"
      className="!rounded-2xl"
      modalBodyRGClassName="!p-6 sm:!p-8"
      footerClassName="!px-6 sm:!px-8"
      footerInnerClassName="!py-4 sm:!py-5 gap-3 w-full !justify-stretch"
      footer={
        <>
          <Button
            variant="outline"
            title={t('newShift.missingDocs.updateDocumentation')}
            onClick={onUpdateDocumentation}
            isDisabled={isForceSubmitting}
            className="w-full rounded-10px font-semibold!"
            parentClassName="min-w-0 flex-1"
          />
          <Button
            variant={forceSubmitOnly ? 'filled' : 'danger'}
            title={t('newShift.missingDocs.proceedAnyway')}
            onClick={() => void handleForceSubmit()}
            isLoading={isForceSubmitting}
            isDisabled={!validation?.canForceSubmit}
            className="w-full rounded-10px font-semibold!"
            parentClassName="min-w-0 flex-1"
          />
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-col items-center text-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-amber-50 dark:bg-amber-900/40">
            <Icon
              name="alerttriangle"
              className="icon-wrapper h-7 w-7 text-amber-500"
            />
          </div>
          <div className="flex max-w-xl flex-col gap-2">
            <h3 className="text-xl font-semibold text-foreground sm:text-2xl">
              {t('newShift.missingDocs.title')}
            </h3>
            <p className="text-15px leading-relaxed text-muted-foreground sm:text-base">
              {validation
                ? getMissingCarePlanModalDescription(validation)
                : t('newShift.missingDocs.reviewFallback')}
            </p>
          </div>
        </div>

        {!forceSubmitOnly && missingPlans.length > 0 && (
          <div className="rounded-xl border border-border bg-muted/30 p-4 text-left sm:p-5">
            <ul className="space-y-2.5">
              {missingPlans.map((plan) => (
                <li key={plan} className="flex gap-3 text-sm text-foreground">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-amber-500" />
                  <span className="min-w-0 leading-relaxed">{plan}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Modal>
  );
};

export default MissingCarePlanDocumentationModal;

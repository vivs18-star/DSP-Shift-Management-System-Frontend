import FormRenderer from '@features/admin/FormBuilder/PreviewPage/components/FormRenderer';
import { getActiveCarePlanForClient } from '@features/admin/FormBuilder/utils/carePlanSubmissionUtils';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';

import type { FormSubmissionDTO } from '@features/admin/FormBuilder/api/types';

interface CarePlanItem {
  id: string;
  label: string;
  actionable?: boolean;
  frequency?: string;
}

interface CarePlanChecklistModalProps {
  isOpen: boolean;
  onClose: () => void;
  carePlanItems: CarePlanItem[];
  carePlanSubmissions: FormSubmissionDTO[];
  onAddCarePlan?: () => void;
}

const CarePlanChecklistModal = ({
  isOpen,
  onClose,
  carePlanItems,
  carePlanSubmissions,
  onAddCarePlan
}: CarePlanChecklistModalProps) => {
  const actionableItems = carePlanItems.filter((item) => item.actionable);
  const activeSubmission = getActiveCarePlanForClient(carePlanSubmissions);
  const submissionSchema = activeSubmission?.templateVersion?.schema;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Care Supports Checklist"
      width="lg"
      parentClassName="z-[60]"
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 min-h-[300px]">
        <div className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-primary">
            Full Plan
          </h3>
          <div className="flex-1 rounded-lg border border-border bg-muted/30 overflow-y-auto max-h-[60vh] p-3">
            {submissionSchema ? (
              <FormRenderer
                schema={submissionSchema}
                mode="preview"
                initialValues={activeSubmission.data}
              />
            ) : (
              <div className="flex flex-col items-center justify-center gap-3 py-8">
                <Icon
                  name="doc"
                  className="icon-wrapper w-10 h-10 text-muted-foreground"
                />
                <p className="text-sm text-muted-foreground text-center">
                  No care supports uploaded yet.
                </p>
                {onAddCarePlan && (
                  <Button
                    type="button"
                    variant="filled"
                    title="Add Care Supports"
                    onClick={() => {
                      onClose();
                      onAddCarePlan();
                    }}
                    icon={
                      <Icon name="upload" className="icon-wrapper w-4 h-4" />
                    }
                    isIconFirst
                    className="rounded-10px! text-sm!"
                  />
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-primary">
            Actionable Checklist
          </h3>
          <div className="flex-1 rounded-lg border border-border bg-card overflow-y-auto max-h-[60vh]">
            {actionableItems.length === 0 ? (
              <p className="px-3 py-4 text-sm text-muted-foreground text-center">
                No actionable items. Mark items as &quot;Actionable&quot; in the
                care supports checklist to see them here.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {actionableItems.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center gap-3 px-3 py-3"
                  >
                    <input
                      type="checkbox"
                      disabled
                      className="checkbox_icon size-4 appearance-none border-2 border-border rounded bg-input-background cursor-not-allowed opacity-60"
                      title="Completion tracking available in shift view"
                    />
                    <div className="flex-1 min-w-0">
                      <span className="text-sm text-foreground">
                        {item.label}
                      </span>
                      {item.frequency && (
                        <span className="text-xs text-muted-foreground ml-2">
                          // {item.frequency}
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <p className="text-xs text-muted-foreground italic">
            Completion tracking will be available in the shift view.
          </p>
        </div>
      </div>
    </Modal>
  );
};

export default CarePlanChecklistModal;

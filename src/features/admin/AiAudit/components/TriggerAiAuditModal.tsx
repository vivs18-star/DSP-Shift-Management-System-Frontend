import { useState } from 'react';

import { useTriggerAiAudit } from '@api/aiAudit';
import Modal from '@lib/Common/Modal';
import clsx from 'clsx';

import {
  AI_AUDIT_PERIOD_TYPES,
  AI_AUDIT_PERIOD_TYPE_LABELS,
  type AiAuditPeriodType,
  type TriggerAiAuditResult
} from '../types';

import {
  aiAuditButtonClass,
  aiAuditInputClass,
  aiAuditSecondaryButtonClass
} from './shared';

export interface TriggerAiAuditModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCompleted?: (run: TriggerAiAuditResult) => void;
}

const todayLocalYmd = (): string => {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

/**
 * Manual trigger for `POST /ai-audit/runs`. Without a date the API audits the
 * last completed week / month; an already audited period is returned as-is
 * unless "re-run" is ticked.
 */
export const TriggerAiAuditModal = ({
  isOpen,
  onClose,
  onCompleted
}: TriggerAiAuditModalProps) => {
  const [periodType, setPeriodType] = useState<AiAuditPeriodType>('WEEKLY');
  const [periodDate, setPeriodDate] = useState('');
  const [force, setForce] = useState(false);
  const trigger = useTriggerAiAudit();

  const reset = () => {
    setPeriodType('WEEKLY');
    setPeriodDate('');
    setForce(false);
  };

  const handleClose = () => {
    if (trigger.isPending) return;
    reset();
    onClose();
  };

  const handleSubmit = () => {
    trigger.mutate(
      {
        periodType,
        ...(periodDate ? { periodDate } : {}),
        ...(force ? { force: true } : {})
      },
      {
        onSuccess: (response) => {
          reset();
          onClose();
          if (response?.data) onCompleted?.(response.data);
        }
      }
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Run AI audit"
      width="sm"
      footer={
        <div className="flex w-full justify-end gap-3">
          <button
            type="button"
            onClick={handleClose}
            disabled={trigger.isPending}
            className={clsx(aiAuditSecondaryButtonClass, 'px-4 py-2 text-sm')}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={trigger.isPending}
            className={aiAuditButtonClass}
          >
            {trigger.isPending ? 'Running audit…' : 'Run audit'}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-4 text-left">
        <p className="text-sm text-muted-foreground">
          Compares AI suggestions, the documentation validation rule and
          workflow bots against human decisions for one period. This can take a
          moment.
        </p>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium text-muted-foreground">
            Period
          </legend>
          <div className="flex gap-2">
            {AI_AUDIT_PERIOD_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                aria-pressed={periodType === type}
                onClick={() => setPeriodType(type)}
                className={clsx(
                  'rounded-full border px-3 py-1.5 text-xs font-semibold transition',
                  periodType === type
                    ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                    : 'border-aa-card-border bg-background text-foreground hover:border-primary/50 hover:bg-primary/5'
                )}
              >
                {AI_AUDIT_PERIOD_TYPE_LABELS[type]}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="flex flex-col gap-2">
          <span className="text-sm font-medium text-muted-foreground">
            Any date in the period (optional)
          </span>
          <input
            type="date"
            value={periodDate}
            max={todayLocalYmd()}
            onChange={(event) => setPeriodDate(event.target.value)}
            className={aiAuditInputClass}
          />
          <span className="text-xs text-muted-foreground">
            Leave blank to audit the last completed{' '}
            {periodType === 'WEEKLY' ? 'week (Mon–Sun)' : 'month'}. The period
            must already be over.
          </span>
        </label>

        <label className="flex items-start gap-2 text-sm text-foreground">
          <input
            type="checkbox"
            checked={force}
            onChange={(event) => setForce(event.target.checked)}
            className="mt-0.5 h-4 w-4"
          />
          <span>
            Re-run if this period was already audited
            <span className="block text-xs text-muted-foreground">
              Otherwise the existing completed run is returned.
            </span>
          </span>
        </label>
      </div>
    </Modal>
  );
};

export default TriggerAiAuditModal;

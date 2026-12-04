import { useMemo, useState } from 'react';

import { useEmergencyPlans, useUpdateEmergencyPlan } from '@api/emergencyPlan';
import { filterCurrentEmergencyPlans } from '@api/utils/emergencyPlanStatus';
import { combineName } from '@helper/index';
import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import { toast } from '@lib/Common/Toast/toast';
import { useTranslation } from 'react-i18next';

import type { EmergencyPlanDTO } from '@api/types/emergencyPlan.dto';

const formatClientName = (
  firstName?: string | null,
  lastName?: string | null,
  fallbackId?: string
) => {
  const name = combineName({ names: [firstName, lastName] }).trim();
  if (name && name !== '-') return name;
  return fallbackId ? fallbackId.slice(0, 8) : '';
};

const assignedClientNames = (plan: EmergencyPlanDTO): string => {
  const names = (plan.clients ?? [])
    .map((client) =>
      formatClientName(client.firstName, client.lastName, client.id)
    )
    .filter(Boolean);
  if (names.length > 0) return names.join(', ');
  return '';
};

type AssignExistingEmergencyPlanModalProps = {
  isOpen: boolean;
  onClose: () => void;
  clientId: string;
};

/**
 * Extend a CLIENTS-scoped emergency plan to include this client.
 * GLOBAL plans are already visible to all clients and are excluded.
 */
const AssignExistingEmergencyPlanModal = ({
  isOpen,
  onClose,
  clientId
}: AssignExistingEmergencyPlanModalProps) => {
  const { t } = useTranslation(['clients', 'systemSettings', 'common']);
  const { data: orgPlans = [], isLoading } = useEmergencyPlans(
    undefined,
    isOpen
  );
  const { mutateAsync: updatePlan, isPending: isSaving } =
    useUpdateEmergencyPlan();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const candidates = useMemo(() => {
    return filterCurrentEmergencyPlans(orgPlans)
      .filter(
        (plan) =>
          plan.scope === 'CLIENTS' &&
          Array.isArray(plan.clientIds) &&
          !plan.clientIds.includes(clientId)
      )
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }, [orgPlans, clientId]);

  const sourceLabel = (plan: EmergencyPlanDTO) =>
    plan.sourceType === 'FORM'
      ? t('systemSettings:emergencyPlans.sourceForm')
      : t('systemSettings:emergencyPlans.sourceDocument');

  const handleClose = () => {
    setSelectedId(null);
    onClose();
  };

  const handleAssign = async () => {
    if (!selectedId) return;
    const plan = candidates.find((row) => row.id === selectedId);
    if (!plan) return;

    try {
      await updatePlan({
        id: plan.id,
        data: {
          scope: 'CLIENTS',
          clientIds: [...plan.clientIds, clientId]
        }
      });
      toast.success(t('form.emergencyPlanAssigned', { name: plan.name }));
      handleClose();
    } catch {
      toast.error(t('form.emergencyPlanAssignFailed'));
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={t('form.chooseExistingEmergencyPlan')}
      width="md"
      footer={
        <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            title={t('common:buttons.cancel')}
            onClick={handleClose}
            isDisabled={isSaving}
            className="rounded-10px! w-full sm:w-auto"
          />
          <Button
            type="button"
            variant="filled"
            title={t('form.extendAssignment')}
            onClick={() => void handleAssign()}
            isDisabled={!selectedId || isSaving}
            isLoading={isSaving}
            className="rounded-10px! w-full sm:w-auto"
          />
        </div>
      }
    >
      <p className="mb-4 text-sm text-muted-foreground">
        {t('form.chooseExistingEmergencyPlanHint')}
      </p>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">{t('common:loading')}</p>
      ) : candidates.length === 0 ? (
        <div className="rounded-10px border border-border bg-muted/30 px-4 py-6 text-center text-sm text-muted-foreground">
          {t('form.noAssignableEmergencyPlans')}
        </div>
      ) : (
        <ul className="max-h-72 space-y-2 overflow-y-auto" role="listbox">
          {candidates.map((plan) => {
            const selected = selectedId === plan.id;
            const clientNames = assignedClientNames(plan);
            return (
              <li key={plan.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => setSelectedId(plan.id)}
                  className={`flex w-full flex-col gap-0.5 rounded-10px border px-3 py-2.5 text-left transition-colors ${
                    selected
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:bg-muted/40'
                  }`}
                >
                  <span className="truncate text-sm font-medium text-foreground">
                    {plan.name}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {sourceLabel(plan)}
                    {' · '}
                    {t('systemSettings:emergencyPlans.scopeClientsCount', {
                      count: plan.clientIds.length
                    })}
                  </span>
                  {clientNames ? (
                    <span
                      className="line-clamp-2 text-xs text-foreground/80"
                      title={clientNames}
                    >
                      {clientNames}
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
};

export default AssignExistingEmergencyPlanModal;

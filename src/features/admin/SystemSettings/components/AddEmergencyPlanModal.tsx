import { useEffect, useMemo, useState } from 'react';

import { useCreateEmergencyPlan } from '@api/emergencyPlan';
import { useGetPatientList } from '@api/patient';
import {
  useEmergencyPlanTemplateList,
  useFormTemplateDetail
} from '@features/admin/FormBuilder/api/hooks';
import { useCreateFormSubmission } from '@features/admin/FormBuilder/api/submission-hooks';
import FormRenderer from '@features/admin/FormBuilder/PreviewPage/components/FormRenderer';
import Button from '@lib/Common/Button';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import Select, { type SelectOption } from '@lib/Common/Select';
import { toast } from '@lib/Common/Toast/toast';
import { useTranslation } from 'react-i18next';

import type { IPatient } from '@api/types/patient.dto';
import type {
  FormSubmissionData,
  FormTemplateDTO
} from '@features/admin/FormBuilder/api/types';

function unwrapTemplates(value: unknown): FormTemplateDTO[] {
  if (Array.isArray(value)) return value as FormTemplateDTO[];
  if (value && typeof value === 'object' && 'data' in value) {
    const nested = (value as { data?: unknown }).data;
    if (Array.isArray(nested)) return nested as FormTemplateDTO[];
  }
  return [];
}

function unwrapPatients(value: unknown): IPatient[] {
  if (Array.isArray(value)) return value as IPatient[];
  if (value && typeof value === 'object') {
    const obj = value as { data?: unknown; rows?: unknown };
    if (Array.isArray(obj.data)) return obj.data as IPatient[];
    if (Array.isArray(obj.rows)) return obj.rows as IPatient[];
  }
  return [];
}

function getSubmissionIdFromResponse(res: unknown): string | undefined {
  if (!res || typeof res !== 'object') return undefined;
  const payload =
    'data' in (res as Record<string, unknown>)
      ? ((res as { data?: unknown }).data as unknown)
      : res;
  if (!payload || typeof payload !== 'object') return undefined;
  if ('id' in payload && typeof (payload as { id?: unknown }).id === 'string') {
    return (payload as { id: string }).id;
  }
  const nested = (payload as { data?: unknown }).data;
  if (
    nested &&
    typeof nested === 'object' &&
    'id' in nested &&
    typeof (nested as { id?: unknown }).id === 'string'
  ) {
    return (nested as { id: string }).id;
  }
  return undefined;
}

type AddEmergencyPlanModalProps = {
  isOpen: boolean;
  onClose: () => void;
  /** When set, defaults scope to CLIENTS with this client selected. */
  defaultClientId?: string | null;
};

const INLINE_FORM_ID = 'add-emergency-plan-form';

/** Emergency plans: Form only in UI (PDF upload hidden for now). */
const EMERGENCY_PLAN_SOURCE_TYPE = 'FORM' as const;

const AddEmergencyPlanModal = ({
  isOpen,
  onClose,
  defaultClientId = null
}: AddEmergencyPlanModalProps) => {
  const { t } = useTranslation(['systemSettings', 'common']);
  const [name, setName] = useState('');
  const [scope, setScope] = useState<'GLOBAL' | 'CLIENTS'>(
    defaultClientId ? 'CLIENTS' : 'GLOBAL'
  );
  const [clientIds, setClientIds] = useState<string[]>(
    defaultClientId ? [defaultClientId] : []
  );
  const [templateId, setTemplateId] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const { data: templatesRaw } = useEmergencyPlanTemplateList({
    enabled: isOpen
  });
  const templates = useMemo(
    () => unwrapTemplates(templatesRaw),
    [templatesRaw]
  );
  const lockedToClient = Boolean(defaultClientId);
  const { data: patientsRaw } = useGetPatientList(
    { page: 1, limit: 200, columns: ['id', 'firstName', 'lastName'] },
    { enabled: isOpen && scope === 'CLIENTS' && !lockedToClient }
  );
  const patients = useMemo(() => unwrapPatients(patientsRaw), [patientsRaw]);

  const selectedTemplate =
    templates.find((row) => row.id === templateId) ?? null;
  const { data: templateDetail } = useFormTemplateDetail(templateId, {
    enabled: Boolean(templateId) && isOpen
  });
  const schema = templateDetail?.latestPublishedVersion?.schema ?? undefined;

  const { mutateAsync: createSubmission } = useCreateFormSubmission();
  const { mutateAsync: createPlan } = useCreateEmergencyPlan();

  useEffect(() => {
    if (!isOpen) return;
    setName('');
    setScope(defaultClientId ? 'CLIENTS' : 'GLOBAL');
    setClientIds(defaultClientId ? [defaultClientId] : []);
    setTemplateId('');
    setIsSaving(false);
  }, [isOpen, defaultClientId]);

  const scopeOptions: SelectOption[] = [
    { label: t('emergencyPlans.scopeGlobal'), value: 'GLOBAL' },
    { label: t('emergencyPlans.scopeClients'), value: 'CLIENTS' }
  ];
  const clientOptions: SelectOption[] = patients.map((p) => ({
    value: p.id,
    label: `${p.firstName ?? ''} ${p.lastName ?? ''}`.trim() || p.id
  }));
  const templateOptions: SelectOption[] = templates.map((row) => ({
    value: row.id,
    label: `${row.name} (v${row.currentVersion || 1})`
  }));

  const canSaveMeta =
    name.trim().length > 0 &&
    (scope === 'GLOBAL' || clientIds.length > 0) &&
    Boolean(templateId && schema);

  const persistPlan = async (payload: {
    formSubmissionId?: string;
    templateId?: string;
    fileId?: string;
  }) => {
    await createPlan({
      name: name.trim(),
      scope,
      clientIds: scope === 'CLIENTS' ? clientIds : [],
      sourceType: EMERGENCY_PLAN_SOURCE_TYPE,
      ...payload
    });
    toast.success(t('emergencyPlans.created'));
    onClose();
  };

  const handleFormSubmit = async (
    data: FormSubmissionData,
    filesByField: Record<string, File[]>
  ) => {
    if (!selectedTemplate || !canSaveMeta) return;
    setIsSaving(true);
    try {
      const formData = new FormData();
      formData.append('templateId', selectedTemplate.id);
      formData.append('status', 'SUBMITTED');
      formData.append('data', JSON.stringify(data));
      if (scope === 'CLIENTS' && clientIds.length === 1) {
        formData.append('entityType', 'CLIENT');
        formData.append('entityId', clientIds[0]);
      }
      Object.entries(filesByField).forEach(([fieldId, files]) => {
        files.forEach((file) => formData.append(fieldId, file));
      });
      const submissionResponse = await createSubmission(formData);
      const formSubmissionId = getSubmissionIdFromResponse(submissionResponse);
      if (!formSubmissionId) {
        toast.error(t('emergencyPlans.saveFailed'));
        return;
      }
      await persistPlan({
        formSubmissionId,
        templateId: selectedTemplate.id
      });
    } catch {
      toast.error(t('emergencyPlans.saveFailed'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('emergencyPlans.addTitle')}
      width="md"
      footer={
        <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            title={t('common:buttons.cancel')}
            onClick={onClose}
            isDisabled={isSaving}
            className="rounded-10px! w-full sm:w-auto"
          />
          <Button
            type="submit"
            form={INLINE_FORM_ID}
            variant="filled"
            title={t('common:buttons.save')}
            isDisabled={!canSaveMeta || isSaving}
            isLoading={isSaving}
            className="rounded-10px! w-full sm:w-auto"
          />
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <InputField
          type="text"
          name="emergencyPlanName"
          label={t('emergencyPlans.name')}
          value={name}
          onChange={(e) => setName(e.target.value)}
          isRequired
        />
        {!lockedToClient ? (
          <>
            <Select
              label={t('emergencyPlans.scope')}
              options={scopeOptions}
              value={scopeOptions.find((o) => o.value === scope) ?? null}
              onChange={(opt) => {
                const next = String(
                  (opt as SelectOption | null)?.value ?? 'GLOBAL'
                ) as 'GLOBAL' | 'CLIENTS';
                setScope(next);
                if (next === 'GLOBAL') setClientIds([]);
              }}
              portalRootId
            />
            {scope === 'CLIENTS' ? (
              <Select
                label={t('emergencyPlans.clients')}
                isMulti
                options={clientOptions}
                value={clientOptions.filter((o) =>
                  clientIds.includes(String(o.value))
                )}
                onChange={(opts) => {
                  const selected = (opts as SelectOption[] | null) ?? [];
                  setClientIds(selected.map((o) => String(o.value)));
                }}
                portalRootId
              />
            ) : null}
          </>
        ) : null}
        {/* Content type (Form / PDF) hidden — Form-only for now. */}
        <Select
          label={t('emergencyPlans.selectTemplate')}
          placeholder={t('emergencyPlans.selectTemplatePlaceholder')}
          options={templateOptions}
          value={templateOptions.find((o) => o.value === templateId) ?? null}
          onChange={(opt) =>
            setTemplateId(String((opt as SelectOption | null)?.value ?? ''))
          }
          portalRootId
        />
        {templates.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t('emergencyPlans.noTemplates')}
          </p>
        ) : null}
        {templateId && schema ? (
          <div className="rounded-md border border-border bg-card p-3">
            <FormRenderer
              formId={INLINE_FORM_ID}
              schema={schema}
              mode="submit"
              isSubmitting={isSaving}
              hideSubmitActions
              onSubmit={handleFormSubmit}
            />
          </div>
        ) : templateId ? (
          <p className="text-sm text-muted-foreground">
            {t('emergencyPlans.loadingTemplate')}
          </p>
        ) : null}
      </div>
    </Modal>
  );
};

export default AddEmergencyPlanModal;

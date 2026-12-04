import { useEffect, useMemo, useState } from 'react';

import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Select, { SelectOption } from '@lib/Common/Select';
import { toast } from '@lib/Common/Toast/toast';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';

import { useFormFolderTree } from '../api/form-folder-hooks';
import { useCreateFormTemplate } from '../api/hooks';
import {
  isClientAudienceTemplateType,
  isEmergencyPlanTemplateType,
  type FormTemplateTargetAudience,
  type FormTemplateType
} from '../api/types';
import UserRoleSelector, {
  RoleSelectionField
} from '../EditorPage/components/UserRoleSelector';

import type { FormFolderDTO } from '../api/form-folder-types';

interface CreateTemplatePageProps {
  onBack: () => void;
  onCreated: (templateId: string) => void;
}

function flattenFoldersForSelect(
  folders: FormFolderDTO[],
  depth = 0
): SelectOption[] {
  const options: SelectOption[] = [];
  for (const folder of folders) {
    options.push({
      value: folder.id,
      label: `${depth > 0 ? `${'— '.repeat(depth)}` : ''}${folder.name}`
    });
    if (folder.children?.length) {
      options.push(...flattenFoldersForSelect(folder.children, depth + 1));
    }
  }
  return options;
}

const CreateTemplatePage = ({ onBack, onCreated }: CreateTemplatePageProps) => {
  const { t } = useTranslation('formBuilder');
  const [searchParams] = useSearchParams();
  const urlFolderId = searchParams.get('folderId') ?? '';
  const [templateName, setTemplateName] = useState('');
  const [targetAudience, setTargetAudience] =
    useState<FormTemplateTargetAudience>('USER_ROLES');
  const [templateType, setTemplateType] =
    useState<FormTemplateType>('GENERIC_FORM');
  const [userRoles, setUserRoles] = useState<string[]>([]);
  const [, setTargetAllEntities] = useState(true);
  const [targetEntityIds, setTargetEntityIds] = useState<string[]>([]);
  const [selectedRoleUserCount, setSelectedRoleUserCount] = useState<
    number | undefined
  >();
  const [description, setDescription] = useState('');
  const [folderId, setFolderId] = useState('');

  const { mutateAsync: createTemplate, isPending } = useCreateFormTemplate();
  const { data: folderTree = [] } = useFormFolderTree();
  const folderOptions = useMemo(
    () => flattenFoldersForSelect(folderTree),
    [folderTree]
  );

  const getCreatedTemplateId = (response: unknown): string | null => {
    if (!response || typeof response !== 'object') return null;
    const root = response as Record<string, unknown>;
    const level1 = root.data;
    if (level1 && typeof level1 === 'object') {
      const dataObj = level1 as Record<string, unknown>;
      if (typeof dataObj.id === 'string' && dataObj.id.length > 0) {
        return dataObj.id;
      }
      const level2 = dataObj.data;
      if (level2 && typeof level2 === 'object') {
        const nestedObj = level2 as Record<string, unknown>;
        if (typeof nestedObj.id === 'string' && nestedObj.id.length > 0) {
          return nestedObj.id;
        }
      }
    }
    if (typeof root.id === 'string' && root.id.length > 0) {
      return root.id;
    }
    return null;
  };

  useEffect(() => {
    if (urlFolderId) {
      setFolderId(urlFolderId);
    }
  }, [urlFolderId]);

  useEffect(() => {
    if (isClientAudienceTemplateType(templateType)) {
      setUserRoles([]);
    }
    if (isEmergencyPlanTemplateType(templateType)) {
      setTargetAudience('USER_ROLES');
      setTargetAllEntities(true);
      setTargetEntityIds([]);
    }
  }, [templateType]);

  const handleCreate = async () => {
    if (!templateName.trim()) {
      toast.error(t('editor.validation.templateNameRequired'));
      return;
    }
    if (!isClientAudienceTemplateType(templateType) && userRoles.length === 0) {
      toast.error(t('editor.validation.roleRequired'));
      return;
    }
    if (!folderId) {
      toast.error(t('editor.validation.folderRequired'));
      return;
    }
    if (
      !isEmergencyPlanTemplateType(templateType) &&
      selectedRoleUserCount === 0
    ) {
      toast.error(t('editor.validation.roleNoUsers'));
      return;
    }
    if (
      !isEmergencyPlanTemplateType(templateType) &&
      targetAudience === 'INDIVIDUAL_USER' &&
      targetEntityIds.length === 0
    ) {
      toast.error(t('editor.validation.selectUserFromRole'));
      return;
    }

    try {
      const isEmergency = isEmergencyPlanTemplateType(templateType);
      const response = await createTemplate({
        name: templateName.trim(),
        folderId,
        templateType,
        targetAudience: isEmergency ? 'USER_ROLES' : targetAudience,
        userRoles: isClientAudienceTemplateType(templateType) ? [] : userRoles,
        targetAllEntities: isEmergency ? true : targetAudience === 'USER_ROLES',
        targetEntityIds: isEmergency
          ? []
          : targetAudience === 'INDIVIDUAL_USER'
            ? targetEntityIds
            : [],
        description: description.trim() || undefined,
        draftSchema: { fields: [] }
      });
      const createdId = getCreatedTemplateId(response);
      if (!createdId) {
        toast.error(t('toast.templateCreatedNoOpen'));
        return;
      }
      toast.success(t('createPage.templateCreated'));
      onCreated(createdId);
    } catch {
      toast.error(t('createPage.createFailed'));
    }
  };

  const handleTargetAudienceChange = (
    nextAudience: FormTemplateTargetAudience
  ) => {
    setTargetAudience(nextAudience);
    if (nextAudience === 'USER_ROLES') {
      setTargetAllEntities(true);
      setTargetEntityIds([]);
    } else {
      setTargetAllEntities(false);
    }
  };

  return (
    <>
      <div className="mb-6">
        <Button
          variant="none"
          onClick={onBack}
          className="flex items-center gap-2! text-sm! text-muted-foreground/60 hover:text-muted-foreground mb-4"
        >
          <Icon name="backarrow" className="icon-wrapper w-4 h-4" />
          {t('editor.backToFormsBuilder')}
        </Button>
        <h2 className="text-xl font-semibold text-muted-foreground mb-1">
          {t('createPage.title')}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t('createPage.subtitle')}
        </p>
      </div>

      <div className="bg-card border border-border rounded-20px p-6">
        <div className="row flex flex-col gap-4 xl:flex-row">
          <div className="mb-6 flex-1">
            <label className="block text-sm font-medium text-muted-foreground mb-2">
              {t('editor.templateName')} <span className="text-red">*</span>
            </label>
            <input
              type="text"
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              placeholder={t('editor.templateNamePlaceholder')}
              className="w-full px-3 py-2.5 border border-border rounded-10px text-sm text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
            />
          </div>

          {!isClientAudienceTemplateType(templateType) && (
            <div className="mb-6 flex-1">
              <RoleSelectionField
                templateType={templateType}
                userRoles={userRoles}
                onChange={setUserRoles}
                onTargetEntityIdsChange={setTargetEntityIds}
                disabled={isPending}
              />
            </div>
          )}
          <div className="mb-6 flex-1">
            <Select
              label={t('editor.templateType')}
              isRequired
              options={[
                { label: t('templateType.genericForm'), value: 'GENERIC_FORM' },
                { label: t('templateType.carePlan'), value: 'CARE_PLAN' },
                {
                  label: t('templateType.emergencyPlan'),
                  value: 'EMERGENCY_PLAN'
                }
              ]}
              value={
                [
                  {
                    label: t('templateType.genericForm'),
                    value: 'GENERIC_FORM'
                  },
                  { label: t('templateType.carePlan'), value: 'CARE_PLAN' },
                  {
                    label: t('templateType.emergencyPlan'),
                    value: 'EMERGENCY_PLAN'
                  }
                ].find((option) => option.value === templateType) ?? null
              }
              onChange={(option) =>
                setTemplateType(
                  String(
                    (option as SelectOption | null)?.value ?? 'GENERIC_FORM'
                  ) as FormTemplateType
                )
              }
              isDisabled={isPending}
              portalRootId
            />
          </div>
        </div>

        <div className="mb-6">
          <Select
            label={t('editor.folder')}
            isRequired
            placeholder={t('editor.selectFolder')}
            options={folderOptions}
            value={
              folderOptions.find((option) => option.value === folderId) ?? null
            }
            onChange={(option) =>
              setFolderId(String((option as SelectOption | null)?.value ?? ''))
            }
            isDisabled={isPending}
            portalRootId
          />
          {folderOptions.length === 0 && (
            <p className="mt-2 text-xs text-red-600 dark:text-red-400">
              {t('editor.noFoldersHint')}
            </p>
          )}
        </div>

        <div className="mb-6 grid grid-cols-1 gap-4 xl:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-2">
              {t('createPage.descriptionOptional')}
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('editor.descriptionPlaceholder')}
              rows={4}
              className="w-full px-3 py-2.5 border border-border rounded-10px text-sm text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary resize-y"
            />
          </div>

          <div>
            <UserRoleSelector
              templateType={templateType}
              targetAudience={targetAudience}
              userRoles={userRoles}
              targetEntityIds={targetEntityIds}
              onTargetAudienceChange={handleTargetAudienceChange}
              onChange={setUserRoles}
              onSelectedRoleUserCountChange={setSelectedRoleUserCount}
              onTargetAllEntitiesChange={setTargetAllEntities}
              onTargetEntityIdsChange={setTargetEntityIds}
              disabled={isPending}
            />
          </div>
        </div>

        <div className="mb-6 p-4 bg-blue-50 dark:bg-blue-900/40 border border-blue-200 dark:border-blue-700 rounded-10px">
          <h4 className="text-sm font-medium text-blue-900 mb-3">
            {t('createPage.lifecycleMetadata')}
          </h4>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-blue-800 dark:text-blue-300 mb-1">
                {t('editor.createdBy')}
              </label>
              <p className="text-sm text-blue-900">
                {t('createPage.currentUserAuto')}
              </p>
            </div>
            <div>
              <label className="block text-xs text-blue-800 dark:text-blue-300 mb-1">
                {t('editor.createdDate')}
              </label>
              <p className="text-sm text-blue-900">
                {t('createPage.todayAuto')}
              </p>
            </div>
            <div>
              <label className="block text-xs text-blue-800 dark:text-blue-300 mb-1">
                {t('createPage.initialVersion')}
              </label>
              <p className="text-sm text-blue-900">{t('statusDraft')}</p>
            </div>
            <div>
              <label className="block text-xs text-blue-800 dark:text-blue-300 mb-1">
                {t('editor.status')}
              </label>
              <p className="text-sm text-blue-900">{t('statusDraft')}</p>
            </div>
          </div>
          <p className="text-xs text-blue-800 dark:text-blue-300 mt-3">
            {t('createPage.auditHint')}
          </p>
        </div>

        <div className="mb-6 p-4 bg-yellow-50 border border-yellow-200 rounded-10px">
          <div className="flex items-start gap-3">
            <Icon
              name="info"
              className="icon-wrapper w-5 h-5 text-yellow-700 shrink-0 mt-0.5"
            />
            <div>
              <h4 className="text-sm font-medium text-yellow-900 mb-1">
                {t('createPage.nextTitle')}
              </h4>
              <p className="text-xs text-yellow-800">
                {t('createPage.nextDescription')}
              </p>
            </div>
          </div>
        </div>

        <div className="flex gap-3 justify-end">
          <Button
            variant="outline"
            title={t('publishModal.cancel')}
            onClick={onBack}
            isDisabled={isPending}
            className="rounded-lg!"
          />
          <Button
            variant="filled"
            title={t('createPage.createDraft')}
            onClick={() => void handleCreate()}
            isLoading={isPending}
            className="rounded-lg!"
          />
        </div>
      </div>
    </>
  );
};

export default CreateTemplatePage;

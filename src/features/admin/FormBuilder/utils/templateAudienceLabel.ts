import {
  isClientAudienceTemplateType,
  isEmergencyPlanTemplateType,
  type FormTemplateDTO
} from '../api/types';

type AudienceTemplate = Pick<
  FormTemplateDTO,
  'templateType' | 'targetAudience' | 'userRoles' | 'targetEntityIds'
>;

export function getTemplateAudienceLabel(
  template: AudienceTemplate,
  roleNameById: Map<string, string>
): string {
  if (isEmergencyPlanTemplateType(template.templateType)) {
    return 'Org catalog (assign on plan)';
  }

  const isCarePlan = isClientAudienceTemplateType(template.templateType);

  if (template.targetAudience === 'INDIVIDUAL_USER') {
    const count = template.targetEntityIds?.length ?? 0;
    if (isCarePlan) {
      if (count === 0) return 'Specific Clients';
      return count === 1 ? '1 client' : `${count} clients`;
    }

    const roleLabel = template.userRoles
      ?.map((roleId) => roleNameById.get(roleId) ?? 'Unknown Role')
      .join(', ');
    return `${count === 1 ? '1 user' : `${count} users`} in ${roleLabel || 'selected role'}`;
  }

  if (isCarePlan) return 'All Clients';

  if (!template.userRoles?.length) return 'Admin Only';

  const roleLabel = template.userRoles
    .map((roleId) => roleNameById.get(roleId) ?? 'Unknown Role')
    .join(', ');
  return `All ${roleLabel}`;
}

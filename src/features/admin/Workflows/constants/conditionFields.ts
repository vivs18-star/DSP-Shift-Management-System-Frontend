import i18n from '@/i18n';

export type ValueInputType =
  | 'enum'
  | 'boolean'
  | 'timestamp'
  | 'uuid_fk'
  | 'varchar'
  | 'integer';

export interface ConditionFieldDef {
  label: string;
  inputType: ValueInputType;
  enumValues?: string[];
  enumLabels?: Record<string, string>;
  relationTarget?: 'USER' | 'PATIENT' | 'CARE_COORDINATOR' | 'TAG';
}

export const CONDITION_OPERATORS: Record<ValueInputType, string[]> = {
  enum: ['equals', 'not_equals'],
  boolean: ['equals'],
  timestamp: [
    'equals',
    'greater_than',
    'less_than',
    'is_empty',
    'is_not_empty'
  ],
  uuid_fk: ['equals', 'not_equals', 'is_empty', 'is_not_empty'],
  varchar: ['equals', 'not_equals', 'contains', 'is_empty', 'is_not_empty'],
  integer: ['equals', 'not_equals', 'greater_than', 'less_than']
};

export const OPERATOR_LABELS: Record<string, string> = {
  equals: 'Equals',
  not_equals: 'Not Equals',
  contains: 'Contains',
  greater_than: 'Greater Than',
  less_than: 'Less Than',
  is_empty: 'Is Empty',
  is_not_empty: 'Is Not Empty'
};

export function workflowOperatorLabel(operator: string): string {
  return i18n.t(`builder.operators.${operator}`, {
    ns: 'workflows',
    defaultValue: OPERATOR_LABELS[operator] ?? operator
  });
}

export function workflowFieldLabel(
  field: string,
  targetObject?: string
): string {
  const english =
    (targetObject
      ? CONDITION_FIELD_CONFIG[targetObject]?.[field]?.label
      : undefined) ??
    Object.values(CONDITION_FIELD_CONFIG).find((config) => config[field])?.[
      field
    ]?.label ??
    UPDATABLE_FIELDS[targetObject ?? '']?.find((f) => f.value === field)
      ?.label ??
    field;

  if (targetObject) {
    return i18n.t(`builder.fieldLabels.${targetObject}.${field}`, {
      ns: 'workflows',
      defaultValue: english
    });
  }

  return i18n.t(`builder.fieldLabels.${field}`, {
    ns: 'workflows',
    defaultValue: english
  });
}

export const CONDITION_FIELD_CONFIG: Record<
  string,
  Record<string, ConditionFieldDef>
> = {
  VISIT: {
    status: {
      label: 'Shift Status',
      inputType: 'enum',
      enumValues: [
        'RUNNING',
        'DRAFT',
        'COMPLETED',
        'APPROVED',
        'CANCELLED',
        'IN_REVIEW'
      ]
    },
    clientId: {
      label: 'Client',
      inputType: 'uuid_fk',
      relationTarget: 'PATIENT'
    },
    dspId: {
      label: 'Assigned DSP',
      inputType: 'uuid_fk',
      relationTarget: 'USER'
    },
    scheduledStartAt: { label: 'Scheduled Start', inputType: 'timestamp' },
    scheduledEndAt: { label: 'Scheduled End', inputType: 'timestamp' },
    startedAt: { label: 'Start Time', inputType: 'timestamp' },
    endedAt: { label: 'End Time', inputType: 'timestamp' },
    submittedAt: { label: 'Submitted At', inputType: 'timestamp' },
    serviceType: { label: 'Service Type', inputType: 'varchar' },
    notes: { label: 'Notes', inputType: 'varchar' },
    runningAlertCount: { label: 'Running Alert Count', inputType: 'integer' },
    attestation: { label: 'Attestation Completed', inputType: 'boolean' },
    clientPresent: { label: 'Client Present', inputType: 'boolean' },
    followUp: { label: 'Follow Up Required', inputType: 'boolean' },
    medicationReviewed: { label: 'Medication Reviewed', inputType: 'boolean' },
    safetyCheck: { label: 'Safety Check Complete', inputType: 'boolean' }
  },
  USER: {
    status: {
      label: 'Status',
      inputType: 'enum',
      enumValues: ['ACTIVE', 'INACTIVE', 'INVITED']
    },
    email: { label: 'Email', inputType: 'varchar' },
    firstName: { label: 'First Name', inputType: 'varchar' },
    lastName: { label: 'Last Name', inputType: 'varchar' },
    assignedClientId: {
      label: 'Assigned Client',
      inputType: 'uuid_fk',
      relationTarget: 'PATIENT'
    },
    tagId: { label: 'Tag', inputType: 'uuid_fk', relationTarget: 'TAG' }
  },
  PATIENT: {
    firstName: { label: 'First Name', inputType: 'varchar' },
    lastName: { label: 'Last Name', inputType: 'varchar' },
    status: {
      label: 'Client Status',
      inputType: 'enum',
      enumValues: ['PROSPECT', 'ACTIVE']
    },
    notes: { label: 'Notes', inputType: 'varchar' },
    carePlanLabels: { label: 'Care Supports Checklist', inputType: 'varchar' },
    evvException: { label: 'EVV Exception', inputType: 'boolean' },
    phone: { label: 'Phone', inputType: 'varchar' },
    address: { label: 'Address', inputType: 'varchar' },
    assignedDspId: {
      label: 'Assigned DSP',
      inputType: 'uuid_fk',
      relationTarget: 'USER'
    },
    assignedCareCoordinatorId: {
      label: 'Assigned Care Coordinator',
      inputType: 'uuid_fk',
      relationTarget: 'CARE_COORDINATOR'
    },
    tagId: { label: 'Tag', inputType: 'uuid_fk', relationTarget: 'TAG' }
  },
  CARE_COORDINATOR: {
    firstName: { label: 'First Name', inputType: 'varchar' },
    lastName: { label: 'Last Name', inputType: 'varchar' },
    type: {
      label: 'Type',
      inputType: 'enum',
      enumValues: [
        'CARE_SUPPORT',
        'CUSTODIAL',
        'CLINICAL',
        'ADMINISTRATIVE',
        'SUPER_DSP'
      ]
    },
    email: { label: 'Email', inputType: 'varchar' },
    phone: { label: 'Phone', inputType: 'varchar' },
    assignedClientId: {
      label: 'Assigned Client',
      inputType: 'uuid_fk',
      relationTarget: 'PATIENT'
    },
    tagId: { label: 'Tag', inputType: 'uuid_fk', relationTarget: 'TAG' }
  },
  GROUP: {
    status: {
      label: 'Status',
      inputType: 'enum',
      enumValues: ['active', 'inactive']
    },
    name: { label: 'Name', inputType: 'varchar' }
  },
  /** No field metadata yet — conditions/update-record limited until domain is wired */
  TASK: {},
  ALERT: {},
  FORM_TEMPLATE: {
    templateType: {
      label: 'Template Type',
      inputType: 'enum',
      enumValues: ['GENERIC_FORM', 'CARE_PLAN']
    },
    targetAudience: {
      label: 'Target Audience',
      inputType: 'enum',
      enumValues: ['USER_ROLES', 'INDIVIDUAL_USER']
    },
    userRoleSlugs: {
      label: 'Role Selection',
      inputType: 'enum',
      enumValues: ['ADMIN', 'SUPERADMIN', 'DSP', 'CARE_COORDINATOR']
    }
  },
  FORM_SUBMISSION: {
    templateType: {
      label: 'Template Type',
      inputType: 'enum',
      enumValues: ['GENERIC_FORM', 'CARE_PLAN']
    },
    status: {
      label: 'Submission Status',
      inputType: 'enum',
      enumValues: ['SUBMITTED'],
      enumLabels: {
        SUBMITTED: 'Submitted'
      }
    }
  },
  CARE_PLAN: {
    status: {
      label: 'Status',
      inputType: 'enum',
      enumValues: ['SUBMITTED', 'DRAFT']
    }
  },
  SHIFT: {
    status: {
      label: 'Shift Status',
      inputType: 'enum',
      enumValues: ['RUNNING', 'COMPLETED']
    },
    dspId: {
      label: 'DSP',
      inputType: 'uuid_fk',
      relationTarget: 'USER'
    },
    clientId: {
      label: 'Client',
      inputType: 'uuid_fk',
      relationTarget: 'PATIENT'
    }
  },
  SHIFT_DOCUMENTATION: {
    documentationStatus: {
      label: 'Documentation Status',
      inputType: 'enum',
      enumValues: ['COMPLETE', 'INCOMPLETE']
    },
    daysIncomplete: {
      label: 'Days Incomplete',
      inputType: 'integer'
    },
    clientId: {
      label: 'Client',
      inputType: 'uuid_fk',
      relationTarget: 'PATIENT'
    }
  },
  AI_SUGGESTION: {
    suggestionType: {
      label: 'Suggestion Type',
      inputType: 'varchar'
    },
    status: {
      label: 'Status',
      inputType: 'varchar'
    }
  }
};

/**
 * Returns the list of updatable fields for the given target entity.
 * Used by the Update Record step.
 */
export const UPDATABLE_FIELDS: Record<
  string,
  { value: string; label: string }[]
> = {
  VISIT: [
    { value: 'serviceType', label: 'Service Type' },
    { value: 'notes', label: 'Notes' },
    { value: 'clientPresent', label: 'Client Present' },
    { value: 'followUp', label: 'Follow Up Required' },
    { value: 'medicationReviewed', label: 'Medication Reviewed' },
    { value: 'safetyCheck', label: 'Safety Check Complete' }
  ],
  USER: [
    { value: 'firstName', label: 'First Name' },
    { value: 'lastName', label: 'Last Name' },
    { value: 'assignedClientId', label: 'Assigned Client' }
  ],
  PATIENT: [
    { value: 'firstName', label: 'First Name' },
    { value: 'lastName', label: 'Last Name' },
    { value: 'phone', label: 'Phone' },
    { value: 'address', label: 'Address' },
    { value: 'status', label: 'Client Status' },
    { value: 'notes', label: 'Notes' },
    { value: 'evvException', label: 'EVV Exception' },
    { value: 'assignedDspId', label: 'Assigned DSP' },
    {
      value: 'assignedCareCoordinatorId',
      label: 'Assigned Care Coordinator'
    }
  ],
  CARE_COORDINATOR: [
    { value: 'firstName', label: 'First Name' },
    { value: 'lastName', label: 'Last Name' },
    { value: 'type', label: 'Type' },
    { value: 'email', label: 'Email' },
    { value: 'phone', label: 'Phone' },
    { value: 'assignedClientId', label: 'Assigned Client' }
  ],
  GROUP: [
    { value: 'status', label: 'Status' },
    { value: 'name', label: 'Name' }
  ],
  TASK: [],
  ALERT: [],
  FORM_TEMPLATE: [],
  FORM_SUBMISSION: [],
  CARE_PLAN: [],
  SHIFT: [],
  SHIFT_DOCUMENTATION: [],
  AI_SUGGESTION: []
};

/**
 * Fields that make sense for notification template availability.
 * Keep this narrower than CONDITION_FIELD_CONFIG: workflow conditions can use
 * required/basic profile fields, but notification reminders should only expose
 * actionable fields an admin would reasonably assign a template to.
 */
export const NOTIFICATION_AVAILABILITY_FIELD_CONFIG: Record<
  string,
  Record<string, ConditionFieldDef>
> = {
  VISIT: {
    notes: CONDITION_FIELD_CONFIG.VISIT.notes,
    attestation: CONDITION_FIELD_CONFIG.VISIT.attestation,
    clientPresent: CONDITION_FIELD_CONFIG.VISIT.clientPresent,
    followUp: CONDITION_FIELD_CONFIG.VISIT.followUp,
    medicationReviewed: CONDITION_FIELD_CONFIG.VISIT.medicationReviewed,
    safetyCheck: CONDITION_FIELD_CONFIG.VISIT.safetyCheck
  },
  USER: {
    assignedClientId: CONDITION_FIELD_CONFIG.USER.assignedClientId,
    tagId: CONDITION_FIELD_CONFIG.USER.tagId
  },
  PATIENT: {
    notes: CONDITION_FIELD_CONFIG.PATIENT.notes,
    carePlanLabels: CONDITION_FIELD_CONFIG.PATIENT.carePlanLabels,
    evvException: CONDITION_FIELD_CONFIG.PATIENT.evvException,
    phone: CONDITION_FIELD_CONFIG.PATIENT.phone,
    address: CONDITION_FIELD_CONFIG.PATIENT.address,
    assignedDspId: CONDITION_FIELD_CONFIG.PATIENT.assignedDspId,
    assignedCareCoordinatorId:
      CONDITION_FIELD_CONFIG.PATIENT.assignedCareCoordinatorId,
    tagId: CONDITION_FIELD_CONFIG.PATIENT.tagId
  },
  CARE_COORDINATOR: {
    phone: CONDITION_FIELD_CONFIG.CARE_COORDINATOR.phone,
    assignedClientId: CONDITION_FIELD_CONFIG.CARE_COORDINATOR.assignedClientId,
    tagId: CONDITION_FIELD_CONFIG.CARE_COORDINATOR.tagId
  },
  GROUP: {
    status: CONDITION_FIELD_CONFIG.GROUP.status
  },
  FORM_TEMPLATE: {},
  FORM_SUBMISSION: {},
  CARE_PLAN: {},
  SHIFT: {},
  SHIFT_DOCUMENTATION: {},
  AI_SUGGESTION: {}
};

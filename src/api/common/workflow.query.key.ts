export const WORKFLOW_KEYS_LIST = {
  WORKFLOW_LIST: 'WORKFLOW_LIST',
  WORKFLOW_DETAIL: 'WORKFLOW_DETAIL',
  WORKFLOW_LOGS: 'WORKFLOW_LOGS',
  WORKFLOW_VARIABLES: 'WORKFLOW_VARIABLES'
} as const;

export const workflowQueryKeyMap = {
  workflowList: (params: object) => [WORKFLOW_KEYS_LIST.WORKFLOW_LIST, params],
  workflowDetail: (id: string) => [WORKFLOW_KEYS_LIST.WORKFLOW_DETAIL, id],
  workflowLogs: (id: string, params: object) => [
    WORKFLOW_KEYS_LIST.WORKFLOW_LOGS,
    id,
    params
  ],
  workflowVariables: (targetObject: string) => [
    WORKFLOW_KEYS_LIST.WORKFLOW_VARIABLES,
    targetObject
  ]
};

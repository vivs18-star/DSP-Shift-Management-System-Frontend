export const FORM_TEMPLATE_KEY_NAME = {
  LIST: 'form-templates-list',
  DETAIL: 'form-template-detail',
  VERSIONS: 'form-template-versions',
  VERSION: 'form-template-version',
  SNAPSHOT: 'form-template-version-snapshot'
} as const;

export const formTemplateQueryKeyMap = {
  list: (filters?: object) =>
    [FORM_TEMPLATE_KEY_NAME.LIST, filters].filter((item) => item !== undefined),
  detail: (id: string) => [FORM_TEMPLATE_KEY_NAME.DETAIL, id],
  versions: (id: string) => [FORM_TEMPLATE_KEY_NAME.VERSIONS, id],
  version: (id: string, version: number) => [
    FORM_TEMPLATE_KEY_NAME.VERSION,
    id,
    version
  ],
  /** Prefix for every snapshot of a template (use to invalidate them all). */
  snapshots: (id: string) => [FORM_TEMPLATE_KEY_NAME.SNAPSHOT, id],
  snapshot: (id: string, version: number) => [
    FORM_TEMPLATE_KEY_NAME.SNAPSHOT,
    id,
    version
  ]
};

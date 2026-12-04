export const ACTION_ITEM_QUERY_PARAM = 'actionItemId';

const ADMIN_ACTION_CENTER_PATH = '/admin/action-center';
const DSP_ACTION_CENTER_PATH = '/dsp/action-center';

export const getActionCenterPath = (role?: string | null): string => {
  if (role === 'DSP') {
    return DSP_ACTION_CENTER_PATH;
  }
  return ADMIN_ACTION_CENTER_PATH;
};

export const getActionCenterItemPath = (
  actionItemId: string,
  role?: string | null
): string => {
  const base = getActionCenterPath(role);
  const params = new URLSearchParams({
    [ACTION_ITEM_QUERY_PARAM]: actionItemId
  });
  return `${base}?${params.toString()}`;
};

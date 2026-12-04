export const FORM_FOLDER_KEY = 'form-folders';

export const formFolderQueryKeys = {
  all: [FORM_FOLDER_KEY] as const,
  list: () => [FORM_FOLDER_KEY, 'list'] as const,
  tree: () => [FORM_FOLDER_KEY, 'tree'] as const,
  detail: (id: string) => [FORM_FOLDER_KEY, 'detail', id] as const,
  contents: (id: string) => [FORM_FOLDER_KEY, 'contents', id] as const
};

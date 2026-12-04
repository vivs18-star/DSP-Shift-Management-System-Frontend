import { useMutation, useQuery } from '@api/index';
import { queryClient } from '@api/QueryProvider';
import { tagsRepository } from '@api/repositories/tags';
import { useQueryClient } from '@tanstack/react-query';

import type { PaginatedData } from '@api/types';
import type {
  TagAssignmentRowDto,
  TagAssignmentSubject,
  TagDto
} from '@api/types/tags.dto';

/** Stable empty reference — never use `= []` as a query default (new array every render → infinite loops). */
export const EMPTY_TAG_ASSIGNMENTS: TagAssignmentRowDto[] = [];

export const tagKeys = {
  list: (params?: object) => ['tags', 'list', params ?? {}] as const,
  listAll: () => ['tags', 'list', { all: true }] as const,
  assignments: (subject: TagAssignmentSubject, subjectId: string) =>
    ['tags', 'assignments', subject, subjectId] as const
};

function normalizeTagsListPayload(data: unknown): TagDto[] {
  if (Array.isArray(data)) return data as TagDto[];
  if (
    data &&
    typeof data === 'object' &&
    Array.isArray((data as PaginatedData<TagDto>).rows)
  ) {
    return (data as PaginatedData<TagDto>).rows as TagDto[];
  }
  return [];
}

export type UseGetTagsOptions = {
  /** Single role — only tags assigned to this role in System Settings. */
  roleId?: string | null;
  /** Multiple roles — tags assigned to any of these roles. */
  roleIds?: string[];
  /** When true, returns every active tag (e.g. role permissions picker). */
  includeAllTags?: boolean;
  enabled?: boolean;
};

/** Active tags for pickers; filter by role when `roleId` / `roleIds` are set. */
export const useGetTags = (options?: UseGetTagsOptions) => {
  const includeAll =
    options?.includeAllTags ?? (!options?.roleId && !options?.roleIds?.length);
  const listParams: Record<string, string | boolean> = { all: true };
  if (!includeAll) {
    if (options?.roleId) {
      listParams.roleId = options.roleId;
    }
    if (options?.roleIds?.length) {
      listParams.roleIds = options.roleIds.join(',');
    }
  }

  return useQuery({
    queryKey: tagKeys.list(listParams),
    queryFn: async () => {
      const res = await tagsRepository.list(listParams);
      return res;
    },
    select: (data) => normalizeTagsListPayload(data),
    enabled: options?.enabled ?? true,
    staleTime: 60_000
  });
};

/** Paginated tags list (System Settings). */
export const useGetTagsPaginated = (params?: object) => {
  return useQuery({
    queryKey: tagKeys.list(params),
    queryFn: async () => {
      const res = await tagsRepository.list(
        params as Record<string, string | number | boolean | undefined>
      );
      return res;
    }
  });
};

export const useCreateTag = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ['tags', 'create'],
    mutationFn: (body: {
      label: string;
      expirationDays?: number | null;
      roleIds: string[];
    }) => tagsRepository.create(body),
    showToast: false,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['tags', 'list'] });
    }
  });
};

export const useUpdateTag = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ['tags', 'update'],
    mutationFn: (vars: {
      id: string;
      body: {
        label?: string;
        expirationDays?: number | null;
        roleIds?: string[];
      };
    }) => tagsRepository.update(vars.id, vars.body),
    showToast: false,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['tags', 'list'] });
    }
  });
};

export const useDeleteTag = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ['tags', 'delete'],
    mutationFn: (id: string) => tagsRepository.remove(id),
    showToast: false,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['tags', 'list'] });
    }
  });
};

/** Invalidate assignment cache for a subject. Call this after any direct replaceAssignments call. */
export function invalidateTagAssignments(
  subject: TagAssignmentSubject,
  subjectId: string
): void {
  void queryClient.invalidateQueries({
    queryKey: tagKeys.assignments(subject, subjectId),
    refetchType: 'all'
  });
}

export const useGetTagAssignments = (
  subject: TagAssignmentSubject,
  subjectId: string | null | undefined,
  enabled: boolean
) => {
  const query = useQuery({
    queryKey: tagKeys.assignments(subject, subjectId ?? ''),
    queryFn: () => tagsRepository.getAssignments(subject, subjectId as string),
    enabled: Boolean(subjectId) && enabled,
    staleTime: 0,
    refetchOnMount: 'always'
  });

  const rows: TagAssignmentRowDto[] = Array.isArray(query.data)
    ? query.data
    : EMPTY_TAG_ASSIGNMENTS;

  return {
    ...query,
    data: rows
  };
};

export const useReplaceTagAssignments = (subject: TagAssignmentSubject) => {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ['tags', 'replace', subject],
    mutationFn: (vars: { subjectId: string; tagIds: string[] }) =>
      tagsRepository.replaceAssignments(subject, vars.subjectId, vars.tagIds),
    showToast: false,
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({
        queryKey: tagKeys.assignments(subject, vars.subjectId)
      });
    }
  });
};

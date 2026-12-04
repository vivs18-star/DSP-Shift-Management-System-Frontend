import { UseQueryResult } from '@tanstack/react-query';

import { groupQueryKeyMap } from './common/group.queryKey';
import { groupRepository } from './repositories/group';
import { PaginatedData, ResponseData } from './types';
import {
  GroupDTO,
  CreateGroupPayload,
  UpdateGroupPayload
} from './types/group.dto';

import { useMutation, useQuery } from '.';

export const useGetGroupList = (
  params?: object
): UseQueryResult<PaginatedData<GroupDTO>> => {
  return useQuery({
    queryKey: groupQueryKeyMap.groupList(params),
    queryFn: async () => {
      const response = await groupRepository.getGroupList(params);
      return response;
    }
  });
};

export const useGetGroupById = (
  id: string,
  enabled: boolean
): UseQueryResult<ResponseData<GroupDTO>> => {
  return useQuery({
    queryKey: groupQueryKeyMap.getGroupById(id),
    queryFn: async () => {
      const response = await groupRepository.getGroupById(id);
      return response;
    },
    enabled
  });
};

export const useCreateGroup = () => {
  return useMutation({
    mutationKey: groupQueryKeyMap.createGroup(),
    mutationFn: (data: CreateGroupPayload) => {
      return groupRepository.createGroup(data);
    }
  });
};

export const useUpdateGroup = (id: string) => {
  return useMutation({
    mutationKey: groupQueryKeyMap.updateGroup(id),
    mutationFn: (data: UpdateGroupPayload) => {
      return groupRepository.updateGroup(id, data);
    }
  });
};

export const useDeleteGroup = () => {
  return useMutation({
    mutationKey: groupQueryKeyMap.deleteGroup(),
    mutationFn: async (id: string) => {
      return groupRepository.deleteGroup(id);
    }
  });
};

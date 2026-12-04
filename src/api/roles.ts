import { UseQueryResult } from '@tanstack/react-query';

import { rolesQueryKeyMap } from './common/roles.queryKey';
import {
  rolesRepository,
  RoleDto,
  CreateRolePayload,
  UpsertPermissionsPayload,
  RoleNotificationEmailDto,
  CreateNotificationEmailPayload,
  UpdateNotificationEmailPayload
} from './repositories/roles';
import { ResponseData } from './types';

import { useQuery, useMutation } from '.';

export const useGetRoles = (): UseQueryResult<ResponseData<RoleDto[]>> => {
  return useQuery({
    queryKey: rolesQueryKeyMap.lists(),
    queryFn: () => rolesRepository.getAll()
  });
};

export const useGetRoleById = (
  id: string,
  enabled: boolean = true
): UseQueryResult<ResponseData<RoleDto>> => {
  return useQuery({
    queryKey: rolesQueryKeyMap.detail(id),
    queryFn: () => rolesRepository.getOne(id),
    enabled
  });
};

export const useCreateRole = () => {
  return useMutation({
    mutationFn: (data: CreateRolePayload) => rolesRepository.create(data),
    showToast: true
  });
};

export const useDeleteRole = () => {
  return useMutation({
    mutationFn: (id: string) => rolesRepository.deleteRole(id),
    showToast: true
  });
};

export const useGetRolePermissions = (id: string, enabled: boolean = true) => {
  return useQuery({
    queryKey: rolesQueryKeyMap.permissions(id),
    queryFn: () => rolesRepository.getPermissions(id),
    enabled
  });
};

export const useUpsertRolePermissions = (id: string) => {
  return useMutation({
    mutationFn: (data: UpsertPermissionsPayload) =>
      rolesRepository.upsertPermissions(id, data),
    showToast: true
  });
};

export const useGetNotificationEmails = (): UseQueryResult<
  ResponseData<RoleNotificationEmailDto[]>
> => {
  return useQuery({
    queryKey: rolesQueryKeyMap.notificationEmails(),
    queryFn: () => rolesRepository.getAllNotificationEmails()
  });
};

export const useCreateNotificationEmail = () => {
  return useMutation({
    mutationFn: (data: CreateNotificationEmailPayload) =>
      rolesRepository.createNotificationEmail(data),
    showToast: false
  });
};

export const useUpdateNotificationEmail = () => {
  return useMutation({
    mutationFn: ({
      id,
      body
    }: {
      id: string;
      body: UpdateNotificationEmailPayload;
    }) => rolesRepository.updateNotificationEmail(id, body),
    showToast: false
  });
};

export const useDeleteNotificationEmail = () => {
  return useMutation({
    mutationFn: (id: string) => rolesRepository.deleteNotificationEmail(id),
    showToast: false
  });
};

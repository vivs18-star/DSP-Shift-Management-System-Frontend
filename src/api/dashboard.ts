import { dashboardQueryKeyMap } from '@api/common/dashboard.queryKey';
import { useMutation, useQuery } from '@api/index';
import { dashboardRepository } from '@api/repositories/dashboard';
import {
  AdminDashboardLayoutDTO,
  AdminDashboardManagedLayoutDTO,
  AdminDashboardManageRolesDTO,
  AdminDashboardManageScope,
  AdminDashboardManageUsersDTO,
  AdminDashboardWidgetCatalogDTO,
  DashboardStatsDTO,
  SaveAdminDashboardLayoutPayload,
  SaveAdminDashboardQuickActionPreferencesPayload,
  SaveManagedRoleDashboardLayoutPayload,
  SaveManagedUserDashboardLayoutPayload
} from '@api/types/dashboard.dto';
import { useQueryClient } from '@tanstack/react-query';

export const useGetDashboardStats = () => {
  return useQuery<DashboardStatsDTO>({
    queryKey: dashboardQueryKeyMap.stats(),
    queryFn: async () => {
      const response = await dashboardRepository.getStats();
      return response.data;
    },
    staleTime: 0,
    retry: false
  });
};

export const useGetDashboardLayout = (enabled = true) => {
  return useQuery<AdminDashboardLayoutDTO>({
    queryKey: dashboardQueryKeyMap.layout(),
    queryFn: async () => {
      const response = await dashboardRepository.getLayout();
      return response.data;
    },
    enabled,
    staleTime: 0,
    retry: false
  });
};

export const useGetDashboardWidgetCatalog = (enabled = true) => {
  return useQuery<AdminDashboardWidgetCatalogDTO>({
    queryKey: dashboardQueryKeyMap.widgetCatalog(),
    queryFn: async () => {
      const response = await dashboardRepository.getWidgetCatalog();
      return response.data;
    },
    enabled,
    staleTime: 0,
    retry: false
  });
};

export const useSaveDashboardUserLayout = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: SaveAdminDashboardLayoutPayload) => {
      const response = await dashboardRepository.saveUserLayout(payload);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: dashboardQueryKeyMap.layout()
      });
    }
  });
};

export const useSaveDashboardOrgDefaultLayout = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: SaveAdminDashboardLayoutPayload) => {
      const response = await dashboardRepository.saveOrgDefaultLayout(payload);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: dashboardQueryKeyMap.layout()
      });
    }
  });
};

export const useSaveDashboardQuickActionPreferences = () => {
  const queryClient = useQueryClient();

  return useMutation({
    showToast: false,
    mutationFn: async (
      payload: SaveAdminDashboardQuickActionPreferencesPayload
    ) => {
      const response =
        await dashboardRepository.saveQuickActionPreferences(payload);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: dashboardQueryKeyMap.layout()
      });
    }
  });
};

export const useResetDashboardUserLayout = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const response = await dashboardRepository.resetUserLayout();
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: dashboardQueryKeyMap.layout()
      });
    }
  });
};

const invalidateManageQueries = (
  queryClient: ReturnType<typeof useQueryClient>
) => {
  queryClient.invalidateQueries({ queryKey: ['dashboard-manage-roles'] });
  queryClient.invalidateQueries({ queryKey: ['dashboard-manage-users'] });
  queryClient.invalidateQueries({ queryKey: ['dashboard-manage-layout'] });
  queryClient.invalidateQueries({
    queryKey: dashboardQueryKeyMap.layout()
  });
};

export const useGetDashboardManageRoles = (enabled = true) => {
  return useQuery<AdminDashboardManageRolesDTO>({
    queryKey: dashboardQueryKeyMap.manageRoles(),
    queryFn: async () => {
      const response = await dashboardRepository.getManageRoles();
      return response.data;
    },
    enabled,
    staleTime: 0,
    retry: false
  });
};

export const useGetDashboardManageUsers = (enabled = true) => {
  return useQuery<AdminDashboardManageUsersDTO>({
    queryKey: dashboardQueryKeyMap.manageUsers(),
    queryFn: async () => {
      const response = await dashboardRepository.getManageUsers();
      return response.data;
    },
    enabled,
    staleTime: 0,
    retry: false
  });
};

export const useGetManagedDashboardLayout = (
  scope: AdminDashboardManageScope | null,
  scopeKey: string | null,
  enabled = true
) => {
  return useQuery<AdminDashboardManagedLayoutDTO>({
    queryKey: dashboardQueryKeyMap.manageLayout(scope ?? '', scopeKey ?? ''),
    queryFn: async () => {
      const response = await dashboardRepository.getManagedLayout(
        scope as AdminDashboardManageScope,
        scopeKey as string
      );
      return response.data;
    },
    enabled: Boolean(enabled && scope && scopeKey),
    staleTime: 0,
    retry: false
  });
};

export const useSaveManagedRoleDashboardLayout = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: SaveManagedRoleDashboardLayoutPayload) => {
      const response = await dashboardRepository.saveManagedRoleLayout(payload);
      return response.data;
    },
    onSuccess: () => {
      invalidateManageQueries(queryClient);
    }
  });
};

export const useSaveManagedUserDashboardLayout = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: SaveManagedUserDashboardLayoutPayload) => {
      const response = await dashboardRepository.saveManagedUserLayout(payload);
      return response.data;
    },
    onSuccess: () => {
      invalidateManageQueries(queryClient);
    }
  });
};

export const useResetManagedUserDashboardLayout = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (userId: string) => {
      const response = await dashboardRepository.resetManagedUserLayout(userId);
      return response.data;
    },
    onSuccess: () => {
      invalidateManageQueries(queryClient);
    }
  });
};

import { UseQueryResult, useQueryClient } from '@tanstack/react-query';

import {
  WORKFLOW_KEYS_LIST,
  workflowQueryKeyMap
} from './common/workflow.query.key';
import { workflowRepository } from './repositories/workflow';
import { PaginatedData, ResponseData } from './types';
import {
  WorkflowDTO,
  WorkflowLogDTO,
  WorkflowVariableDTO,
  CreateWorkflowPayload,
  UpdateWorkflowPayload,
  UpdateWorkflowStatusPayload
} from './types/workflow.dto';

import { useMutation, useQuery } from '.';

export const useGetWorkflowList = (
  params?: object
): UseQueryResult<PaginatedData<WorkflowDTO>> => {
  return useQuery({
    queryKey: workflowQueryKeyMap.workflowList(params ?? {}),
    queryFn: async () => {
      const response = await workflowRepository.getWorkflowList(params);
      return response;
    }
  });
};

export const useGetWorkflow = (
  id: string,
  enabled: boolean
): UseQueryResult<ResponseData<WorkflowDTO>> => {
  return useQuery({
    queryKey: workflowQueryKeyMap.workflowDetail(id),
    queryFn: async () => {
      const response = await workflowRepository.getWorkflowById(id);
      return response;
    },
    enabled
  });
};

export const useGetWorkflowLogs = (
  id: string,
  params: object,
  enabled: boolean
): UseQueryResult<PaginatedData<WorkflowLogDTO>> => {
  return useQuery({
    queryKey: workflowQueryKeyMap.workflowLogs(id, params),
    queryFn: async () => {
      const response = await workflowRepository.getWorkflowLogs(id, params);
      return response;
    },
    enabled
  });
};

export const useGetWorkflowVariables = (
  targetObject: string,
  enabled = true
): UseQueryResult<ResponseData<{ variables: WorkflowVariableDTO[] }>> => {
  return useQuery({
    queryKey: workflowQueryKeyMap.workflowVariables(targetObject),
    queryFn: async () => workflowRepository.getWorkflowVariables(targetObject),
    enabled: enabled && Boolean(targetObject)
  });
};

export const useCreateWorkflow = () => {
  return useMutation({
    mutationKey: ['createWorkflow'],
    showToast: false,
    mutationFn: (data: CreateWorkflowPayload) => {
      return workflowRepository.createWorkflow(data);
    }
  });
};

export const useUpdateWorkflow = () => {
  return useMutation({
    mutationKey: ['updateWorkflow'],
    showToast: false,
    mutationFn: ({ id, data }: { id: string; data: UpdateWorkflowPayload }) => {
      return workflowRepository.updateWorkflow(id, data);
    }
  });
};

export const useUpdateWorkflowStatus = () => {
  return useMutation({
    mutationKey: ['updateWorkflowStatus'],
    showToast: false,
    mutationFn: ({
      id,
      data
    }: {
      id: string;
      data: UpdateWorkflowStatusPayload;
    }) => {
      return workflowRepository.updateWorkflowStatus(id, data);
    }
  });
};

export const useDeleteWorkflow = () => {
  return useMutation({
    mutationKey: ['deleteWorkflow'],
    mutationFn: async (id: string) => {
      return workflowRepository.deleteWorkflow(id);
    }
  });
};

export const useTestWorkflow = (id: string) => {
  return useMutation({
    mutationKey: ['testWorkflow', id],
    mutationFn: (body: Record<string, unknown>) => {
      return workflowRepository.testWorkflow(id, body);
    }
  });
};

export const useRetryWorkflow = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['retryWorkflow'],
    mutationFn: ({
      workflowId,
      logId
    }: {
      workflowId: string;
      logId: string;
    }) => workflowRepository.retryWorkflow(workflowId, logId),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: [WORKFLOW_KEYS_LIST.WORKFLOW_LOGS, variables.workflowId]
      });
    }
  });
};

import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData, PaginatedData } from '@api/types';
import {
  WorkflowDTO,
  WorkflowLogDTO,
  WorkflowVariableDTO,
  CreateWorkflowPayload,
  UpdateWorkflowPayload,
  UpdateWorkflowStatusPayload
} from '@api/types/workflow.dto';

export class WorkflowRepository extends BaseApiClient {
  private readonly basePath = '/workflow';

  constructor() {
    super();
  }

  async createWorkflow(
    data: CreateWorkflowPayload
  ): Promise<ResponseData<{ id: string }>> {
    const response = await this.post<ResponseData<{ id: string }>>(
      this.basePath,
      data
    );
    return response.data;
  }

  async getWorkflowList(
    params?: object
  ): Promise<ResponseData<PaginatedData<WorkflowDTO>>> {
    const response = await this.get<ResponseData<PaginatedData<WorkflowDTO>>>(
      this.basePath,
      { params }
    );
    return response.data;
  }

  async getWorkflowById(id: string): Promise<ResponseData<WorkflowDTO>> {
    const response = await this.get<ResponseData<WorkflowDTO>>(
      `${this.basePath}/${id}`
    );
    return response.data;
  }

  async getWorkflowVariables(
    targetObject: string
  ): Promise<ResponseData<{ variables: WorkflowVariableDTO[] }>> {
    const response = await this.get<
      ResponseData<{ variables: WorkflowVariableDTO[] }>
    >(`${this.basePath}/variables`, {
      params: { targetObject }
    });
    return response.data;
  }

  async updateWorkflow(
    id: string,
    data: UpdateWorkflowPayload
  ): Promise<ResponseData<{ id: string }>> {
    const response = await this.put<ResponseData<{ id: string }>>(
      `${this.basePath}/${id}`,
      data
    );
    return response.data;
  }

  async updateWorkflowStatus(
    id: string,
    data: UpdateWorkflowStatusPayload
  ): Promise<ResponseData<{ id: string; status: string }>> {
    const response = await this.put<
      ResponseData<{ id: string; status: string }>
    >(`${this.basePath}/${id}/status`, data);
    return response.data;
  }

  async deleteWorkflow(id: string): Promise<ResponseData<{ id: string }>> {
    const response = await this.delete<ResponseData<{ id: string }>>(
      `${this.basePath}/${id}`
    );
    return response.data;
  }

  async getWorkflowLogs(
    id: string,
    params?: object
  ): Promise<ResponseData<PaginatedData<WorkflowLogDTO>>> {
    const response = await this.get<
      ResponseData<PaginatedData<WorkflowLogDTO>>
    >(`${this.basePath}/${id}/logs`, { params });
    return response.data;
  }

  async testWorkflow(
    id: string,
    body: Record<string, unknown>
  ): Promise<ResponseData<WorkflowLogDTO | null>> {
    const response = await this.post<ResponseData<WorkflowLogDTO | null>>(
      `${this.basePath}/${id}/test`,
      body
    );
    return response.data;
  }

  async retryWorkflow(
    workflowId: string,
    logId: string
  ): Promise<ResponseData<WorkflowLogDTO | null>> {
    const response = await this.post<ResponseData<WorkflowLogDTO | null>>(
      `${this.basePath}/${workflowId}/retry/${logId}`
    );
    return response.data;
  }
}

export const workflowRepository = new WorkflowRepository();

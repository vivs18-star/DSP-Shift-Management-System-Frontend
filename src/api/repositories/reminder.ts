import { BaseApiClient } from '@api/BaseApiClient';
import {
  AcknowledgeReminderPayload,
  ClientReminderAssignmentDTO,
  ClientReminderAssignmentInput,
  DueReminderDTO,
  DueRemindersParams,
  ReminderDTO,
  ReminderWriteDTO
} from '@api/types/reminder.dto';

type ApiEnvelope<T> = {
  data: T;
  message: string;
};

export class ReminderRepository extends BaseApiClient {
  private readonly basePath = '/reminders';

  constructor() {
    super();
  }

  async getAll() {
    const response = await this.get<ApiEnvelope<ReminderDTO[]>>(this.basePath);
    return response.data;
  }

  async create(data: ReminderWriteDTO) {
    const response = await this.post<ApiEnvelope<ReminderDTO>>(
      this.basePath,
      data
    );
    return response.data;
  }

  async update(id: string, data: Partial<ReminderWriteDTO>) {
    const response = await this.patch<ApiEnvelope<ReminderDTO>>(
      `${this.basePath}/${id}`,
      data
    );
    return response.data;
  }

  async remove(id: string) {
    const response = await this.delete<ApiEnvelope<{ id: string }>>(
      `${this.basePath}/${id}`
    );
    return response.data;
  }

  async getClientAssignments(clientId: string) {
    const response = await this.get<ApiEnvelope<ClientReminderAssignmentDTO[]>>(
      `/patient/${clientId}/reminders`
    );
    return response.data;
  }

  async updateClientAssignments(
    clientId: string,
    assignments: ClientReminderAssignmentInput[]
  ) {
    const response = await this.put<ApiEnvelope<ClientReminderAssignmentDTO[]>>(
      `/patient/${clientId}/reminders`,
      { assignments }
    );
    return response.data;
  }

  async getDue(params: DueRemindersParams) {
    const response = await this.get<ApiEnvelope<DueReminderDTO[]>>(
      `${this.basePath}/due`,
      { params }
    );
    return response.data;
  }

  async acknowledge(data: AcknowledgeReminderPayload) {
    const response = await this.post<ApiEnvelope<unknown>>(
      `${this.basePath}/acknowledge`,
      data
    );
    return response.data;
  }
}

export const reminderRepository = new ReminderRepository();

import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';
import {
  CalendarEventItemDTO,
  CreateEventPayload,
  EventDetailDTO,
  EventIcsTokenDTO,
  EventsCalendarParams,
  UpdateEventPayload
} from '@api/types/events.dto';

export class EventsRepository extends BaseApiClient {
  private readonly basePath = '/events';

  constructor() {
    super();
  }

  async getCalendar(
    params: EventsCalendarParams
  ): Promise<ResponseData<CalendarEventItemDTO[]>> {
    const response = await this.get<ResponseData<CalendarEventItemDTO[]>>(
      `${this.basePath}/calendar`,
      { params }
    );
    return response.data;
  }

  async getById(id: string): Promise<ResponseData<EventDetailDTO>> {
    const response = await this.get<ResponseData<EventDetailDTO>>(
      `${this.basePath}/${id}`
    );
    return response.data;
  }

  async create(
    data: CreateEventPayload
  ): Promise<ResponseData<{ id: string }>> {
    const response = await this.post<ResponseData<{ id: string }>>(
      this.basePath,
      data
    );
    return response.data;
  }

  async update(
    id: string,
    data: UpdateEventPayload
  ): Promise<ResponseData<{ id: string }>> {
    const response = await this.patch<ResponseData<{ id: string }>>(
      `${this.basePath}/${id}`,
      data
    );
    return response.data;
  }

  async remove(id: string): Promise<ResponseData<{ id: string }>> {
    const response = await this.delete<ResponseData<{ id: string }>>(
      `${this.basePath}/${id}`
    );
    return response.data;
  }

  async getIcsToken(): Promise<ResponseData<EventIcsTokenDTO>> {
    const response = await this.get<ResponseData<EventIcsTokenDTO>>(
      `${this.basePath}/ics-token`
    );
    return response.data;
  }

  async regenerateIcsToken(): Promise<ResponseData<EventIcsTokenDTO>> {
    const response = await this.post<ResponseData<EventIcsTokenDTO>>(
      `${this.basePath}/ics-token/regenerate`
    );
    return response.data;
  }

  async revokeIcsToken(): Promise<ResponseData<{ revoked: boolean }>> {
    const response = await this.delete<ResponseData<{ revoked: boolean }>>(
      `${this.basePath}/ics-token`
    );
    return response.data;
  }
}

export const eventsRepository = new EventsRepository();

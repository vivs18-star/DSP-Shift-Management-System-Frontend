export type NotificationTemplateChannel =
  | 'IN_APP'
  | 'TEXT'
  | 'EMAIL'
  | 'PHONE_CALL';

export type NotificationTemplateChannelContent = {
  body: string;
  subject?: string | null;
};

export type NotificationTemplateContentByChannel = Partial<
  Record<NotificationTemplateChannel, NotificationTemplateChannelContent>
>;

export interface NotificationTemplateDTO {
  id: string;
  orgId: string;
  name: string;
  channel?: NotificationTemplateChannel;
  channels: NotificationTemplateChannel[];
  subject?: string | null;
  body: string;
  contentByChannel: NotificationTemplateContentByChannel;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type CreateNotificationTemplatePayload = {
  name: string;
  channels: NotificationTemplateChannel[];
  contentByChannel: NotificationTemplateContentByChannel;
  isActive?: boolean;
  channel?: NotificationTemplateChannel;
  subject?: string | null;
  body?: string;
};

export type UpdateNotificationTemplatePayload =
  Partial<CreateNotificationTemplatePayload>;

export interface NotificationTemplateAvailabilityDTO {
  id: string;
  orgId: string;
  module: string;
  section: string;
  field: string;
  templateIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface UpsertNotificationTemplateAvailabilityPayload {
  module: string;
  section: string;
  field: string;
  templateIds: string[];
}

/** `GET /notification-templates/catalog` — module → field picker catalog. */
export interface NotificationCatalogFieldDTO {
  field: string;
  label: string;
  section: string;
}

export interface NotificationCatalogModuleDTO {
  module: string;
  label: string;
  fields: NotificationCatalogFieldDTO[];
}

/** `GET /notification-templates/builder-options?module=&field=` */
export interface NotificationBuilderTemplateOptionDTO {
  id: string;
  name: string;
  channels: NotificationTemplateChannel[];
}

export interface NotificationBuilderOptionsDTO {
  module: string;
  fields: {
    module: string;
    section: string;
    field: string;
    templates: NotificationBuilderTemplateOptionDTO[];
  }[];
  templates: NotificationBuilderTemplateOptionDTO[];
}

export interface NotificationBuilderOptionsParams {
  module: string;
  field?: string;
}

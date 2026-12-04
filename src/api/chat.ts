import { BaseApiClient } from '@api/BaseApiClient';
import { normalizeMyChatsPage } from '@api/utils/myChatsPage';
import { LIMIT_COUNT } from '@constant/index';

export interface CreateThreadDto {
  title?: string;
  /** Omit when `forceNew` creates an empty named subchat. */
  message?: string;
  participantIds?: string[];
  /** Always create a new 2-party thread instead of reusing an existing one. */
  forceNew?: boolean;
}

export type ChatThreadTagKind = 'User' | 'Dsp' | 'Client' | 'County';

export interface ChatThreadTagItem {
  kind: ChatThreadTagKind;
  id: string;
  label: string;
}

export interface DirectThreadSummary {
  id: string;
  title?: string | null;
  lastMessageAt?: string | null;
  lastMessagePreview?: string | null;
  tags?: ChatThreadTagItem[];
}

export interface ChatThreadTagOption {
  value: string;
  label: string;
}

/** When `restricted` is false the caller should use the full org lists. */
export interface ChatThreadTagOptions {
  restricted: boolean;
  users: ChatThreadTagOption[];
  dsps: ChatThreadTagOption[];
  clients: ChatThreadTagOption[];
  counties: ChatThreadTagOption[];
}

export interface ChatThreadTagsPayload {
  userIds: string[];
  dspUserIds: string[];
  clientIds: string[];
  counties: string[];
}

export interface SendMessageDto {
  threadId: string;
  message?: string;
}

export interface GetThreadMessagesParams {
  threadId: string;
  page?: number;
  limit?: number;
}

export interface ThreadMessage {
  id: string;
  text: string;
  senderId: string;
  timestamp: string;
  senderName?: string;
  senderRole?: string;
  wasTranslated?: boolean;
  originalBody?: string;
  /** @deprecated Prefer `attachment`; kept for older payloads */
  attachmentUrl?: string;
  attachment?: {
    id: string;
    url: string;
    filename: string;
    originalName: string;
    mimeType?: string;
    attachmentType?: string;
  };
}

/** Row shape from GET /chat/threads/:threadId/messages (`data.items`). */
export interface ChatMessageApiItem {
  id: string;
  threadId: string;
  senderId: string;
  body: string;
  createdAt: string;
  wasTranslated?: boolean;
  originalBody?: string;
  sender?: {
    id: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    role?: { id: string; name: string };
  } | null;
  attachments?: Array<{
    id: string;
    fileUrl: string;
    fileName: string;
    mimeType: string;
    attachmentType: string;
  }>;
}

export interface GetThreadMessagesResponse {
  messages: ThreadMessage[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

function mapApiMessageToThreadMessage(item: ChatMessageApiItem): ThreadMessage {
  const sender = item.sender;
  const senderName = sender
    ? `${sender.firstName ?? ''} ${sender.lastName ?? ''}`.trim() ||
      sender.email?.trim() ||
      undefined
    : undefined;
  const att = item.attachments?.[0];
  const base: ThreadMessage = {
    id: item.id,
    text: item.body,
    senderId: item.senderId,
    timestamp: item.createdAt,
    senderName,
    senderRole: sender?.role?.name,
    ...(item.wasTranslated && {
      wasTranslated: true,
      ...(item.originalBody && { originalBody: item.originalBody })
    })
  };
  if (!att) {
    return base;
  }
  return {
    ...base,
    attachmentUrl: att.fileUrl,
    attachment: {
      id: att.id,
      url: att.fileUrl,
      filename: att.fileName,
      originalName: att.fileName,
      mimeType: att.mimeType,
      attachmentType: att.attachmentType
    }
  };
}

/** Normalized row for UI — same mapping as GET thread messages. */
export function threadMessageFromApiItem(
  item: ChatMessageApiItem
): ThreadMessage {
  return mapApiMessageToThreadMessage(item);
}

/** Socket.IO event — must match `CHAT_MESSAGE_SOCKET_EVENT` on the API gateway. */
export const CHAT_MESSAGE_SOCKET_EVENT = 'chat:message' as const;

export interface SendMessageResponse {
  id: string;
  text: string;
  senderId: string;
  timestamp: string;
  senderName?: string;
  senderRole?: string;
  wasTranslated?: boolean;
  originalBody?: string;
  attachmentUrl?: string;
  attachmentId?: string;
  attachmentFilename?: string;
  attachmentOriginalName?: string;
}

type SendMessageEntity = {
  id: string;
  senderId: string;
  body: string;
  createdAt: string;
  wasTranslated?: boolean;
  originalBody?: string;
  attachmentUrl?: string;
  attachmentId?: string;
  attachmentFilename?: string;
  attachmentOriginalName?: string;
  attachments?: Array<{
    id: string;
    fileUrl: string;
    fileName: string;
    mimeType: string;
    attachmentType: string;
  }>;
};

function attachmentFieldsFromSendEntity(
  entity: SendMessageEntity
): Pick<
  SendMessageResponse,
  | 'attachmentUrl'
  | 'attachmentId'
  | 'attachmentFilename'
  | 'attachmentOriginalName'
> {
  const att = entity.attachments?.[0];
  if (att) {
    return {
      attachmentUrl: att.fileUrl,
      attachmentId: att.id,
      attachmentFilename: att.fileName,
      attachmentOriginalName: att.fileName
    };
  }
  if (entity.attachmentUrl) {
    return {
      attachmentUrl: entity.attachmentUrl,
      attachmentId: entity.attachmentId,
      attachmentFilename: entity.attachmentFilename,
      attachmentOriginalName: entity.attachmentOriginalName
    };
  }
  return {};
}

/** Participant row returned from GET /chat (my chats list). */
export interface ChatParticipantResponse {
  userId: string;
  joinedAt?: string;
  lastReadAt?: string | null;
  archivedAt?: string | null;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email?: string;
    role?: {
      id: string;
      name: string;
      slug: string;
    };
  } | null;
}

export interface ChatThreadResponse {
  id: string;
  /** Backend ThreadType enum string, e.g. `Direct`, `Room` */
  threadType?: string;
  title?: string | null;
  lastMessageAt?: string | null;
  lastMessagePreview?: string | null;
  lastMessageSenderId?: string | null;
  /** Inbound messages newer than the viewer's lastReadAt (from GET /chat). */
  unreadCount?: number;
  participants: ChatParticipantResponse[];
  /** ISO timestamps on thread — used when present */
  createdAt?: string;
  updatedAt?: string;
  /** Legacy / optional preview field */
  message?: string;
}

/** Paginated list from `GET /chat` (query: `page`, `limit`). */
export interface MyChatsListMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface MyChatsPageResponse {
  items: ChatThreadResponse[];
  meta: MyChatsListMeta;
}

/** Result returned from POST /chat/threads (matches `CreateThreadResult` on the API). */
export interface CreateThreadResult {
  threadId: string;
  /** Backend ThreadType enum string (`Direct` | `Room`). */
  threadType: string;
  participants: Array<{ userId: string; role: string }>;
}

export class ChatApi extends BaseApiClient {
  /** Backend wraps payload with `successResponse`: `{ data, message }`. */
  async createThread(data: CreateThreadDto): Promise<CreateThreadResult> {
    const response = await this.axiosInstance.post('/chat/threads', data);
    const envelope = response.data as {
      data?: CreateThreadResult;
      message?: string;
    };
    const payload = envelope?.data;
    if (!payload?.threadId) {
      throw new Error('Invalid create-thread response: missing threadId');
    }
    return payload;
  }

  /**
   * Paginated threads for the signed-in user.
   * Backend: `GET /chat?page=&limit=` → `{ data: { items, meta }, message }`.
   */
  async getMyChats(params?: {
    page?: number;
    limit?: number;
    search?: string;
    archived?: boolean;
  }): Promise<MyChatsPageResponse> {
    const pageSize = params?.limit ?? LIMIT_COUNT.CHAT_LIST_PAGE;
    const searchTrim = params?.search?.trim();
    const response = await this.axiosInstance.get('/chat', {
      params: {
        page: params?.page ?? 1,
        limit: pageSize,
        ...(searchTrim ? { search: searchTrim } : {}),
        ...(params?.archived ? { archived: 'true' } : {})
      }
    });

    const envelope = response.data as {
      data?: unknown;
      message?: string;
    } | null;

    // Guarded so a malformed payload cannot crash the inbox render (#1101).
    return normalizeMyChatsPage(envelope?.data, pageSize);
  }

  /** `GET /chat/threads/direct-with/:otherUserId` — 2-party direct thread id if any. */
  async getExistingDirectThreadWithUser(
    otherUserId: string
  ): Promise<{ threadId: string | null; threads: DirectThreadSummary[] }> {
    const response = await this.axiosInstance.get(
      `/chat/threads/direct-with/${encodeURIComponent(otherUserId)}`
    );
    const envelope = response.data as {
      data?: { threadId: string | null; threads?: DirectThreadSummary[] };
    };
    const data = envelope?.data;
    return {
      threadId: data?.threadId ?? null,
      threads: data?.threads ?? []
    };
  }

  /** Alias — lists all direct threads with a peer (same payload as direct-with lookup). */
  async getDirectThreadsWithUser(
    otherUserId: string
  ): Promise<{ threadId: string | null; threads: DirectThreadSummary[] }> {
    return this.getExistingDirectThreadWithUser(otherUserId);
  }

  /** Subchats for a direct peer thread or group room (same participant set). */
  async getSubchatThreads(
    threadId: string
  ): Promise<{ threads: DirectThreadSummary[] }> {
    const response = await this.axiosInstance.get(
      `/chat/threads/${encodeURIComponent(threadId)}/subchats`
    );
    const envelope = response.data as {
      data?: { threads?: DirectThreadSummary[] };
    };
    return { threads: envelope?.data?.threads ?? [] };
  }

  async markThreadRead(threadId: string): Promise<void> {
    await this.patch(`/chat/threads/${threadId}/read`);
  }

  async sendMessage(
    data: SendMessageDto,
    file?: File
  ): Promise<SendMessageResponse> {
    // If there's a file, use FormData to send both message data and file
    if (file) {
      const formData = new FormData();

      // Add message data fields directly
      formData.append('threadId', data.threadId);
      if (data.message) {
        formData.append('message', data.message);
      }

      // Add file
      formData.append('file', file);

      const response = await this.axiosInstance.post(
        '/chat/messages',
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data'
          }
        }
      );

      const raw = response.data as {
        data?: SendMessageEntity;
      };
      const entity = raw?.data;
      if (!entity?.id || !entity.senderId) {
        throw new Error('Invalid send message response');
      }
      return {
        id: entity.id,
        text: entity.body ?? '',
        senderId: entity.senderId,
        timestamp: entity.createdAt ?? new Date().toISOString(),
        ...(entity.wasTranslated && {
          wasTranslated: true,
          ...(entity.originalBody && { originalBody: entity.originalBody })
        }),
        ...attachmentFieldsFromSendEntity(entity)
      };
    } else {
      // Regular message without file
      const response = await this.axiosInstance.post('/chat/messages', data);
      const raw = response.data as {
        data?: SendMessageEntity;
      };
      const entity = raw?.data;
      if (!entity?.id || !entity.senderId) {
        throw new Error('Invalid send message response');
      }
      return {
        id: entity.id,
        text: entity.body ?? '',
        senderId: entity.senderId,
        timestamp: entity.createdAt ?? new Date().toISOString(),
        ...(entity.wasTranslated && {
          wasTranslated: true,
          ...(entity.originalBody && { originalBody: entity.originalBody })
        }),
        ...attachmentFieldsFromSendEntity(entity)
      };
    }
  }

  async getThreadMessages(
    params: GetThreadMessagesParams
  ): Promise<GetThreadMessagesResponse> {
    const { threadId, page = 1, limit = 5 } = params;
    const response = await this.axiosInstance.get(
      `/chat/threads/${threadId}/messages`,
      {
        params: { page, limit }
      }
    );

    const envelope = response.data as {
      data?: {
        items: ChatMessageApiItem[];
        meta?: {
          total: number;
          page: number;
          limit: number;
          totalPages: number;
        };
      };
    };

    const bundle = envelope?.data;
    const items = bundle?.items ?? [];
    const meta = bundle?.meta;

    const messages = items
      .map(mapApiMessageToThreadMessage)
      .sort(
        (a, b) =>
          new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
      );

    return {
      messages,
      total: meta?.total ?? messages.length,
      page: meta?.page ?? page,
      limit: meta?.limit ?? limit,
      totalPages:
        meta?.totalPages ??
        Math.max(1, Math.ceil((meta?.total ?? messages.length) / limit))
    };
  }

  async deleteMessage(messageId: string): Promise<void> {
    await this.axiosInstance.delete(`/chat/messages/${messageId}`);
  }

  async deleteThread(threadId: string): Promise<void> {
    await this.axiosInstance.delete(`/chat/threads/${threadId}`);
  }

  async deletePeerConversation(threadId: string): Promise<void> {
    await this.axiosInstance.delete(`/chat/threads/${threadId}/conversation`);
  }

  async archiveThread(threadId: string): Promise<void> {
    await this.patch(`/chat/threads/${threadId}/archive`);
  }

  async unarchiveThread(threadId: string): Promise<void> {
    await this.patch(`/chat/threads/${threadId}/unarchive`);
  }

  async addThreadParticipants(
    threadId: string,
    userIds: string[]
  ): Promise<void> {
    await this.axiosInstance.post(`/chat/threads/${threadId}/participants`, {
      userIds
    });
  }

  async removeThreadParticipant(
    threadId: string,
    userId: string
  ): Promise<void> {
    await this.axiosInstance.delete(
      `/chat/threads/${threadId}/participants/${userId}`
    );
  }

  async getThreadTags(
    threadId: string
  ): Promise<{ tags: ChatThreadTagItem[] }> {
    const response = await this.axiosInstance.get(
      `/chat/threads/${threadId}/tags`
    );
    const envelope = response.data as {
      data?: { tags?: ChatThreadTagItem[] };
    };
    return { tags: envelope?.data?.tags ?? [] };
  }

  async getThreadTagOptions(threadId: string): Promise<ChatThreadTagOptions> {
    const response = await this.axiosInstance.get(
      `/chat/threads/${threadId}/tag-options`
    );
    const envelope = response.data as { data?: Partial<ChatThreadTagOptions> };
    const data = envelope?.data;
    return {
      restricted: Boolean(data?.restricted),
      users: data?.users ?? [],
      dsps: data?.dsps ?? [],
      clients: data?.clients ?? [],
      counties: data?.counties ?? []
    };
  }

  async updateThreadTags(
    threadId: string,
    payload: ChatThreadTagsPayload
  ): Promise<{ tags: ChatThreadTagItem[] }> {
    const response = await this.patch(
      `/chat/threads/${threadId}/tags`,
      payload
    );
    const envelope = response.data as {
      data?: { tags?: ChatThreadTagItem[] };
    };
    return { tags: envelope?.data?.tags ?? [] };
  }

  async uploadAttachment(file: File): Promise<{
    id: string;
    filename: string;
    originalName: string;
    url: string;
  }> {
    const formData = new FormData();
    formData.append('file', file);

    const response = await this.axiosInstance.post(
      '/chat/upload-attachment',
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      }
    );

    const envelope = response.data as {
      success?: boolean;
      data?: {
        attachmentUrl: string;
        attachmentType: string;
      };
      message?: string;
    };

    if (!envelope?.success || !envelope?.data?.attachmentUrl) {
      throw new Error('Invalid upload response');
    }

    // Transform the backend response to match our expected structure
    return {
      id: envelope.data.attachmentUrl, // Using URL as ID
      filename: file.name,
      originalName: file.name,
      url: envelope.data.attachmentUrl
    };
  }
}

export const chatApi = new ChatApi();

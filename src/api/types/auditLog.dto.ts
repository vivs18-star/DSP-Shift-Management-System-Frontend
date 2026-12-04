export interface AuditLogDTO {
  id: string;
  orgId?: string;
  actorUserId?: string;
  actorUser?: {
    firstName: string;
    lastName: string;
    role?: {
      name: string;
      slug?: string;
    };
  };
  serviceName: string;
  operationType: string;
  requestUrl: string;
  requestMethod: string;
  requestHeaders: Record<string, unknown>;
  requestBody: string;
  responseStatusCode: number;
  responseHeaders: Record<string, unknown>;
  responseBody: string;
  success: boolean;
  errorMessage: string;
  errorCode?: string | null;
  durationMs: number;
  createdAt: string;
  updatedAt: string;
}

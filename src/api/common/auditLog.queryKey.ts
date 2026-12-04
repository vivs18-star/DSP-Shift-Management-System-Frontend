export const auditLogQueryKeyMap = {
  getAll: (params: object) => ['getAllAuditLog', params],
  getById: (id: string) => ['getAuditLogById', id]
};

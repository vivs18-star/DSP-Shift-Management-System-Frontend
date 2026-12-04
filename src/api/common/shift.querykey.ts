export const shiftQueryKey = {
  createShift: (params?: object) =>
    ['login', params].filter((d) => d !== undefined),
  createBulkShift: (params?: object) =>
    ['login', params].filter((d) => d !== undefined),
  clientQueue: (clientId: string) => ['client-queue', clientId],
  pendingHoursReport: (startDate: string, endDate: string) => [
    'pending-hours-report',
    startDate,
    endDate
  ]
};

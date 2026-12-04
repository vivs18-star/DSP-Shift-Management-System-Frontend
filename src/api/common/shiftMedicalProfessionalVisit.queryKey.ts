export const shiftMedicalProfessionalVisitQueryKeyMap = {
  listForShift: (shiftId: string) =>
    ['shift-medical-professional-visits', shiftId] as const
};

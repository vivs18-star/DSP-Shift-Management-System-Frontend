import type { FormSubmissionDTO } from '../api/types';

export const getCarePlanTemplateId = (
  submission: FormSubmissionDTO
): string | null => submission.templateId || submission.template?.id || null;

const sortCarePlansByNewest = (
  a: FormSubmissionDTO,
  b: FormSubmissionDTO
): number =>
  new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();

const compareCarePlanSubmissionsByVersion = (
  a: FormSubmissionDTO,
  b: FormSubmissionDTO
): number => {
  const versionA = a.templateVersion?.version ?? 0;
  const versionB = b.templateVersion?.version ?? 0;
  if (versionB !== versionA) return versionB - versionA;
  return sortCarePlansByNewest(a, b);
};

const groupSubmissionsByTemplate = (
  submissions: FormSubmissionDTO[]
): Map<string, FormSubmissionDTO[]> => {
  const byTemplate = new Map<string, FormSubmissionDTO[]>();
  for (const submission of submissions) {
    const templateId = getCarePlanTemplateId(submission);
    if (!templateId) continue;
    const list = byTemplate.get(templateId) ?? [];
    list.push(submission);
    byTemplate.set(templateId, list);
  }
  return byTemplate;
};

/**
 * Active care supports = most recent submission.
 * versionHistory = older submissions of the SAME template (version resubmits).
 * carePlanHistory = superseded care supportss (different templates), latest per template.
 */
export function splitActiveAndHistoryCarePlans(
  submissions: FormSubmissionDTO[]
): {
  activeCarePlan: FormSubmissionDTO | null;
  versionHistory: FormSubmissionDTO[];
  carePlanHistory: FormSubmissionDTO[];
} {
  const sorted = [...submissions].sort(sortCarePlansByNewest);
  const activeCarePlan = sorted[0] ?? null;

  if (!activeCarePlan) {
    return {
      activeCarePlan: null,
      versionHistory: [],
      carePlanHistory: []
    };
  }

  const activeTemplateId = getCarePlanTemplateId(activeCarePlan);

  const versionHistory = sorted.filter(
    (submission) =>
      getCarePlanTemplateId(submission) === activeTemplateId &&
      submission.id !== activeCarePlan.id
  );

  const supersededByTemplate = groupSubmissionsByTemplate(
    sorted.filter(
      (submission) => getCarePlanTemplateId(submission) !== activeTemplateId
    )
  );

  const carePlanHistory = [...supersededByTemplate.values()]
    .map((list) => [...list].sort(compareCarePlanSubmissionsByVersion)[0])
    .sort((a, b) =>
      (a.template?.name ?? '').localeCompare(b.template?.name ?? '')
    );

  return { activeCarePlan, versionHistory, carePlanHistory };
}

export const getActiveCarePlanForClient = (
  submissions: FormSubmissionDTO[]
): FormSubmissionDTO | null =>
  splitActiveAndHistoryCarePlans(submissions).activeCarePlan;

export const getActiveCarePlanAtTime = (
  submissions: FormSubmissionDTO[],
  asOf: string
): FormSubmissionDTO | null => {
  const anchorMs = new Date(asOf).getTime();
  if (Number.isNaN(anchorMs)) return getActiveCarePlanForClient(submissions);

  const eligible = submissions.filter(
    (submission) => new Date(submission.createdAt || 0).getTime() <= anchorMs
  );
  if (eligible.length === 0) return null;
  return [...eligible].sort(sortCarePlansByNewest)[0];
};

export const getSubmissionTemplateVersion = (submission: FormSubmissionDTO) =>
  submission.templateVersion?.version ?? 0;

export const getCurrentTemplateVersion = (submission: FormSubmissionDTO) =>
  submission.template?.currentVersion ?? 0;

export const isCarePlanSubmissionOutdated = (submission: FormSubmissionDTO) =>
  getSubmissionTemplateVersion(submission) <
  getCurrentTemplateVersion(submission);

/**
 * DSP shift: new shift → current active care supports.
 * After clock-in / ended shift → care supports that was active when the shift started.
 */
export function getCarePlanForShiftDisplay(
  submissions: FormSubmissionDTO[],
  shiftStartedAt?: string | null
): FormSubmissionDTO | null {
  if (!shiftStartedAt) {
    return getActiveCarePlanForClient(submissions);
  }
  return getActiveCarePlanAtTime(submissions, shiftStartedAt);
}

export type CarePlanSourceFile = {
  id: string;
  originalFilename: string;
  createdAt?: string | null;
  updatedAt?: string | null;
  uploadDate?: string | null;
};

export function getCarePlanArtifactTime(iso?: string | null): number {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  return Number.isFinite(t) ? t : 0;
}

export function pickNewestCarePlanDocument<T extends CarePlanSourceFile>(
  files: T[]
): T | null {
  if (files.length === 0) return null;
  return [...files].sort((a, b) => {
    const tb = Math.max(
      getCarePlanArtifactTime(b.updatedAt),
      getCarePlanArtifactTime(b.createdAt),
      getCarePlanArtifactTime(b.uploadDate)
    );
    const ta = Math.max(
      getCarePlanArtifactTime(a.updatedAt),
      getCarePlanArtifactTime(a.createdAt),
      getCarePlanArtifactTime(a.uploadDate)
    );
    return tb - ta;
  })[0];
}

/** One active care supports at a time: newest document vs newest form wins. */
export function resolveActiveCarePlanKind(params: {
  hasForm: boolean;
  hasDocument: boolean;
  formCreatedAt?: string | null;
  formSubmittedAt?: string | null;
  documentUpdatedAt?: string | null;
  documentCreatedAt?: string | null;
  documentUploadDate?: string | null;
}): 'document' | 'form' | 'none' {
  const { hasForm, hasDocument } = params;
  if (!hasForm && !hasDocument) return 'none';
  if (!hasForm) return 'document';
  if (!hasDocument) return 'form';
  const formTs = Math.max(
    getCarePlanArtifactTime(params.formCreatedAt),
    getCarePlanArtifactTime(params.formSubmittedAt)
  );
  const docTs = Math.max(
    getCarePlanArtifactTime(params.documentUpdatedAt),
    getCarePlanArtifactTime(params.documentCreatedAt),
    getCarePlanArtifactTime(params.documentUploadDate)
  );
  return docTs >= formTs ? 'document' : 'form';
}

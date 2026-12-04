export type CarePlanDocumentLinkType = 'RISK_PLAN' | 'CARE_PLAN';

export type CarePlanDocumentRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type CarePlanDocumentAnchor = {
  page: number;
  rect: CarePlanDocumentRect;
};

export type CarePlanDocumentLink = {
  type: CarePlanDocumentLinkType;
  fileId?: string;
  formSubmissionId?: string;
  formFieldId?: string;
  anchor?: CarePlanDocumentAnchor;
  adminNotes?: string;
  documentTitle?: string;
};

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number'
    ? Number.isFinite(value)
    : typeof value === 'string' &&
        value.trim() !== '' &&
        Number.isFinite(Number(value));
}

function toNumber(value: unknown): number {
  return typeof value === 'number' ? value : Number(value);
}

/** Drop incomplete/corrupt highlight links so client save is not blocked. */
export function sanitizeCarePlanDocumentLink(
  link: unknown
): CarePlanDocumentLink | undefined {
  if (!link || typeof link !== 'object') return undefined;
  const raw = link as Record<string, unknown>;
  const type = raw.type;
  if (type !== 'RISK_PLAN' && type !== 'CARE_PLAN') return undefined;

  let anchor: CarePlanDocumentAnchor | undefined;
  if (raw.anchor && typeof raw.anchor === 'object') {
    const a = raw.anchor as Record<string, unknown>;
    const rect =
      a.rect && typeof a.rect === 'object'
        ? (a.rect as Record<string, unknown>)
        : null;
    if (
      isFiniteNumber(a.page) &&
      toNumber(a.page) >= 1 &&
      rect &&
      isFiniteNumber(rect.x) &&
      isFiniteNumber(rect.y) &&
      isFiniteNumber(rect.width) &&
      isFiniteNumber(rect.height)
    ) {
      anchor = {
        page: toNumber(a.page),
        rect: {
          x: toNumber(rect.x),
          y: toNumber(rect.y),
          width: toNumber(rect.width),
          height: toNumber(rect.height)
        }
      };
    }
  }

  const adminNotes =
    typeof raw.adminNotes === 'string' ? raw.adminNotes : undefined;
  const documentTitle =
    typeof raw.documentTitle === 'string' ? raw.documentTitle : undefined;

  if (type === 'RISK_PLAN') {
    const fileId = typeof raw.fileId === 'string' ? raw.fileId : undefined;
    if (!fileId || !anchor) return undefined;
    return {
      type: 'RISK_PLAN',
      fileId,
      anchor,
      ...(adminNotes ? { adminNotes } : {}),
      ...(documentTitle ? { documentTitle } : {})
    };
  }

  const fileId = typeof raw.fileId === 'string' ? raw.fileId : undefined;
  if (fileId && anchor) {
    return {
      type: 'CARE_PLAN',
      fileId,
      anchor,
      ...(adminNotes ? { adminNotes } : {}),
      ...(documentTitle ? { documentTitle } : {})
    };
  }

  const formSubmissionId =
    typeof raw.formSubmissionId === 'string' ? raw.formSubmissionId : undefined;
  const formFieldId =
    typeof raw.formFieldId === 'string' ? raw.formFieldId : undefined;
  if (!formSubmissionId || !formFieldId) return undefined;
  return {
    type: 'CARE_PLAN',
    formSubmissionId,
    formFieldId,
    ...(adminNotes ? { adminNotes } : {}),
    ...(documentTitle ? { documentTitle } : {})
  };
}

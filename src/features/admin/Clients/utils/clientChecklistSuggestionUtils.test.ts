import { AxiosError } from 'axios';
import { describe, expect, it } from 'vitest';

import {
  buildChecklistEvidenceDocumentLink,
  createClientChecklistSuggestionDrafts,
  getChecklistGenerateErrorDetails,
  isReviewableChecklistSourcePdf,
  listChecklistSourceDocuments,
  mapSelectedClientChecklistSuggestions,
  resolveChecklistEvidenceLinkType
} from './clientChecklistSuggestionUtils';

import type { ClientChecklistSuggestionDTO } from '@api/types/clientChecklistSuggestion.dto';

const suggestion = (
  overrides: Partial<ClientChecklistSuggestionDTO> = {}
): ClientChecklistSuggestionDTO => ({
  label: 'Track hydration',
  category: 'SUPPORT_NEEDS_ADL_IADL',
  actionable: true,
  frequencyKind: 'EVERY_N_HOURS',
  intervalHours: 4,
  timesPerDay: null,
  commentRequired: true,
  timeRequired: false,
  confidence: 0.9,
  sourceFileId: 'file-1',
  sourceFilename: 'care-plan.pdf',
  sourceCategory: 'Care Plan',
  evidenceExcerpt: 'Offer water every four hours.',
  rationale: 'The document defines a recurring support need.',
  ...overrides
});

describe('listChecklistSourceDocuments', () => {
  it('keeps any current extractable client document, not only ISP, Risk Plan, or Care Plan', () => {
    const options = listChecklistSourceDocuments(
      [
        {
          id: 'isp-1',
          originalFilename: 'jamie-isp.pdf',
          mimeType: 'application/pdf',
          documentType: 'ISP',
          clientFileTypeId: 'type-isp',
          expiresAt: null,
          expirationDate: null
        },
        {
          id: 'other-1',
          originalFilename: 'notes.pdf',
          mimeType: 'application/pdf',
          documentType: 'Other',
          clientFileTypeId: 'type-other',
          expiresAt: null,
          expirationDate: null
        },
        {
          id: 'risk-1',
          originalFilename: 'risk.docx',
          mimeType:
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          documentType: 'Risk Plan',
          clientFileTypeId: 'type-risk',
          expiresAt: '2099-01-01',
          expirationDate: '2099-01-01'
        },
        {
          id: 'image-1',
          originalFilename: 'photo.png',
          mimeType: 'image/png',
          documentType: 'Photo',
          clientFileTypeId: 'type-photo',
          expiresAt: null,
          expirationDate: null
        },
        {
          id: 'expired-1',
          originalFilename: 'old-care.pdf',
          mimeType: 'application/pdf',
          documentType: 'Care Plan',
          clientFileTypeId: 'type-care',
          expiresAt: '2020-01-01',
          expirationDate: '2020-01-01'
        }
      ] as never,
      new Map([
        ['type-isp', 'ISP'],
        ['type-other', 'Other'],
        ['type-risk', 'Risk Plan'],
        ['type-photo', 'Photo'],
        ['type-care', 'Care Plan']
      ]),
      new Map([
        ['type-isp', 'ISP'],
        ['type-other', 'Other'],
        ['type-risk', 'Risk Plan'],
        ['type-photo', 'Photo'],
        ['type-care', 'Care Supports']
      ]),
      '2026-08-25'
    );

    expect(options).toEqual([
      { id: 'isp-1', label: 'jamie-isp.pdf (ISP)' },
      { id: 'other-1', label: 'notes.pdf (Other)' },
      { id: 'risk-1', label: 'risk.docx (Risk Plan)' }
    ]);
  });
});

describe('isReviewableChecklistSourcePdf', () => {
  const pdf = {
    id: 'doc-1',
    originalFilename: 'plan.pdf',
    mimeType: 'application/pdf',
    documentType: 'ISP',
    clientFileTypeId: 'type-isp'
  } as never;

  it('accepts PDFs from any client document category', () => {
    expect(isReviewableChecklistSourcePdf(pdf)).toBe(true);
  });

  it('rejects non-PDF sources such as DOCX', () => {
    expect(
      isReviewableChecklistSourcePdf({
        ...(pdf as object),
        originalFilename: 'plan.docx',
        mimeType:
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      } as never)
    ).toBe(false);
  });

  it('rejects a missing file', () => {
    expect(isReviewableChecklistSourcePdf(undefined)).toBe(false);
  });
});

describe('resolveChecklistEvidenceLinkType', () => {
  it('maps care plan documents to CARE_PLAN links', () => {
    expect(resolveChecklistEvidenceLinkType('Care Plan')).toBe('CARE_PLAN');
  });

  it('maps other categories to RISK_PLAN links', () => {
    expect(resolveChecklistEvidenceLinkType('ISP')).toBe('RISK_PLAN');
    expect(resolveChecklistEvidenceLinkType('Risk Plan')).toBe('RISK_PLAN');
  });
});

describe('buildChecklistEvidenceDocumentLink', () => {
  const anchor = {
    page: 3,
    rect: { x: 0.1, y: 0.2, width: 0.3, height: 0.04 }
  };

  it('builds a risk plan link and trims notes', () => {
    expect(
      buildChecklistEvidenceDocumentLink(
        'file-1',
        'risk.pdf',
        'Risk Plan',
        anchor,
        '  be careful  '
      )
    ).toEqual({
      type: 'RISK_PLAN',
      fileId: 'file-1',
      anchor,
      adminNotes: 'be careful',
      documentTitle: 'risk.pdf'
    });
  });

  it('builds a care plan link when the source category is care plan', () => {
    expect(
      buildChecklistEvidenceDocumentLink(
        'file-2',
        'care.pdf',
        'Care Plan',
        anchor
      )
    ).toEqual({
      type: 'CARE_PLAN',
      fileId: 'file-2',
      anchor,
      documentTitle: 'care.pdf'
    });
  });

  it('omits blank notes and falls back to the source category title', () => {
    expect(
      buildChecklistEvidenceDocumentLink('file-1', '', 'ISP', anchor, '   ')
    ).toEqual({
      type: 'RISK_PLAN',
      fileId: 'file-1',
      anchor,
      documentTitle: 'ISP'
    });
  });
});

describe('createClientChecklistSuggestionDrafts', () => {
  it('preselects only suggestions at or above 80 percent confidence', () => {
    const drafts = createClientChecklistSuggestionDrafts([
      suggestion({ confidence: 0.8 }),
      suggestion({ confidence: 0.79, sourceFileId: 'file-2' })
    ]);

    expect(drafts.map((draft) => draft.selected)).toEqual([true, false]);
  });

  it('starts every draft without a document link', () => {
    const drafts = createClientChecklistSuggestionDrafts([suggestion()]);

    expect(drafts[0].documentLink).toBeNull();
  });
});

describe('mapSelectedClientChecklistSuggestions', () => {
  it('deduplicates labels and maps selected edits to form rows', () => {
    const drafts = createClientChecklistSuggestionDrafts([
      suggestion({ label: ' Existing goal ' }),
      suggestion({
        label: 'New goal',
        category: 'DESIRED_OUTCOMES_GOALS',
        frequencyKind: 'DAILY',
        intervalHours: 6
      })
    ]);

    const result = mapSelectedClientChecklistSuggestions(
      drafts,
      [{ label: 'existing GOAL' }, { label: 'Other item' }],
      () => 'generated-id'
    );

    expect(result.duplicateCount).toBe(1);
    expect(result.rows).toEqual([
      expect.objectContaining({
        id: 'generated-id',
        label: 'New goal',
        category: 'DESIRED_OUTCOMES_GOALS',
        categoryColor: '#BFDBFE',
        frequencyKind: 'DAILY',
        intervalHours: undefined
      })
    ]);
  });

  it('carries a confirmed highlight link onto the generated row', () => {
    const [draft] = createClientChecklistSuggestionDrafts([suggestion()]);
    const documentLink = {
      type: 'RISK_PLAN' as const,
      fileId: 'file-1',
      anchor: { page: 2, rect: { x: 0.1, y: 0.2, width: 0.3, height: 0.05 } },
      documentTitle: 'risk.pdf'
    };

    const { rows } = mapSelectedClientChecklistSuggestions(
      [{ ...draft, documentLink }],
      [],
      () => 'id'
    );

    expect(rows[0].documentLink).toEqual(documentLink);
  });

  it('omits documentLink when the reviewer never confirmed a highlight', () => {
    const [draft] = createClientChecklistSuggestionDrafts([suggestion()]);

    const { rows } = mapSelectedClientChecklistSuggestions(
      [draft],
      [],
      () => 'id'
    );

    expect(rows[0]).not.toHaveProperty('documentLink');
  });

  it('does not map low-confidence suggestions until individually selected', () => {
    const [draft] = createClientChecklistSuggestionDrafts([
      suggestion({ confidence: 0.5 })
    ]);

    expect(
      mapSelectedClientChecklistSuggestions([draft], [], () => 'id').rows
    ).toEqual([]);
    expect(
      mapSelectedClientChecklistSuggestions(
        [{ ...draft, selected: true }],
        [],
        () => 'id'
      ).rows
    ).toHaveLength(1);
  });
});

describe('getChecklistGenerateErrorDetails', () => {
  it('reads the reviewable code and audit log id from a failed generate', () => {
    const error = new AxiosError('Request failed');
    error.response = {
      data: {
        message: 'AI service request timed out',
        code: 'CHECKLIST_GENERATE_TIMEOUT',
        auditLogId: 'audit-55'
      },
      status: 504,
      statusText: 'Gateway Timeout',
      headers: {},
      config: {} as never
    };

    expect(
      getChecklistGenerateErrorDetails(
        error,
        'Checklist suggestions could not be generated.'
      )
    ).toEqual({
      message: 'AI service request timed out',
      code: 'CHECKLIST_GENERATE_TIMEOUT',
      auditLogId: 'audit-55'
    });
  });

  it('falls back when the response has no message', () => {
    expect(
      getChecklistGenerateErrorDetails(
        new Error('network'),
        'Checklist suggestions could not be generated.'
      )
    ).toEqual({
      message: 'Checklist suggestions could not be generated.'
    });
  });
});

import { describe, expect, it } from 'vitest';

import {
  VERSION_NOTES_MAX_LENGTH,
  canCreateNewVersion,
  canDiscardVersion,
  getVersionStatusLabelKey,
  isRenderableField,
  isSupportedFormFieldType,
  normalizeVersionNotes,
  sortVersionsDesc
} from './versionUtils';

import type { FormTemplateVersionDTO } from '../api/types';

const version = (
  overrides: Partial<FormTemplateVersionDTO>
): FormTemplateVersionDTO =>
  ({
    id: `v-${overrides.version ?? 1}`,
    templateId: 't-1',
    version: 1,
    status: 'PUBLISHED',
    schema: { fields: [] },
    notes: null,
    ...overrides
  }) as FormTemplateVersionDTO;

describe('versionUtils', () => {
  it('matches the API notes limit', () => {
    expect(VERSION_NOTES_MAX_LENGTH).toBe(2000);
  });

  it('recognises supported field types', () => {
    expect(isSupportedFormFieldType('text')).toBe(true);
    expect(isSupportedFormFieldType('instructions')).toBe(true);
    expect(isSupportedFormFieldType('matrix')).toBe(false);
    expect(isSupportedFormFieldType(undefined)).toBe(false);
  });

  it('treats fields flagged unsupported by the snapshot as not renderable', () => {
    expect(isRenderableField({ type: 'text' })).toBe(true);
    expect(isRenderableField({ type: 'text', supported: true })).toBe(true);
    expect(isRenderableField({ type: 'text', supported: false })).toBe(false);
    expect(
      isRenderableField({ type: 'matrix' as unknown as 'text' })
    ).toBe(false);
  });

  it('only allows discarding drafts', () => {
    expect(canDiscardVersion('DRAFT')).toBe(true);
    expect(canDiscardVersion('PUBLISHED')).toBe(false);
    expect(canDiscardVersion('RETIRED')).toBe(false);
  });

  it('allows a new version only when published and no draft is open', () => {
    const published = [version({ version: 1 })];
    expect(canCreateNewVersion({ currentVersion: 1 }, published)).toBe(true);
    expect(canCreateNewVersion({ currentVersion: 0 }, [])).toBe(false);
    expect(canCreateNewVersion(null, published)).toBe(false);
    expect(
      canCreateNewVersion({ currentVersion: 1 }, [
        ...published,
        version({ version: 2, status: 'DRAFT' })
      ])
    ).toBe(false);
  });

  it('normalizes version notes', () => {
    expect(normalizeVersionNotes('  fixed typo  ')).toBe('fixed typo');
    expect(normalizeVersionNotes('   ')).toBeUndefined();
    expect(normalizeVersionNotes(null)).toBeUndefined();
  });

  it('sorts versions newest first without mutating', () => {
    const input = [
      version({ version: 1 }),
      version({ version: 3 }),
      version({ version: 2 })
    ];
    expect(sortVersionsDesc(input).map((v) => v.version)).toEqual([3, 2, 1]);
    expect(input.map((v) => v.version)).toEqual([1, 3, 2]);
  });

  it('maps backend statuses to label keys', () => {
    expect(getVersionStatusLabelKey('DRAFT')).toBe('statusDraft');
    expect(getVersionStatusLabelKey('PUBLISHED')).toBe('statusPublished');
    expect(getVersionStatusLabelKey('RETIRED')).toBe('statusRetired');
    expect(getVersionStatusLabelKey('OTHER')).toBeNull();
  });
});

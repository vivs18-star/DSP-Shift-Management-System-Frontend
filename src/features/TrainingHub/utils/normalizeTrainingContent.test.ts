import { describe, expect, it } from 'vitest';

import {
  toTrainingContentDetail,
  toTrainingContentList,
  toTrainingMedia,
  trainingUpdatedDay
} from './normalizeTrainingContent';

const row = (overrides: Record<string, unknown> = {}) => ({
  id: 'c1',
  contentType: 'VIDEO',
  category: 'SUPPORT',
  title: 'Intro',
  contentUpdatedAt: '2026-11-01T10:00:00.000Z',
  launchPath: null,
  ...overrides
});

describe('toTrainingContentList (Training Hub blank page, #1057)', () => {
  it('keeps a well-formed list as is', () => {
    const list = toTrainingContentList([row(), row({ id: 'c2' })]);
    expect(list.map((item) => item.id)).toEqual(['c1', 'c2']);
    expect(list[0].title).toBe('Intro');
  });

  it('reads the items of a list envelope', () => {
    expect(
      toTrainingContentList({ items: [row()], total: 1 }).map((i) => i.id)
    ).toEqual(['c1']);
  });

  it('returns an empty list for payloads that are not lists', () => {
    for (const value of [undefined, null, 'x', 42, {}, { items: null }]) {
      expect(toTrainingContentList(value)).toEqual([]);
    }
  });

  it('drops rows the page cannot render', () => {
    const list = toTrainingContentList([
      null,
      'row',
      row({ id: '' }),
      row({ id: undefined }),
      row({ contentType: 'PODCAST' }),
      row({ id: 'ok' })
    ]);
    expect(list.map((item) => item.id)).toEqual(['ok']);
  });

  it('fills the string fields the cards format', () => {
    const [item] = toTrainingContentList([
      row({ id: 7, title: null, contentUpdatedAt: null, launchPath: 3 })
    ]);
    expect(item.id).toBe('7');
    expect(item.title).toBe('');
    expect(item.contentUpdatedAt).toBe('');
    expect(item.launchPath).toBeNull();
  });
});

describe('toTrainingContentDetail (blank training video page, #1108)', () => {
  it('returns null for payloads that are not a content row', () => {
    for (const value of [undefined, null, 'x', 42, [], {}, { id: '' }]) {
      expect(toTrainingContentDetail(value)).toBeNull();
    }
  });

  it('keeps a well-formed row', () => {
    const item = toTrainingContentDetail(
      row({ shortDescription: 'About', ownerName: 'Ops' })
    );
    expect(item?.id).toBe('c1');
    expect(item?.title).toBe('Intro');
    expect(item?.contentUpdatedAt).toBe('2026-11-01T10:00:00.000Z');
    expect(item?.category).toBe('SUPPORT');
  });

  it('fills the fields the page formats when they have another type', () => {
    const item = toTrainingContentDetail(
      row({
        id: 9,
        title: null,
        contentUpdatedAt: 1731628800000,
        category: null,
        mediaUrl: { url: 'x' },
        externalUrl: 5,
        contentType: 'PODCAST'
      })
    );
    expect(item?.id).toBe('9');
    expect(item?.title).toBe('');
    expect(item?.contentUpdatedAt).toBe('');
    expect(item?.category).toBe('');
    expect(item?.mediaUrl).toBeNull();
    expect(item?.externalUrl).toBeNull();
    expect(item?.contentType).toBe('VIDEO');
  });
});

describe('toTrainingMedia', () => {
  it('keeps string URLs and drops other values', () => {
    expect(toTrainingMedia(null)).toBeNull();
    const media = toTrainingMedia({
      url: 'https://signed.example/a.mp4',
      captionsUrl: 3,
      mimeType: 'video/mp4'
    });
    expect(media?.url).toBe('https://signed.example/a.mp4');
    expect(media?.captionsUrl).toBeNull();
    expect(media?.mimeType).toBe('video/mp4');
  });
});

describe('trainingUpdatedDay', () => {
  it('returns the date part, or empty when missing', () => {
    expect(trainingUpdatedDay(row() as never)).toBe('2026-11-01');
    expect(
      trainingUpdatedDay({ contentUpdatedAt: undefined } as never)
    ).toBe('');
  });
});

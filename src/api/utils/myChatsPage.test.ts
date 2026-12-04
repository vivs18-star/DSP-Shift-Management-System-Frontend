import { describe, expect, it } from 'vitest';

import { normalizeMyChatsPage } from './myChatsPage';

describe('normalizeMyChatsPage (/dsp/chat blank page, #1101)', () => {
  it('keeps a well-formed inbox page as it is', () => {
    const page = normalizeMyChatsPage(
      {
        items: [
          {
            id: 't1',
            threadType: 'Direct',
            participants: [
              {
                userId: 'u1',
                user: { id: 'u1', firstName: 'Ann', lastName: 'Lee' }
              }
            ]
          }
        ],
        meta: { total: 1, page: 1, limit: 50, totalPages: 1 }
      },
      50
    );
    expect(page.items).toHaveLength(1);
    expect(page.items[0].id).toBe('t1');
    expect(page.items[0].participants[0].user?.firstName).toBe('Ann');
    expect(page.meta).toEqual({ total: 1, page: 1, limit: 50, totalPages: 1 });
  });

  it.each([
    ['undefined', undefined],
    ['null', null],
    ['a string', 'oops'],
    ['an array', []],
    ['items as an object', { items: { a: 1 } }],
    ['items as null', { items: null, meta: null }]
  ])('returns an empty page when the payload is %s', (_label, payload) => {
    const page = normalizeMyChatsPage(payload, 20);
    expect(page.items).toEqual([]);
    expect(page.meta).toEqual({ total: 0, page: 1, limit: 20, totalPages: 1 });
  });

  it('drops rows without an id and repairs missing participants', () => {
    const page = normalizeMyChatsPage(
      {
        items: [
          null,
          'row',
          { title: 'no id' },
          { id: 't2', participants: null },
          {
            id: 't3',
            participants: [
              null,
              { userId: 'u2', user: null },
              { user: { id: 'u3', firstName: null } },
              { nothing: true }
            ]
          }
        ]
      },
      50
    );
    expect(page.items.map((t) => t.id)).toEqual(['t2', 't3']);
    expect(page.items[0].participants).toEqual([]);
    const participants = page.items[1].participants;
    expect(participants.map((p) => p.userId)).toEqual(['u2', 'u3']);
    expect(participants[0].user).toBeNull();
    expect(participants[1].user).toMatchObject({
      id: 'u3',
      firstName: '',
      lastName: ''
    });
    expect(page.meta.total).toBe(2);
  });

  it('falls back on bad meta numbers', () => {
    const page = normalizeMyChatsPage(
      { items: [], meta: { total: 'x', page: -1, limit: null, totalPages: 0 } },
      25
    );
    expect(page.meta).toEqual({ total: 0, page: 1, limit: 25, totalPages: 1 });
  });
});

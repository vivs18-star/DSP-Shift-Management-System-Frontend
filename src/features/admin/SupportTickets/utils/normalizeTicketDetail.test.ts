import { describe, expect, it } from 'vitest';

import { normalizeMarkdownContent } from '@features/help-chat/utils/markdownContent';

import { formatSupportTicketEventMessage } from './events';
import { normalizeSupportTicketDetail } from './normalizeTicketDetail';

import type { TFunction } from 'i18next';

const t = ((key: string) => key) as unknown as TFunction<'supportTickets'>;

describe('normalizeSupportTicketDetail (ticket detail crash, #1071)', () => {
  it('returns null for payloads that are not a ticket', () => {
    expect(normalizeSupportTicketDetail(null)).toBeNull();
    expect(normalizeSupportTicketDetail('oops')).toBeNull();
    expect(normalizeSupportTicketDetail([])).toBeNull();
  });

  it('fills every list the page iterates when the API omits them', () => {
    const ticket = normalizeSupportTicketDetail({
      id: 't1',
      ticketNumber: 'RG-46',
      subject: 'Help',
      status: 'OPEN',
      priority: 'MEDIUM',
      source: 'HELP_CHAT_ESCALATION',
      createdAt: '2026-11-14T10:00:00.000Z'
    });

    expect(ticket).not.toBeNull();
    expect(ticket!.messages).toEqual([]);
    expect(ticket!.attachments).toEqual([]);
    expect(ticket!.events).toEqual([]);
    expect(ticket!.internalNotes).toBeUndefined();
    expect(ticket!.description).toBeNull();
    expect(ticket!.helpChatHandoffActive).toBe(false);
  });

  it('coerces null and malformed nested fields instead of passing them through', () => {
    const ticket = normalizeSupportTicketDetail({
      id: 't1',
      ticketNumber: 'RG-46',
      subject: null,
      status: 'OPEN',
      priority: 'LOW',
      source: 'MANUAL',
      requester: 'not-an-object',
      assignedTo: { id: 'u2', name: null },
      description: { text: 'structured' },
      messages: [
        null,
        {
          id: 'm1',
          body: null,
          author: null,
          attachments: null,
          createdAt: null
        }
      ],
      internalNotes: [{ id: 'n1', body: 42, attachments: 'x' }],
      attachments: { id: 'a1' },
      events: [
        { id: 'e1', eventType: 'CREATED', message: null, metadata: 'bad' },
        'junk'
      ]
    });

    expect(ticket).not.toBeNull();
    expect(ticket!.subject).toBe('');
    expect(ticket!.requester).toBeNull();
    expect(ticket!.assignedTo).toEqual({ id: 'u2', name: null, email: null });
    expect(ticket!.description).toBeNull();
    expect(ticket!.messages).toHaveLength(1);
    expect(ticket!.messages[0]).toMatchObject({
      id: 'm1',
      body: '',
      author: null,
      attachments: [],
      createdAt: ''
    });
    expect(ticket!.internalNotes).toEqual([
      expect.objectContaining({ id: 'n1', body: '42', attachments: [] })
    ]);
    expect(ticket!.attachments).toEqual([]);
    expect(ticket!.events).toHaveLength(1);
    expect(ticket!.events[0].metadata).toBeNull();
    expect(ticket!.events[0].message).toBe('');
  });

  it('keeps a well-formed ticket intact', () => {
    const raw = {
      id: 't1',
      ticketNumber: 'RG-46',
      subject: 'Cannot clock in',
      status: 'IN_PROGRESS',
      priority: 'HIGH',
      issueCategory: 'TECHNICAL',
      classification: 'BUG',
      routedTeam: 'TECHNICAL',
      source: 'HELP_CHAT_ESCALATION',
      sourceLabel: 'Help Chat',
      requester: { id: 'u1', name: 'Dana DSP', email: 'dana@example.com' },
      assignedTo: null,
      dsp: null,
      clientName: null,
      visitId: null,
      githubIssueNumber: 12,
      githubIssueUrl: 'https://github.com/x/y/issues/12',
      createdAt: '2026-11-14T10:00:00.000Z',
      updatedAt: '2026-11-14T10:05:00.000Z',
      resolvedAt: null,
      closedAt: null,
      description: 'SUBJECT: Cannot clock in',
      createdBy: null,
      patientId: null,
      helpChatSessionId: 's1',
      helpChatHandoffActive: true,
      escalationReason: 'User asked',
      conclusion: null,
      reopenedAt: null,
      messages: [
        {
          id: 'm1',
          body: 'Hello',
          isInternal: false,
          author: { id: 'u1', name: 'Dana DSP', email: null },
          attachments: [
            {
              id: 'a1',
              fileId: 'f1',
              originalFilename: 'shot.png',
              mimeType: 'image/png',
              byteSize: 2048,
              uploadedBy: null,
              createdAt: '2026-11-14T10:01:00.000Z'
            }
          ],
          createdAt: '2026-11-14T10:01:00.000Z'
        }
      ],
      attachments: [],
      events: [
        {
          id: 'e1',
          eventType: 'CREATED',
          message: 'Ticket RG-46 created.',
          actor: null,
          metadata: { ticketNumber: 'RG-46' },
          createdAt: '2026-11-14T10:00:00.000Z'
        }
      ]
    };

    const ticket = normalizeSupportTicketDetail(raw);
    expect(ticket).toMatchObject(raw);
  });

  it('lets the activity formatter run on events whose message was null', () => {
    const ticket = normalizeSupportTicketDetail({
      id: 't1',
      events: [{ id: 'e1', eventType: 'CREATED', message: null }]
    });

    expect(() =>
      formatSupportTicketEventMessage(ticket!.events[0], t)
    ).not.toThrow();
  });
});

describe('normalizeMarkdownContent (#1071)', () => {
  it('never throws on missing or non-string content', () => {
    expect(normalizeMarkdownContent(undefined)).toBe('');
    expect(normalizeMarkdownContent(null)).toBe('');
    expect(normalizeMarkdownContent(42)).toBe('42');
    expect(normalizeMarkdownContent('**hi**\\n')).toBe('**hi**');
  });
});

import { describe, expect, it } from 'vitest';

import {
  buildClientFormPrefill,
  clearPendingClientDocumentPrefill,
  getClientPrefillFieldStatus,
  getFlaggedClientPrefillFields,
  matchPrefillOption,
  peekPendingClientDocumentPrefill,
  setPendingClientDocumentPrefill,
  splitPrefillAddress,
  validateClientDocumentFile
} from './clientDocumentPrefill';

import type {
  ClientPrefillField,
  ClientPrefillFields
} from '@api/types/clientDocumentPrefill.dto';

const found = (
  value: string | number,
  confidence = 0.9
): ClientPrefillField => ({ value, found: true, confidence });
const missing: ClientPrefillField = { value: null, found: false, confidence: 0 };

const apiFields = (
  overrides: Partial<ClientPrefillFields> = {}
): ClientPrefillFields => ({
  firstName: missing,
  lastName: missing,
  phone: missing,
  address: missing,
  buildingNumber: missing,
  apartmentNumber: missing,
  county: missing,
  school: missing,
  primaryContactName: missing,
  primaryContactPhone: missing,
  monthlyHoursAllocation: missing,
  notes: missing,
  ...overrides
});

describe('buildClientFormPrefill', () => {
  it('maps found fields and splits the address into form parts', () => {
    const values = buildClientFormPrefill(
      apiFields({
        firstName: found('Jane'),
        lastName: found('Doe'),
        phone: found('+1 555-123-4567'),
        address: found('123 Main St, Springfield, IL 62704'),
        county: found('Sangamon'),
        primaryContactName: found('John Doe'),
        monthlyHoursAllocation: found(40),
        notes: found('Needs help with meals.')
      })
    );

    expect(values).toEqual({
      firstName: 'Jane',
      lastName: 'Doe',
      phone: '+1 555-123-4567',
      address: '123 Main St',
      city: 'Springfield',
      state: 'IL',
      pincode: '62704',
      county: 'Sangamon',
      primaryContactName: 'John Doe',
      monthlyHoursAllocation: 40,
      notes: 'Needs help with meals.'
    });
  });

  it('leaves not-found fields out so they stay empty and editable', () => {
    const values = buildClientFormPrefill(
      apiFields({ firstName: found('Jane') })
    );
    expect(values).toEqual({ firstName: 'Jane' });
  });

  it('handles a missing fields object', () => {
    expect(buildClientFormPrefill(undefined)).toEqual({});
  });
});

describe('splitPrefillAddress', () => {
  it('drops a trailing country and keeps ZIP+4 as a 5 digit ZIP', () => {
    expect(
      splitPrefillAddress('9 Oak Ave, Apt 2, Austin, TX 78701-1234, USA')
    ).toEqual({
      address: '9 Oak Ave, Apt 2',
      city: 'Austin',
      state: 'TX',
      pincode: '78701'
    });
  });

  it('keeps an unparseable address as the street line', () => {
    expect(splitPrefillAddress('Rural Route 5')).toEqual({
      address: 'Rural Route 5',
      city: '',
      state: '',
      pincode: ''
    });
  });
});

describe('found / confidence flags', () => {
  it('flags not-found and low-confidence fields', () => {
    const fields = apiFields({
      firstName: found('Jane', 0.95),
      lastName: found('Doe', 0.3)
    });
    const flagged = getFlaggedClientPrefillFields(fields);
    expect(flagged).not.toContain('firstName');
    expect(flagged).toContain('lastName');
    expect(flagged).toContain('phone');

    expect(getClientPrefillFieldStatus(fields.firstName)).toBeNull();
    expect(getClientPrefillFieldStatus(fields.lastName)).toBe('low');
    expect(getClientPrefillFieldStatus(fields.phone)).toBe('missing');
  });
});

describe('validateClientDocumentFile', () => {
  it('accepts the types the API reads', () => {
    for (const name of ['isp.pdf', 'isp.docx', 'isp.txt', 'a.png', 'a.JPG']) {
      expect(validateClientDocumentFile({ name, size: 1024 })).toBeNull();
    }
  });

  it('rejects unsupported, empty and oversized files', () => {
    expect(validateClientDocumentFile({ name: 'a.exe', size: 10 })).toBe(
      'unsupported'
    );
    expect(validateClientDocumentFile({ name: 'a.pdf', size: 0 })).toBe(
      'empty'
    );
    expect(
      validateClientDocumentFile({ name: 'a.pdf', size: 26 * 1024 * 1024 })
    ).toBe('tooLarge');
    expect(
      validateClientDocumentFile({ name: 'a.png', size: 11 * 1024 * 1024 })
    ).toBe('imageTooLarge');
  });
});

describe('matchPrefillOption', () => {
  it('matches select options case-insensitively', () => {
    const options = [{ value: 'Lincoln High' }, { value: 'Roosevelt' }];
    expect(matchPrefillOption('lincoln high', options)).toBe('Lincoln High');
    expect(matchPrefillOption('Unknown School', options)).toBeNull();
  });
});

describe('pending prefill hand-off', () => {
  it('stores and clears the extraction result in memory', () => {
    const prefill = {
      fileName: 'isp.pdf',
      result: { fields: apiFields(), missingFields: [] }
    };
    setPendingClientDocumentPrefill(prefill);
    expect(peekPendingClientDocumentPrefill()).toBe(prefill);
    clearPendingClientDocumentPrefill();
    expect(peekPendingClientDocumentPrefill()).toBeNull();
  });
});

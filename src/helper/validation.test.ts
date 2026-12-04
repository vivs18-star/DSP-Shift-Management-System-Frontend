import { describe, expect, it } from 'vitest';

import { emailRegex, validationRules } from './validation';

const schema = validationRules.email({
  fieldName: 'Email',
  isRequired: true,
  requiredMessage: 'Email is required'
});

describe('emailRegex', () => {
  it.each([
    'qa+xkzqwm@example.com',
    'user@example.com',
    'first.last@example.com',
    'first_last-name@mail.example.co.uk',
    'user123@sub.domain.health',
    "o'brien@example.com"
  ])('accepts %s', (email) => {
    expect(emailRegex.test(email)).toBe(true);
  });

  it.each([
    'plainaddress',
    '@example.com',
    'user@',
    'user@example',
    'user@example.c',
    'user name@example.com',
    'user@@example.com',
    'user@exa mple.com'
  ])('rejects %s', (email) => {
    expect(emailRegex.test(email)).toBe(false);
  });
});

describe('validationRules.email', () => {
  it('accepts a plus-addressed email', async () => {
    await expect(schema.validate('qa+xkzqwm@example.com')).resolves.toBe(
      'qa+xkzqwm@example.com'
    );
  });

  it('trims surrounding whitespace before validating', async () => {
    await expect(schema.validate('  qa+tag@example.com ')).resolves.toBe(
      'qa+tag@example.com'
    );
  });

  it('still rejects a malformed email', async () => {
    await expect(schema.validate('not-an-email')).rejects.toThrow(
      'Invalid Email address'
    );
  });

  it('requires a value', async () => {
    await expect(schema.validate('')).rejects.toThrow('Email is required');
  });
});

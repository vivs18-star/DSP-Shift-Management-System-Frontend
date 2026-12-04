import { describe, expect, it } from 'vitest';

import {
  developerLoginSchema,
  developerRegisterSchema
} from './developerPortalSchema';

const valid = {
  email: 'dev@example.com',
  orgId: '11111111-1111-4111-8111-111111111111',
  password: 'Str0ng-Password!',
  confirmPassword: 'Str0ng-Password!'
};

describe('developer portal schemas', () => {
  it('accepts a registration the API would accept', async () => {
    await expect(developerRegisterSchema.isValid(valid)).resolves.toBe(true);
  });

  it('rejects passwords shorter than 12 characters or missing a class', async () => {
    await expect(
      developerRegisterSchema.isValid({
        ...valid,
        password: 'Sh0rt!',
        confirmPassword: 'Sh0rt!'
      })
    ).resolves.toBe(false);
    await expect(
      developerRegisterSchema.isValid({
        ...valid,
        password: 'nouppercase1!xx',
        confirmPassword: 'nouppercase1!xx'
      })
    ).resolves.toBe(false);
  });

  it('requires a UUID organization id and matching confirmation', async () => {
    await expect(
      developerRegisterSchema.isValid({ ...valid, orgId: 'acme' })
    ).resolves.toBe(false);
    await expect(
      developerRegisterSchema.isValid({ ...valid, confirmPassword: 'other' })
    ).resolves.toBe(false);
  });

  it('requires email and password to sign in', async () => {
    await expect(
      developerLoginSchema.isValid({ email: 'dev@example.com', password: 'x' })
    ).resolves.toBe(true);
    await expect(
      developerLoginSchema.isValid({ email: 'nope', password: 'x' })
    ).resolves.toBe(false);
  });
});

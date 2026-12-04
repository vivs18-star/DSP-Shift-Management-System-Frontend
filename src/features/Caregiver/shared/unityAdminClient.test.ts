import { describe, expect, it } from 'vitest';

import {
  filterRegularClientOptions,
  findUnityAdminClientId,
  isUnityAdminClientLabel,
  isUnityAdminClientName
} from './unityAdminClient';

describe('unityAdminClient', () => {
  const options = [
    { value: '1', label: 'Patient 123 TB' },
    { value: '2', label: 'Unity Admin' },
    { value: '3', label: 'TEST TEST' }
  ];

  it('detects Unity Admin labels', () => {
    expect(isUnityAdminClientLabel('Unity Admin')).toBe(true);
    expect(isUnityAdminClientLabel('unity admin office')).toBe(true);
    expect(isUnityAdminClientLabel('Patient 123 TB')).toBe(false);
    expect(isUnityAdminClientName('Unity', 'Admin')).toBe(true);
    expect(isUnityAdminClientName('Patient', '123 TB')).toBe(false);
  });

  it('finds the Unity Admin client id from assigned options', () => {
    expect(findUnityAdminClientId(options)).toBe('2');
  });

  it('removes Unity Admin from the regular client picker list', () => {
    expect(filterRegularClientOptions(options).map((opt) => opt.label)).toEqual(
      ['Patient 123 TB', 'TEST TEST']
    );
  });
});

import { describe, expect, it } from 'vitest';

import {
  flattenUserStateCounties,
  parseUserStateCountiesFromUser
} from './userStateCounties';

describe('userStateCounties', () => {
  it('parses legacy single state and county', () => {
    expect(
      parseUserStateCountiesFromUser({ state: 'California', county: 'Alameda' })
    ).toEqual([{ state: 'California', counties: ['Alameda'] }]);
  });

  it('prefers structured stateCounties from API', () => {
    expect(
      parseUserStateCountiesFromUser({
        state: 'California',
        county: 'Alameda',
        stateCounties: [
          { state: 'Texas', counties: ['Harris'] },
          { state: 'California', counties: ['Los Angeles', 'Orange'] }
        ]
      })
    ).toEqual([
      { state: 'Texas', counties: ['Harris'] },
      { state: 'California', counties: ['Los Angeles', 'Orange'] }
    ]);
  });

  it('flattens entries for legacy API fields', () => {
    expect(
      flattenUserStateCounties([
        { state: 'California', counties: ['Alameda'] },
        { state: 'Texas', counties: ['Harris', 'Dallas'] }
      ])
    ).toEqual({
      state: 'California, Texas',
      county: 'Alameda, Harris, Dallas'
    });
  });
});

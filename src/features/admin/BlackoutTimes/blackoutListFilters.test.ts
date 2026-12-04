import { describe, expect, it } from 'vitest';

import {
  EMPTY_BLACKOUT_LIST_FILTERS,
  blackoutExceptionMatchesFilters,
  blackoutRuleMatchesFilters,
  collectBlackoutFilterChoices,
  extractCityFromAddress,
  type BlackoutListFilterState
} from './blackoutListFilters';

import type { BlackoutTimeDTO } from '@api/types/blackoutTime.dto';

const filters = (
  overrides: Partial<BlackoutListFilterState> = {}
): BlackoutListFilterState => ({
  ...EMPTY_BLACKOUT_LIST_FILTERS,
  ...overrides
});

const rule = (
  overrides: Partial<
    Pick<
      BlackoutTimeDTO,
      | 'applyToAllClients'
      | 'clientIds'
      | 'counties'
      | 'cities'
      | 'schools'
      | 'isActive'
    >
  > = {}
) => ({
  applyToAllClients: false,
  clientIds: [] as string[],
  counties: [] as string[],
  cities: [] as string[],
  schools: [] as string[],
  isActive: true,
  ...overrides
});

describe('blackout list filters', () => {
  it('extracts the city from a composed address', () => {
    expect(extractCityFromAddress('123 Main, Portland, OR 97201, USA')).toBe(
      'Portland'
    );
    expect(extractCityFromAddress('123 Main, Beaverton, OR 97005')).toBe(
      'Beaverton'
    );
    expect(extractCityFromAddress('Portland')).toBe('');
  });

  it('keeps a rule when an empty targeting list does not restrict that dimension', () => {
    const statewide = rule({
      applyToAllClients: true,
      counties: [],
      cities: [],
      schools: []
    });

    expect(
      blackoutRuleMatchesFilters(
        statewide,
        filters({ county: 'Multnomah', city: 'Portland', school: 'Lincoln' })
      )
    ).toBe(true);
  });

  it('matches a listed client and an all-clients rule, and skips other clients', () => {
    expect(
      blackoutRuleMatchesFilters(
        rule({ clientIds: ['jane'] }),
        filters({ clientId: 'jane' })
      )
    ).toBe(true);
    expect(
      blackoutRuleMatchesFilters(
        rule({ applyToAllClients: true }),
        filters({ clientId: 'jane' })
      )
    ).toBe(true);
    expect(
      blackoutRuleMatchesFilters(
        rule({ clientIds: ['sam'] }),
        filters({ clientId: 'jane' })
      )
    ).toBe(false);
    expect(
      blackoutRuleMatchesFilters(
        rule({ counties: ['Multnomah'] }),
        filters({ clientId: 'jane' })
      )
    ).toBe(false);
  });

  it('requires every selected dimension to match', () => {
    const scoped = rule({
      applyToAllClients: true,
      counties: ['Multnomah'],
      cities: ['Portland'],
      schools: ['Lincoln']
    });

    expect(
      blackoutRuleMatchesFilters(
        scoped,
        filters({ county: 'multnomah', city: 'portland', school: 'Lincoln' })
      )
    ).toBe(true);
    expect(
      blackoutRuleMatchesFilters(
        scoped,
        filters({ county: 'Multnomah', city: 'Beaverton' })
      )
    ).toBe(false);
  });

  it('filters rules by active status', () => {
    const inactive = rule({ isActive: false, applyToAllClients: true });

    expect(
      blackoutRuleMatchesFilters(inactive, filters({ activity: 'all' }))
    ).toBe(true);
    expect(
      blackoutRuleMatchesFilters(inactive, filters({ activity: 'active' }))
    ).toBe(false);
    expect(
      blackoutRuleMatchesFilters(inactive, filters({ activity: 'inactive' }))
    ).toBe(true);
  });

  it('filters pending exceptions by the client on the request', () => {
    const item = {
      clientId: 'jane',
      client: {
        id: 'jane',
        county: 'Multnomah',
        school: 'Lincoln',
        address: '123 Main, Portland, OR 97201, USA'
      }
    };

    expect(
      blackoutExceptionMatchesFilters(item, filters({ clientId: 'jane' }))
    ).toBe(true);
    expect(
      blackoutExceptionMatchesFilters(item, filters({ clientId: 'sam' }))
    ).toBe(false);
    expect(
      blackoutExceptionMatchesFilters(
        item,
        filters({ county: 'Multnomah', city: 'Portland', school: 'Lincoln' })
      )
    ).toBe(true);
    expect(
      blackoutExceptionMatchesFilters(item, filters({ school: 'Roosevelt' }))
    ).toBe(false);
    expect(
      blackoutExceptionMatchesFilters(item, filters({ activity: 'inactive' }))
    ).toBe(true);
  });

  it('collects unique county, city, and school choices', () => {
    expect(
      collectBlackoutFilterChoices({
        rules: [
          {
            counties: ['Multnomah', 'multnomah'],
            cities: ['Portland'],
            schools: ['Lincoln']
          }
        ],
        exceptions: [
          {
            client: {
              id: 'sam',
              county: 'Washington',
              school: 'Roosevelt',
              address: '9 Oak, Beaverton, OR 97005, USA'
            }
          }
        ],
        schools: ['Lincoln High']
      })
    ).toEqual({
      counties: ['Multnomah', 'Washington'],
      cities: ['Beaverton', 'Portland'],
      schools: ['Lincoln', 'Lincoln High', 'Roosevelt']
    });
  });
});

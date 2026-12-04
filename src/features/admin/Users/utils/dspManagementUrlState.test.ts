import { describe, expect, it } from 'vitest';

import { countDspsByCounty, dspMatchesCounty } from './dspCountyUtils';
import {
  applyDspManagementUrlState,
  hasDspManagementUrlState,
  parseDspManagementUrlState
} from './dspManagementUrlState';

describe('countDspsByCounty', () => {
  const labels = ['Benton County', 'Lane County', 'Multnomah County'];

  it('counts a multi-county DSP once in every assigned county', () => {
    const counts = countDspsByCounty(
      [
        {
          stateCounties: [
            { state: 'Oregon', counties: ['Lane County', 'Multnomah County'] }
          ]
        },
        { county: 'Lane County' },
        // Same county via legacy CSV and stateCounties: counted once.
        {
          county: 'Benton, Lane County',
          stateCounties: [{ state: 'Oregon', counties: ['Benton County'] }]
        }
      ],
      labels
    );
    expect(counts).toEqual({
      'Benton County': 1,
      'Lane County': 3,
      'Multnomah County': 1
    });
  });

  it('returns zero for counties without DSPs and ignores unknown names', () => {
    const counts = countDspsByCounty([{ county: 'King County' }], labels);
    expect(counts).toEqual({
      'Benton County': 0,
      'Lane County': 0,
      'Multnomah County': 0
    });
  });

  it('matches a DSP to any of its counties', () => {
    const dsp = {
      stateCounties: [{ state: 'Oregon', counties: ['Lane', 'Linn County'] }]
    };
    expect(dspMatchesCounty(dsp, 'Lane County')).toBe(true);
    expect(dspMatchesCounty(dsp, 'Linn County')).toBe(true);
    expect(dspMatchesCounty(dsp, 'Benton County')).toBe(false);
  });
});

describe('DSP management URL state', () => {
  it('round-trips view, county, filters and search', () => {
    const state = {
      managementView: 'county' as const,
      selectedCounty: 'Lane County',
      filters: {
        county: '',
        gender: 'FEMALE',
        ageRange: '25_34',
        availableWeekdays: ['MONDAY', 'FRIDAY']
      },
      search: 'ann'
    };
    const params = applyDspManagementUrlState(
      new URLSearchParams('tab=x'),
      state
    );
    expect(params.get('tab')).toBe('x');
    expect(hasDspManagementUrlState(params)).toBe(true);
    expect(parseDspManagementUrlState(params)).toEqual(state);
  });

  it('defaults to the All DSPs view with no filters', () => {
    const parsed = parseDspManagementUrlState(new URLSearchParams());
    expect(parsed).toEqual({
      managementView: 'all',
      selectedCounty: null,
      filters: { county: '', gender: '', ageRange: '', availableWeekdays: [] },
      search: ''
    });
    expect(hasDspManagementUrlState(new URLSearchParams('page=2'))).toBe(
      false
    );
  });

  it('keeps the All DSP county filter and drops invalid values', () => {
    const parsed = parseDspManagementUrlState(
      new URLSearchParams(
        'filterCounty=Benton%20County&gender=unknown&age=99&days=sunday,FUNDAY,monday&county=Lane%20County'
      )
    );
    expect(parsed.managementView).toBe('all');
    // Selected county only applies to the County View.
    expect(parsed.selectedCounty).toBeNull();
    expect(parsed.filters).toEqual({
      county: 'Benton County',
      gender: '',
      ageRange: '',
      availableWeekdays: ['MONDAY', 'SUNDAY']
    });
  });

  it('omits empty values from the URL', () => {
    const params = applyDspManagementUrlState(
      new URLSearchParams('view=county&q=old'),
      {
        managementView: 'all',
        selectedCounty: null,
        filters: {
          county: '',
          gender: '',
          ageRange: '',
          availableWeekdays: []
        },
        search: ''
      }
    );
    expect(params.toString()).toBe('');
  });
});

import { describe, expect, it } from 'vitest';

import {
  buildCareAvailabilityPayload,
  careProfileToUpdatePayload
} from './buildCareAvailabilityPayload';

const options = [
  { id: 'miles-depends', category: 'CARE_MILES', label: 'Depends' },
  { id: 'miles-1', category: 'CARE_MILES', label: '1-5' },
  { id: 'range-am', category: 'CARE_TIME_RANGE', label: '7am-9am' },
  { id: 'ois-basic', category: 'CARE_OIS_LEVEL', label: 'Basic' }
];

describe('buildCareAvailabilityPayload', () => {
  it('builds weekday rows, drops OIS levels when certification is No, and keeps a Depends explanation', () => {
    const payload = buildCareAvailabilityPayload({
      acceptingNewClients: true,
      emergencyShiftCoverage: false,
      ableToTransport: true,
      hasOwnVehicle: false,
      medicationManagement: false,
      medicalEquipment: false,
      pbspSupport: false,
      oisCertification: false,
      aboutMe: ' About ',
      options,
      selectedIds: {
        CARE_MILES: ['miles-depends'],
        CARE_OIS_LEVEL: ['ois-basic']
      },
      availability: { MONDAY: ['range-am'], TUESDAY: [] },
      explanations: { 'miles-depends': ' nearby ', 'miles-1': 'nope' }
    });

    expect(payload.aboutMe).toBe('About');
    expect(payload.selections).toEqual([
      {
        systemConfigId: 'miles-depends',
        explanation: 'nearby'
      },
      {
        systemConfigId: 'range-am',
        weekday: 'MONDAY'
      }
    ]);
  });

  it('omits an explanation when the label is not Depends or Other', () => {
    const payload = buildCareAvailabilityPayload({
      acceptingNewClients: false,
      emergencyShiftCoverage: false,
      ableToTransport: false,
      hasOwnVehicle: false,
      medicationManagement: false,
      medicalEquipment: false,
      pbspSupport: false,
      oisCertification: true,
      aboutMe: '',
      options,
      selectedIds: { CARE_MILES: ['miles-1'], CARE_OIS_LEVEL: ['ois-basic'] },
      availability: {},
      explanations: { 'miles-1': 'should drop' }
    });
    expect(payload.selections).toEqual([
      { systemConfigId: 'miles-1' },
      { systemConfigId: 'ois-basic' }
    ]);
  });

  const baseForm = {
    acceptingNewClients: false,
    emergencyShiftCoverage: false,
    ableToTransport: false,
    hasOwnVehicle: false,
    medicationManagement: false,
    medicalEquipment: false,
    pbspSupport: false,
    oisCertification: true,
    aboutMe: '',
    availability: {}
  };

  it('drops the explanation when the label is lowercase depends', () => {
    const payload = buildCareAvailabilityPayload({
      ...baseForm,
      options: [
        { id: 'miles-lower', category: 'CARE_MILES', label: 'depends' }
      ],
      selectedIds: { CARE_MILES: ['miles-lower'] },
      explanations: { 'miles-lower': 'nearby' }
    });
    expect(payload.selections).toEqual([{ systemConfigId: 'miles-lower' }]);
  });

  it('keeps the trimmed explanation when the label is Other', () => {
    const payload = buildCareAvailabilityPayload({
      ...baseForm,
      options: [
        { id: 'lang-other', category: 'CARE_LANGUAGE', label: 'Other' }
      ],
      selectedIds: { CARE_LANGUAGE: ['lang-other'] },
      explanations: { 'lang-other': '  Auslan  ' }
    });
    expect(payload.selections).toEqual([
      { systemConfigId: 'lang-other', explanation: 'Auslan' }
    ]);
  });
});

describe('careProfileToUpdatePayload', () => {
  it('keeps the loaded selections and overrides Accepting new Clients', () => {
    const payload = careProfileToUpdatePayload(
      {
        acceptingNewClients: false,
        emergencyShiftCoverage: true,
        ableToTransport: false,
        hasOwnVehicle: true,
        medicationManagement: false,
        medicalEquipment: false,
        pbspSupport: false,
        oisCertification: false,
        aboutMe: 'Notes',
        selections: [
          {
            systemConfigId: 'miles-1',
            category: 'CARE_MILES',
            label: '1-5',
            weekday: null,
            explanation: null,
            retired: false
          },
          {
            systemConfigId: 'range-am',
            category: 'CARE_TIME_RANGE',
            label: '7am-9am',
            weekday: 'MONDAY',
            explanation: null,
            retired: false
          }
        ]
      },
      true
    );

    expect(payload.acceptingNewClients).toBe(true);
    expect(payload.emergencyShiftCoverage).toBe(true);
    expect(payload.aboutMe).toBe('Notes');
    expect(payload.selections).toEqual([
      { systemConfigId: 'miles-1' },
      { systemConfigId: 'range-am', weekday: 'MONDAY' }
    ]);
  });
});

import { describe, expect, it } from 'vitest';

import { resolveShiftGpsCoords } from './resolveShiftGpsCoords';

describe('resolveShiftGpsCoords', () => {
  it('falls back to visit coordinates when shift logs exist without valid geo', () => {
    const result = resolveShiftGpsCoords({
      shiftLogHistory: [
        {
          status: 'START',
          latitude: 0,
          longitude: 0,
          accuracy: 0,
          timestamp: '2026-08-20T12:00:00.000Z'
        },
        {
          status: 'END',
          latitude: 0,
          longitude: 0,
          accuracy: 0,
          timestamp: '2026-08-20T13:00:00.000Z'
        },
        {
          status: 'SUBMITTED',
          latitude: 0,
          longitude: 0,
          accuracy: 0,
          timestamp: '2026-08-20T13:00:01.000Z'
        }
      ],
      latitude: '23.0225',
      longitude: '72.5714',
      gpsAccuracy: '1'
    });

    expect(result.startCoords).toEqual({
      lat: '23.0225',
      long: '72.5714',
      accuracy: '1'
    });
    expect(result.endCoords).toEqual({
      lat: '23.0225',
      long: '72.5714',
      accuracy: '1'
    });
  });

  it('prefers the latest END or SUBMITTED log with valid coordinates', () => {
    const result = resolveShiftGpsCoords({
      shiftLogHistory: [
        {
          status: 'START',
          latitude: 23.01,
          longitude: 72.01,
          accuracy: 2,
          timestamp: '2026-08-20T12:00:00.000Z'
        },
        {
          status: 'END',
          latitude: 0,
          longitude: 0,
          accuracy: 0,
          timestamp: '2026-08-20T13:00:00.000Z'
        },
        {
          status: 'SUBMITTED',
          latitude: 23.03,
          longitude: 72.03,
          accuracy: 3,
          timestamp: '2026-08-20T13:00:01.000Z'
        }
      ],
      latitude: '23.0225',
      longitude: '72.5714',
      gpsAccuracy: '1'
    });

    expect(result.startCoords).toEqual({
      lat: '23.01',
      long: '72.01',
      accuracy: '2'
    });
    expect(result.endCoords).toEqual({
      lat: '23.03',
      long: '72.03',
      accuracy: '3'
    });
  });

  it('uses visit coordinates when no logs are present', () => {
    const result = resolveShiftGpsCoords({
      latitude: '23.0225',
      longitude: '72.5714',
      gpsAccuracy: '1'
    });

    expect(result.startCoords).toEqual({
      lat: '23.0225',
      long: '72.5714',
      accuracy: '1'
    });
    expect(result.endCoords).toEqual(result.startCoords);
  });
});

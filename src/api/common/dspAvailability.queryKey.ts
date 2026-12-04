export const DSP_AVAILABILITY_KEYS = {
  all: () => ['dsp-availability'] as const,
  byDsp: (dspId: string) =>
    [...DSP_AVAILABILITY_KEYS.all(), 'by-dsp', dspId] as const,
  configuredDspIds: () =>
    [...DSP_AVAILABILITY_KEYS.all(), 'configured-dsp-ids'] as const
};

export const dspAvailabilityQueryKeyMap = DSP_AVAILABILITY_KEYS;

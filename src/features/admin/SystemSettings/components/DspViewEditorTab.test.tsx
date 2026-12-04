// @vitest-environment jsdom
import { DSP_VIEW_BLOCK_DEFAULT_ORDER } from '@constant/dspViewBlockOrder';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@/i18n';

import DspViewEditorTab from './DspViewEditorTab';

const mutate = vi.fn();

vi.mock('@api/organization', () => ({
  useGetOrganizationSettings: () => ({
    data: {
      geofenceTolerance: 100,
      dataRetention: 7,
      dspViewBlockOrder: null
    },
    isFetched: true
  }),
  useUpdateOrganizationSettings: () => ({
    mutate,
    isPending: false
  })
}));

vi.mock('@hooks/usePermission', () => ({
  default: () => ({
    canView: true,
    canEdit: true,
    canCreate: true,
    canDelete: true
  })
}));

afterEach(() => {
  cleanup();
});

beforeEach(() => {
  mutate.mockReset();
});

describe('DspViewEditorTab', () => {
  it('moves the first block down and saves the new order', async () => {
    const user = userEvent.setup();
    render(<DspViewEditorTab />);

    const moveDownButtons = screen.getAllByRole('button', {
      name: /move down/i
    });
    await user.click(moveDownButtons[0]);

    await user.click(screen.getByRole('button', { name: /^save$/i }));

    const expected = [...DSP_VIEW_BLOCK_DEFAULT_ORDER];
    const [first, second] = expected;
    expected[0] = second;
    expected[1] = first;

    expect(mutate).toHaveBeenCalledWith(
      { dspViewBlockOrder: expected },
      expect.any(Object)
    );
  });
});

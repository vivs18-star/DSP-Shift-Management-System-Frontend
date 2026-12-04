// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/i18n';

import LowMileageAcknowledgmentModal from './LowMileageAcknowledgmentModal';

afterEach(cleanup);

describe('LowMileageAcknowledgmentModal', () => {
  it('shows remaining miles and calls onAccept', async () => {
    const user = userEvent.setup();
    const onAccept = vi.fn();

    render(
      <LowMileageAcknowledgmentModal
        isOpen
        remainingMiles={4.5}
        onAccept={onAccept}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByText(/4\.5 miles remaining/i)).toBeTruthy();
    await user.click(
      screen.getByRole('button', { name: /accept and continue/i })
    );
    expect(onAccept).toHaveBeenCalledTimes(1);
  });
});

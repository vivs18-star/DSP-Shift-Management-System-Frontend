// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import UiScaleSetupModal from './UiScaleSetupModal';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key
  })
}));

afterEach(cleanup);

describe('UiScaleSetupModal', () => {
  it('requires a scale selection before continuing', async () => {
    const onConfirm = vi.fn();
    const user = userEvent.setup();

    render(<UiScaleSetupModal isOpen onConfirm={onConfirm} />);

    const continueButton = screen.getByRole('button', {
      name: 'display.continue'
    }) as HTMLButtonElement;
    expect(continueButton.disabled).toBe(true);

    await user.click(screen.getByRole('radio', { name: /125%/ }));
    expect(continueButton.disabled).toBe(false);

    await user.click(continueButton);
    expect(onConfirm).toHaveBeenCalledWith(125);
  });

  it('cannot be dismissed and keeps the choice after a failed save', async () => {
    const onConfirm = vi.fn().mockRejectedValue(new Error('offline'));
    const user = userEvent.setup();

    render(<UiScaleSetupModal isOpen onConfirm={onConfirm} />);

    expect(screen.queryByRole('button', { name: /close modal/i })).toBeNull();

    await user.click(screen.getByRole('radio', { name: /150%/ }));
    await user.click(screen.getByRole('button', { name: 'display.continue' }));

    expect(
      (await screen.findByRole('radio', { name: /150%/ })).getAttribute(
        'aria-checked'
      )
    ).toBe('true');
    expect(
      (
        screen.getByRole('button', {
          name: 'display.continue'
        }) as HTMLButtonElement
      ).disabled
    ).toBe(false);
  });
});

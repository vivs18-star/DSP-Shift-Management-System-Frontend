// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@sentry/react', () => ({ captureException: vi.fn() }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: { defaultValue?: string }) =>
      opts?.defaultValue ?? key
  })
}));

import DspMessagesErrorBoundary, {
  DSP_MESSAGES_ERROR_TEST_ID
} from './DspMessagesErrorBoundary';

afterEach(cleanup);

let shouldThrow = true;
const Flaky = () => {
  if (shouldThrow) throw new Error('chat exploded');
  return <p>Conversations</p>;
};

describe('DspMessagesErrorBoundary (#1101)', () => {
  it('shows an error card with retry instead of a blank chat page', () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    try {
      shouldThrow = true;
      render(
        <DspMessagesErrorBoundary>
          <Flaky />
        </DspMessagesErrorBoundary>
      );

      expect(screen.getByTestId(DSP_MESSAGES_ERROR_TEST_ID)).toBeTruthy();
      expect(screen.getByText('Chat could not load')).toBeTruthy();
      expect(screen.queryByText('Conversations')).toBeNull();

      shouldThrow = false;
      fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

      expect(screen.getByText('Conversations')).toBeTruthy();
      expect(screen.queryByTestId(DSP_MESSAGES_ERROR_TEST_ID)).toBeNull();
    } finally {
      consoleError.mockRestore();
    }
  });
});

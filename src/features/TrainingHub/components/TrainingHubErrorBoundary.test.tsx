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

import TrainingHubErrorBoundary from './TrainingHubErrorBoundary';

afterEach(cleanup);

let shouldThrow = true;
const Flaky = () => {
  if (shouldThrow) throw new Error('boom');
  return <p>Training Hub content</p>;
};

describe('TrainingHubErrorBoundary (#1057)', () => {
  it('shows an error state with retry instead of a blank page', () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    shouldThrow = true;
    render(
      <TrainingHubErrorBoundary>
        <Flaky />
      </TrainingHubErrorBoundary>
    );

    expect(screen.getByTestId('training-hub-error')).toBeTruthy();
    expect(screen.queryByText('Training Hub content')).toBeNull();

    shouldThrow = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(screen.getByText('Training Hub content')).toBeTruthy();
    expect(screen.queryByTestId('training-hub-error')).toBeNull();
    consoleError.mockRestore();
  });
});

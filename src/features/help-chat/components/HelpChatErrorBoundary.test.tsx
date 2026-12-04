// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const { captureException } = vi.hoisted(() => ({
  captureException: vi.fn()
}));

vi.mock('@sentry/react', () => ({ captureException }));

import { toMessageText } from '../utils/markdownContent';

import HelpChatErrorBoundary from './HelpChatErrorBoundary';

afterEach(cleanup);

const Broken = () => {
  throw new Error('drawer exploded');
};

describe('HelpChatErrorBoundary (#1071)', () => {
  it('hides a crashing Help Chat widget instead of taking the page down', () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    render(
      <div>
        <p>Ticket RG-46</p>
        <HelpChatErrorBoundary>
          <Broken />
        </HelpChatErrorBoundary>
      </div>
    );

    expect(screen.getByText('Ticket RG-46')).toBeTruthy();
    expect(captureException).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({
        tags: expect.objectContaining({ area: 'help-chat-widget' })
      })
    );
    consoleError.mockRestore();
  });
});

describe('toMessageText (#1071)', () => {
  it('turns API values into renderable text', () => {
    expect(toMessageText('hi')).toBe('hi');
    expect(toMessageText(3)).toBe('3');
    expect(toMessageText(null)).toBe('');
    expect(toMessageText({ text: 'x' })).toBe('');
  });
});

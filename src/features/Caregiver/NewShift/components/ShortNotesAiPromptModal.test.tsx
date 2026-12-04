// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/i18n';

import ShortNotesAiPromptModal from './ShortNotesAiPromptModal';

afterEach(cleanup);

describe('ShortNotesAiPromptModal', () => {
  it('asks to auto-AI generate notes and offers Yes and Close', async () => {
    const user = userEvent.setup();
    const onYes = vi.fn();
    const onClose = vi.fn();

    render(<ShortNotesAiPromptModal isOpen onYes={onYes} onClose={onClose} />);

    expect(
      screen.getByRole('heading', {
        name: /would you like to auto-ai generate notes/i
      })
    ).toBeTruthy();
    expect(screen.getByText(/at least 60 characters/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /^yes$/i }));
    expect(onYes).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /^close$/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('disables Close while notes are generating', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <ShortNotesAiPromptModal
        isOpen
        isGenerating
        onYes={vi.fn()}
        onClose={onClose}
      />
    );

    expect(
      screen.getByRole('button', { name: /generating notes/i })
    ).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /^close$/i }));
    expect(onClose).not.toHaveBeenCalled();
  });
});

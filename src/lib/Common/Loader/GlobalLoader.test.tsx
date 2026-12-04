// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import GlobalLoader from './GlobalLoader';

afterEach(cleanup);

describe('GlobalLoader', () => {
  it('renders nothing when closed', () => {
    const { container } = render(<GlobalLoader isOpen={false} />);
    expect(container.firstChild).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('portals a fullscreen status overlay with the message', () => {
    render(<GlobalLoader isOpen message="Submitting shift..." />);

    const status = screen.getByRole('status', { name: /submitting shift/i });
    expect(status.className).toContain('fixed');
    expect(status.className).toContain('inset-0');
    expect(screen.getByText('Submitting shift...')).toBeTruthy();
    expect(document.body.contains(status)).toBe(true);
  });
});

// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@constant/routesPath', () => ({
  ROUTES: { CLIENT_DETAIL: { path: '/dsp/my-clients/:id' } }
}));

vi.mock('@features/Caregiver/shared/DspShiftModalProvider', () => ({
  useDspShiftModal: () => ({ openCreateShift: vi.fn() })
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  Trans: () => null
}));

vi.mock('@lib/Common/Icon', () => ({
  default: ({ name }: { name: string }) => <span data-testid={`icon-${name}`} />
}));

vi.mock('@lib/Common/Modal', () => ({
  default: () => null
}));

import ClientCard from './ClientCard';

const CLIENT = {
  id: 'c1',
  firstName: 'Unity',
  lastName: 'Administrator Longname',
  address: '1 Main St'
} as unknown as Parameters<typeof ClientCard>[0]['client'];

afterEach(cleanup);

describe('DSP ClientCard header (#1089)', () => {
  it('lets the name shrink and ellipsize next to the Add New Shift button', () => {
    render(
      <MemoryRouter>
        <ClientCard client={CLIENT} />
      </MemoryRouter>
    );

    const header = screen.getByTestId('client-card-header');
    const headerClasses = header.className.split(/\s+/);
    expect(headerClasses).toContain('flex');
    expect(headerClasses).toContain('flex-wrap');

    const name = screen.getByTestId('client-card-name');
    const nameClasses = name.className.split(/\s+/);
    expect(nameClasses).toContain('min-w-0');
    expect(nameClasses).toContain('truncate');
    expect(nameClasses).toContain('grow');
    expect(name.textContent).toBe('Unity Administrator Longname');
    expect(name.getAttribute('title')).toBe('Unity Administrator Longname');

    const button = screen.getByRole('button', { name: 'clients.addNewShift' });
    expect(header.contains(button)).toBe(true);
    // The button's wrapper keeps its natural width instead of squeezing.
    expect(button.parentElement?.className.split(/\s+/)).toContain('shrink-0');
    expect(button.className.split(/\s+/)).toContain('whitespace-nowrap');
  });
});

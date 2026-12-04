// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mutateAsync = vi.fn();

vi.mock('@/db/secureDataBase', () => ({
  secureDB: {
    get: vi.fn(),
    put: vi.fn(),
    getAll: vi.fn()
  }
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key
  })
}));

vi.mock('@api/dspMatch', () => ({
  useSearchDspMatch: () => ({
    mutateAsync,
    isPending: false
  })
}));

vi.mock('@api/patient', () => ({
  useGetPatientList: () => ({ data: [] }),
  useGetClientById: () => ({ data: null })
}));

vi.mock('@api/repositories/addressAutocomplete', () => ({
  addressAutocompleteRepository: {
    details: vi.fn()
  }
}));

vi.mock('@features/dsp-application/ApplicationReviewModal', () => ({
  default: () => null
}));

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return {
    ...actual,
    useNavigate: () => vi.fn()
  };
});

vi.mock('@constant/routesPath', () => ({
  ROUTES: {
    ADMIN_DSP_DETAIL: {
      path: '/admin/dsp-management/:dspId',
      navigatePath: (id: string) => `/admin/dsp-management/${id}`
    }
  }
}));

vi.mock('@lib/Common/AddressAutocomplete', () => ({
  default: ({
    value,
    onChange,
    label,
    error
  }: {
    value: string;
    onChange: (v: string) => void;
    label?: string;
    error?: string;
  }) => (
    <label>
      {label}
      <input
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {error ? <span>{error}</span> : null}
    </label>
  )
}));

vi.mock('@lib/Common/Select', () => ({
  default: ({ label }: { label?: string }) => <div>{label}</div>
}));

vi.mock('@lib/Common/Button', () => ({
  default: ({
    title,
    onClick,
    isDisabled
  }: {
    title?: string;
    onClick?: () => void;
    isDisabled?: boolean;
  }) => (
    <button type="button" onClick={onClick} disabled={isDisabled}>
      {title}
    </button>
  )
}));

vi.mock('@lib/Common/Input', () => ({
  default: ({
    label,
    value,
    onChange,
    error
  }: {
    label?: string;
    value?: string;
    onChange?: (event: { target: { value: string } }) => void;
    error?: string;
  }) => (
    <label>
      {label}
      <input
        aria-label={label}
        value={value}
        onChange={(event) => onChange?.(event)}
      />
      {error ? <span>{error}</span> : null}
    </label>
  )
}));

vi.mock('@lib/Common/Loader/Spinner', () => ({
  default: () => <div>loading</div>
}));

import { filterDspMatchResults } from './dspMatchFilters';
import DspMatch from './index';

import type { DspMatchResultItem } from '@api/repositories/dspMatch';

describe('DspMatch page', () => {
  beforeEach(() => {
    mutateAsync.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it('toggles Emergency Match styling and mode from the button', () => {
    render(<DspMatch />);
    expect(screen.getByText('title')).toBeTruthy();
    const button = screen.getByRole('button', { name: 'emergencyMatch' });
    expect(button.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(button);
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(button.className).toContain('bg-red-600');
    expect(button.className).toContain('text-black');
    expect(screen.getByText('emergencyTitle')).toBeTruthy();
    expect(
      screen
        .getByRole('switch', { name: 'emergencyMatch' })
        .getAttribute('aria-checked')
    ).toBe('true');
  });

  it('toggles Emergency Match from the switch', () => {
    render(<DspMatch />);
    const switchControl = screen.getByRole('switch', {
      name: 'emergencyMatch'
    });
    expect(switchControl.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(switchControl);
    expect(switchControl.getAttribute('aria-checked')).toBe('true');
    expect(screen.getByText('emergencyTitle')).toBeTruthy();
    expect(
      screen
        .getByRole('button', { name: 'emergencyMatch' })
        .getAttribute('aria-pressed')
    ).toBe('true');
  });

  it('requires address before searching', () => {
    render(<DspMatch />);
    fireEvent.click(screen.getByRole('button', { name: 'search' }));
    expect(mutateAsync).not.toHaveBeenCalled();
    expect(screen.getByText('errors.addressRequired')).toBeTruthy();
  });

  it('allows county to be omitted', () => {
    mutateAsync.mockResolvedValue({
      data: {
        mode: 'NORMAL',
        address: '123 Test St',
        county: null,
        latitude: 45,
        longitude: -122,
        clientId: null,
        results: []
      }
    });
    render(<DspMatch />);

    fireEvent.change(screen.getByLabelText('address'), {
      target: { value: '123 Test St' }
    });
    fireEvent.click(screen.getByRole('button', { name: 'search' }));

    expect(mutateAsync).toHaveBeenCalledWith({
      mode: 'NORMAL',
      address: '123 Test St',
      county: ''
    });
  });

  const resultItem = (
    overrides: Partial<DspMatchResultItem>
  ): DspMatchResultItem => ({
    sourceType: 'DSP',
    id: 'dsp-1',
    firstName: 'Ada',
    lastName: 'Accepting',
    phone: null,
    email: null,
    county: null,
    state: null,
    distanceMiles: 2,
    distanceLabel: '0-5 miles',
    acceptingNewClients: true,
    emergencyShiftCoverage: true,
    matchedCriteria: [
      'emergencyShiftCoverage',
      'emergencyDistance',
      'distance'
    ],
    ...overrides
  });

  it('renders matched criteria badges and filters by accepting new clients', async () => {
    mutateAsync.mockResolvedValue({
      data: {
        mode: 'EMERGENCY',
        address: '123 Test St',
        county: null,
        latitude: 45,
        longitude: -122,
        clientId: null,
        results: [
          resultItem({}),
          resultItem({
            id: 'dsp-2',
            firstName: 'Nora',
            lastName: 'Full',
            acceptingNewClients: false
          }),
          resultItem({
            sourceType: 'POTENTIAL_DSP',
            id: 'app-1',
            firstName: 'Pat',
            lastName: 'Potential',
            acceptingNewClients: null,
            matchedCriteria: ['distance', 'potential']
          })
        ]
      }
    });
    render(<DspMatch />);
    fireEvent.click(screen.getByRole('switch', { name: 'emergencyMatch' }));
    fireEvent.change(screen.getByLabelText('address'), {
      target: { value: '123 Test St' }
    });
    fireEvent.click(screen.getByRole('button', { name: 'search' }));

    expect(mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ mode: 'EMERGENCY' })
    );
    expect(await screen.findByText(/Nora/)).toBeTruthy();
    expect(screen.getAllByText('criteria.distance')).toHaveLength(3);
    expect(screen.getAllByText('criteria.potential')).toHaveLength(1);

    fireEvent.click(screen.getByLabelText('filters.acceptingOnly'));
    await waitFor(() => expect(screen.queryByText(/Nora/)).toBeNull());
    expect(screen.getByText(/Ada/)).toBeTruthy();
    expect(screen.getByText(/Pat/)).toBeTruthy();
  });
});

describe('filterDspMatchResults', () => {
  const base = {
    sourceType: 'DSP' as const,
    firstName: 'A',
    lastName: 'B',
    phone: null,
    email: null,
    county: null,
    state: null,
    distanceMiles: null,
    distanceLabel: null,
    emergencyShiftCoverage: false,
    matchedCriteria: []
  };
  const items: DspMatchResultItem[] = [
    { ...base, id: 'yes', acceptingNewClients: true },
    { ...base, id: 'no', acceptingNewClients: false },
    { ...base, id: 'unknown', acceptingNewClients: null }
  ];

  it('returns all results when the filter is off', () => {
    expect(
      filterDspMatchResults(items, { acceptingOnly: false }).map((i) => i.id)
    ).toEqual(['yes', 'no', 'unknown']);
  });

  it('hides only results explicitly not accepting new clients', () => {
    expect(
      filterDspMatchResults(items, { acceptingOnly: true }).map((i) => i.id)
    ).toEqual(['yes', 'unknown']);
  });
});

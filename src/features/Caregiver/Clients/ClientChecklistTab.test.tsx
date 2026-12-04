// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const checklistQuery = vi.hoisted(() => ({
  useGetPatientChecklistItems: vi.fn()
}));

vi.mock('@api/patient', () => checklistQuery);

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}));

vi.mock('@lib/Common/Loader/Spinner', () => ({
  default: () => <div data-testid="checklist-loader" />
}));

import ClientChecklistTab, {
  toClientChecklistLists
} from './ClientChecklistTab';

afterEach(cleanup);

const CLIENT_ID = '7f1a2b3c-4d5e-6f70-8192-a3b4c5d6e7f8';

const labels = [
  { id: 'a', label: 'Assist with meals', category: 'GOALS' },
  { id: 'b', label: 'Water the plants', category: 'OTHER' },
  { id: 'c', label: '   ', category: 'GOALS' }
];

describe('toClientChecklistLists', () => {
  it('splits care supports from Other items and drops blank labels', () => {
    expect(toClientChecklistLists(labels)).toEqual({
      careSupports: [{ id: 'a', label: 'Assist with meals' }],
      other: [{ id: 'b', label: 'Water the plants' }]
    });
    expect(toClientChecklistLists(undefined)).toEqual({
      careSupports: [],
      other: []
    });
  });
});

describe('ClientChecklistTab', () => {
  beforeEach(() => {
    checklistQuery.useGetPatientChecklistItems.mockReset();
  });

  it('loads the checklist for the client and lists its items', () => {
    checklistQuery.useGetPatientChecklistItems.mockReturnValue({
      data: { carePlanLabels: labels, carePlanCustomOptions: [] },
      isLoading: false,
      isError: false
    });

    render(<ClientChecklistTab clientId={CLIENT_ID} />);

    expect(checklistQuery.useGetPatientChecklistItems).toHaveBeenCalledWith(
      CLIENT_ID,
      true
    );
    expect(screen.getByText('Assist with meals')).toBeTruthy();
    expect(screen.getByText('Water the plants')).toBeTruthy();
    expect(screen.getByText('clientDetail.checklist.careSupports')).toBeTruthy();
    expect(screen.getByText('clientDetail.checklist.other')).toBeTruthy();
  });

  it('shows empty states when there are no items', () => {
    checklistQuery.useGetPatientChecklistItems.mockReturnValue({
      data: { carePlanLabels: [], carePlanCustomOptions: [] },
      isLoading: false,
      isError: false
    });

    render(<ClientChecklistTab clientId={CLIENT_ID} />);

    expect(
      screen.getByText('clientDetail.checklist.noCareSupports')
    ).toBeTruthy();
    expect(screen.getByText('clientDetail.checklist.noOther')).toBeTruthy();
  });

  it('shows a loader while loading and a message when loading fails', () => {
    checklistQuery.useGetPatientChecklistItems.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false
    });
    const { rerender } = render(<ClientChecklistTab clientId={CLIENT_ID} />);
    expect(screen.getByTestId('checklist-loader')).toBeTruthy();

    checklistQuery.useGetPatientChecklistItems.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true
    });
    rerender(<ClientChecklistTab clientId={CLIENT_ID} />);
    expect(screen.getByText('clientDetail.checklist.loadFailed')).toBeTruthy();
  });
});

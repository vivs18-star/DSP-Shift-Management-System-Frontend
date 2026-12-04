// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

const useDspFormsMock = vi.fn();

vi.mock('./api/hooks', () => ({
  useDspForms: () => useDspFormsMock(),
  useDspFormSubmission: () => ({ data: null, isLoading: false }),
  useCreateDspFormSubmission: () => ({
    mutateAsync: vi.fn(),
    isPending: false
  })
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key
  })
}));

vi.mock('@lib/Common/Icon', () => ({
  default: ({ name }: { name: string }) => <span data-testid={`icon-${name}`} />
}));

vi.mock('@lib/Common/Skeleton', () => ({
  DspFormListSkeleton: () => <div data-testid="forms-skeleton" />,
  DspFormSubmitSkeleton: () => <div data-testid="form-submit-skeleton" />
}));

vi.mock('./components/DspFormsFilterSelect', () => ({
  default: ({ label }: { label: string }) => <div>{label}</div>
}));

vi.mock('./components/AssignedFormSubmit', () => ({
  default: () => <div>submit</div>
}));

vi.mock('./components/DspSubmissionView', () => ({
  default: () => <div>view</div>
}));

vi.mock('@/helper/dateUtils', () => ({
  formatDate: (value: string) => value
}));

import AssignedForms from './AssignedForms';
import {
  FORMS_QA_LOADING_MS,
  FORMS_QA_STATE_STORAGE_KEY
} from './utils/formsQaOverride';

afterEach(() => {
  cleanup();
  useDspFormsMock.mockReset();
});

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/dsp/forms']}>
      <AssignedForms />
    </MemoryRouter>
  );

describe('DSP Forms page (regression #1018: blank page)', () => {
  it('renders stats, filters and the empty state when the API returns a non-array payload', () => {
    useDspFormsMock.mockReturnValue({ data: {}, isLoading: false });
    renderPage();

    expect(screen.getByText('stats.totalForm')).toBeTruthy();
    expect(screen.getByText('filters.title')).toBeTruthy();
    expect(screen.getByText('empty.noneAssigned')).toBeTruthy();
  });

  it('skips malformed rows instead of crashing and lists the valid ones', () => {
    useDspFormsMock.mockReturnValue({
      data: [
        {
          template: {
            id: 't1',
            name: 'Incident Report',
            templateType: 'GENERIC_FORM'
          },
          publishedVersion: { id: 'v1', version: 2, publishedAt: null },
          hasSubmitted: false,
          submittedAt: null
        },
        { template: null, publishedVersion: null }
      ],
      isLoading: false
    });
    renderPage();

    expect(screen.getByText('Incident Report')).toBeTruthy();
    expect(screen.getByText('filters.title')).toBeTruthy();
  });

  it('shows the list skeleton while loading', () => {
    useDspFormsMock.mockReturnValue({ data: undefined, isLoading: true });
    renderPage();

    expect(screen.getByTestId('forms-skeleton')).toBeTruthy();
    expect(screen.getByText('filters.title')).toBeTruthy();
  });
});

describe('DSP Forms page (regression #1056: stuck on skeletons, counts at 0)', () => {
  const pendingRow = (id: string, name: string) => ({
    template: { id: `t-${id}`, name, templateType: 'GENERIC_FORM' },
    publishedVersion: { id: `v-${id}`, version: 1, publishedAt: null },
    hasSubmitted: false,
    submissionStatus: 'PENDING',
    submissionId: null,
    submittedAt: null
  });

  it('shows an error with a retry instead of skeletons when the request fails', () => {
    const refetch = vi.fn();
    useDspFormsMock.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      refetch
    });
    renderPage();

    expect(screen.queryByTestId('forms-skeleton')).toBeNull();
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText('loadError.message')).toBeTruthy();
    expect(screen.queryByText('empty.noneAssigned')).toBeNull();

    fireEvent.click(screen.getByText('loadError.retry'));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('keeps the last good list when a background refetch fails', () => {
    useDspFormsMock.mockReturnValue({
      data: [pendingRow('a', 'Lake visit')],
      isLoading: false,
      isError: true,
      refetch: vi.fn()
    });
    renderPage();

    expect(screen.getByText('Lake visit')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('renders assigned forms with their counts and the Pending badge', () => {
    useDspFormsMock.mockReturnValue({
      data: [pendingRow('a', 'Lake visit 2'), pendingRow('b', 'Lake visit')],
      isLoading: false,
      isError: false,
      refetch: vi.fn()
    });
    renderPage();

    expect(screen.queryByTestId('forms-skeleton')).toBeNull();
    expect(screen.getByText('Lake visit 2')).toBeTruthy();
    expect(screen.getByText('Lake visit')).toBeTruthy();
    expect(screen.getByTestId('forms-pending-badge').textContent).toBe('02');
  });

  it('keeps the Pending badge (at 00) when nothing is pending', () => {
    useDspFormsMock.mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
      refetch: vi.fn()
    });
    renderPage();

    expect(screen.getByText('empty.noneAssigned')).toBeTruthy();
    expect(screen.getByTestId('forms-pending-badge').textContent).toBe('00');
  });
});

describe('DSP Forms page layout (#1088)', () => {
  const pendingRow = {
    template: { id: 't-a', name: 'Lake visit', templateType: 'GENERIC_FORM' },
    publishedVersion: {
      id: 'v-a',
      version: 1,
      publishedAt: '2026-11-01T00:00:00.000Z'
    },
    hasSubmitted: false,
    submissionStatus: 'PENDING',
    submissionId: null,
    submittedAt: null
  };

  it('separates the assigned date from the Due label in the card meta line', () => {
    useDspFormsMock.mockReturnValue({
      data: [pendingRow],
      isLoading: false,
      isError: false,
      refetch: vi.fn()
    });
    renderPage();

    const meta = screen.getByTestId('form-card-meta');
    expect(meta.textContent).toBe('assignedOn • due');
  });

  it('gives the pagination bar clearance from the floating chat button', () => {
    useDspFormsMock.mockReturnValue({
      data: [pendingRow],
      isLoading: false,
      isError: false,
      refetch: vi.fn()
    });
    renderPage();

    expect(screen.getByTestId('forms-pagination').className).toContain(
      'pr-[80px]'
    );
  });
});

describe('DSP Forms page QA states (?qaFormsState=, #1056)', () => {
  const populated = () => ({
    data: [
      {
        template: { id: 't-a', name: 'Lake visit', templateType: 'GENERIC_FORM' },
        publishedVersion: { id: 'v-a', version: 1, publishedAt: null },
        hasSubmitted: false,
        submissionStatus: 'PENDING',
        submissionId: null,
        submittedAt: null
      }
    ],
    isLoading: false,
    isError: false,
    refetch: vi.fn()
  });

  const withUrl = (search: string) =>
    window.history.replaceState(null, '', `/dsp/forms${search}`);

  afterEach(() => {
    vi.useRealTimers();
    window.localStorage.removeItem(FORMS_QA_STATE_STORAGE_KEY);
    window.history.replaceState(null, '', '/');
  });

  it('forces the error state with a Retry that loads the real list', () => {
    const query = populated();
    useDspFormsMock.mockReturnValue(query);
    withUrl('?qaFormsState=error');
    renderPage();

    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.queryByText('Lake visit')).toBeNull();

    fireEvent.click(screen.getByText('loadError.retry'));
    expect(query.refetch).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('Lake visit')).toBeTruthy();
  });

  it('forces the empty state', () => {
    useDspFormsMock.mockReturnValue(populated());
    withUrl('?qaForms=empty');
    renderPage();

    expect(screen.getByText('empty.noneAssigned')).toBeTruthy();
    expect(screen.getByTestId('forms-pending-badge').textContent).toBe('00');
  });

  it('forced loading shows skeletons, then settles on the error state', () => {
    vi.useFakeTimers();
    useDspFormsMock.mockReturnValue(populated());
    withUrl('?qaForms=loading');
    renderPage();

    expect(screen.getByTestId('forms-skeleton')).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(FORMS_QA_LOADING_MS);
    });
    expect(screen.queryByTestId('forms-skeleton')).toBeNull();
    expect(screen.getByRole('alert')).toBeTruthy();
  });

  it('shows the real list without an override', () => {
    useDspFormsMock.mockReturnValue(populated());
    withUrl('');
    renderPage();

    expect(screen.getByText('Lake visit')).toBeTruthy();
    expect(screen.getByTestId('forms-pending-badge').textContent).toBe('01');
  });
});

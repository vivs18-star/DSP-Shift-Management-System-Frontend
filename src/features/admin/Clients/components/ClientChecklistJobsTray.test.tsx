// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@/i18n';

import { ClientChecklistJobsTray } from './ClientChecklistJobsTray';

import type { ClientChecklistJobDTO } from '@api/types/clientChecklistSuggestion.dto';

const state = vi.hoisted(() => ({
  jobs: [] as unknown[],
  canEdit: true,
  markReviewed: vi.fn(),
  showToast: vi.fn()
}));

vi.mock('@api/aiAssist', () => ({
  isClientChecklistJobActive: (job?: { status: string } | null) =>
    Boolean(job && ['queued', 'extracting', 'generating'].includes(job.status)),
  useActiveClientChecklistJobs: () => ({ data: state.jobs }),
  useMarkClientChecklistJobReviewed: () => ({ mutate: state.markReviewed })
}));

vi.mock('@hooks/usePermission', () => ({
  default: () => ({ canEdit: state.canEdit })
}));

vi.mock('@helper/index', () => ({ showToast: state.showToast }));

const CLIENT_ID = '12345678-1234-1234-1234-123456789abc';

const makeJob = (
  overrides: Partial<ClientChecklistJobDTO> = {}
): ClientChecklistJobDTO => ({
  id: 'job-1',
  clientId: CLIENT_ID,
  clientName: 'Ada Client',
  fileId: 'file-1',
  filename: 'risk-plan.pdf',
  status: 'extracting',
  processedPages: 4,
  totalPages: 16,
  suggestionCount: null,
  errorMessage: null,
  createdAt: '2026-10-27T10:00:00Z',
  completedAt: null,
  reviewedAt: null,
  ...overrides
});

function LocationProbe() {
  const location = useLocation();
  return <p data-testid="location">{location.pathname + location.search}</p>;
}

const trayTree = () => (
  <MemoryRouter initialEntries={['/admin/dashboard']}>
    <Routes>
      <Route
        path="*"
        element={
          <>
            <ClientChecklistJobsTray />
            <LocationProbe />
          </>
        }
      />
    </Routes>
  </MemoryRouter>
);

const renderTray = () => render(trayTree());

describe('ClientChecklistJobsTray', () => {
  beforeEach(() => {
    state.jobs = [];
    state.canEdit = true;
    state.markReviewed.mockReset();
    state.showToast.mockReset();
  });

  afterEach(() => cleanup());

  it('renders nothing without jobs or without client edit access', () => {
    const { container, rerender } = renderTray();
    expect(container.querySelector('section')).toBeNull();

    state.canEdit = false;
    state.jobs = [makeJob()];
    rerender(trayTree());
    expect(container.querySelector('section')).toBeNull();
  });

  it('shows OCR progress for running jobs', () => {
    state.jobs = [makeJob()];
    renderTray();
    expect(screen.getByText('risk-plan.pdf')).toBeTruthy();
    expect(screen.getByText(/4 of 16/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Dismiss' })).toBeNull();
  });

  it('opens a finished job in the client form and can dismiss it', async () => {
    state.jobs = [
      makeJob({ status: 'completed', suggestionCount: 7, processedPages: 16 })
    ];
    renderTray();

    await userEvent.click(
      screen.getByRole('button', { name: 'Review suggestions' })
    );
    expect(screen.getByTestId('location').textContent).toBe(
      `/admin/client-management/${CLIENT_ID}/edit?checklistJob=job-1`
    );

    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(state.markReviewed).toHaveBeenCalledWith('job-1');
  });

  it('toasts once when a running job finishes', () => {
    state.jobs = [makeJob()];
    const { rerender } = renderTray();
    expect(state.showToast).not.toHaveBeenCalled();

    state.jobs = [makeJob({ status: 'completed', suggestionCount: 3 })];
    rerender(trayTree());
    rerender(trayTree());
    expect(state.showToast).toHaveBeenCalledTimes(1);
    expect(state.showToast).toHaveBeenCalledWith(
      expect.stringContaining('risk-plan.pdf'),
      'SUCCESS'
    );
  });
});

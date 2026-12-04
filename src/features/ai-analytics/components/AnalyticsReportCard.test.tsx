// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(cleanup);

import { AnalyticsReportCard } from './AnalyticsReportCard';

import {
  AI_ANALYTICS_USER_ERROR_MESSAGE,
  type AnalyticsReportMessage
} from '../types';

const base: AnalyticsReportMessage = {
  id: 'r1',
  role: 'assistant',
  question: 'How many shifts this week?',
  createdAt: new Date('2026-11-04T10:30:00').getTime(),
  headline: 'Weekly shifts',
  summary: 'There are 12 shifts scheduled.',
  response_mode: 'analytical',
  blocks: [
    {
      type: 'metric_grid',
      title: 'Key metrics',
      items: [{ label: 'Shifts', value: 12 }]
    }
  ]
};

describe('AnalyticsReportCard states', () => {
  it('renders a complete report with data-as-of and filter badges', () => {
    render(
      <AnalyticsReportCard
        report={{
          ...base,
          appointment_scope: 'all',
          time_window: 'this_week'
        }}
      />
    );
    expect(screen.getByText(/Data as of/)).toBeTruthy();
    expect(screen.getByText('All appointments')).toBeTruthy();
    expect(screen.getByText('This week')).toBeTruthy();
    expect(document.body.textContent).not.toMatch(
      /fallback|orchestrator|python|localhost|HTTP \d{3}/i
    );
  });

  it('shows a completeness note and Partial badge when partial', () => {
    render(
      <AnalyticsReportCard
        report={{ ...base, data_status: 'partial', tools_failed: 1 }}
      />
    );
    expect(screen.getByText('Partial data')).toBeTruthy();
    expect(screen.getByText(/figures may be incomplete/i)).toBeTruthy();
  });

  it('renders the unavailable state neutrally with Retry and no risk banner', () => {
    const onRetry = vi.fn();
    const { container } = render(
      <AnalyticsReportCard
        report={{
          ...base,
          headline: 'Quick Summary',
          summary:
            'The full analysis is temporarily unavailable. Here is a quick summary of the latest numbers.',
          data_status: 'unavailable',
          risk_level: 'Critical',
          risk_reason: 'should never render',
          blocks: [
            {
              type: 'alert_card',
              title: 'Operational Risk Detected',
              level: 'Critical',
              severity: 'critical',
              items: ['should never render']
            },
            {
              type: 'metric_grid',
              items: [{ label: 'Active DSPs', value: 0 }]
            }
          ]
        }}
        onRetry={onRetry}
      />
    );
    expect(screen.getByRole('button', { name: /retry/i })).toBeTruthy();
    expect(container.textContent).not.toContain('Critical');
    expect(container.textContent).not.toContain('should never render');
    expect(container.textContent).not.toContain('ACTION REQUIRED');
  });

  it('suppresses the risk alert and shows an empty state on zero data', () => {
    const { container } = render(
      <AnalyticsReportCard
        report={{
          ...base,
          risk_level: 'Critical',
          risk_reason: 'Critical risk with no activity',
          blocks: [
            {
              type: 'metric_grid',
              items: [
                { label: 'Shifts', value: 0 },
                { label: 'Open tickets', value: 0 }
              ]
            },
            {
              type: 'alert_card',
              title: 'Operational Risk Detected',
              level: 'Critical',
              severity: 'critical',
              items: ['Critical risk with no activity']
            }
          ]
        }}
      />
    );
    expect(screen.getByText('No activity in this window.')).toBeTruthy();
    expect(container.textContent).not.toContain('Critical risk');
  });

  it('renders error state without red headline and offers Retry', () => {
    render(
      <AnalyticsReportCard
        report={{
          ...base,
          isError: true,
          headline: 'Report unavailable',
          summary: 'Unable to generate an analytics report right now.',
          data_status: 'unavailable'
        }}
        onRetry={vi.fn()}
      />
    );
    const heading = screen.getByText('Report unavailable');
    expect(heading.className).not.toContain('text-destructive');
    expect(screen.getByRole('button', { name: /retry/i })).toBeTruthy();
  });

  it('renders deep links as explicit Open buttons and never auto-opens', () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    render(
      <AnalyticsReportCard
        report={{
          ...base,
          deep_links: [
            { path: '/admin/ai-assist/queue', label: 'AI Review Queue' }
          ]
        }}
      />
    );
    const link = screen.getByRole('link', { name: /Open AI Review Queue/ });
    expect(link.getAttribute('href')).toBe('/admin/ai-assist/queue');
    expect(openSpy).not.toHaveBeenCalled();
    openSpy.mockRestore();
  });

  it('hides follow-ups when showFollowUps is false', () => {
    render(
      <AnalyticsReportCard
        report={{ ...base, follow_up_questions: ['What about billing?'] }}
        showFollowUps={false}
      />
    );
    expect(screen.queryByText(/Follow-up questions/)).toBeNull();
  });

  it('shows the limited-data notice when the backend flags is_fallback', () => {
    render(
      <AnalyticsReportCard
        report={{
          ...base,
          headline: 'Quick Summary',
          summary: 'Here is a quick summary of the latest numbers.',
          is_fallback: true,
          data_available: false,
          risk_level: 'Critical',
          risk_reason: 'should never render'
        }}
        onRetry={vi.fn()}
      />
    );
    expect(screen.getByTestId('ai-analytics-fallback-notice')).toBeTruthy();
    expect(screen.getByRole('note', { name: 'Limited data notice' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /retry/i })).toBeTruthy();
    expect(document.body.textContent).not.toContain('should never render');
  });

  it('shows the limited-data notice when data_available is false', () => {
    render(
      <AnalyticsReportCard report={{ ...base, data_available: false }} />
    );
    expect(screen.getByTestId('ai-analytics-fallback-notice')).toBeTruthy();
  });

  it('does not show the limited-data notice for live data', () => {
    render(
      <AnalyticsReportCard
        report={{ ...base, is_fallback: false, data_available: true }}
      />
    );
    expect(screen.queryByTestId('ai-analytics-fallback-notice')).toBeNull();
  });

  it('replaces technical error text with the sanitized user-facing message', () => {
    render(
      <AnalyticsReportCard
        report={{
          ...base,
          isError: true,
          headline: 'HTTP 500 from orchestrator',
          summary: 'ECONNREFUSED http://localhost:8000 python exception',
          data_status: 'unavailable'
        }}
        onRetry={vi.fn()}
      />
    );
    expect(document.body.textContent).toContain(
      AI_ANALYTICS_USER_ERROR_MESSAGE
    );
    expect(screen.getByText('Report unavailable')).toBeTruthy();
    expect(document.body.textContent).not.toMatch(
      /ECONNREFUSED|localhost|python|orchestrator|HTTP 500/i
    );
  });
});

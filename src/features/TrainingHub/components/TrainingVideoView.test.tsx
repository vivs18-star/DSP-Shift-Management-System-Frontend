// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}));

vi.mock('@constant/routesPath', () => ({
  ROUTES: { TRAINING_HUB: { path: '/training' } }
}));

vi.mock('@/helper/dateUtils', () => ({
  formatDate: (value: string) => value
}));

import TrainingVideoView from './TrainingVideoView';

import type {
  TrainingContentDTO,
  TrainingMediaDTO
} from '@api/types/trainingHub.dto';

afterEach(cleanup);

const item = (overrides: Partial<TrainingContentDTO> = {}) =>
  ({
    id: 'v-uuid-1',
    contentType: 'VIDEO',
    category: 'PLATFORM_BASICS',
    title: 'Test',
    shortDescription: 'A training video',
    ownerName: 'Owner',
    contentUpdatedAt: '2026-11-01T00:00:00.000Z',
    mediaUrl: null,
    externalUrl: null,
    ...overrides
  }) as TrainingContentDTO;

const renderView = (
  data: TrainingContentDTO,
  media?: TrainingMediaDTO | null
) =>
  render(
    <MemoryRouter>
      <TrainingVideoView data={data} media={media} />
    </MemoryRouter>
  );

describe('TrainingVideoView player source (#1054)', () => {
  it('plays the signed media URL on the content row', () => {
    const { container } = renderView(
      item({ mediaUrl: 'https://signed.example/test.mp4' })
    );
    expect(container.querySelector('video')?.getAttribute('src')).toBe(
      'https://signed.example/test.mp4'
    );
  });

  it('moves on to the next URL when the browser cannot load one', () => {
    const { container } = renderView(
      item({
        mediaUrl: 'https://signed.example/stale.mp4',
        externalUrl: 'https://cdn.example/test.mp4'
      }),
      {
        url: 'https://signed.example/fresh.mp4'
      } as TrainingMediaDTO
    );
    const first = container.querySelector('video');
    expect(first?.getAttribute('src')).toBe('https://signed.example/fresh.mp4');

    fireEvent.error(first!);
    expect(container.querySelector('video')?.getAttribute('src')).toBe(
      'https://signed.example/stale.mp4'
    );

    fireEvent.error(container.querySelector('video')!);
    expect(container.querySelector('video')?.getAttribute('src')).toBe(
      'https://cdn.example/test.mp4'
    );
  });

  it('plays a YouTube link through the embed player, not a <video>', () => {
    const { container } = renderView(
      item({ externalUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' })
    );
    expect(container.querySelector('video')).toBeNull();
    expect(container.querySelector('iframe')?.getAttribute('src')).toBe(
      'https://www.youtube.com/embed/dQw4w9WgXcQ'
    );
  });

  it('renders the page for a row whose date and category are not strings (#1108)', () => {
    const { getByText } = renderView(
      item({
        title: 'Odd row',
        contentUpdatedAt: 1731628800000 as unknown as string,
        category: null as unknown as TrainingContentDTO['category'],
        mediaMimeType: 42 as unknown as string,
        mediaUrl: 'https://signed.example/test.mp4'
      })
    );
    expect(getByText('Odd row')).toBeTruthy();
  });

  it('shows the unavailable note and an Open link once every source failed', () => {
    const { container, getByText } = renderView(
      item({ mediaUrl: 'https://signed.example/broken.mp4' })
    );
    fireEvent.error(container.querySelector('video')!);
    expect(container.querySelector('video')).toBeNull();
    expect(getByText('support.unavailableBody')).toBeTruthy();
    expect(getByText('actions.open').getAttribute('href')).toBe(
      'https://signed.example/broken.mp4'
    );
  });
});

import { describe, expect, it } from 'vitest';

import { toVideoEmbedUrl, trainingVideoSources } from './trainingVideoSource';

describe('toVideoEmbedUrl (#1054)', () => {
  it('turns YouTube page links into the embed player', () => {
    expect(toVideoEmbedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(
      'https://www.youtube.com/embed/dQw4w9WgXcQ'
    );
    expect(toVideoEmbedUrl('https://youtu.be/dQw4w9WgXcQ?t=3')).toBe(
      'https://www.youtube.com/embed/dQw4w9WgXcQ'
    );
    expect(toVideoEmbedUrl('https://m.youtube.com/shorts/dQw4w9WgXcQ')).toBe(
      'https://www.youtube.com/embed/dQw4w9WgXcQ'
    );
  });

  it('turns Vimeo page links into the embed player', () => {
    expect(toVideoEmbedUrl('https://vimeo.com/76979871')).toBe(
      'https://player.vimeo.com/video/76979871'
    );
    expect(toVideoEmbedUrl('https://player.vimeo.com/video/76979871')).toBe(
      'https://player.vimeo.com/video/76979871'
    );
  });

  it('leaves direct files and unknown links alone', () => {
    expect(toVideoEmbedUrl('https://signed.example/test.mp4')).toBeNull();
    expect(toVideoEmbedUrl('https://www.youtube.com/')).toBeNull();
    expect(toVideoEmbedUrl('not a url')).toBeNull();
  });
});

describe('trainingVideoSources', () => {
  it('keeps distinct non-empty candidates in order', () => {
    expect(
      trainingVideoSources([
        'https://signed.example/a.mp4',
        null,
        ' ',
        'https://signed.example/a.mp4',
        'https://youtu.be/dQw4w9WgXcQ'
      ])
    ).toEqual([
      { kind: 'file', url: 'https://signed.example/a.mp4' },
      {
        kind: 'embed',
        url: 'https://youtu.be/dQw4w9WgXcQ',
        embedUrl: 'https://www.youtube.com/embed/dQw4w9WgXcQ'
      }
    ]);
  });
});

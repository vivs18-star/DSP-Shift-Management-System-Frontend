import { describe, expect, it } from 'vitest';

import { toTrustedVideoEmbed, toTrustedVideoEmbedUrl } from './releaseVideo';

describe('toTrustedVideoEmbedUrl', () => {
  it('extracts and normalizes a YouTube iframe source', () => {
    expect(
      toTrustedVideoEmbedUrl(
        '<iframe allowfullscreen src="https://www.youtube.com/embed/aqz-KE-bpKQ"></iframe>'
      )
    ).toBe('https://www.youtube.com/embed/aqz-KE-bpKQ');
  });

  it('normalizes YouTube and Vimeo page URLs', () => {
    expect(
      toTrustedVideoEmbedUrl('https://www.youtube.com/watch?v=aqz-KE-bpKQ')
    ).toBe('https://www.youtube.com/embed/aqz-KE-bpKQ');
    expect(toTrustedVideoEmbedUrl('https://vimeo.com/123456')).toBe(
      'https://player.vimeo.com/video/123456'
    );
  });

  it('rejects lookalike hosts, HTTP, and arbitrary iframe sources', () => {
    expect(
      toTrustedVideoEmbedUrl('https://youtube.com.evil.example/embed/test')
    ).toBeNull();
    expect(
      toTrustedVideoEmbedUrl('http://www.youtube.com/embed/aqz-KE-bpKQ')
    ).toBeNull();
    expect(
      toTrustedVideoEmbedUrl(
        '<iframe src="https://untrusted.example/video"></iframe>'
      )
    ).toBeNull();
    expect(
      toTrustedVideoEmbedUrl('https://scribehow.com.evil.example/embed/abc')
    ).toBeNull();
  });

  it('normalizes a Scribe embed iframe and keeps its display options', () => {
    const embed = toTrustedVideoEmbed(
      '<iframe src="https://scribehow.com/embed/Kaiser_Referral_Request__Admin__fsbuS-2SRFmKvarE1jdL4g?removeLogo=true&as=video" width="100%"></iframe>'
    );
    expect(embed).toEqual({
      provider: 'scribe',
      url: 'https://scribehow.com/embed/Kaiser_Referral_Request__Admin__fsbuS-2SRFmKvarE1jdL4g?removeLogo=true&as=video'
    });
  });

  it('rewrites a Scribe shared link and drops unsupported or malformed params', () => {
    const embed = toTrustedVideoEmbed(
      'https://scribehow.com/shared/My_Walkthrough__abc123?removeLogo=true&as=video%22&onload=alert(1)'
    );
    expect(embed?.provider).toBe('scribe');
    expect(embed?.url).toBe(
      'https://scribehow.com/embed/My_Walkthrough__abc123?removeLogo=true&as=video'
    );
  });
});

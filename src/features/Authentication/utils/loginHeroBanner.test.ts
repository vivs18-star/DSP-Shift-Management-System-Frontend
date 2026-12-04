// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { resolveLoginHeroSlide } from './loginHeroBanner';

describe('resolveLoginHeroSlide', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('starts on the first slide for a new visitor', () => {
    const first = resolveLoginHeroSlide();
    const again = resolveLoginHeroSlide();

    expect(first.light).toContain('authLightImage');
    expect(first.dark).toContain('authLightImageDark');
    expect(first.light).not.toMatch(/authLightImage-0[23]/);
    expect(again).toEqual(first);
  });

  it('keeps the same slide for the rest of the tab session', () => {
    const first = resolveLoginHeroSlide();
    const second = resolveLoginHeroSlide();

    expect(second).toEqual(first);
  });

  it('advances once per new tab session and wraps after the third slide', () => {
    const slide0 = resolveLoginHeroSlide();
    sessionStorage.clear();
    const slide1 = resolveLoginHeroSlide();
    sessionStorage.clear();
    const slide2 = resolveLoginHeroSlide();
    sessionStorage.clear();
    const wrapped = resolveLoginHeroSlide();

    expect(new Set([slide0.dark, slide1.dark, slide2.dark]).size).toBe(3);
    expect(wrapped).toEqual(slide0);
  });

  it('uses matching light and dark artwork for each slide', () => {
    const slide0 = resolveLoginHeroSlide();
    sessionStorage.clear();
    const slide1 = resolveLoginHeroSlide();
    sessionStorage.clear();
    const slide2 = resolveLoginHeroSlide();

    expect(slide0.light).not.toEqual(slide0.dark);
    expect(slide1.light).toMatch(/authLightImage-02/);
    expect(slide1.dark).toMatch(/authLightImageDark-02/);
    expect(slide2.light).toMatch(/authLightImage-03/);
    expect(slide2.dark).toMatch(/authLightImageDark-03/);
  });
});

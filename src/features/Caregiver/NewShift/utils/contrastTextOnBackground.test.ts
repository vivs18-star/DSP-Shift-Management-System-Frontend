import { describe, expect, it } from 'vitest';

import {
  CONTRAST_TEXT_DARK,
  CONTRAST_TEXT_LIGHT,
  contrastTextOnBackground
} from './contrastTextOnBackground';

describe('contrastTextOnBackground', () => {
  it('uses dark text on the light category pastels', () => {
    for (const color of [
      '#DCFCE7',
      '#FFD6F5',
      '#FECACA',
      '#BFDBFE',
      '#DBEAFE',
      '#FFC2F2',
      '#FFFFFF',
      '#fff',
      '  #e8c99a  '
    ]) {
      expect(contrastTextOnBackground(color)).toBe(CONTRAST_TEXT_DARK);
    }
  });

  it('uses light text on dark category colors', () => {
    for (const color of ['#000000', '#000', '#111827', '#1F2937', '#7C2D12']) {
      expect(contrastTextOnBackground(color)).toBe(CONTRAST_TEXT_LIGHT);
    }
  });

  it('falls back to dark text when the color cannot be read', () => {
    expect(contrastTextOnBackground('')).toBe(CONTRAST_TEXT_DARK);
    expect(contrastTextOnBackground('peach')).toBe(CONTRAST_TEXT_DARK);
  });
});

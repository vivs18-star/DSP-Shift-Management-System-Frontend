/** Near-black. Used when the category card background is light. */
export const CONTRAST_TEXT_DARK = '#111111';

/** White. Used when the category card background is dark. */
export const CONTRAST_TEXT_LIGHT = '#ffffff';

/**
 * WCAG relative luminance where black and white have equal contrast.
 * Above this, the background is light and dark text wins.
 */
const LIGHT_BACKGROUND_LUMINANCE = 0.179;

function channelToLinear(channel: number): number {
  const s = channel / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(r: number, g: number, b: number): number {
  return (
    0.2126 * channelToLinear(r) +
    0.7152 * channelToLinear(g) +
    0.0722 * channelToLinear(b)
  );
}

function parseHexColor(input: string): [number, number, number] | null {
  const hex = input.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(hex)) {
    return [
      parseInt(hex[0] + hex[0], 16),
      parseInt(hex[1] + hex[1], 16),
      parseInt(hex[2] + hex[2], 16)
    ];
  }
  if (/^[0-9a-fA-F]{6}$/.test(hex) || /^[0-9a-fA-F]{8}$/.test(hex)) {
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16)
    ];
  }
  return null;
}

/**
 * Text color that stays readable on a care-plan category card.
 * Category colors are fixed hex values, so this follows the card, not light/dark theme.
 * Unreadable colors fall back to dark text, which matches the usual pastel cards.
 */
export function contrastTextOnBackground(background: string): string {
  const rgb = parseHexColor(background);
  if (!rgb) return CONTRAST_TEXT_DARK;
  return relativeLuminance(rgb[0], rgb[1], rgb[2]) > LIGHT_BACKGROUND_LUMINANCE
    ? CONTRAST_TEXT_DARK
    : CONTRAST_TEXT_LIGHT;
}

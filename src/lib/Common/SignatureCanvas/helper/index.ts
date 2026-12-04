// Helper to trim whitespace from canvas
export const trimCanvas = (c: HTMLCanvasElement) => {
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return c;

  const copy = document.createElement('canvas').getContext('2d', {
    willReadFrequently: true
  });
  if (!copy) return c;

  const pixels = ctx.getImageData(0, 0, c.width, c.height);
  const l = pixels.data.length;
  let i, x, y;
  const bound = {
    top: null as number | null,
    left: null as number | null,
    right: null as number | null,
    bottom: null as number | null
  };

  for (i = 0; i < l; i += 4) {
    if (pixels.data[i + 3] !== 0) {
      x = (i / 4) % c.width;
      y = Math.floor(i / 4 / c.width);

      if (bound.top === null) bound.top = y;

      if (bound.left === null) bound.left = x;
      else if (x < bound.left) bound.left = x;

      if (bound.right === null) bound.right = x;
      else if (bound.right < x) bound.right = x;

      if (bound.bottom === null) bound.bottom = y;
      else if (bound.bottom < y) bound.bottom = y;
    }
  }

  if (
    bound.top === null ||
    bound.left === null ||
    bound.right === null ||
    bound.bottom === null
  ) {
    return c;
  }

  const trimHeight = bound.bottom - bound.top + 1;
  const trimWidth = bound.right - bound.left + 1;
  const trimmed = ctx.getImageData(
    bound.left,
    bound.top,
    trimWidth,
    trimHeight
  );

  copy.canvas.width = trimWidth;
  copy.canvas.height = trimHeight;
  copy.putImageData(trimmed, 0, 0);

  return copy.canvas;
};

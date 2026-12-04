import { useEffect, useMemo, useRef, useState } from 'react';

import clsx from 'clsx';
import SignatureCanvas from 'react-signature-canvas';

import { showToast } from '@/helper';
import { useTheme } from '@/providers/ThemeProvider';

import Icon from '../Icon';

import { trimCanvas } from './helper';

/* ---------------- helper ---------------- */

const drawImagePreserveSize = (
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  canvasWidth: number,
  canvasHeight: number,
  original?: { width: number; height: number } | null,
  strokeColor?: string
) => {
  let drawWidth = img.width;
  let drawHeight = img.height;

  if (original && canvasWidth < original.width) {
    const scale = canvasWidth / original.width;
    drawWidth = original.width * scale;
    drawHeight = original.height * scale;
  }

  const x = (canvasWidth - drawWidth) / 2;
  const y = (canvasHeight - drawHeight) / 2;

  ctx.clearRect(0, 0, canvasWidth, canvasHeight);

  if (!strokeColor) {
    ctx.drawImage(img, x, y, drawWidth, drawHeight);
    return;
  }

  const tintCanvas = document.createElement('canvas');
  tintCanvas.width = img.width;
  tintCanvas.height = img.height;
  const tintCtx = tintCanvas.getContext('2d', { willReadFrequently: true });
  if (!tintCtx) {
    ctx.drawImage(img, x, y, drawWidth, drawHeight);
    return;
  }

  tintCtx.drawImage(img, 0, 0);
  const imageData = tintCtx.getImageData(
    0,
    0,
    tintCanvas.width,
    tintCanvas.height
  );
  const { data } = imageData;
  const [r, g, b] = [
    parseInt(strokeColor.slice(1, 3), 16),
    parseInt(strokeColor.slice(3, 5), 16),
    parseInt(strokeColor.slice(5, 7), 16)
  ];

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] > 0) {
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
    }
  }

  tintCtx.putImageData(imageData, 0, 0);
  ctx.drawImage(tintCanvas, x, y, drawWidth, drawHeight);
};

/* ---------------- component ---------------- */

const SignatureField = ({
  parentClassName,
  value,
  onChange,
  previewOnly = false,
  error,
  name
}: {
  parentClassName?: string;
  value?: string;
  onChange?: (val: string) => void;
  previewOnly?: boolean;
  error?: string;
  name?: string;
}) => {
  const sigRef = useRef<SignatureCanvas>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { isDark } = useTheme();
  // Canvas needs a resolved colour, so read the ink token rather than the class.
  const penColor = useMemo(() => {
    const ink = getComputedStyle(document.documentElement)
      .getPropertyValue('--foreground')
      .trim();
    return ink || (isDark ? '#ffffff' : '#3d2a22');
  }, [isDark]);

  const drawnSizeRef = useRef<{ width: number; height: number } | null>(null);

  const [size, setSize] = useState({ width: 0, height: 200 });
  const [isEmpty, setIsEmpty] = useState(true);

  /* ---------------- clear ---------------- */

  const clearSignature = () => {
    sigRef.current?.clear();
    drawnSizeRef.current = null;
    onChange?.('');
    setIsEmpty(true);
  };

  /* ---------------- save ---------------- */

  const saveSignature = () => {
    if (sigRef.current?.isEmpty()) {
      showToast('Please provide a signature first', 'ERROR');
      return;
    }

    const canvas = sigRef.current?.getCanvas();
    if (!canvas) return;

    const trimmed = trimCanvas(canvas);

    drawnSizeRef.current = {
      width: trimmed.width,
      height: trimmed.height
    };

    const out = document.createElement('canvas');
    out.width = canvas.width;
    out.height = canvas.height;

    const ctx = out.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(
      trimmed,
      (out.width - trimmed.width) / 2,
      (out.height - trimmed.height) / 2
    );

    onChange?.(out.toDataURL('image/png'));
    setIsEmpty(false);
  };

  /* ---------------- DPR + resize ---------------- */

  useEffect(() => {
    const updateSize = () => {
      if (!wrapperRef.current || !sigRef.current) return;

      const ratio = window.devicePixelRatio || 1;
      const width = wrapperRef.current.offsetWidth;
      const height = 200;

      const canvas = sigRef.current.getCanvas();
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      canvas.width = width * ratio;
      canvas.height = height * ratio;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

      setSize({ width, height });
    };

    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  /* ---------------- redraw saved image ---------------- */

  useEffect(() => {
    if (!sigRef.current) return;

    if (!value) {
      sigRef.current.clear();
      sigRef.current.on();
      setIsEmpty(true);
      return;
    }

    const canvas = sigRef.current.getCanvas();
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const img = new Image();
    img.src = value;

    img.onload = () => {
      drawImagePreserveSize(
        ctx,
        img,
        size.width,
        size.height,
        drawnSizeRef.current,
        isDark ? penColor : undefined
      );
    };

    sigRef.current.off();
    setIsEmpty(false);
  }, [value, size, isDark, penColor]);

  /* ---------------- UI ---------------- */

  return (
    <div className={clsx('w-full', parentClassName)} id={name}>
      <div ref={wrapperRef} className="w-full relative">
        {isEmpty && !value && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 text-center">
            <p className="text-base font-semibold text-grey500">
              Signature Box
            </p>
            <span className="text-xs text-grey400 font-normal">
              Hand-sign in this area
            </span>
          </div>
        )}

        <SignatureCanvas
          key={isDark ? 'signature-dark' : 'signature-light'}
          ref={sigRef}
          penColor={penColor}
          minWidth={2}
          onBegin={() => setIsEmpty(false)}
          onEnd={saveSignature}
          canvasProps={{
            className: clsx(
              'signatureRG',
              error
                ? 'border border-error600'
                : 'border border-mediumDarkBorder'
            )
          }}
        />

        {!previewOnly && (
          <div className="flex items-center gap-1.5 justify-end absolute top-2 right-2">
            <Icon
              onClick={clearSignature}
              name="x"
              strokeWidth="2"
              className="size-[30px] p-0.75 cursor-pointer rounded-md border border-mediumDarkBorder stroke-grey500 hover:grey100"
            />
            {!value && (
              <Icon
                onClick={saveSignature}
                name="check"
                strokeWidth="2"
                className="size-[30px] p-0.75 cursor-pointer rounded-md border border-primary bg-primary stroke-[#ffffff]"
              />
            )}
          </div>
        )}
      </div>
      {error && <p className="text-xs text-red-500 mt-1.5">{error}</p>}
    </div>
  );
};

export default SignatureField;

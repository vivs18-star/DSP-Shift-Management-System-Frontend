import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent
} from 'react';

import clsx from 'clsx';
import * as pdfjs from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

import type { CarePlanDocumentAnchor } from '@api/types/carePlanDocumentLink.dto';

pdfjs.GlobalWorkerOptions.workerSrc = pdfjsWorker;

const PDF_RENDER_SCALE = 1.25;

type PageSize = { width: number; height: number };

type Props = {
  pdfUrl: string | null;
  anchor?: CarePlanDocumentAnchor | null;
  mode: 'view' | 'edit';
  onAnchorChange?: (anchor: CarePlanDocumentAnchor) => void;
  className?: string;
};

type DrawState = {
  page: number;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  pageWidth: number;
  pageHeight: number;
};

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function normalizeRect(
  pageWidth: number,
  pageHeight: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): CarePlanDocumentAnchor['rect'] {
  const left = Math.min(x1, x2);
  const top = Math.min(y1, y2);
  const width = Math.abs(x2 - x1);
  const height = Math.abs(y2 - y1);
  return {
    x: clamp01(left / pageWidth),
    y: clamp01(top / pageHeight),
    width: clamp01(width / pageWidth),
    height: clamp01(height / pageHeight)
  };
}

function rectToPercentStyle(rect: CarePlanDocumentAnchor['rect']) {
  return {
    left: `${rect.x * 100}%`,
    top: `${rect.y * 100}%`,
    width: `${rect.width * 100}%`,
    height: `${rect.height * 100}%`
  };
}

function readCssZoom(sample: HTMLElement): number {
  const specified = Number(document.documentElement.style.zoom);
  if (!Number.isFinite(specified) || specified <= 0 || specified === 1) {
    return 1;
  }
  const visualHeight = sample.getBoundingClientRect().height;
  if (visualHeight <= 0 || sample.clientHeight <= 0) {
    return 1;
  }
  const ratio = visualHeight / sample.clientHeight;
  return Math.abs(ratio - specified) < Math.abs(ratio - 1) ? specified : 1;
}

function centerVisualYInContainer(
  container: HTMLElement,
  visualCenterY: number
): void {
  if (container.scrollHeight <= container.clientHeight + 1) return;
  const zoom = readCssZoom(container);
  const containerRect = container.getBoundingClientRect();
  const containerCenterY = containerRect.top + containerRect.height / 2;
  const nextTop =
    container.scrollTop + (visualCenterY - containerCenterY) / zoom;
  const maxScroll = Math.max(
    0,
    container.scrollHeight - container.clientHeight
  );
  container.scrollTop = Math.min(maxScroll, Math.max(0, nextTop));
}

function isScrollableY(node: HTMLElement): boolean {
  const overflowY = window.getComputedStyle(node).overflowY;
  return (
    node.scrollHeight > node.clientHeight + 1 &&
    (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay')
  );
}

function highlightCenterY(
  pageBox: HTMLElement,
  rect: CarePlanDocumentAnchor['rect']
): number {
  const pageRect = pageBox.getBoundingClientRect();
  return pageRect.top + pageRect.height * (rect.y + rect.height / 2);
}

function scrollAnchorIntoView(
  preferredContainer: HTMLElement,
  pageBox: HTMLElement,
  rect: CarePlanDocumentAnchor['rect']
): boolean {
  if (pageBox.offsetHeight < 8) return false;

  if (isScrollableY(preferredContainer)) {
    centerVisualYInContainer(
      preferredContainer,
      highlightCenterY(pageBox, rect)
    );
  }

  let node: HTMLElement | null = preferredContainer.parentElement;
  while (node && node !== document.body && node !== document.documentElement) {
    if (isScrollableY(node)) {
      centerVisualYInContainer(node, highlightCenterY(pageBox, rect));
    }
    node = node.parentElement;
  }

  return true;
}

async function loadPdfDocument(
  pdfUrl: string
): Promise<pdfjs.PDFDocumentProxy> {
  const response = await fetch(pdfUrl);
  const buffer = await response.arrayBuffer();
  const task = pdfjs.getDocument({ data: buffer });
  return task.promise;
}

export function PdfHighlightViewer({
  pdfUrl,
  anchor,
  mode,
  onAnchorChange,
  className
}: Props) {
  const [pageCount, setPageCount] = useState(0);
  const [pageSizes, setPageSizes] = useState<PageSize[]>([]);
  const [loading, setLoading] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState(false);
  const [drawState, setDrawState] = useState<DrawState | null>(null);
  const [renderGeneration, setRenderGeneration] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const pageBoxRefs = useRef<Array<HTMLDivElement | null>>([]);
  const canvasRefs = useRef<Array<HTMLCanvasElement | null>>([]);
  const pdfDocRef = useRef<pdfjs.PDFDocumentProxy | null>(null);

  useEffect(() => {
    pdfDocRef.current = null;
    setPageCount(0);
    setPageSizes([]);
    setError(false);
    setRenderGeneration((value) => value + 1);

    if (!pdfUrl) {
      setLoading(false);
      setRendering(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    void (async () => {
      try {
        const pdf = await loadPdfDocument(pdfUrl);
        if (cancelled) {
          void pdf.destroy();
          return;
        }

        pdfDocRef.current = pdf;
        const sizes: PageSize[] = [];
        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
          const page = await pdf.getPage(pageNum);
          const viewport = page.getViewport({ scale: PDF_RENDER_SCALE });
          sizes.push({ width: viewport.width, height: viewport.height });
        }

        if (cancelled) return;
        setPageCount(pdf.numPages);
        setPageSizes(sizes);
        setLoading(false);
        setRendering(true);
        setRenderGeneration((value) => value + 1);
      } catch {
        if (!cancelled) {
          setError(true);
          setLoading(false);
          setRendering(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (pdfDocRef.current) {
        void pdfDocRef.current.destroy();
        pdfDocRef.current = null;
      }
    };
  }, [pdfUrl]);

  useEffect(() => {
    const pdf = pdfDocRef.current;
    if (!pdf || pageCount === 0 || !rendering) return;

    let cancelled = false;

    void (async () => {
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => resolve());
      });
      if (cancelled) return;

      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
        if (cancelled) return;
        const canvas = canvasRefs.current[pageNum - 1];
        if (!canvas) continue;

        const page = await pdf.getPage(pageNum);
        const viewport = page.getViewport({ scale: PDF_RENDER_SCALE });
        const context = canvas.getContext('2d');
        if (!context) continue;

        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvasContext: context, viewport }).promise;
      }

      if (!cancelled) {
        setRendering(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pageCount, rendering, renderGeneration]);

  useEffect(() => {
    if (!anchor?.page || !anchor.rect || pageCount === 0) return;

    let cancelled = false;
    let attempts = 0;
    let frame = 0;
    const maxAttempts = 24;

    const run = () => {
      if (cancelled) return;
      const container = containerRef.current;
      const pageBox = pageBoxRefs.current[anchor.page - 1];
      const didScroll =
        container && pageBox
          ? scrollAnchorIntoView(container, pageBox, anchor.rect)
          : false;

      attempts += 1;
      if (!didScroll && attempts < maxAttempts) {
        frame = window.requestAnimationFrame(run);
      }
    };

    frame = window.requestAnimationFrame(run);
    const retryAfterRender = window.setTimeout(run, rendering ? 400 : 80);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
      window.clearTimeout(retryAfterRender);
    };
  }, [anchor, pageCount, pageSizes, rendering, pdfUrl]);

  const finishDraw = useCallback(
    (state: DrawState) => {
      const rect = normalizeRect(
        state.pageWidth,
        state.pageHeight,
        state.startX,
        state.startY,
        state.currentX,
        state.currentY
      );
      if (rect.width < 0.01 || rect.height < 0.01) return;
      onAnchorChange?.({ page: state.page, rect });
    },
    [onAnchorChange]
  );

  const handleMouseDown = (
    event: ReactMouseEvent<HTMLDivElement>,
    page: number
  ) => {
    if (mode !== 'edit' || rendering) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (bounds.width < 8 || bounds.height < 8) return;
    const startX = event.clientX - bounds.left;
    const startY = event.clientY - bounds.top;
    setDrawState({
      page,
      startX,
      startY,
      currentX: startX,
      currentY: startY,
      pageWidth: bounds.width,
      pageHeight: bounds.height
    });

    const handleMove = (moveEvent: MouseEvent) => {
      setDrawState((prev) =>
        prev
          ? {
              ...prev,
              currentX: moveEvent.clientX - bounds.left,
              currentY: moveEvent.clientY - bounds.top
            }
          : prev
      );
    };

    const handleUp = (upEvent: MouseEvent) => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
      setDrawState((prev) => {
        if (prev) {
          finishDraw({
            ...prev,
            currentX: upEvent.clientX - bounds.left,
            currentY: upEvent.clientY - bounds.top
          });
        }
        return null;
      });
    };

    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
  };

  if (!pdfUrl) {
    return (
      <div
        className={clsx(
          'text-sm text-muted-foreground py-8 text-center',
          className
        )}
      >
        No document selected.
      </div>
    );
  }

  if (loading) {
    return (
      <div
        className={clsx(
          'text-sm text-muted-foreground py-8 text-center',
          className
        )}
      >
        Loading PDF…
      </div>
    );
  }

  if (error) {
    return (
      <div
        className={clsx('text-sm text-destructive py-8 text-center', className)}
      >
        Failed to load PDF preview.
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={clsx(
        'relative max-h-[min(75vh,820px)] overflow-y-auto rounded-lg border border-border bg-muted/20 p-3 space-y-4 [overflow-anchor:none]',
        className
      )}
    >
      {mode === 'edit' && (
        <p className="text-xs text-muted-foreground">
          Click and drag on the PDF to highlight the section for this checklist
          item.
        </p>
      )}
      {rendering ? (
        <p className="pointer-events-none absolute inset-x-3 top-3 z-10 rounded bg-background/85 py-2 text-center text-xs text-muted-foreground">
          Rendering pages…
        </p>
      ) : null}
      {Array.from({ length: pageCount }, (_, index) => {
        const pageNum = index + 1;
        const size = pageSizes[index] ?? { width: 0, height: 0 };
        const savedHighlight =
          anchor?.page === pageNum && anchor.rect ? anchor.rect : null;
        const activeDraw =
          drawState?.page === pageNum
            ? normalizeRect(
                drawState.pageWidth,
                drawState.pageHeight,
                drawState.startX,
                drawState.startY,
                drawState.currentX,
                drawState.currentY
              )
            : null;

        return (
          <div key={pageNum} className="relative mx-auto w-full max-w-full">
            <div className="mb-1 text-xs font-medium text-muted-foreground">
              Page {pageNum}
            </div>
            <div
              ref={(el) => {
                pageBoxRefs.current[index] = el;
              }}
              className={clsx(
                'relative w-full overflow-hidden rounded-md bg-white shadow-sm',
                mode === 'edit' && !rendering && 'cursor-crosshair'
              )}
              style={{
                aspectRatio:
                  size.width > 0 && size.height > 0
                    ? `${size.width} / ${size.height}`
                    : undefined
              }}
              onMouseDown={(event) => handleMouseDown(event, pageNum)}
            >
              <canvas
                ref={(el) => {
                  canvasRefs.current[index] = el;
                }}
                className="absolute inset-0 h-full w-full"
              />
              {savedHighlight && (
                <div
                  className="pointer-events-none absolute rounded-sm border-2 border-amber-400 bg-amber-300/35"
                  style={rectToPercentStyle(savedHighlight)}
                />
              )}
              {activeDraw && (
                <div
                  className="pointer-events-none absolute rounded-sm border-2 border-primary bg-primary/20"
                  style={rectToPercentStyle(activeDraw)}
                />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

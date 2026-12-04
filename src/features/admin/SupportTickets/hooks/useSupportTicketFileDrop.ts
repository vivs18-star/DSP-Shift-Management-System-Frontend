import {
  type ClipboardEvent as ReactClipboardEvent,
  type ClipboardEventHandler,
  type DragEvent,
  type DragEventHandler,
  type PointerEventHandler,
  useCallback,
  useEffect,
  useRef,
  useState
} from 'react';

type UseSupportTicketFileDropOptions = {
  disabled?: boolean;
  onFiles: (files: File[]) => void;
};

type SupportTicketFileDropHandlers = {
  ref: (node: HTMLElement | null) => void;
  onDragEnter: DragEventHandler<HTMLElement>;
  onDragOver: DragEventHandler<HTMLElement>;
  onDragLeave: DragEventHandler<HTMLElement>;
  onDrop: DragEventHandler<HTMLElement>;
  onPaste: ClipboardEventHandler<HTMLElement>;
  onPointerEnter: PointerEventHandler<HTMLElement>;
  onPointerLeave: PointerEventHandler<HTMLElement>;
  'data-ticket-file-drop': '';
};

const FILE_DROP_ATTR = 'data-ticket-file-drop';

const nativePasteEvents = new WeakSet<Event>();

const hasDragFiles = (event: DragEvent<HTMLElement>) =>
  Array.from(event.dataTransfer?.types ?? []).includes('Files');

const clipboardIndicatesFiles = (data: DataTransfer | null) => {
  if (!data) return false;
  const types = Array.from(data.types ?? []);
  if (
    types.includes('Files') ||
    types.some((type) => type.startsWith('image/'))
  ) {
    return true;
  }
  return Array.from(data.items ?? []).some(
    (item) => item.kind === 'file' || item.type.startsWith('image/')
  );
};

const uniqueKey = (file: File) =>
  `${file.name}:${file.size}:${file.type}:${file.lastModified}`;

/** Collect clipboard files (screenshots, copied files). Ignores plain text. */
export const filesFromClipboardData = (data: DataTransfer | null): File[] => {
  if (!data) return [];

  const collected: File[] = [];
  const seen = new Set<string>();

  const pushUnique = (file: File | null) => {
    if (!file) return;
    const key = uniqueKey(file);
    if (seen.has(key)) return;
    seen.add(key);
    collected.push(file);
  };

  for (const item of Array.from(data.items ?? [])) {
    if (item.kind !== 'file' && !item.type.startsWith('image/')) continue;
    pushUnique(item.getAsFile());
  }

  for (const file of Array.from(data.files ?? [])) {
    pushUnique(file);
  }

  return collected;
};

const filesFromClipboardApi = async (): Promise<File[]> => {
  if (!navigator.clipboard?.read) return [];
  try {
    const items = await navigator.clipboard.read();
    const files: File[] = [];
    for (const item of items) {
      const type =
        item.types.find((value) => value.startsWith('image/')) ??
        item.types.find(
          (value) => value !== 'text/plain' && value !== 'text/html'
        );
      if (!type) continue;
      const blob = await item.getType(type);
      if (!blob.size) continue;
      const ext = type.split('/')[1]?.split('+')[0] || 'bin';
      files.push(
        new File([blob], `pasted-file.${ext}`, { type: blob.type || type })
      );
    }
    return files;
  } catch {
    return [];
  }
};

const nativeEventFromPaste = (
  event: ReactClipboardEvent<HTMLElement> | ClipboardEvent
): Event => ('nativeEvent' in event ? event.nativeEvent : event);

/**
 * Drag-and-drop + paste handlers for ticket file uploads.
 * Uses enter/leave depth so nested children do not flicker the highlight.
 * Paste only intercepts when the clipboard contains files (text paste still works).
 * Document paste is captured while this surface is focused or hovered so the
 * first Ctrl/Cmd+V works without an extra click.
 */
export const useSupportTicketFileDrop = ({
  disabled = false,
  onFiles
}: UseSupportTicketFileDropOptions): {
  isDragOver: boolean;
  dropHandlers: SupportTicketFileDropHandlers;
} => {
  const [isDragOver, setIsDragOver] = useState(false);
  const dragDepthRef = useRef(0);
  const onFilesRef = useRef(onFiles);
  const containerRef = useRef<HTMLElement | null>(null);
  const isPointerOverRef = useRef(false);
  onFilesRef.current = onFiles;

  const resetDrag = useCallback(() => {
    dragDepthRef.current = 0;
    setIsDragOver(false);
  }, []);

  const ingestFiles = useCallback((files: File[]) => {
    if (!files.length) return;
    onFilesRef.current(files);
  }, []);

  const ingestPaste = useCallback(
    (event: ReactClipboardEvent<HTMLElement> | ClipboardEvent) => {
      if (disabled) return false;
      const native = nativeEventFromPaste(event);
      if (nativePasteEvents.has(native)) return true;

      const data =
        'clipboardData' in event
          ? event.clipboardData
          : (event as ClipboardEvent).clipboardData;
      const syncFiles = filesFromClipboardData(data);
      if (syncFiles.length) {
        nativePasteEvents.add(native);
        event.preventDefault();
        event.stopPropagation();
        ingestFiles(syncFiles);
        return true;
      }

      if (!clipboardIndicatesFiles(data)) return false;

      nativePasteEvents.add(native);
      event.preventDefault();
      event.stopPropagation();
      void filesFromClipboardApi().then((files) => {
        ingestFiles(files);
      });
      return true;
    },
    [disabled, ingestFiles]
  );

  const shouldHandleDocumentPaste = useCallback((event: ClipboardEvent) => {
    const container = containerRef.current;
    if (!container) return false;

    const target = event.target;
    const targetNode = target instanceof Node ? target : null;
    const focusedZone = document.activeElement?.closest(`[${FILE_DROP_ATTR}]`);
    if (focusedZone && focusedZone !== container) return false;

    const focusInside = container.contains(document.activeElement);
    const targetInside = targetNode ? container.contains(targetNode) : false;
    return focusInside || targetInside || isPointerOverRef.current;
  }, []);

  useEffect(() => {
    if (disabled) return;

    const onDocumentPaste = (event: ClipboardEvent) => {
      if (!shouldHandleDocumentPaste(event)) return;
      ingestPaste(event);
    };

    document.addEventListener('paste', onDocumentPaste, true);
    return () => document.removeEventListener('paste', onDocumentPaste, true);
  }, [disabled, ingestPaste, shouldHandleDocumentPaste]);

  const setContainerRef = useCallback((node: HTMLElement | null) => {
    containerRef.current = node;
  }, []);

  const onDragEnter = useCallback(
    (event: DragEvent<HTMLElement>) => {
      event.preventDefault();
      event.stopPropagation();
      if (disabled || !hasDragFiles(event)) return;
      dragDepthRef.current += 1;
      setIsDragOver(true);
    },
    [disabled]
  );

  const onDragOver = useCallback(
    (event: DragEvent<HTMLElement>) => {
      event.preventDefault();
      event.stopPropagation();
      if (disabled || !hasDragFiles(event)) return;
      event.dataTransfer.dropEffect = 'copy';
    },
    [disabled]
  );

  const onDragLeave = useCallback((event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragOver(false);
    }
  }, []);

  const onDrop = useCallback(
    (event: DragEvent<HTMLElement>) => {
      event.preventDefault();
      event.stopPropagation();
      resetDrag();
      if (disabled) return;
      const files = Array.from(event.dataTransfer.files ?? []);
      if (files.length) {
        ingestFiles(files);
      }
    },
    [disabled, ingestFiles, resetDrag]
  );

  const onPaste = useCallback<ClipboardEventHandler<HTMLElement>>(
    (event) => {
      ingestPaste(event);
    },
    [ingestPaste]
  );

  const onPointerEnter = useCallback(() => {
    isPointerOverRef.current = true;
  }, []);

  const onPointerLeave = useCallback(() => {
    isPointerOverRef.current = false;
  }, []);

  return {
    isDragOver,
    dropHandlers: {
      ref: setContainerRef,
      onDragEnter,
      onDragOver,
      onDragLeave,
      onDrop,
      onPaste,
      onPointerEnter,
      onPointerLeave,
      [FILE_DROP_ATTR]: ''
    }
  };
};

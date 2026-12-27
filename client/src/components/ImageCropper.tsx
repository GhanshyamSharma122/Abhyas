import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { en } from '../i18n/en';
import { Button } from './ui/Button';
import { Spinner } from './ui/Spinner';

const MAX_CANVAS_WIDTH = 760;
const MAX_CANVAS_HEIGHT = 560;
const MIN_SELECTION = 10;
const MAX_OUTPUT_SIDE = 2400;
const JPEG_QUALITY = 0.9;

type Rect = { x: number; y: number; w: number; h: number };

export type ImageCropperProps = {
  file: File;
  onCancel: () => void;
  /** Receives a JPEG (quality 0.9, longest side at most 2400px). */
  onCropped: (blob: Blob) => void;
  onError: (message: string) => void;
};

function displaySize(naturalWidth: number, naturalHeight: number): { width: number; height: number } {
  const scale = Math.min(1, MAX_CANVAS_WIDTH / naturalWidth, MAX_CANVAS_HEIGHT / naturalHeight);
  return {
    width: Math.max(1, Math.round(naturalWidth * scale)),
    height: Math.max(1, Math.round(naturalHeight * scale)),
  };
}

function validSelection(selection: Rect | null): Rect | null {
  if (!selection) return null;
  return selection.w >= MIN_SELECTION && selection.h >= MIN_SELECTION ? selection : null;
}

/**
 * Photo cropper (plan §20). Shows the image at min(1, 760/w, 560/h) on a
 * canvas; dragging selects an area (overlay rgba(15,23,42,.58), 2px white
 * border). A selection under 10px counts as the full image. Exports JPEG 0.9
 * with the longest side at most 2400px.
 */
export function ImageCropper({ file, onCancel, onCropped, onError }: ImageCropperProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{ pointerId: number; startX: number; startY: number } | null>(null);
  const aliveRef = useRef(true);
  const callbacksRef = useRef({ onCropped, onError });
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [selection, setSelection] = useState<Rect | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    callbacksRef.current = { onCropped, onError };
  });

  useEffect(() => {
    aliveRef.current = true;
    const clearDrag = () => {
      dragRef.current = null;
    };
    window.addEventListener('blur', clearDrag);
    return () => {
      aliveRef.current = false;
      window.removeEventListener('blur', clearDrag);
    };
  }, []);

  // Load the chosen file into an image element.
  useEffect(() => {
    let active = true;
    dragRef.current = null;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      if (!active) return;
      setImage(img);
      setSelection(null);
    };
    img.onerror = () => {
      if (!active) return;
      callbacksRef.current.onError(en.photo.openFailed);
    };
    img.src = url;
    return () => {
      active = false;
      img.onload = null;
      img.onerror = null;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  // Draw the photo, dim everything outside the selection and outline it.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!image || !canvas) return;
    const naturalWidth = image.naturalWidth;
    const naturalHeight = image.naturalHeight;
    if (naturalWidth === 0 || naturalHeight === 0) return;
    const size = displaySize(naturalWidth, naturalHeight);
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

    const selected = validSelection(selection);
    if (selected) {
      ctx.fillStyle = 'rgba(15,23,42,.58)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const sx = (selected.x / canvas.width) * naturalWidth;
      const sy = (selected.y / canvas.height) * naturalHeight;
      const sw = (selected.w / canvas.width) * naturalWidth;
      const sh = (selected.h / canvas.height) * naturalHeight;
      ctx.drawImage(image, sx, sy, sw, sh, selected.x, selected.y, selected.w, selected.h);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.strokeRect(selected.x + 1, selected.y + 1, Math.max(0, selected.w - 2), Math.max(0, selected.h - 2));
    }
  }, [image, selection]);

  function pointFromEvent(event: ReactPointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width > 0 ? canvas.width / rect.width : 1;
    const scaleY = rect.height > 0 ? canvas.height / rect.height : 1;
    return {
      x: Math.min(canvas.width, Math.max(0, (event.clientX - rect.left) * scaleX)),
      y: Math.min(canvas.height, Math.max(0, (event.clientY - rect.top) * scaleY)),
    };
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (busy || !image) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    // Ignore a second finger or pointer landing mid-drag; the first drag keeps its pointer.
    if (dragRef.current) return;
    const point = pointFromEvent(event);
    dragRef.current = { pointerId: event.pointerId, startX: point.x, startY: point.y };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // pointer capture is best effort
    }
    setSelection({ x: point.x, y: point.y, w: 0, h: 0 });
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLCanvasElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const point = pointFromEvent(event);
    setSelection({
      x: Math.min(drag.startX, point.x),
      y: Math.min(drag.startY, point.y),
      w: Math.abs(point.x - drag.startX),
      h: Math.abs(point.y - drag.startY),
    });
  }

  function handlePointerEnd(event: ReactPointerEvent<HTMLCanvasElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // ignore
    }
  }

  function handleExport(useSelection: boolean) {
    if (!image || busy) return;
    const naturalWidth = image.naturalWidth;
    const naturalHeight = image.naturalHeight;
    const size = displaySize(naturalWidth, naturalHeight);
    // "Use selected area" with a selection under 10px counts as the full image.
    const crop = useSelection ? validSelection(selection) : null;

    let sx = 0;
    let sy = 0;
    let sw = naturalWidth;
    let sh = naturalHeight;
    if (crop) {
      sx = Math.floor((crop.x / size.width) * naturalWidth);
      sy = Math.floor((crop.y / size.height) * naturalHeight);
      sw = Math.ceil((crop.w / size.width) * naturalWidth);
      sh = Math.ceil((crop.h / size.height) * naturalHeight);
      sx = Math.max(0, Math.min(naturalWidth - 1, sx));
      sy = Math.max(0, Math.min(naturalHeight - 1, sy));
      sw = Math.max(1, Math.min(naturalWidth - sx, sw));
      sh = Math.max(1, Math.min(naturalHeight - sy, sh));
    }

    const outScale = Math.min(1, MAX_OUTPUT_SIDE / Math.max(sw, sh));
    const outWidth = Math.max(1, Math.round(sw * outScale));
    const outHeight = Math.max(1, Math.round(sh * outScale));
    const out = document.createElement('canvas');
    out.width = outWidth;
    out.height = outHeight;
    const ctx = out.getContext('2d');
    if (!ctx) {
      callbacksRef.current.onError(en.photo.exportFailed);
      return;
    }
    // White background so transparent PNG/WebP areas do not turn black in JPEG.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outWidth, outHeight);
    ctx.drawImage(image, sx, sy, sw, sh, 0, 0, outWidth, outHeight);
    setBusy(true);
    out.toBlob(
      (blob) => {
        if (!aliveRef.current) return;
        setBusy(false);
        if (blob) callbacksRef.current.onCropped(blob);
        else callbacksRef.current.onError(en.photo.exportFailed);
      },
      'image/jpeg',
      JPEG_QUALITY,
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">{en.photo.cropHelp}</p>
      <div className="flex min-h-40 items-center justify-center overflow-auto rounded-control border border-line bg-bg p-2">
        {image ? (
          <canvas
            ref={canvasRef}
            role="img"
            aria-label={en.photo.canvasLabel}
            className="block h-auto max-w-full cursor-crosshair touch-none select-none rounded-[8px]"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onLostPointerCapture={handlePointerEnd}
          />
        ) : (
          <Spinner label={en.common.loading} className="h-8 w-8 text-primary" />
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => handleExport(true)} loading={busy}>
          {en.photo.useSelected}
        </Button>
        <Button variant="secondary" onClick={() => handleExport(false)} disabled={busy}>
          {en.photo.useFull}
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          {en.photo.cancel}
        </Button>
      </div>
    </div>
  );
}

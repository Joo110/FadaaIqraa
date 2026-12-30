import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, Dialog, DialogBody, DialogFooter } from '@/shared/ui';

import { cropRegion, INITIAL_VIEW, MAX_ZOOM, MIN_ZOOM, moveView, outputSize } from '../utils/crop';
import type { CropView } from '../utils/crop';

/** The longest side of a cropped picture. The API stores nothing larger than this anyway. */
const MAX_OUTPUT_DIMENSION = 2560;
const KEYBOARD_STEP = 0.04;

export interface ImageCropDialogProps {
  file: File;
  /** Width divided by height of the part to keep. */
  aspect: number;
  onCancel: () => void;
  /** The picture to upload: the cropped part, or the file itself when the whole image is used. */
  onDone: (image: Blob, fileName: string) => void;
}

interface LoadedImage {
  element: HTMLImageElement;
  width: number;
  height: number;
}

function croppedFileName(original: string, type: string): string {
  const base = original.replace(/\.[^.]+$/, '') || 'image';

  return `${base}${type === 'image/png' ? '.png' : '.jpg'}`;
}

/**
 * Lets the person choose which part of a picture is kept, in the shape the field needs. The picture is cropped in
 * the browser, so only the chosen part is uploaded; the API then stores it in its own sizes.
 */
export function ImageCropDialog({ file, aspect, onCancel, onDone }: ImageCropDialogProps) {
  const { t } = useTranslation(['admin', 'common']);
  const source = useMemo(() => URL.createObjectURL(file), [file]);
  const [image, setImage] = useState<LoadedImage | null>(null);
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState<CropView>(INITIAL_VIEW);
  const [working, setWorking] = useState(false);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const frame = useRef<HTMLDivElement>(null);

  useEffect(() => () => URL.revokeObjectURL(source), [source]);

  const region = image ? cropRegion(image.width, image.height, aspect, view) : null;

  const move = (deltaX: number, deltaY: number) => {
    if (image) {
      setView((current) => moveView(current, image.width, image.height, aspect, deltaX, deltaY));
    }
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    drag.current = { x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    const box = frame.current?.getBoundingClientRect();

    if (!start || !box || !region || !image) {
      return;
    }

    // Dragging the picture to the right shows what lies to its left, so the centre moves the other way.
    move((-(event.clientX - start.x) / box.width) * (region.width / image.width), (-(event.clientY - start.y) / box.height) * (region.height / image.height));
    drag.current = { x: event.clientX, y: event.clientY };
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const steps: Record<string, [number, number]> = {
      ArrowLeft: [-KEYBOARD_STEP, 0],
      ArrowRight: [KEYBOARD_STEP, 0],
      ArrowUp: [0, -KEYBOARD_STEP],
      ArrowDown: [0, KEYBOARD_STEP],
    };
    const step = steps[event.key];

    if (step) {
      event.preventDefault();
      move(step[0], step[1]);
    }
  };

  const crop = () => {
    if (!image || !region) {
      return;
    }

    const size = outputSize(region, MAX_OUTPUT_DIMENSION);
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    // A PNG may be transparent, which JPEG cannot keep.
    const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';

    if (!context) {
      onDone(file, file.name);
      return;
    }

    canvas.width = size.width;
    canvas.height = size.height;
    context.imageSmoothingQuality = 'high';
    context.drawImage(image.element, region.x, region.y, region.width, region.height, 0, 0, size.width, size.height);
    setWorking(true);
    canvas.toBlob(
      (blob) => {
        setWorking(false);
        onDone(blob ?? file, blob ? croppedFileName(file.name, type) : file.name);
      },
      type,
      0.92,
    );
  };

  return (
    <Dialog open onClose={onCancel} title={t('media.crop.title')} description={t('media.crop.hint')} size="lg">
      <DialogBody className="flex flex-col gap-5">
        <div
          ref={frame}
          role="group"
          aria-label={t('media.crop.area')}
          tabIndex={0}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          onKeyDown={onKeyDown}
          // The frame always has the shape that is kept. Its width gives way before its height would pass 55% of the
          // screen: a height limit alone would squash a square frame, and the picture in it.
          style={{ aspectRatio: String(aspect), width: `min(100%, calc(55dvh * ${aspect}))` }}
          className="relative mx-auto max-w-3xl cursor-grab touch-none overflow-hidden rounded-2xl bg-mist active:cursor-grabbing focus:outline-none focus-visible:ring-3 focus-visible:ring-gold/50"
        >
          <img
            src={source}
            alt=""
            draggable={false}
            onLoad={(event) => setImage({ element: event.currentTarget, width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
            onError={() => setFailed(true)}
            // The picture is laid out so that the kept region fills the frame exactly.
            style={
              image && region
                ? {
                    width: `${(image.width / region.width) * 100}%`,
                    height: `${(image.height / region.height) * 100}%`,
                    left: `${(-region.x / region.width) * 100}%`,
                    top: `${(-region.y / region.height) * 100}%`,
                  }
                : { width: '100%', height: '100%', objectFit: 'contain' }
            }
            className="pointer-events-none absolute max-w-none select-none"
          />
        </div>

        {failed ? (
          <p role="alert" className="text-base font-medium text-danger">
            {t('media.errors.unreadable')}
          </p>
        ) : (
          <label className="mx-auto flex w-full max-w-3xl flex-col gap-2 text-sm font-semibold text-ink">
            {t('media.crop.zoom')}
            <input
              type="range"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.05}
              value={view.zoom}
              disabled={!image}
              onChange={(event) => {
                const zoom = Number(event.target.value);

                if (image) {
                  setView((current) => moveView({ ...current, zoom }, image.width, image.height, aspect, 0, 0));
                }
              }}
              className="w-full accent-primary"
            />
          </label>
        )}
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={onCancel} disabled={working}>
          {t('common:actions.cancel')}
        </Button>
        <Button variant="outline" onClick={() => onDone(file, file.name)} disabled={working || failed}>
          {t('media.crop.whole')}
        </Button>
        <Button variant="primary" onClick={crop} loading={working} disabled={!image || failed}>
          {t('media.crop.apply')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

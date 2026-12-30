/** The part of an image that a crop keeps, in pixels of the image. */
export interface CropRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Where the crop sits: how far it is zoomed in, and where its centre is as a fraction of the image (0 to 1). */
export interface CropView {
  zoom: number;
  centerX: number;
  centerY: number;
}

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;
export const INITIAL_VIEW: CropView = { zoom: 1, centerX: 0.5, centerY: 0.5 };

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** The largest region of the wanted shape that fits in the image, shrunk by the zoom and kept inside the image. */
export function cropRegion(imageWidth: number, imageHeight: number, aspect: number, view: CropView): CropRegion {
  const zoom = clamp(view.zoom, MIN_ZOOM, MAX_ZOOM);
  const fullWidth = Math.min(imageWidth, imageHeight * aspect);
  const width = fullWidth / zoom;
  const height = width / aspect;
  const x = clamp(view.centerX * imageWidth - width / 2, 0, imageWidth - width);
  const y = clamp(view.centerY * imageHeight - height / 2, 0, imageHeight - height);

  return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) };
}

/** The view after dragging: the centre moves, and stops where the crop would leave the image. */
export function moveView(view: CropView, imageWidth: number, imageHeight: number, aspect: number, deltaX: number, deltaY: number): CropView {
  const region = cropRegion(imageWidth, imageHeight, aspect, view);
  const halfWidth = region.width / 2 / imageWidth;
  const halfHeight = region.height / 2 / imageHeight;

  return {
    zoom: view.zoom,
    centerX: clamp(view.centerX + deltaX, halfWidth, 1 - halfWidth),
    centerY: clamp(view.centerY + deltaY, halfHeight, 1 - halfHeight),
  };
}

/** The size of the cropped picture: the region itself, scaled down when its longer side exceeds the limit. */
export function outputSize(region: CropRegion, maxDimension: number): { width: number; height: number } {
  const longest = Math.max(region.width, region.height);
  const scale = longest > maxDimension ? maxDimension / longest : 1;

  return { width: Math.max(1, Math.round(region.width * scale)), height: Math.max(1, Math.round(region.height * scale)) };
}

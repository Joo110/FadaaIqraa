import { describe, expect, it } from 'vitest';

import { cropRegion, INITIAL_VIEW, moveView, outputSize } from './crop';

describe('crop geometry', () => {
  it('keeps the largest centred part of the wanted shape', () => {
    expect(cropRegion(4000, 3000, 16 / 9, INITIAL_VIEW)).toEqual({ x: 0, y: 375, width: 4000, height: 2250 });
    expect(cropRegion(3000, 4000, 1, INITIAL_VIEW)).toEqual({ x: 0, y: 500, width: 3000, height: 3000 });
    expect(cropRegion(1000, 1000, 1, INITIAL_VIEW)).toEqual({ x: 0, y: 0, width: 1000, height: 1000 });
  });

  it('zooms towards the centre of the view and never leaves the image', () => {
    expect(cropRegion(4000, 3000, 1, { zoom: 2, centerX: 0.5, centerY: 0.5 })).toEqual({ x: 1250, y: 750, width: 1500, height: 1500 });
    expect(cropRegion(4000, 3000, 1, { zoom: 2, centerX: 0, centerY: 0 })).toEqual({ x: 0, y: 0, width: 1500, height: 1500 });
    expect(cropRegion(4000, 3000, 1, { zoom: 2, centerX: 1, centerY: 1 })).toEqual({ x: 2500, y: 1500, width: 1500, height: 1500 });
  });

  it('ignores a zoom outside the supported range', () => {
    expect(cropRegion(1000, 1000, 1, { zoom: 0.2, centerX: 0.5, centerY: 0.5 }).width).toBe(1000);
    expect(cropRegion(1000, 1000, 1, { zoom: 40, centerX: 0.5, centerY: 0.5 }).width).toBe(250);
  });

  it('stops a drag at the edge of the image', () => {
    const start = { zoom: 2, centerX: 0.5, centerY: 0.5 };

    expect(moveView(start, 4000, 3000, 1, 0.1, 0)).toEqual({ zoom: 2, centerX: 0.6, centerY: 0.5 });
    expect(moveView(start, 4000, 3000, 1, 5, 5)).toEqual({ zoom: 2, centerX: 0.8125, centerY: 0.75 });
    expect(moveView(start, 4000, 3000, 1, -5, -5)).toEqual({ zoom: 2, centerX: 0.1875, centerY: 0.25 });
  });

  it('cannot move a crop that already spans the image in that direction', () => {
    expect(moveView(INITIAL_VIEW, 4000, 3000, 16 / 9, 0.3, 0)).toEqual({ zoom: 1, centerX: 0.5, centerY: 0.5 });
    expect(moveView(INITIAL_VIEW, 4000, 3000, 16 / 9, 0, 0.3).centerY).toBe(0.625);
  });

  it('scales the result down to the largest stored size and never up', () => {
    expect(outputSize({ x: 0, y: 0, width: 4000, height: 2250 }, 2560)).toEqual({ width: 2560, height: 1440 });
    expect(outputSize({ x: 0, y: 0, width: 800, height: 450 }, 2560)).toEqual({ width: 800, height: 450 });
    expect(outputSize({ x: 0, y: 0, width: 1000, height: 5000 }, 2560)).toEqual({ width: 512, height: 2560 });
  });
});

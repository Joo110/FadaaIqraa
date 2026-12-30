import { describe, expect, it } from 'vitest';

import { nextStateInterval } from './useLive';

const middle = () => 0.5;

describe('how often a watch page asks for the state of its broadcast', () => {
  it('asks every four seconds on air and every twelve while it waits, when the API says nothing', () => {
    expect(nextStateInterval('Live', undefined, false, middle)).toBe(4000);
    expect(nextStateInterval('Scheduled', undefined, false, middle)).toBe(12000);
    expect(nextStateInterval('Ended', undefined, false, middle)).toBe(12000);
    expect(nextStateInterval(undefined, undefined, false, middle)).toBe(12000);
  });

  it('waits as long as the API asks, which it does as the audience grows', () => {
    expect(nextStateInterval('Live', 6, false, middle)).toBe(6000);
    expect(nextStateInterval('Live', 10, false, middle)).toBe(10000);
    expect(nextStateInterval('Scheduled', 12, false, middle)).toBe(12000);
  });

  it('never asks more often than every other second nor waits longer than a minute, whatever it is told', () => {
    expect(nextStateInterval('Live', 0.2, false, middle)).toBe(2000);
    expect(nextStateInterval('Live', 3600, false, middle)).toBe(60000);
    expect(nextStateInterval('Live', -5, false, middle)).toBe(4000);
    expect(nextStateInterval('Live', Number.NaN, false, middle)).toBe(4000);
    expect(nextStateInterval('Live', Number.POSITIVE_INFINITY, false, middle)).toBe(4000);
  });

  it('slows down after a question that failed', () => {
    expect(nextStateInterval('Live', 4, true, middle)).toBe(12000);
  });

  it('spreads the questions of many pages: each wait is up to fifteen percent shorter or longer', () => {
    expect(nextStateInterval('Live', 10, false, () => 0)).toBe(8500);
    expect(nextStateInterval('Live', 10, false, () => 0.999999)).toBeGreaterThan(11490);
    expect(nextStateInterval('Live', 10, false, () => 0.999999)).toBeLessThanOrEqual(11500);

    const waits = new Set(Array.from({ length: 200 }, () => nextStateInterval('Live', 4)));

    expect(waits.size).toBeGreaterThan(50);
    expect(Math.min(...waits)).toBeGreaterThanOrEqual(3400);
    expect(Math.max(...waits)).toBeLessThanOrEqual(4600);
  });
});

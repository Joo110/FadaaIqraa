import { describe, expect, it } from 'vitest';

import { MORE_KEY, entriesThatYield } from './components/menuFit';

const KEYS = ['home', 'discover', 'documentaries', 'quran', 'knowledge', 'live', 'podcasts', 'channels', 'world', 'myLibrary'];

/** Ten entries of 100 px each and a "More" entry of 80 px, 4 px apart: 1036 px for the whole row. */
function widths(width = 100, more = 80): Map<string, number> {
  return new Map<string, number>([...KEYS.map((key): [string, number] => [key, width]), [MORE_KEY, more]]);
}

describe('which entries of the main menu fit in the row', () => {
  it('keeps every entry when the row is wide enough, to the pixel', () => {
    expect([...entriesThatYield(KEYS, widths(), 4, 1036)]).toEqual([]);
    expect([...entriesThatYield(KEYS, widths(), 4, 1400)]).toEqual([]);
  });

  it('leaves a row whole when it has no layout to measure', () => {
    expect([...entriesThatYield(KEYS, widths(), 4, 0)]).toEqual([]);
  });

  it('forgives half a pixel of rounding', () => {
    expect([...entriesThatYield(KEYS, widths(), 4, 1035.6)]).toEqual([]);
  });

  it('moves "Live" first, and counts the room that "More" itself takes', () => {
    // One pixel short. Without "Live" the row needs 9 × 100 + 80 + 9 × 4 = 1016 px.
    expect([...entriesThatYield(KEYS, widths(), 4, 1035)]).toEqual(['live']);
    expect([...entriesThatYield(KEYS, widths(), 4, 1016)]).toEqual(['live']);
    // A row where "More" is wider than the entry it replaces needs a second entry to go.
    expect([...entriesThatYield(KEYS, widths(100, 140), 4, 1035)]).toEqual(['live', 'world']);
  });

  it('lets the entries go in the agreed order as the row narrows', () => {
    expect([...entriesThatYield(KEYS, widths(), 4, 912)]).toEqual(['live', 'world']);
    expect([...entriesThatYield(KEYS, widths(), 4, 600)]).toEqual(['live', 'world', 'channels', 'podcasts', 'documentaries']);
  });

  it('never moves Home or the personal library, however narrow the row', () => {
    const yielding = entriesThatYield(KEYS, widths(), 4, 50);

    expect(yielding.has('home')).toBe(false);
    expect(yielding.has('myLibrary')).toBe(false);
    expect(yielding.size).toBe(8);
  });

  it('skips the entries the menu does not have', () => {
    const fewerKeys = KEYS.filter((key) => key !== 'live' && key !== 'world');

    // Eight entries need 828 px; without "Channels", and with "More", they need 808 px.
    expect([...entriesThatYield(fewerKeys, widths(), 4, 810)]).toEqual(['channels']);
  });
});

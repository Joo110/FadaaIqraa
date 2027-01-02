/**
 * How wide the picture of a banner is drawn: under half of a wide screen, the whole width of a narrow one.
 * `public/boot.js` repeats this value when it starts fetching the first picture early; the two have to stay equal,
 * or the browser would fetch one size for the early request and another for the page (boot-script.test.ts checks it).
 */
export const HERO_IMAGE_SIZES = '(min-width: 1024px) 45vw, 100vw';

/**
 * A cinematic banner draws its picture across the whole screen. `public/boot.js` repeats this value as well.
 */
export const HERO_COVER_SIZES = '100vw';

/**
 * Below this width a banner uses its picture for narrow screens, if it has one. `public/boot.js` uses the same
 * query when it starts fetching the first picture early.
 */
export const HERO_NARROW_QUERY = '(max-width: 767px)';

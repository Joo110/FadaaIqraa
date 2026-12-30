/**
 * How wide the picture of a banner is drawn: under half of a wide screen, the whole width of a narrow one.
 * `public/boot.js` repeats this value when it starts fetching the first picture early; the two have to stay equal,
 * or the browser would fetch one size for the early request and another for the page (boot-script.test.ts checks it).
 */
export const HERO_IMAGE_SIZES = '(min-width: 1024px) 45vw, 100vw';

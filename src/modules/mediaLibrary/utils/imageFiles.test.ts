import { describe, expect, it } from 'vitest';

import { checkImageFile, FALLBACK_LIMITS, formatBytes, responsiveSources, thumbnailUrl } from './imageFiles';

const STORED = 'https://cdn.example.test/media/2026/12/abc123/o-1600x900.webp';

describe('image files chosen for upload', () => {
  it('accepts JPG, PNG and WebP', () => {
    expect(checkImageFile({ name: 'a.jpg', type: 'image/jpeg', size: 10 })).toBeNull();
    expect(checkImageFile({ name: 'a.PNG', type: 'image/png', size: 10 })).toBeNull();
    expect(checkImageFile({ name: 'a.webp', type: 'image/webp', size: 10 })).toBeNull();
  });

  it('goes by the extension when the device gives no type', () => {
    expect(checkImageFile({ name: 'IMG_0042.JPEG', type: '', size: 10 })).toBeNull();
    expect(checkImageFile({ name: 'notes.txt', type: '', size: 10 })).toBe('type');
  });

  it('refuses other formats, whatever they are named', () => {
    expect(checkImageFile({ name: 'a.gif', type: 'image/gif', size: 10 })).toBe('type');
    expect(checkImageFile({ name: 'a.svg', type: 'image/svg+xml', size: 10 })).toBe('type');
    expect(checkImageFile({ name: 'a.jpg', type: 'application/pdf', size: 10 })).toBe('type');
  });

  it('refuses a file over the limit of the server', () => {
    const limits = { ...FALLBACK_LIMITS, maxUploadBytes: 1000, maxPixels: 1, acceptedContentTypes: ['image/jpeg'] };

    expect(checkImageFile({ name: 'a.jpg', type: 'image/jpeg', size: 1000 }, limits)).toBeNull();
    expect(checkImageFile({ name: 'a.jpg', type: 'image/jpeg', size: 1001 }, limits)).toBe('size');
    expect(checkImageFile({ name: 'a.png', type: 'image/png', size: 10 }, limits)).toBe('type');
  });
});

describe('file sizes', () => {
  it('uses the unit people know from their file manager', () => {
    expect(formatBytes(512, 'en')).toBe('512 B');
    expect(formatBytes(1536, 'en')).toBe('1.5 kB');
    expect(formatBytes(10 * 1024 * 1024, 'en')).toBe('10 MB');
    expect(formatBytes(250 * 1024, 'en')).toBe('250 kB');
  });

  it('writes the digits of the interface language', () => {
    expect(formatBytes(1536, 'ar-EG')).toBe('١٫٥ kB');
  });
});

describe('sizes of an uploaded image', () => {
  it('offers every stored width below the original, and the original itself', () => {
    expect(responsiveSources(STORED)).toEqual({
      srcSet: [
        'https://cdn.example.test/media/2026/12/abc123/w160.webp 160w',
        'https://cdn.example.test/media/2026/12/abc123/w320.webp 320w',
        'https://cdn.example.test/media/2026/12/abc123/w640.webp 640w',
        'https://cdn.example.test/media/2026/12/abc123/w960.webp 960w',
        'https://cdn.example.test/media/2026/12/abc123/w1280.webp 1280w',
        `${STORED} 1600w`,
      ].join(', '),
      width: 1600,
      height: 900,
    });
  });

  it('offers only the original for a small image', () => {
    expect(responsiveSources('/media/2026/12/abc/o-120x120.webp')).toEqual({ srcSet: '/media/2026/12/abc/o-120x120.webp 120w', width: 120, height: 120 });
  });

  it('leaves any other address alone', () => {
    expect(responsiveSources('https://example.test/images/cover.jpg')).toBeNull();
    expect(responsiveSources('https://example.test/o-12x12.png')).toBeNull();
    expect(responsiveSources(null)).toBeNull();
    expect(responsiveSources('')).toBeNull();
  });

  it('picks the smallest copy that is wide enough for a thumbnail', () => {
    expect(thumbnailUrl(STORED, 320)).toBe('https://cdn.example.test/media/2026/12/abc123/w320.webp');
    expect(thumbnailUrl(STORED, 200)).toBe('https://cdn.example.test/media/2026/12/abc123/w320.webp');
    expect(thumbnailUrl(STORED, 1500)).toBe(STORED);
    expect(thumbnailUrl('/media/2026/12/abc/o-120x120.webp', 320)).toBe('/media/2026/12/abc/o-120x120.webp');
    expect(thumbnailUrl('https://example.test/images/cover.jpg', 320)).toBe('https://example.test/images/cover.jpg');
  });
});

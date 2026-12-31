import { describe, expect, it } from 'vitest';

import { detectProvider } from '@/modules/live/utils/externalStream';

import examples from './externalStreams.fixture.json';
import { isEmbeddedSource, resolveMediaSource } from './mediaSource';

describe('what the players do with an address', () => {
  // When the site and the API share one origin, the API base is empty and the platform's own addresses are
  // site-relative. They must play; what is not an address at all must still be refused.
  it("reads the platform's own site-relative addresses against the page", () => {
    expect(resolveMediaSource('/api/v1/live/f2a553bb-9b59-44bd-6f1a-08df665fc557/index.m3u8?v=abc123')).toEqual({
      kind: 'hls',
      url: '/api/v1/live/f2a553bb-9b59-44bd-6f1a-08df665fc557/index.m3u8?v=abc123',
    });
    expect(resolveMediaSource('/media/live/0f3a/index-42.m3u8')).toEqual({ kind: 'hls', url: '/media/live/0f3a/index-42.m3u8' });
    expect(resolveMediaSource('/media/files/talk.mp3')).toEqual({ kind: 'file', url: '/media/files/talk.mp3' });
    expect(resolveMediaSource('/watch?v=aqz-KE-bpKQ')).toEqual({ kind: 'file', url: '/watch?v=aqz-KE-bpKQ' });
  });

  it.each([
    ['https://www.youtube.com/watch?v=aqz-KE-bpKQ', 'https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ?playsinline=1'],
    ['https://youtu.be/aqz-KE-bpKQ?t=30', 'https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ?playsinline=1'],
    ['https://www.youtube.com/live/aqz-KE-bpKQ', 'https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ?playsinline=1'],
    ['https://m.youtube.com/shorts/aqz-KE-bpKQ', 'https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ?playsinline=1'],
  ])('shows %s in the frame of YouTube without cookies, inside the page on a phone', (address, frame) => {
    const source = resolveMediaSource(address);

    expect(source).toEqual({ kind: 'youtube', embedUrl: frame, originalUrl: address });
    expect(isEmbeddedSource(source)).toBe(true);
  });

  it.each([
    ['https://vimeo.com/76979871', 'https://player.vimeo.com/video/76979871'],
    ['https://player.vimeo.com/video/76979871', 'https://player.vimeo.com/video/76979871'],
    ['https://vimeo.com/76979871/abcdef0123', 'https://player.vimeo.com/video/76979871?h=abcdef0123'],
    ['https://vimeo.com/76979871?h=abcdef0123', 'https://player.vimeo.com/video/76979871?h=abcdef0123'],
    ['https://vimeo.com/event/4123456', 'https://vimeo.com/event/4123456/embed'],
    ['https://vimeo.com/channels/staffpicks/76979871', 'https://player.vimeo.com/video/76979871'],
  ])('shows %s in the frame of Vimeo', (address, frame) => {
    expect(resolveMediaSource(address)).toEqual({ kind: 'vimeo', embedUrl: frame, originalUrl: address });
  });

  it.each([
    ['https://vimeo.com/event/4123456/abcdef0123', 'https://vimeo.com/event/4123456/embed/abcdef0123'],
    ['https://vimeo.com/event/4123456/embed/abcdef0123', 'https://vimeo.com/event/4123456/embed/abcdef0123'],
  ])('keeps the private part of the unlisted Vimeo event %s, without which Vimeo shows it to nobody', (address, frame) => {
    expect(resolveMediaSource(address)).toEqual({ kind: 'vimeo', embedUrl: frame, originalUrl: address });
  });

  it('takes the video of a Vimeo showcase or album, not the number of the collection', () => {
    expect(resolveMediaSource('https://vimeo.com/showcase/9876543/video/76979871')).toMatchObject({ embedUrl: 'https://player.vimeo.com/video/76979871' });
    expect(resolveMediaSource('https://vimeo.com/album/9876543/video/76979871')).toMatchObject({ embedUrl: 'https://player.vimeo.com/video/76979871' });
    expect(resolveMediaSource('https://vimeo.com/showcase/9876543')?.kind).toBe('file');
  });

  it('plays HLS streams and media files itself', () => {
    expect(resolveMediaSource('https://cdn.example.org/live/index.m3u8?token=1')).toEqual({ kind: 'hls', url: 'https://cdn.example.org/live/index.m3u8?token=1' });
    expect(resolveMediaSource(' https://cdn.example.org/talk.MP4 ')).toEqual({ kind: 'file', url: 'https://cdn.example.org/talk.MP4' });
    expect(isEmbeddedSource(resolveMediaSource('https://cdn.example.org/talk.mp4'))).toBe(false);
  });

  it.each(['', '   ', 'not an address', 'ftp://example.org/stream.m3u8', 'javascript:alert(1)', null, undefined])('refuses %j', (address) => {
    expect(resolveMediaSource(address)).toBeNull();
  });

  it('does not take a page of Vimeo or YouTube without a video for one', () => {
    expect(resolveMediaSource('https://vimeo.com/about')?.kind).toBe('file');
    expect(resolveMediaSource('https://www.youtube.com/feed/library')?.kind).toBe('file');
    expect(resolveMediaSource('https://www.youtube.com/watch?v=<script>')?.kind).toBe('file');
  });
});

describe('what an external broadcast address is recognised as', () => {
  it.each([
    ['https://cdn.example.org/live/index.m3u8', 'Hls'],
    ['https://www.youtube.com/watch?v=aqz-KE-bpKQ', 'YouTube'],
    ['https://vimeo.com/event/4123456', 'Vimeo'],
    ['https://cdn.example.org/recordings/friday.mp4', 'File'],
    ['https://cdn.example.org/recordings/friday.MP3?download=1', 'File'],
  ])('%s is %s', (address, provider) => {
    expect(detectProvider(address)).toBe(provider);
  });

  it.each(['https://example.org/watch-us-live', 'https://example.org/stream.php', 'https://vimeo.com/about', 'rtmp://example.org/live', '', null])(
    'refuses %j, as the API does',
    (address) => {
      expect(detectProvider(address)).toBeNull();
    },
  );
});

// The same list is checked by the tests of the API (tests/FadaaIqraa.UnitTests/Fixtures/external-streams.json): an
// address that the dashboard may store is always one the watch page can show, and the other way round.
describe('the list of example addresses that the API is checked against as well', () => {
  it('is long enough to mean something', () => {
    expect(examples.length).toBeGreaterThanOrEqual(60);
  });

  it.each(examples)('$url is $provider', ({ url, provider, embed }) => {
    const source = resolveMediaSource(url);

    expect(detectProvider(url)).toBe(provider);
    expect(source && isEmbeddedSource(source) ? source.embedUrl : null).toBe(embed);
    expect(source !== null && isEmbeddedSource(source)).toBe(provider === 'YouTube' || provider === 'Vimeo');
  });
});

import { describe, expect, it } from 'vitest';

import type { MediaLimits } from '../types/media.types';
import { FALLBACK_LIMITS } from './imageFiles';
import { checkMediaFile, fileNameOf, MEDIA_FILE_ACCEPT, parseDuration } from './mediaFiles';

const limits: MediaLimits = { ...FALLBACK_LIMITS, maxFileUploadBytes: 1000, acceptedAudioTypes: ['audio/mpeg', 'audio/mp4'], acceptedVideoTypes: ['video/mp4', 'video/webm'] };

function file(name: string, type: string, size = 500) {
  return { name, type, size };
}

describe('first check of an audio or video file', () => {
  it('accepts the formats the API accepts', () => {
    expect(checkMediaFile(file('talk.mp3', 'audio/mpeg'), 'Audio', limits)).toBeNull();
    expect(checkMediaFile(file('talk.mp4', 'video/mp4'), 'Video', limits)).toBeNull();
  });

  it('goes by the extension when the browser does not name the type', () => {
    expect(checkMediaFile(file('TALK.M4A', ''), 'Audio', limits)).toBeNull();
    expect(checkMediaFile(file('clip.mov', 'application/octet-stream'), 'Video', limits)).toBeNull();
  });

  it('takes a Matroska file only where videos are converted, since few browsers play the file itself', () => {
    expect(checkMediaFile(file('film.mkv', 'video/x-matroska'), 'Video', { ...limits, videoProcessing: true })).toBeNull();
    expect(checkMediaFile(file('FILM.MKV', ''), 'Video', { ...limits, videoProcessing: true })).toBeNull();
    expect(checkMediaFile(file('film.mkv', 'video/x-matroska'), 'Video', { ...limits, videoProcessing: false })).toBe('type');
    expect(checkMediaFile(file('film.mkv', ''), 'Video', { ...limits, videoProcessing: false })).toBe('type');
    expect(MEDIA_FILE_ACCEPT.Video).toContain('.mkv');
  });

  it('goes by the type when the name has no known extension', () => {
    expect(checkMediaFile(file('recording', 'audio/x-wav'), 'Audio', limits)).toBeNull();
  });

  it('refuses a file of another kind before it is uploaded', () => {
    expect(checkMediaFile(file('cover.jpg', 'image/jpeg'), 'Audio', limits)).toBe('type');
    expect(checkMediaFile(file('talk.mp3', 'audio/mpeg'), 'Video', limits)).toBe('type');
    expect(checkMediaFile(file('notes.pdf', 'application/pdf'), 'Video', limits)).toBe('type');
  });

  it('refuses a file that is larger than the API takes', () => {
    expect(checkMediaFile(file('talk.mp3', 'audio/mpeg', 1001), 'Audio', limits)).toBe('size');
    expect(checkMediaFile(file('talk.mp3', 'audio/mpeg', 1000), 'Audio', limits)).toBeNull();
  });

  it('tells the file dialog what to offer', () => {
    expect(MEDIA_FILE_ACCEPT.Audio).toContain('audio/*');
    expect(MEDIA_FILE_ACCEPT.Audio).toContain('.mp3');
    expect(MEDIA_FILE_ACCEPT.Video).toContain('video/mp4');
    expect(MEDIA_FILE_ACCEPT.Video).not.toContain('audio/*');
  });
});

describe('length of a recording as someone types it', () => {
  it.each([
    ['45', 45],
    ['12:30', 750],
    ['1:05:30', 3930],
    [' 0:06 ', 6],
    ['90:00', 5400],
  ])('reads %s as %i seconds', (text, seconds) => {
    expect(parseDuration(text)).toBe(seconds);
  });

  it.each(['', 'abc', '12:75', '1:60:00', '1:2:3:4', '-5', '12.5', '5 minutes'])('does not read %j', (text) => {
    expect(parseDuration(text)).toBeNull();
  });
});

describe('name of a stored file', () => {
  it('is the last part of its address, readable', () => {
    expect(fileNameOf('https://media.example.org/2026/12/abc/media.mp3')).toBe('media.mp3');
    expect(fileNameOf('https://media.example.org/files/%D8%AF%D8%B1%D8%B3.mp4?v=2')).toBe('درس.mp4');
  });

  it('is the text itself when it is not an address', () => {
    expect(fileNameOf('talk.mp3')).toBe('talk.mp3');
    expect(fileNameOf('https://media.example.org/')).toBe('https://media.example.org/');
  });
});

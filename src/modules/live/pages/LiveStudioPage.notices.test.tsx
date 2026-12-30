import { screen } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import arAdmin from '@/i18n/locales/ar/admin.json';
import { createApiMock, finishApiMock, ok, renderApp, signInAs, users } from '@/test/harness';
import { adminBroadcast } from '@/test/podcastApi';

import type { useStudio } from '../studio/useStudio';

const S = arAdmin.studio;

type Studio = ReturnType<typeof useStudio>;

/** What the studio hook reports while a broadcast is on air and all is well. A test changes what it is about. */
const studio = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));

vi.mock('../studio/useStudio', () => ({ useStudio: () => studio.current }));

function onAir(overrides: Partial<Studio> = {}): void {
  const action = vi.fn(async () => undefined);
  const stream = { getTracks: () => [], getVideoTracks: () => [], getAudioTracks: () => [] } as unknown as MediaStream;
  const state: Studio = {
    support: 'ok',
    access: 'granted',
    cameras: [{ id: 'cam-1', label: 'الكاميرا الأمامية' }],
    microphones: [{ id: 'mic-1', label: 'الميكروفون' }],
    choice: { cameraId: 'cam-1', microphoneId: 'mic-1', qualityId: 'standard' },
    stream,
    hasCamera: true,
    hasMicrophone: true,
    sendsOpusSound: false,
    backlogSeconds: 0,
    cameraOn: true,
    microphoneOn: true,
    phase: 'live',
    failure: null,
    monitor: null,
    startedAt: '2026-12-30T10:00:00Z',
    onAir: true,
    enable: action,
    choose: vi.fn(),
    watchPreview: vi.fn(),
    toggleCamera: vi.fn(),
    toggleMicrophone: vi.fn(),
    goLive: action,
    stop: action,
    ...overrides,
  };

  studio.current = state as unknown as Record<string, unknown>;
}

describe('what the studio tells the person who broadcasts', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    mock.onGet('/admin/live-broadcasts/b1').reply(200, ok(adminBroadcast('b1', { title: 'درس الأحد', status: 'Live', startedAt: '2026-12-30T10:00:00Z' })));
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
  });

  afterEach(() => {
    mock.restore();
  });

  it('says nothing about the connection while the broadcast keeps up', async () => {
    onAir({ backlogSeconds: 4 });
    renderApp('/admin/live/b1/studio');

    expect(await screen.findByRole('button', { name: S.stop })).toBeInTheDocument();
    expect(screen.queryByText(/{{duration}}|0:04/)).not.toBeInTheDocument();
    expect(screen.queryByText(S.opusNotice)).not.toBeInTheDocument();
  });

  it('says how much of the broadcast waits once the connection is too slow, and what helps', async () => {
    onAir({ backlogSeconds: 75, phase: 'reconnecting' });
    renderApp('/admin/live/b1/studio');

    expect(await screen.findByText(S.behind.replace('{{duration}}', '1:15'))).toBeInTheDocument();
  });

  it('warns that this browser sends sound that older iPhones and iPads cannot play', async () => {
    onAir({ sendsOpusSound: true, phase: 'idle', onAir: false });
    renderApp('/admin/live/b1/studio');

    expect(await screen.findByText(S.opusNotice)).toBeInTheDocument();
  });
});

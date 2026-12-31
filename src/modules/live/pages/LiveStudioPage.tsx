import { ArrowLeft, ExternalLink, Eye, Mic, MicOff, Radio, Square, Video, VideoOff } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { AdminCard, AdminPage, DetailList } from '@/shared/components/admin/AdminPage';
import { FormNotice } from '@/shared/components/admin/FormSection';
import { QueryState } from '@/shared/components/QueryState';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Badge, Button, ConfirmDialog, LinkButton, SelectField } from '@/shared/ui';
import type { BadgeTone } from '@/shared/ui';
import { cn } from '@/shared/utils/cn';
import { formatDuration } from '@/shared/utils/format';

import { LiveChatPanel } from '../chat/LiveChatPanel';
import { ConvertRecordingDialog } from '../components/BroadcastDialogs';
import { useAdminBroadcast } from '../hooks/useAdminLive';
import { STUDIO_QUALITIES } from '../studio/broadcaster';
import type { BroadcastPhase, StudioQualityId } from '../studio/broadcaster';
import { useStudio } from '../studio/useStudio';
import type { AdminLiveBroadcast } from '../types/live.types';

const PHASE_TONES: Readonly<Record<BroadcastPhase, BadgeTone>> = {
  idle: 'neutral',
  starting: 'amber',
  live: 'live',
  reconnecting: 'amber',
  stopping: 'amber',
  ended: 'neutral',
  failed: 'red',
};

/** From how many seconds of waiting parts on the studio says that the connection is too slow. */
const BACKLOG_NOTICE_SECONDS = 5;

function isQualityId(value: string): value is StudioQualityId {
  return STUDIO_QUALITIES.some((quality) => quality.id === value);
}

/** How long the broadcast has been on air, counted by the clock of this device. */
function useElapsedSeconds(startedAt: string | null, running: boolean): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!running) {
      return;
    }

    const timer = window.setInterval(() => setNow(Date.now()), 1000);

    return () => window.clearInterval(timer);
  }, [running]);

  return startedAt ? Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 1000)) : 0;
}

function BackToBroadcasts() {
  const { t } = useTranslation('admin');

  return (
    <LinkButton to="/admin/live" variant="outline" icon={<ArrowLeft aria-hidden="true" className="size-5 rtl:rotate-180" />}>
      {t('studio.back')}
    </LinkButton>
  );
}

/** What is left to do once a broadcast is over: its recording can join a podcast. */
function EndedBroadcast({ broadcast }: { broadcast: AdminLiveBroadcast }) {
  const { t } = useTranslation(['admin', 'common']);
  const permissions = usePermissions();
  const [converting, setConverting] = useState(false);
  const duration = formatDuration(broadcast.recordingDurationSeconds);

  return (
    <AdminCard title={t('studio.phases.ended')}>
      <p className="text-base text-ink">{broadcast.recordingUrl ? t('studio.recordingReady', { duration: duration ?? '—' }) : t('studio.noRecording')}</p>
      <div className="flex flex-wrap gap-3">
        {broadcast.recordingUrl && !broadcast.episodeId && permissions.has(PERMISSIONS.podcastsManage) ? (
          <Button variant="primary" onClick={() => setConverting(true)}>
            {t('live.convert')}
          </Button>
        ) : null}
        {broadcast.episodeId && broadcast.episodePodcastId ? (
          <LinkButton to={`/admin/podcasts/${broadcast.episodePodcastId}`} variant="primary">
            {t('live.openEpisode')}
          </LinkButton>
        ) : null}
        {broadcast.isPublished ? (
          <LinkButton to={`/live/${encodeURIComponent(broadcast.slug)}`} variant="outline" icon={<ExternalLink aria-hidden="true" className="size-5" />}>
            {t('live.publicPage')}
          </LinkButton>
        ) : null}
      </div>
      {converting ? <ConvertRecordingDialog broadcast={broadcast} onClose={() => setConverting(false)} /> : null}
    </AdminCard>
  );
}

function Studio({ broadcast }: { broadcast: AdminLiveBroadcast }) {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const studio = useStudio(broadcast.id);
  const preview = useRef<HTMLVideoElement | null>(null);
  const { watchPreview } = studio;
  // The studio hook listens to the preview as well: it tells at once when the camera changes the size of its picture.
  const attachPreview = useCallback(
    (video: HTMLVideoElement | null) => {
      preview.current = video;
      watchPreview(video);
    },
    [watchPreview],
  );
  const [confirmStop, setConfirmStop] = useState(false);
  const elapsed = useElapsedSeconds(studio.startedAt, studio.onAir);
  const busy = studio.phase === 'starting' || studio.phase === 'stopping';
  // Shown from the start for a broadcast that another window, or this page before a reload, put on air.
  const alreadyOnAir = broadcast.status === 'Live' && studio.phase === 'idle';

  useEffect(() => {
    const video = preview.current;

    if (video && video.srcObject !== studio.stream) {
      video.srcObject = studio.stream;
    }
  }, [studio.stream]);

  if (studio.support !== 'ok') {
    return (
      <FormNotice>
        <strong className="block">{t('studio.unsupportedTitle')}</strong>
        {studio.support === 'insecure' ? t('studio.insecure') : t('studio.unsupportedBody')}
      </FormNotice>
    );
  }

  const failureText = studio.failure ? t(`studio.failures.${studio.failure}`) : null;
  const viewers = studio.monitor?.viewers ?? broadcast.viewers;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <AdminCard>
        <div className="player-fits-screen relative aspect-video w-full overflow-hidden rounded-2xl bg-black">
          <video ref={attachPreview} muted autoPlay playsInline aria-label={t('studio.preview')} className={cn('size-full object-contain', !studio.cameraOn && 'opacity-0')} />
          {!studio.stream || !studio.hasCamera || !studio.cameraOn ? (
            <span className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-on-deep-muted">
              <VideoOff aria-hidden="true" className="size-12" />
              <span className="text-base">{studio.stream ? t('studio.cameraIsOff') : t('studio.noPreview')}</span>
            </span>
          ) : null}
          <div className="absolute start-3 top-3 flex flex-wrap items-center gap-2">
            <Badge tone={PHASE_TONES[studio.phase]}>
              <span role="status">{t(`studio.phases.${studio.phase}`)}</span>
            </Badge>
            {studio.onAir ? (
              <span dir="ltr" className="rounded-full bg-deep/95 px-2.5 py-1 text-sm font-semibold text-white">
                {formatDuration(elapsed) ?? '0:00'}
              </span>
            ) : null}
          </div>
          {studio.onAir ? (
            <span className="absolute end-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-deep/95 px-2.5 py-1 text-sm font-semibold text-white">
              <Eye aria-hidden="true" className="size-4" />
              <span className="sr-only">{t('live.viewers')}</span>
              {format.number(viewers)}
            </span>
          ) : null}
        </div>

        {failureText ? (
          <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-base font-medium text-danger">
            {failureText}
          </p>
        ) : null}
        {alreadyOnAir && !studio.failure ? <FormNotice tone="info">{t('studio.alreadyOnAir')}</FormNotice> : null}
        {/* Parts of the broadcast that pile up mean an upload that is slower than the picture: said before it shows. */}
        {studio.backlogSeconds >= BACKLOG_NOTICE_SECONDS ? (
          <FormNotice>{t('studio.behind', { duration: formatDuration(studio.backlogSeconds) ?? '0:00' })}</FormNotice>
        ) : null}
        {studio.sendsOpusSound ? <FormNotice tone="info">{t('studio.opusNotice')}</FormNotice> : null}
        {studio.access === 'denied' ? <FormNotice>{t('studio.accessDenied')}</FormNotice> : null}
        {studio.access === 'missing' ? <FormNotice>{t('studio.noDevices')}</FormNotice> : null}
        {studio.access === 'busy' ? <FormNotice>{t('studio.deviceBusy')}</FormNotice> : null}

        {/* On a phone the two switches share a row and the main button fills the next one: easy to reach with a thumb. */}
        <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center">
          {studio.stream ? (
            <>
              <Button
                variant="outline"
                aria-pressed={studio.cameraOn}
                disabled={!studio.hasCamera}
                icon={studio.cameraOn ? <Video aria-hidden="true" className="size-5" /> : <VideoOff aria-hidden="true" className="size-5" />}
                onClick={studio.toggleCamera}
              >
                {studio.cameraOn ? t('studio.cameraOff') : t('studio.cameraOn')}
              </Button>
              <Button
                variant="outline"
                aria-pressed={studio.microphoneOn}
                disabled={!studio.hasMicrophone}
                icon={studio.microphoneOn ? <Mic aria-hidden="true" className="size-5" /> : <MicOff aria-hidden="true" className="size-5" />}
                onClick={studio.toggleMicrophone}
              >
                {studio.microphoneOn ? t('studio.microphoneOff') : t('studio.microphoneOn')}
              </Button>
            </>
          ) : (
            <Button variant="primary" className="col-span-2" loading={studio.access === 'asking'} icon={<Video aria-hidden="true" className="size-5" />} onClick={() => void studio.enable()}>
              {t('studio.enable')}
            </Button>
          )}

          <span className="hidden flex-1 sm:block" />

          {studio.onAir || studio.phase === 'stopping' ? (
            <Button variant="danger" className="col-span-2" loading={studio.phase === 'stopping'} icon={<Square aria-hidden="true" className="size-5" />} onClick={() => setConfirmStop(true)}>
              {t('studio.stop')}
            </Button>
          ) : studio.phase !== 'ended' ? (
            <Button
              variant="primary"
              size="lg"
              className="col-span-2"
              disabled={!studio.stream}
              loading={busy}
              icon={<Radio aria-hidden="true" className="size-5" />}
              onClick={() => void studio.goLive(alreadyOnAir || studio.failure === 'inProgress')}
            >
              {alreadyOnAir || studio.failure === 'inProgress' ? t('studio.continueHere') : t('studio.goLive')}
            </Button>
          ) : null}
        </div>
        {!studio.stream && studio.access === 'unknown' ? <p className="text-sm text-ink-muted">{t('studio.enableHint')}</p> : null}
        {studio.stream && studio.phase === 'idle' && !alreadyOnAir ? <p className="text-sm text-ink-muted">{t('studio.goLiveHint')}</p> : null}
      </AdminCard>

      <div className="flex flex-col gap-6">
        <AdminCard title={t('studio.devices')}>
          <SelectField
            label={t('studio.camera')}
            value={studio.choice.cameraId}
            disabled={studio.cameras.length === 0 || busy}
            onChange={(event) => studio.choose({ cameraId: event.target.value })}
            options={studio.cameras.map((device) => ({ value: device.id, label: device.label }))}
            placeholder={studio.cameras.length === 0 ? t('common:fields.none') : undefined}
          />
          <SelectField
            label={t('studio.microphone')}
            value={studio.choice.microphoneId}
            disabled={studio.microphones.length === 0 || busy}
            onChange={(event) => studio.choose({ microphoneId: event.target.value })}
            options={studio.microphones.map((device) => ({ value: device.id, label: device.label }))}
            placeholder={studio.microphones.length === 0 ? t('common:fields.none') : undefined}
          />
          <SelectField
            label={t('studio.quality')}
            value={studio.choice.qualityId}
            disabled={busy}
            hint={studio.onAir ? t('studio.changeHint') : undefined}
            onChange={(event) => {
              if (isQualityId(event.target.value)) {
                studio.choose({ qualityId: event.target.value });
              }
            }}
            options={STUDIO_QUALITIES.map((quality) => ({ value: quality.id, label: t(`studio.qualities.${quality.id}`) }))}
          />
        </AdminCard>

        <AdminCard title={t('live.details')}>
          <DetailList
            items={[
              { label: t('common:fields.status'), value: t(`studio.phases.${studio.phase}`) },
              { label: t('live.viewers'), value: studio.onAir ? format.number(viewers) : '—' },
              { label: t('studio.mostViewers'), value: format.number(Math.max(studio.monitor?.peakViewers ?? 0, broadcast.peakViewers)) },
              { label: t('live.recording'), value: broadcast.recordingEnabled ? t('studio.recordingOn') : t('studio.recordingOff') },
            ]}
          />
          {broadcast.isPublished || studio.onAir ? (
            <a
              href={`/live/${encodeURIComponent(broadcast.slug)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 self-start text-base font-semibold text-primary hover:underline"
            >
              <ExternalLink aria-hidden="true" className="size-5" />
              {t('live.publicPage')}
              <span className="sr-only">{t('common:a11y.externalLink')}</span>
            </a>
          ) : null}
        </AdminCard>

        {/* The presenter reads the conversation here, without opening the public page beside the studio. */}
        {broadcast.chatEnabled ? (
          <LiveChatPanel
            broadcastId={broadcast.id}
            phase={broadcast.status === 'Ended' ? 'ended' : studio.onAir || broadcast.status === 'Live' ? 'live' : 'upcoming'}
            className="h-[28rem]"
          />
        ) : null}
      </div>

      <ConfirmDialog
        open={confirmStop}
        title={t('studio.stopTitle')}
        body={t('studio.stopBody')}
        confirmLabel={t('studio.stop')}
        loading={studio.phase === 'stopping'}
        onCancel={() => setConfirmStop(false)}
        onConfirm={() => {
          setConfirmStop(false);
          void studio.stop();
        }}
      />
    </div>
  );
}

function StudioView({ broadcast }: { broadcast: AdminLiveBroadcast }) {
  const { t } = useTranslation('admin');

  return (
    <AdminPage title={broadcast.title} description={t('studio.subtitle')} actions={<BackToBroadcasts />}>
      {broadcast.status === 'Ended' ? (
        <EndedBroadcast broadcast={broadcast} />
      ) : broadcast.source === 'External' ? (
        <FormNotice tone="info">{t('studio.externalNotice')}</FormNotice>
      ) : (
        <Studio broadcast={broadcast} />
      )}
    </AdminPage>
  );
}

/**
 * The live studio: the camera and microphone of this device, sent to the platform for as long as the page stays
 * open. Everything is done in the browser; no broadcasting program is needed.
 */
export function LiveStudioPage() {
  const { id } = useParams();
  const broadcast = useAdminBroadcast(id);

  return (
    <QueryState detail query={broadcast}>
      {(data) => <StudioView broadcast={data} />}
    </QueryState>
  );
}

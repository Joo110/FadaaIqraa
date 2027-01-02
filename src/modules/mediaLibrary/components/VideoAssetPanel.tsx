import { Check, RefreshCw, Subtitles, Trash2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { useContentLanguages } from '@/modules/platform/hooks/usePlatform';
import { FormNotice } from '@/shared/components/admin/FormSection';
import { toApiError } from '@/shared/api';
import { useErrorMessage } from '@/shared/hooks/useErrorMessage';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Badge, Button, CheckboxField, IconButton, SelectField, TextField } from '@/shared/ui';
import { cn } from '@/shared/utils/cn';

import { useAddTextTrack, useMediaLimits, useRemoveTextTrack, useReprocessMedia, useSetMediaPoster } from '../hooks/useMediaLibrary';
import { TEXT_TRACK_KINDS } from '../types/media.types';
import type { MediaAssetDetails, TextTrackKind } from '../types/media.types';
import { formatBytes } from '../utils/imageFiles';

const TRACK_ACCEPT = '.vtt,.srt,text/vtt,application/x-subrip';
const LABEL_LIMIT = 100;

/** The reasons of the API for refusing a subtitle file, and the sentence of the interface for each. */
const TRACK_REASONS = {
  track_unreadable: 'media.video.trackUnreadable',
  track_exists: 'media.video.trackExists',
  too_many_tracks: 'media.video.trackLimit',
  file_too_large: 'media.video.trackTooLarge',
} as const;

function ConversionState({ asset, canManage }: { asset: MediaAssetDetails; canManage: boolean }) {
  const { t } = useTranslation('admin');
  const format = useFormatters();
  const limits = useMediaLimits();
  const reprocess = useReprocessMedia();

  const again = canManage && limits.videoProcessing && asset.processingStatus !== 'Processing' ? (
    <Button
      variant="outline"
      size="sm"
      className="self-start"
      loading={reprocess.isPending}
      icon={<RefreshCw aria-hidden="true" className="size-4" />}
      onClick={() => reprocess.mutate(asset.id)}
    >
      {asset.processingStatus === 'None' ? t('media.video.convert') : t('media.video.convertAgain')}
    </Button>
  ) : null;

  if (asset.processingStatus === 'Processing') {
    return (
      <div className="flex flex-col gap-2">
        <p role="status" className="text-base font-semibold text-ink">
          {t('media.video.processing', { percent: format.number(asset.processingProgress) })}
        </p>
        <progress aria-label={t('media.video.progressLabel')} value={asset.processingProgress} max={100} className="h-2 w-full overflow-hidden rounded-full accent-primary" />
        <p className="text-sm text-ink-muted">{t('media.video.processingHint')}</p>
      </div>
    );
  }

  if (asset.processingStatus === 'Failed') {
    return (
      <div className="flex flex-col gap-3">
        <p role="alert" className="rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-base text-danger">
          <span className="font-bold">{t('media.video.failed')}</span> <bdi dir="auto">{asset.processingError}</bdi>
        </p>
        {again}
      </div>
    );
  }

  if (asset.processingStatus === 'Ready') {
    return (
      <div className="flex flex-col gap-3">
        <p className="flex flex-wrap items-center gap-2 text-base font-semibold text-ink">
          {t('media.video.ready')}
          {asset.renditions.map((height) => (
            <Badge key={height} tone="green">
              <bdi dir="ltr">{height}p</bdi>
            </Badge>
          ))}
        </p>
        {again}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <FormNotice tone="info">{limits.videoProcessing ? t('media.video.original') : t('media.video.originalNoConversion')}</FormNotice>
      {again}
    </div>
  );
}

function PosterChooser({ asset, canManage }: { asset: MediaAssetDetails; canManage: boolean }) {
  const { t } = useTranslation('admin');
  const format = useFormatters();
  const setPoster = useSetMediaPoster();

  if (asset.stillUrls.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="video-poster-heading" className="flex flex-col gap-3">
      <h3 id="video-poster-heading" className="text-lg font-bold text-primary">
        {t('media.video.poster')}
      </h3>
      <p className="text-sm text-ink-muted">{t('media.video.posterHint')}</p>
      <ul className="grid grid-cols-4 gap-2">
        {asset.stillUrls.map((url, index) => {
          const chosen = url === asset.posterUrl;

          return (
            <li key={url}>
              <button
                type="button"
                disabled={!canManage || setPoster.isPending}
                aria-pressed={chosen}
                aria-label={t('media.video.posterChoose', { number: format.number(index + 1) })}
                onClick={() => (chosen ? undefined : setPoster.mutate({ id: asset.id, still: index + 1 }))}
                className={cn(
                  'relative block w-full overflow-hidden rounded-xl border-2 bg-deep transition focus:outline-none focus-visible:ring-3 focus-visible:ring-gold/50',
                  chosen ? 'border-primary' : 'border-transparent hover:border-primary/50',
                )}
              >
                <img src={url} alt="" loading="lazy" className="aspect-video w-full object-cover" />
                {chosen ? (
                  <span className="absolute end-1 top-1 flex size-6 items-center justify-center rounded-full bg-primary text-white">
                    <Check aria-hidden="true" className="size-4" />
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function TextTracks({ asset, canManage }: { asset: MediaAssetDetails; canManage: boolean }) {
  const { t, i18n } = useTranslation(['admin', 'common']);
  const describeError = useErrorMessage();
  const limits = useMediaLimits();
  const languages = useContentLanguages();
  const add = useAddTextTrack();
  const remove = useRemoveTextTrack();
  const fileInput = useRef<HTMLInputElement>(null);
  const [languageCode, setLanguageCode] = useState('');
  const [label, setLabel] = useState('');
  const [kind, setKind] = useState<TextTrackKind>('Subtitles');
  const [isDefault, setIsDefault] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';

    if (!file) {
      return;
    }

    if (file.size > limits.maxTextTrackBytes) {
      setError(t('media.video.trackTooLarge', { size: formatBytes(limits.maxTextTrackBytes, i18n.language) }));
      return;
    }

    setError(null);
    add.mutate(
      { id: asset.id, input: { file, languageCode, label: label.trim() || null, kind, isDefault } },
      {
        onSuccess: () => {
          setLabel('');
          setIsDefault(false);
          setLanguageCode('');
        },
        onError: (failure) => {
          const apiError = toApiError(failure);
          const codes = [apiError.code, ...Object.values(apiError.fieldErrorCodes).flat()];
          const known = codes.find((code): code is keyof typeof TRACK_REASONS => code in TRACK_REASONS);

          setError(known ? t(TRACK_REASONS[known], { size: formatBytes(limits.maxTextTrackBytes, i18n.language) }) : describeError(apiError).message);
        },
      },
    );
  };

  return (
    <section aria-labelledby="video-tracks-heading" className="flex flex-col gap-3">
      <h3 id="video-tracks-heading" className="flex items-center gap-2 text-lg font-bold text-primary">
        <Subtitles aria-hidden="true" className="size-5" />
        {t('media.video.tracks')}
      </h3>
      {asset.textTracks.length === 0 ? (
        <p className="text-base text-ink-muted">{t('media.video.noTracks')}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {asset.textTracks.map((track) => (
            <li key={track.id} className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2">
              <span className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                <bdi className="font-semibold text-ink">{track.label}</bdi>
                <Badge tone="neutral">
                  <bdi dir="ltr">{track.languageCode}</bdi>
                </Badge>
                <Badge tone="neutral">{t(`media.video.trackKinds.${track.kind}`)}</Badge>
                {track.isDefault ? <Badge tone="gold">{t('media.video.trackDefault')}</Badge> : null}
              </span>
              {canManage ? (
                <IconButton tone="danger" className="size-8" label={t('media.video.trackRemove', { name: track.label })} disabled={remove.isPending} onClick={() => remove.mutate({ id: asset.id, trackId: track.id })}>
                  <Trash2 aria-hidden="true" className="size-4" />
                </IconButton>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {canManage ? (
        <div className="grid gap-3 rounded-2xl border border-dashed border-line p-4 sm:grid-cols-2">
          <SelectField
            label={t('common:fields.language')}
            value={languageCode}
            placeholder={t('common:fields.choose')}
            onChange={(event) => setLanguageCode(event.target.value)}
            options={(languages.data ?? []).map((language) => ({ value: language.code, label: language.nativeName }))}
          />
          <SelectField
            label={t('media.video.trackKind')}
            value={kind}
            onChange={(event) => setKind(event.target.value === 'Captions' ? 'Captions' : 'Subtitles')}
            options={TEXT_TRACK_KINDS.map((value) => ({ value, label: t(`media.video.trackKinds.${value}`) }))}
          />
          <TextField label={t('media.video.trackLabel')} hint={t('media.video.trackLabelHint')} value={label} maxLength={LABEL_LIMIT} onChange={(event) => setLabel(event.target.value)} />
          <CheckboxField label={t('media.video.trackDefaultField')} checked={isDefault} onChange={(event) => setIsDefault(event.target.checked)} className="self-end" />
          <div className="flex flex-col gap-2 sm:col-span-2">
            <input ref={fileInput} type="file" accept={TRACK_ACCEPT} aria-label={t('media.video.trackUpload')} onChange={onFile} hidden />
            <Button
              variant="outline"
              className="self-start"
              disabled={!languageCode}
              loading={add.isPending}
              icon={<Upload aria-hidden="true" className="size-4" />}
              onClick={() => fileInput.current?.click()}
            >
              {t('media.video.trackUpload')}
            </Button>
            <p className="text-sm text-ink-muted">{t('media.video.trackFormats', { size: formatBytes(limits.maxTextTrackBytes, i18n.language) })}</p>
            {error ? (
              <p role="alert" className="text-sm font-medium text-danger">
                {error}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}

/** Everything a video of the library has beyond its file: its conversion, its poster and its subtitles. */
export function VideoAssetPanel({ asset, canManage }: { asset: MediaAssetDetails; canManage: boolean }) {
  return (
    <div className="flex flex-col gap-6">
      <ConversionState asset={asset} canManage={canManage} />
      <PosterChooser asset={asset} canManage={canManage} />
      <TextTracks asset={asset} canManage={canManage} />
    </div>
  );
}

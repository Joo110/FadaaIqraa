import { ArrowUpRight, CalendarDays, Clock, Eye, MapPin, Tv, UserRound } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';

import { languageAttributes } from '@/i18n/languages';
import { FavoriteButton } from '@/modules/favorites/components/LibraryButtons';
import { AvailableLanguages, contentTextAttributes, TranslationFallbackNotice } from '@/shared/components/ContentLanguage';
import { AudioPlayer } from '@/shared/components/media/AudioPlayer';
import { VideoPlayer } from '@/shared/components/media/VideoPlayer';
import { PageHero } from '@/shared/components/PageHero';
import { PatternArt } from '@/shared/components/PatternArt';
import { QueryState } from '@/shared/components/QueryState';
import { Seo } from '@/shared/components/Seo';
import { SmartImage } from '@/shared/components/SmartImage';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Badge, buttonClasses, SectionHeading } from '@/shared/ui';
import { formatDuration } from '@/shared/utils/format';
import { isHttpUrl } from '@/shared/utils/url';

import { ContentGrid, contentTypeIcon } from '../components/ContentCard';
import { useContentDetails, useRelatedContent } from '../hooks/useContent';
import type { ContentDetails, ContentType } from '../types/content.types';

const SECTION_OF: Record<ContentType, { path: string; key: 'watch' | 'listen' | 'live' | 'library' | 'events' }> = {
  Video: { path: '/watch', key: 'watch' },
  Documentary: { path: '/watch', key: 'watch' },
  Lesson: { path: '/watch', key: 'watch' },
  Audio: { path: '/listen', key: 'listen' },
  LiveBroadcast: { path: '/live', key: 'live' },
  Article: { path: '/library', key: 'library' },
  Book: { path: '/library', key: 'library' },
  Event: { path: '/events', key: 'events' },
};

function MetaItem({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 text-base text-on-deep-muted">
      <span className="text-gold">{icon}</span>
      {children}
    </span>
  );
}

function FileAction({ url }: { url: string | null }) {
  const { t } = useTranslation(['media', 'common']);

  if (!url || !isHttpUrl(url)) {
    return <p className="rounded-2xl border border-dashed border-primary/30 bg-mist/50 px-5 py-4 text-base text-ink-muted">{t('content.fileUnavailable')}</p>;
  }

  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant: 'primary', size: 'lg' })}>
      {t('content.openFile')}
      <ArrowUpRight aria-hidden="true" className="size-5" />
      <span className="sr-only">{t('common:a11y.externalLink')}</span>
    </a>
  );
}

function ContentMedia({ content }: { content: ContentDetails }) {
  const TypeIcon = contentTypeIcon(content.type);

  if (content.type === 'Audio') {
    return <AudioPlayer url={content.mediaUrl} title={content.title} subtitle={content.authorName} />;
  }

  if (content.type === 'Book') {
    return (
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end">
        <SmartImage
          src={content.thumbnailUrl}
          alt={content.title}
          priority="high"
          className="aspect-[3/4] w-full max-w-60 rounded-2xl border border-line shadow-card"
          sizes="240px"
          fallback={<PatternArt icon={<TypeIcon className="size-14" />} />}
        />
        <FileAction url={content.mediaUrl} />
      </div>
    );
  }

  if (content.type === 'Article') {
    return content.mediaUrl ? <FileAction url={content.mediaUrl} /> : null;
  }

  if (content.type === 'Event' && !content.mediaUrl) {
    return null;
  }

  return <VideoPlayer url={content.mediaUrl} title={content.title} poster={content.thumbnailUrl} live={content.type === 'LiveBroadcast'} />;
}

function ContentView({ content }: { content: ContentDetails }) {
  const { t } = useTranslation(['media', 'navigation', 'common']);
  const format = useFormatters();
  const related = useRelatedContent(content.slug);
  const section = SECTION_OF[content.type];
  const TypeIcon = contentTypeIcon(content.type);
  const duration = formatDuration(content.durationSeconds);
  const categoryName = content.categoryName ?? '';

  return (
    <>
      <Seo title={content.metaTitle ?? content.title} description={content.metaDescription ?? content.summary} image={content.thumbnailUrl} />
      <PageHero
        title={content.title}
        subtitle={content.summary}
        textLang={languageAttributes(content.displayLanguageCode).lang}
        breadcrumbs={[
          { label: t('navigation:main.home'), to: '/' },
          { label: t(`navigation:main.${section.key}`), to: section.path },
          { label: content.title },
        ]}
        actions={<FavoriteButton variant="full" tone="dark" type="Content" targetId={content.id} name={content.title} />}
        eyebrow={
          <>
            <Badge tone={content.type === 'LiveBroadcast' ? 'live' : 'onDeep'} icon={<TypeIcon aria-hidden="true" className="size-4" />}>
              {t(`common:enums.contentType.${content.type}`)}
            </Badge>
            {categoryName ? <Badge tone="onDeep">{categoryName}</Badge> : null}
            {content.ageGroup ? <Badge tone="onDeep">{t(`common:enums.ageGroup.${content.ageGroup}`)}</Badge> : null}
          </>
        }
      >
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <MetaItem icon={<Tv aria-hidden="true" className="size-5" />}>
            <Link to={`/stations/${content.stationSlug}`} className="font-semibold text-white hover:text-gold hover:underline">
              {content.stationName}
            </Link>
          </MetaItem>
          {content.authorName ? <MetaItem icon={<UserRound aria-hidden="true" className="size-5" />}>{content.authorName}</MetaItem> : null}
          {content.publishedAt ? <MetaItem icon={<CalendarDays aria-hidden="true" className="size-5" />}>{format.date(content.publishedAt)}</MetaItem> : null}
          {duration ? (
            <MetaItem icon={<Clock aria-hidden="true" className="size-5" />}>
              <span dir="ltr">{duration}</span>
            </MetaItem>
          ) : null}
          <MetaItem icon={<Eye aria-hidden="true" className="size-5" />}>
            <span className="sr-only">{t('common:fields.views')}</span>
            {format.number(content.viewCount)}
          </MetaItem>
        </div>
      </PageHero>

      <div className="container-page flex flex-col gap-12 py-10 sm:py-14">
        <TranslationFallbackNotice languageCode={content.displayLanguageCode} />
        <ContentMedia content={content} />

        {content.type === 'Event' ? (
          <section aria-label={t('content.eventDetails')} className="grid gap-4 rounded-3xl border border-line bg-mist/50 p-6 sm:grid-cols-3">
            <div className="flex flex-col gap-1">
              <span className="text-sm font-semibold text-ink-muted">{t('common:fields.startsAt')}</span>
              <span className="text-lg font-bold text-primary">{format.dateTime(content.startsAt) || t('common:state.notProvided')}</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-sm font-semibold text-ink-muted">{t('common:fields.endsAt')}</span>
              <span className="text-lg font-bold text-primary">{format.dateTime(content.endsAt) || t('common:state.notProvided')}</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-sm font-semibold text-ink-muted">{t('common:fields.location')}</span>
              <span className="inline-flex items-center gap-2 text-lg font-bold text-primary">
                <MapPin aria-hidden="true" className="size-5 text-gold-strong" />
                {content.location ?? t('common:state.notProvided')}
              </span>
            </div>
          </section>
        ) : null}

        {content.body ? (
          <article className="mx-auto w-full max-w-4xl">
            <h2 className="mb-4 text-2xl font-bold text-primary">{t('content.about')}</h2>
            <div {...contentTextAttributes(content.displayLanguageCode)} className="prose-reading">
              {content.body}
            </div>
          </article>
        ) : null}

        <AvailableLanguages codes={content.availableLanguages} className="mx-auto w-full max-w-4xl" />

        {related.data && related.data.length > 0 ? (
          <section className="flex flex-col gap-6">
            <SectionHeading title={t('content.related')} />
            <ContentGrid items={related.data} />
          </section>
        ) : null}
      </div>
    </>
  );
}

export function ContentDetailsPage() {
  const { slug } = useParams();
  const query = useContentDetails(slug);

  return (
    <QueryState detail query={query}>{(content) => <ContentView content={content} />}</QueryState>
  );
}

/**
 * Structured data (schema.org, JSON-LD) for the pages search engines may index. The API writes the same data into
 * the page it answers link-preview programs with (`/api/v1/seo/preview`); a search engine that runs scripts reads
 * it from here.
 */
import { absoluteUrl, compact, CONTEXT, isoDuration, publisher, shorten } from './siteData';
import type { SiteIdentity, StructuredData } from './siteData';

export { absoluteUrl, shorten, siteData } from './siteData';
export type { SiteIdentity, StructuredData } from './siteData';

const ANSWER_LENGTH = 5000;

export interface MediaItemData {
  kind: 'video' | 'audio' | 'article';
  title: string;
  description?: string | null;
  url: string;
  imageUrl?: string | null;
  languageCode?: string | null;
  publishedAt?: string | null;
  durationSeconds?: number | null;
  authorName?: string | null;
}

/** A video needs a picture to count as one for a search engine; without it the item is described as an article. */
export function mediaItemData(site: SiteIdentity, item: MediaItemData): StructuredData {
  const image = absoluteUrl(item.imageUrl, site.url);
  const video = item.kind === 'video' && image !== undefined;
  const named = video || item.kind === 'audio';

  return compact({
    '@context': CONTEXT,
    '@type': video ? 'VideoObject' : item.kind === 'audio' ? 'AudioObject' : 'Article',
    [named ? 'name' : 'headline']: item.title,
    description: shorten(item.description) ?? item.title,
    url: item.url,
    inLanguage: item.languageCode,
    [video ? 'uploadDate' : 'datePublished']: item.publishedAt,
    [video ? 'thumbnailUrl' : 'image']: image,
    duration: isoDuration(item.durationSeconds),
    author: item.authorName ? { '@type': 'Person', name: item.authorName } : undefined,
    publisher: publisher(site),
  });
}

export function seriesData(site: SiteIdentity, series: { title: string; description?: string | null; url: string; imageUrl?: string | null; languageCode?: string | null; seasons: number; episodes: number }): StructuredData {
  return compact({
    '@context': CONTEXT,
    '@type': 'TVSeries',
    name: series.title,
    description: shorten(series.description) ?? series.title,
    url: series.url,
    inLanguage: series.languageCode,
    numberOfSeasons: series.seasons,
    numberOfEpisodes: series.episodes,
    image: absoluteUrl(series.imageUrl, site.url),
  });
}

export function personData(site: SiteIdentity, person: { name: string; description?: string | null; url: string; imageUrl?: string | null; jobTitle?: string | null }): StructuredData {
  return compact({
    '@context': CONTEXT,
    '@type': 'Person',
    name: person.name,
    url: person.url,
    description: shorten(person.description),
    jobTitle: person.jobTitle?.trim() || undefined,
    image: absoluteUrl(person.imageUrl, site.url),
  });
}

export function collectionData(site: SiteIdentity, page: { name: string; description?: string | null; url: string }): StructuredData {
  return compact({
    '@context': CONTEXT,
    '@type': 'CollectionPage',
    name: page.name,
    url: page.url,
    description: shorten(page.description),
    isPartOf: { '@type': 'WebSite', name: site.name, url: site.url },
  });
}

export function podcastData(site: SiteIdentity, podcast: { title: string; description?: string | null; url: string; imageUrl?: string | null }): StructuredData {
  return compact({
    '@context': CONTEXT,
    '@type': 'PodcastSeries',
    name: podcast.title,
    description: shorten(podcast.description) ?? podcast.title,
    url: podcast.url,
    image: absoluteUrl(podcast.imageUrl, site.url),
  });
}

export function episodeData(site: SiteIdentity, episode: { title: string; description?: string | null; url: string; imageUrl?: string | null; publishedAt?: string | null; durationSeconds?: number | null }): StructuredData {
  return compact({
    '@context': CONTEXT,
    '@type': 'PodcastEpisode',
    name: episode.title,
    description: shorten(episode.description) ?? episode.title,
    url: episode.url,
    datePublished: episode.publishedAt,
    image: absoluteUrl(episode.imageUrl, site.url),
    timeRequired: isoDuration(episode.durationSeconds),
  });
}

export function broadcastData(site: SiteIdentity, broadcast: { title: string; description?: string | null; url: string; imageUrl?: string | null; startsAt?: string | null }): StructuredData {
  return compact({
    '@context': CONTEXT,
    '@type': 'BroadcastEvent',
    name: broadcast.title,
    description: shorten(broadcast.description) ?? broadcast.title,
    url: broadcast.url,
    isLiveBroadcast: true,
    startDate: broadcast.startsAt,
    image: absoluteUrl(broadcast.imageUrl, site.url),
  });
}

export function academyData(site: SiteIdentity, academy: { name: string; description?: string | null; url: string; logoUrl?: string | null }): StructuredData {
  return compact({
    '@context': CONTEXT,
    '@type': 'EducationalOrganization',
    name: academy.name,
    description: shorten(academy.description) ?? academy.name,
    url: academy.url,
    logo: absoluteUrl(academy.logoUrl, site.url),
  });
}

export function courseData(site: SiteIdentity, course: { title: string; description?: string | null; url: string; imageUrl?: string | null; languageCode?: string | null }): StructuredData {
  return compact({
    '@context': CONTEXT,
    '@type': 'Course',
    name: course.title,
    description: shorten(course.description) ?? course.title,
    url: course.url,
    inLanguage: course.languageCode,
    provider: publisher(site),
    image: absoluteUrl(course.imageUrl, site.url),
  });
}

export function questionData(question: { subject: string; body: string; answer: string; url: string; publishedAt?: string | null; answeredAt?: string | null }): StructuredData {
  return {
    '@context': CONTEXT,
    '@type': 'QAPage',
    mainEntity: compact({
      '@type': 'Question',
      name: question.subject,
      text: shorten(question.body, ANSWER_LENGTH) ?? question.subject,
      answerCount: 1,
      datePublished: question.publishedAt,
      acceptedAnswer: compact({ '@type': 'Answer', text: shorten(question.answer, ANSWER_LENGTH), datePublished: question.answeredAt, url: question.url }),
    }),
  };
}

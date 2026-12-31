import type { AdminLiveBroadcast, LiveBroadcast, LiveState } from '@/modules/live/types/live.types';
import type { AdminEpisode, AdminPodcast, Episode, Podcast, PodcastCategory, PodcastHub } from '@/modules/podcasts/types/podcast.types';

/** Fixtures of the podcast and live section, shaped like the answers of the API. */

export function podcastCategory(id: string, overrides: Partial<PodcastCategory> = {}): PodcastCategory {
  return { id, name: 'حوارات', nameAr: 'حوارات', slug: 'talks', displayOrder: 1, isActive: true, podcastCount: 1, broadcastCount: 0, translations: [], ...overrides };
}

export function podcast(id: string, overrides: Partial<Podcast> = {}): Podcast {
  return {
    id,
    slug: `podcast-${id}`,
    title: `برنامج ${id}`,
    description: 'حوارات أسبوعية',
    coverImageUrl: null,
    categoryId: 'cat-talks',
    categoryName: 'حوارات',
    categorySlug: 'talks',
    hosts: 'أحمد',
    isFeatured: false,
    episodeCount: 2,
    latestEpisodeAt: '2026-12-20T10:00:00Z',
    ...overrides,
  };
}

export function adminPodcast(id: string, overrides: Partial<AdminPodcast> = {}): AdminPodcast {
  const base = podcast(id, overrides);

  return {
    ...base,
    titleAr: base.title,
    descriptionAr: base.description,
    status: 'Published',
    publishedAt: '2026-12-01T10:00:00Z',
    displayOrder: 1,
    createdAt: '2026-12-01T09:00:00Z',
    updatedAt: null,
    translations: [],
    ...overrides,
  };
}

export function episode(id: string, overrides: Partial<Episode> = {}): Episode {
  return {
    id,
    slug: `episode-${id}`,
    podcastId: 'p1',
    podcastSlug: 'podcast-p1',
    podcastTitle: 'برنامج p1',
    title: `حلقة ${id}`,
    description: 'وصف الحلقة',
    mediaType: 'Audio',
    mediaUrl: `https://media.example.test/${id}.mp3`,
    durationSeconds: 754,
    coverImageUrl: null,
    podcastCoverImageUrl: null,
    categoryId: 'cat-talks',
    categoryName: 'حوارات',
    hosts: 'أحمد',
    guests: 'ضيف الحلقة',
    seasonNumber: null,
    episodeNumber: 3,
    publishAt: '2026-12-20T10:00:00Z',
    isFeatured: false,
    playCount: 0,
    sourceBroadcastId: null,
    ...overrides,
  };
}

export function adminEpisode(id: string, overrides: Partial<AdminEpisode> = {}): AdminEpisode {
  const base = episode(id, overrides);

  return {
    ...base,
    titleAr: base.title,
    descriptionAr: base.description,
    status: 'Published',
    isPublic: true,
    podcastStatus: 'Published',
    displayOrder: 1,
    createdAt: '2026-12-01T09:00:00Z',
    updatedAt: null,
    translations: [],
    ...overrides,
  };
}

export function broadcast(id: string, overrides: Partial<LiveBroadcast> = {}): LiveBroadcast {
  return {
    id,
    slug: `broadcast-${id}`,
    title: `بث ${id}`,
    description: 'لقاء مفتوح',
    thumbnailUrl: null,
    categoryId: null,
    categoryName: null,
    categorySlug: null,
    source: 'Camera',
    status: 'Scheduled',
    scheduledStartAt: '2027-01-05T18:00:00Z',
    scheduledEndAt: null,
    startedAt: null,
    endedAt: null,
    externalUrl: null,
    provider: null,
    streamPath: null,
    recordingUrl: null,
    recordingDurationSeconds: null,
    episodeSlug: null,
    viewers: 0,
    // Off unless a test is about the conversation, so the other pages are tested without a push channel.
    chatEnabled: false,
    ...overrides,
  };
}

export function adminBroadcast(id: string, overrides: Partial<AdminLiveBroadcast> = {}): AdminLiveBroadcast {
  const base = broadcast(id, overrides);

  return {
    ...base,
    titleAr: base.title,
    descriptionAr: base.description,
    isPublished: true,
    recordingEnabled: true,
    recordingSizeBytes: 0,
    episodeId: null,
    episodePodcastId: null,
    peakViewers: 0,
    hasSignal: false,
    createdAt: '2026-12-01T09:00:00Z',
    updatedAt: null,
    translations: [],
    ...overrides,
  };
}

export function liveState(of: LiveBroadcast, overrides: Partial<LiveState> = {}): LiveState {
  return { id: of.id, status: of.status, source: of.source, hasSignal: false, viewers: of.viewers, updatedAt: null, ...overrides };
}

export function hub(overrides: Partial<PodcastHub> = {}): PodcastHub {
  return {
    liveNow: [],
    upcoming: [],
    latestEpisodes: [],
    featuredPodcasts: [],
    featuredEpisodes: [],
    popularEpisodes: [],
    podcasts: [],
    categories: [],
    previousBroadcasts: [],
    podcastCount: 0,
    ...overrides,
  };
}

import type { ContentSummary } from '@/modules/content/types/content.types';
import type { CourseSummary } from '@/modules/courses/types/course.types';
import type { Episode, Podcast } from '@/modules/podcasts/types/podcast.types';
import type { PublishedQuestion } from '@/modules/questions/types/question.types';
import type { StationSummary } from '@/modules/stations/types/station.types';
import type { PagedResult } from '@/shared/api';

export const MIN_SEARCH_LENGTH = 2;

export interface SearchResult {
  query: string;
  content: PagedResult<ContentSummary>;
  stations: StationSummary[];
  courses: CourseSummary[];
  questions: PublishedQuestion[];
  /** Podcasts and episodes whose title, description, presenters or guests match. An older API leaves them out. */
  podcasts?: Podcast[];
  episodes?: Episode[];
}

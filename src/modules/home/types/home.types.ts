import type { AcademySummary } from '@/modules/academies/types/academy.types';
import type { ContentSummary } from '@/modules/content/types/content.types';
import type { CourseSummary } from '@/modules/courses/types/course.types';
import type { PublicSettings } from '@/modules/platform/types/platform.types';
import type { StationSummary } from '@/modules/stations/types/station.types';

export interface HomeData {
  settings: PublicSettings;
  stations: StationSummary[];
  liveStations: StationSummary[];
  featuredContent: ContentSummary[];
  latestContent: ContentSummary[];
  popularContent: ContentSummary[];
  academies: AcademySummary[];
  featuredCourses: CourseSummary[];
}

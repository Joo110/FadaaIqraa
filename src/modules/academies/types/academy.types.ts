import type { CourseSummary } from '@/modules/courses/types/course.types';
import type { ProfileTranslation } from '@/shared/types/translations';

export interface AcademySummary {
  id: string;
  number: number;
  slug: string;
  name: string;
  specialization: string;
  nameAr: string;
  nameEn: string | null;
  specializationAr: string;
  specializationEn: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  displayOrder: number;
  publishedCourseCount: number;
  countryCode?: string | null;
}

export interface AcademyDetails {
  id: string;
  number: number;
  slug: string;
  name: string;
  specialization: string;
  description: string | null;
  nameAr: string;
  nameEn: string | null;
  specializationAr: string;
  specializationEn: string | null;
  descriptionAr: string | null;
  descriptionEn: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  displayOrder: number;
  courses: CourseSummary[];
  countryCode?: string | null;
}

export interface AdminAcademy {
  id: string;
  number: number;
  slug: string;
  name: string;
  specialization: string;
  nameAr: string;
  nameEn: string | null;
  specializationAr: string;
  specializationEn: string | null;
  descriptionAr: string | null;
  descriptionEn: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  isVisible: boolean;
  displayOrder: number;
  courseCount: number;
  createdAt: string;
  updatedAt: string | null;
  translations: ProfileTranslation[];
  countryCode?: string | null;
}

export interface SaveAcademyRequest {
  number: number;
  slug: string;
  nameAr: string;
  specializationAr: string;
  descriptionAr: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  isVisible: boolean;
  displayOrder: number;
  translations: ProfileTranslation[];
  countryCode?: string | null;
}

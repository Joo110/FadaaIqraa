import type { PagedQuery } from '@/shared/api';

export type RepresentativeStatus = 'Active' | 'Suspended';

export const APPLICATION_STATUSES = ['Pending', 'UnderReview', 'Approved', 'Rejected', 'Suspended'] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export function isApplicationStatus(value: string | undefined): value is ApplicationStatus {
  return APPLICATION_STATUSES.some((status) => status === value);
}

export interface RepresentativeSummary {
  id: string;
  slug: string;
  displayName: string;
  photoUrl: string | null;
  /** The home country; `countryCodes` lists it first, followed by the other countries the representative covers. */
  countryCode: string;
  city: string | null;
  roleTitle: string | null;
  isVerified: boolean;
  languages: string[];
  countryCodes: string[];
}

export interface RepresentativeStation {
  id: string;
  slug: string;
  name: string;
  nameAr: string;
  logoUrl: string | null;
}

export interface RepresentativeDetails extends RepresentativeSummary {
  bio: string | null;
  expertise: string | null;
  responsibilities: string | null;
  /** Present only when the administration approved showing it. */
  publicContact: string | null;
  contentCount: number;
  stations: RepresentativeStation[];
}

export interface RepresentativeListQuery extends PagedQuery {
  country?: string;
  search?: string;
}

export interface MyApplication {
  id: string;
  fullName: string;
  countryCode: string;
  city: string | null;
  email: string;
  phoneNumber: string | null;
  languages: string[];
  background: string | null;
  experience: string | null;
  motivation: string | null;
  contribution: string | null;
  documentsUrl: string | null;
  status: ApplicationStatus;
  submittedAt: string;
  reviewedAt: string | null;
}

export interface MyRepresentative {
  id: string;
  slug: string;
  displayName: string;
  photoUrl: string | null;
  countryCode: string;
  countryCodes: string[];
  roleTitle: string | null;
  status: RepresentativeStatus;
  isVerified: boolean;
  draftCount: number;
  inReviewCount: number;
  publishedCount: number;
}

export interface MyRepresentativeState {
  application: MyApplication | null;
  representative: MyRepresentative | null;
  canApply: boolean;
}

export interface ApplyRepresentativeRequest {
  fullName: string;
  countryCode: string;
  city: string | null;
  email: string;
  phoneNumber: string | null;
  languages: string[];
  background: string | null;
  experience: string | null;
  motivation: string;
  contribution: string | null;
  documentsUrl: string | null;
}

export interface AdminApplication {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  fullName: string;
  countryCode: string;
  city: string | null;
  email: string;
  phoneNumber: string | null;
  languages: string[];
  background: string | null;
  experience: string | null;
  motivation: string | null;
  contribution: string | null;
  documentsUrl: string | null;
  status: ApplicationStatus;
  reviewNote: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  representativeId: string | null;
}

export interface AdminApplicationListQuery extends PagedQuery {
  status?: ApplicationStatus;
  country?: string;
  search?: string;
}

export interface AdminRepresentative {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  applicationId: string | null;
  slug: string;
  displayName: string;
  photoUrl: string | null;
  countryCode: string;
  countryCodes: string[];
  city: string | null;
  roleTitle: string | null;
  bio: string | null;
  languages: string[];
  expertise: string | null;
  responsibilities: string | null;
  publicContact: string | null;
  showContact: boolean;
  status: RepresentativeStatus;
  isVerified: boolean;
  displayOrder: number;
  submissionCount: number;
  pendingCount: number;
  publishedCount: number;
  createdAt: string;
  updatedAt: string | null;
}

export interface AdminRepresentativeListQuery extends PagedQuery {
  status?: RepresentativeStatus;
  country?: string;
  search?: string;
}

export interface SaveRepresentativeRequest {
  /** Names the account when a member is appointed without an application. */
  userEmail?: string | null;
  displayName: string;
  slug?: string | null;
  photoUrl: string | null;
  countryCode: string;
  countryCodes: string[];
  city: string | null;
  roleTitle: string | null;
  bio: string | null;
  languages: string[];
  expertise: string | null;
  responsibilities: string | null;
  publicContact: string | null;
  showContact: boolean;
  isVerified: boolean;
  displayOrder: number;
}

export interface ApproveApplicationRequest {
  note: string | null;
  countryCodes: string[];
  roleTitle: string | null;
}

export const SUBMISSION_TYPES = ['Article', 'Video', 'Audio', 'Documentary', 'Event'] as const;

export type SubmissionType = (typeof SUBMISSION_TYPES)[number];

/** `Approved` is a submission a reviewer passed that still waits to be published. */
export type SubmissionStatus = 'Draft' | 'InReview' | 'Approved' | 'Published' | 'Archived';

export interface Submission {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  body: string | null;
  type: SubmissionType;
  status: SubmissionStatus;
  countryCode: string | null;
  stationId: string;
  stationName: string;
  languageId: string;
  languageCode: string;
  categoryId: string | null;
  thumbnailUrl: string | null;
  mediaUrl: string | null;
  durationSeconds: number | null;
  startsAt: string | null;
  endsAt: string | null;
  location: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface SubmissionListQuery extends PagedQuery {
  status?: SubmissionStatus;
}

export interface SaveSubmissionRequest {
  title: string;
  type: SubmissionType;
  summary: string | null;
  body: string | null;
  countryCode: string;
  stationId: string;
  languageId: string;
  categoryId: string | null;
  thumbnailUrl: string | null;
  mediaUrl: string | null;
  durationSeconds: number | null;
  startsAt: string | null;
  endsAt: string | null;
  location: string | null;
}

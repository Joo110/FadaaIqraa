import type { BadgeTone } from '@/shared/ui';

import type { CourseStatus, CourseWorkflowAction, EnrollmentStatus } from '../types/course.types';

export const COURSE_STATUS_TONES: Record<CourseStatus, BadgeTone> = {
  Draft: 'neutral',
  Published: 'green',
  Archived: 'red',
};

export const ENROLLMENT_STATUS_TONES: Record<EnrollmentStatus, BadgeTone> = {
  Active: 'gold',
  Completed: 'green',
  Cancelled: 'neutral',
};

const COURSE_ACTIONS: Record<CourseStatus, readonly CourseWorkflowAction[]> = {
  Draft: ['publish', 'archive'],
  Published: ['unpublish', 'archive'],
  Archived: ['restore'],
};

export function availableCourseActions(status: CourseStatus): readonly CourseWorkflowAction[] {
  return COURSE_ACTIONS[status];
}

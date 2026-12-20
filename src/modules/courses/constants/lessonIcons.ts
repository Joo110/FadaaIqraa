import { FileText, Headphones, Play, Radio } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

import type { LessonType } from '../types/course.types';

const LESSON_ICONS: Record<LessonType, LucideIcon> = {
  Video: Play,
  Audio: Headphones,
  Text: FileText,
  LiveSession: Radio,
};

export function lessonTypeIcon(type: LessonType): LucideIcon {
  return LESSON_ICONS[type];
}

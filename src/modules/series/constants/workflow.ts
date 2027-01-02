import { PERMISSIONS } from '@/modules/authentication';
import type { ContentStatus } from '@/modules/content/types/content.types';

import type { SeriesWorkflowAction } from '../types/series.types';

/** A series has no review step of its own: its episodes are reviewed one by one as content. */
const RULES: ReadonlyArray<{ action: SeriesWorkflowAction; from: readonly ContentStatus[] }> = [
  { action: 'publish', from: ['Draft'] },
  { action: 'unpublish', from: ['Published'] },
  { action: 'archive', from: ['Draft', 'Published'] },
  { action: 'restore', from: ['Archived'] },
];

export function availableSeriesActions(status: ContentStatus, has: (code: string) => boolean): SeriesWorkflowAction[] {
  return has(PERMISSIONS.contentPublish) ? RULES.filter((rule) => rule.from.includes(status)).map((rule) => rule.action) : [];
}

import { PERMISSIONS } from '@/modules/authentication';
import type { PermissionCode } from '@/modules/authentication';
import type { BadgeTone } from '@/shared/ui';

import type { ContentStatus, ContentType, ContentWorkflowAction } from '../types/content.types';

export const CONTENT_STATUS_TONES: Record<ContentStatus, BadgeTone> = {
  Draft: 'neutral',
  InReview: 'amber',
  Approved: 'gold',
  Published: 'green',
  Archived: 'red',
};

interface WorkflowRule {
  action: ContentWorkflowAction;
  from: readonly ContentStatus[];
  permission: PermissionCode;
}

/**
 * What can be done with an item in each status, and the permission it takes. A reviewer approves an item or sends
 * it back with a note; publishing stays with those who may publish.
 */
const WORKFLOW_RULES: readonly WorkflowRule[] = [
  { action: 'submit', from: ['Draft'], permission: PERMISSIONS.contentManage },
  { action: 'approve', from: ['InReview'], permission: PERMISSIONS.contentReview },
  { action: 'requestChanges', from: ['InReview', 'Approved'], permission: PERMISSIONS.contentReview },
  { action: 'return', from: ['InReview', 'Approved'], permission: PERMISSIONS.contentPublish },
  { action: 'publish', from: ['Draft', 'InReview', 'Approved'], permission: PERMISSIONS.contentPublish },
  { action: 'unpublish', from: ['Published'], permission: PERMISSIONS.contentPublish },
  { action: 'archive', from: ['Draft', 'InReview', 'Approved', 'Published'], permission: PERMISSIONS.contentPublish },
  { action: 'restore', from: ['Archived'], permission: PERMISSIONS.contentPublish },
];

/** The actions that take a note from the reviewer, so they open a dialog instead of running at once. */
export const REVIEW_ACTIONS: readonly ContentWorkflowAction[] = ['approve', 'requestChanges'];

export function availableContentActions(status: ContentStatus, has: (code: string) => boolean): ContentWorkflowAction[] {
  return WORKFLOW_RULES.filter((rule) => rule.from.includes(status) && has(rule.permission)).map((rule) => rule.action);
}

export const MEDIA_REQUIRED_TYPES: readonly ContentType[] = ['Video', 'Audio', 'LiveBroadcast', 'Documentary', 'Book'];

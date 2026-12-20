import { PERMISSIONS } from '@/modules/authentication';
import type { PermissionCode } from '@/modules/authentication';
import type { BadgeTone } from '@/shared/ui';

import type { ContentStatus, ContentType, ContentWorkflowAction } from '../types/content.types';

export const CONTENT_STATUS_TONES: Record<ContentStatus, BadgeTone> = {
  Draft: 'neutral',
  InReview: 'amber',
  Published: 'green',
  Archived: 'red',
};

interface WorkflowRule {
  action: ContentWorkflowAction;
  from: readonly ContentStatus[];
  permission: PermissionCode;
}

const WORKFLOW_RULES: readonly WorkflowRule[] = [
  { action: 'submit', from: ['Draft'], permission: PERMISSIONS.contentManage },
  { action: 'return', from: ['InReview'], permission: PERMISSIONS.contentPublish },
  { action: 'publish', from: ['Draft', 'InReview'], permission: PERMISSIONS.contentPublish },
  { action: 'unpublish', from: ['Published'], permission: PERMISSIONS.contentPublish },
  { action: 'archive', from: ['Draft', 'InReview', 'Published'], permission: PERMISSIONS.contentPublish },
  { action: 'restore', from: ['Archived'], permission: PERMISSIONS.contentPublish },
];

export function availableContentActions(status: ContentStatus, has: (code: string) => boolean): ContentWorkflowAction[] {
  return WORKFLOW_RULES.filter((rule) => rule.from.includes(status) && has(rule.permission)).map((rule) => rule.action);
}

export const MEDIA_REQUIRED_TYPES: readonly ContentType[] = ['Video', 'Audio', 'LiveBroadcast', 'Documentary', 'Book'];

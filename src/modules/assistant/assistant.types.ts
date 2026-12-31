import type { PagedQuery } from '@/shared/api';

/**
 * What an answer stands on. `Grounded`: the approved sources listed with it. `NoSource`: nothing reliable was
 * found, and the answer says so. `General`: a reply that needs no source (a greeting, how to use the site).
 * `Declined`: a question the assistant does not answer. `Failed` and `Interrupted`: no complete answer was given.
 */
export type AnswerStatus = 'Grounded' | 'NoSource' | 'General' | 'Declined' | 'Failed' | 'Interrupted';

export interface AssistantSource {
  index: number;
  /** `Knowledge`: a reference approved by the platform. `PublishedAnswer`: an answer published in "Ask us". */
  kind: 'Knowledge' | 'PublishedAnswer' | (string & {});
  title: string;
  author: string | null;
  heading: string | null;
  url: string | null;
}

/** Something on the platform that goes with the question: a lecture, a channel, a podcast, an episode, a course. */
export interface AssistantLink {
  type: string;
  title: string;
  /** A path inside the site. */
  url: string;
  summary: string | null;
  imageUrl: string | null;
}

export interface AssistantStatus {
  enabled: boolean;
  signedIn: boolean;
  guestsAllowed: boolean;
  dailyLimit: number;
  remaining: number;
  maxQuestionLength: number;
}

export interface AssistantConversation {
  id: string;
  title: string;
  languageCode: string;
  createdAt: string;
  updatedAt: string;
}

export interface AssistantStoredMessage {
  id: string;
  role: 'User' | 'Assistant';
  content: string;
  status: AnswerStatus | null;
  sources: AssistantSource[];
  links: AssistantLink[];
  createdAt: string;
}

export interface AssistantConversationDetails extends AssistantConversation {
  messages: AssistantStoredMessage[];
}

export interface AssistantChatRequest {
  conversationId: string | null;
  message: string;
  languageCode: string;
}

export type AssistantStreamEvent =
  | { name: 'started'; data: { conversationId: string | null; messageId: string | null; title: string | null; remaining: number } }
  | { name: 'context'; data: { sources: AssistantSource[]; links: AssistantLink[] } }
  | { name: 'delta'; data: { text: string } }
  | { name: 'done'; data: { status: AnswerStatus; messageId: string | null; sources: AssistantSource[]; links: AssistantLink[] } }
  | { name: 'error'; data: { code: string; message: string } };

/** A message as the window shows it: one the visitor wrote, or an answer that may still be arriving. */
export interface ChatMessage {
  id: string;
  role: 'User' | 'Assistant';
  content: string;
  status: AnswerStatus | null;
  sources: AssistantSource[];
  links: AssistantLink[];
  /** True from the moment the question was sent until the answer is complete. */
  pending: boolean;
  /** Why no answer came, in words for the visitor. */
  error: string | null;
}

export interface AssistantSettings {
  enabled: boolean;
  instructions: string | null;
  dailyLimitMember: number;
  dailyLimitGuest: number;
}

export interface AssistantKnowledgeSummary {
  sources: number;
  enabled: number;
  indexed: number;
  waiting: number;
  failed: number;
  passages: number;
}

export interface AssistantAdminStatus {
  enabled: boolean;
  providerConfigured: boolean;
  provider: string | null;
  model: string | null;
  queryExpansion: boolean;
  settings: AssistantSettings;
  knowledge: AssistantKnowledgeSummary;
}

export interface AssistantUsageDay {
  day: string;
  requests: number;
  memberRequests: number;
  guestRequests: number;
  members: number;
  guests: number;
  refused: number;
  inputTokens: number;
  outputTokens: number;
}

export interface AssistantProviderTest {
  succeeded: boolean;
  provider: string | null;
  model: string | null;
  milliseconds: number;
  reply: string | null;
}

export type KnowledgeSourceStatus = 'Pending' | 'Indexing' | 'Indexed' | 'Failed';
export const KNOWLEDGE_STATUSES: readonly KnowledgeSourceStatus[] = ['Pending', 'Indexing', 'Indexed', 'Failed'];

export interface KnowledgeSource {
  id: string;
  title: string;
  author: string | null;
  description: string | null;
  referenceUrl: string | null;
  languageCode: string;
  kind: 'File' | 'Text';
  fileName: string | null;
  sizeBytes: number;
  characterCount: number;
  status: KnowledgeSourceStatus;
  isEnabled: boolean;
  chunkCount: number;
  indexedAt: string | null;
  error: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface KnowledgeSourceDetails extends KnowledgeSource {
  preview: string;
  passages: string[];
}

export interface KnowledgeLimits {
  maxDocumentBytes: number;
  maxCharacters: number;
  extensions: string[];
}

export interface KnowledgeListQuery extends PagedQuery {
  search?: string;
  status?: KnowledgeSourceStatus;
}

export interface SaveKnowledgeSource {
  title: string;
  author: string | null;
  description: string | null;
  referenceUrl: string | null;
  languageCode: string;
  /** The text of the source, when it is typed or pasted instead of uploaded. */
  text: string | null;
  file: File | null;
  isEnabled: boolean;
}

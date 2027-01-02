import { AssistantWindow } from './AssistantWindow';
import { useAssistant } from './useAssistant';

/** Holds the conversation for as long as the visitor stays on the site, so closing the window does not lose it. */
export function AssistantSession({ open, onClose }: { open: boolean; onClose: () => void }) {
  const assistant = useAssistant();

  return open ? <AssistantWindow assistant={assistant} onClose={onClose} /> : null;
}

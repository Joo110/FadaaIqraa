import { Bell, BellRing } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/shared/ui/Button';
import { cn } from '@/shared/utils/cn';

import { useReminder } from '../hooks/useNotifications';

export interface ReminderButtonProps {
  broadcastId: string;
  /** The title of the broadcast, read to assistive technology together with the action. */
  name: string;
  /** `card` is the round button that lies on a card; `full` is a labelled button for a page of its own. */
  variant?: 'card' | 'full';
  tone?: 'light' | 'dark';
  className?: string;
}

/** Asks to be told when a broadcast that has not started yet goes on air. A visitor is sent to sign in first. */
export function ReminderButton({ broadcastId, name, variant = 'card', tone = 'light', className }: ReminderButtonProps) {
  const { t } = useTranslation('common');
  const { isSet, pending, toggle } = useReminder(broadcastId);
  const label = t(isSet ? 'notifications.removeReminder' : 'notifications.remind');
  const icon = isSet ? <BellRing aria-hidden="true" className="size-5" /> : <Bell aria-hidden="true" className="size-5" />;

  if (variant === 'full') {
    return (
      <Button
        variant={isSet ? (tone === 'dark' ? 'outlineLight' : 'outline') : 'gold'}
        aria-pressed={isSet}
        aria-label={`${label}: ${name}`}
        loading={pending}
        onClick={toggle}
        className={className}
        icon={icon}
      >
        {t(isSet ? 'notifications.reminderOn' : 'notifications.remind')}
      </Button>
    );
  }

  return (
    <button
      type="button"
      aria-pressed={isSet}
      aria-label={`${label}: ${name}`}
      title={label}
      disabled={pending}
      onClick={toggle}
      className={cn(
        'relative z-10 inline-flex size-10 shrink-0 items-center justify-center rounded-full border transition-colors disabled:opacity-60',
        tone === 'dark' ? 'border-gold/40 bg-deep/95 text-white hover:border-gold' : 'border-line bg-surface text-ink-muted hover:border-primary hover:text-primary',
        isSet && (tone === 'dark' ? 'border-gold text-gold hover:text-gold' : 'border-primary text-primary'),
        className,
      )}
    >
      {icon}
    </button>
  );
}

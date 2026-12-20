import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { IconButton } from '@/shared/ui/Button';
import { cn } from '@/shared/utils/cn';

export interface RowAction {
  key: string;
  label: string;
  icon: ReactNode;
  onClick?: () => void;
  to?: string;
  tone?: 'light' | 'danger';
  hidden?: boolean;
  disabled?: boolean;
}

export function RowActions({ actions }: { actions: RowAction[] }) {
  return (
    <>
      {actions
        .filter((action) => !action.hidden)
        .map((action) =>
          action.to ? (
            <Link
              key={action.key}
              to={action.to}
              aria-label={action.label}
              title={action.label}
              className={cn('inline-flex size-10 shrink-0 items-center justify-center rounded-full text-primary transition-colors hover:bg-mist')}
            >
              {action.icon}
            </Link>
          ) : (
            <IconButton key={action.key} label={action.label} tone={action.tone ?? 'light'} disabled={action.disabled} onClick={action.onClick}>
              {action.icon}
            </IconButton>
          ),
        )}
    </>
  );
}

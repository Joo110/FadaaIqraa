import { TriangleAlert } from 'lucide-react';
import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useRouteError } from 'react-router-dom';

import { Button } from '@/shared/ui/Button';

export function CrashScreen({ onReload }: { onReload: () => void }) {
  const { t } = useTranslation();

  return (
    <div role="alert" className="flex min-h-[70vh] flex-col items-center justify-center gap-4 px-6 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-danger-soft text-danger">
        <TriangleAlert aria-hidden="true" className="size-8" />
      </span>
      <h1 className="text-3xl font-bold text-primary">{t('pages.crashTitle')}</h1>
      <p className="max-w-xl text-lg text-ink-muted">{t('pages.crashBody')}</p>
      <Button onClick={onReload}>{t('actions.retry')}</Button>
    </div>
  );
}

interface ErrorBoundaryProps {
  children: ReactNode;
  /**
   * What to show in place of a part of the page that failed, for parts the page can do without (give `null` to show
   * nothing). Left out, the failure takes the whole screen and offers to reload.
   */
  fallback?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Unhandled interface error', error, info.componentStack);
  }

  override render(): ReactNode {
    if (this.state.hasError) {
      return this.props.fallback !== undefined ? this.props.fallback : <CrashScreen onReload={() => window.location.reload()} />;
    }

    return this.props.children;
  }
}

export function RouteErrorScreen() {
  const error = useRouteError();

  console.error('Route failed to render', error);

  return <CrashScreen onReload={() => window.location.reload()} />;
}

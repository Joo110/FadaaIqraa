import { Spinner } from '@/shared/ui/States';

/**
 * The full-screen loading state. `index.html` carries the same markup as static HTML, so the visitor sees it as soon
 * as the style sheet has arrived and nothing moves when the application takes over. It has no text on purpose: text
 * would make the browser fetch the fonts before the scripts the page is waiting for.
 */
export function SplashScreen() {
  return (
    <div role="status" aria-busy="true" className="flex min-h-dvh items-center justify-center bg-deep text-gold">
      <Spinner className="size-12" />
    </div>
  );
}

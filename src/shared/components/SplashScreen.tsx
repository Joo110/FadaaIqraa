import { Spinner } from '@/shared/ui/States';

export function SplashScreen() {
  return (
    <div role="status" aria-busy="true" className="flex min-h-dvh items-center justify-center bg-deep text-gold">
      <Spinner className="size-12" />
    </div>
  );
}

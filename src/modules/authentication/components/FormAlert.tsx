import { CircleAlert } from 'lucide-react';

import { useErrorMessage } from '@/shared/hooks/useErrorMessage';

export function FormAlert({ error }: { error: unknown }) {
  const describe = useErrorMessage();

  if (!error) {
    return null;
  }

  const description = describe(error);

  return (
    <div role="alert" className="flex items-start gap-3 rounded-xl border border-danger/30 bg-danger-soft p-4 text-base text-danger">
      <CircleAlert aria-hidden="true" className="mt-1 size-5 shrink-0" />
      <div className="flex flex-col gap-1">
        <p className="font-semibold">{description.message}</p>
        {description.detail ? <p className="text-sm">{description.detail}</p> : null}
      </div>
    </div>
  );
}

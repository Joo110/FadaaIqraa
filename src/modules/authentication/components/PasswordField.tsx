import { Eye, EyeOff } from 'lucide-react';
import { useId, useState } from 'react';
import type { InputHTMLAttributes, Ref } from 'react';
import { useTranslation } from 'react-i18next';

import { FieldShell } from '@/shared/ui/FormControls';
import { cn } from '@/shared/utils/cn';

export interface PasswordFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  error?: string;
  hint?: string;
  ref?: Ref<HTMLInputElement>;
}

export function PasswordField({ label, error, hint, id, required, className, ref, ...rest }: PasswordFieldProps) {
  const { t } = useTranslation('auth');
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const [visible, setVisible] = useState(false);
  const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;

  return (
    <FieldShell id={fieldId} label={label} error={error} hint={hint} required={required}>
      <div dir="ltr" className="relative">
        <input
          ref={ref}
          id={fieldId}
          type={visible ? 'text' : 'password'}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          aria-required={required || undefined}
          className={cn(
            'h-12 w-full rounded-xl border bg-surface ps-4 pe-12 text-base text-ink transition-colors',
            'focus:border-primary focus:outline-none focus:ring-3 focus:ring-gold/35',
            error ? 'border-danger' : 'border-line hover:border-primary/40',
            className,
          )}
          {...rest}
        />
        <button
          type="button"
          aria-label={visible ? t('fields.hidePassword') : t('fields.showPassword')}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
          className="absolute end-2 top-1/2 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:bg-mist hover:text-primary"
        >
          {visible ? <EyeOff aria-hidden="true" className="size-5" /> : <Eye aria-hidden="true" className="size-5" />}
        </button>
      </div>
    </FieldShell>
  );
}

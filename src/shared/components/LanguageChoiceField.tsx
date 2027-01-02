import { useRegisteredLanguages } from '@/i18n/useLanguages';
import { cn } from '@/shared/utils/cn';

/** The most languages a profile or an application lists; the API refuses more. */
export const MAX_SPOKEN_LANGUAGES = 12;

export interface LanguageChoiceFieldProps {
  legend: string;
  hint?: string;
  error?: string;
  /** The codes of the chosen languages, as the API knows them. */
  value: readonly string[];
  onChange: (value: string[]) => void;
  /** Once this many languages are ticked, the others cannot be. */
  max?: number;
  className?: string;
}

/** Any number of the languages of the platform, each one a chip that is ticked or not. */
export function LanguageChoiceField({ legend, hint, error, value, onChange, max, className }: LanguageChoiceFieldProps) {
  const languages = useRegisteredLanguages();
  const chosen = value.map((code) => code.toLowerCase());
  const full = max !== undefined && chosen.length >= max;

  const toggle = (code: string, on: boolean) => onChange(on ? [...chosen.filter((entry) => entry !== code), code] : chosen.filter((entry) => entry !== code));

  return (
    <fieldset className={cn('flex min-w-0 flex-col gap-2', className)} aria-invalid={error ? true : undefined}>
      <legend className="text-base font-semibold text-ink">{legend}</legend>
      {hint ? <p className="text-sm text-ink-muted">{hint}</p> : null}
      <ul className="flex flex-wrap gap-2" aria-label={legend}>
        {languages.map((language) => {
          const on = chosen.includes(language.backendCode);

          return (
            <li key={language.backendCode}>
              <label
                className={cn(
                  'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors',
                  on ? 'border-primary bg-mist text-primary' : 'border-line text-ink-muted',
                  full && !on ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:border-primary/40',
                )}
              >
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={on}
                  disabled={full && !on}
                  onChange={(event) => toggle(language.backendCode, event.target.checked)}
                />
                <span lang={language.code} dir="auto">
                  {language.nativeName}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

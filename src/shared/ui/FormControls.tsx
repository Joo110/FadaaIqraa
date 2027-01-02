import { useId } from 'react';
import type { InputHTMLAttributes, ReactNode, Ref, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';

import { cn } from '@/shared/utils/cn';

const controlClasses =
  'w-full rounded-xl border bg-surface px-4 text-base text-ink placeholder:text-ink-muted/70 transition-colors ' +
  'focus:border-primary focus:outline-none focus:ring-3 focus:ring-gold/35 disabled:bg-mist disabled:text-ink-muted';

function borderFor(invalid: boolean): string {
  return invalid ? 'border-danger' : 'border-line hover:border-primary/40';
}

/** Input types whose values are written left to right in every language. */
const LEFT_TO_RIGHT_TYPES: ReadonlySet<string> = new Set(['email', 'url', 'tel', 'number', 'password']);

const LEFT_TO_RIGHT_INPUT_MODES: ReadonlySet<string> = new Set(['email', 'url', 'tel', 'numeric', 'decimal']);

/** Types the browser lays out itself, following the page: date and time pickers, colour wells, files. */
const NATIVE_LAYOUT_TYPES: ReadonlySet<string> = new Set(['date', 'datetime-local', 'time', 'month', 'week', 'color', 'file', 'range', 'checkbox', 'radio']);

export interface FieldDirection {
  dir?: 'ltr' | 'rtl' | 'auto';
  className?: string;
}

/**
 * How a text control handles direction.
 *
 * - A direction set by the caller always wins (`dir="ltr"` on a slug field, the language of a translation).
 * - Email addresses, links, phone numbers, numbers and passwords are left to right in any interface.
 * - Pickers drawn by the browser are left to follow the page.
 * - Everything else is free text: it follows what is typed, paragraph by paragraph (see `bidi-auto`).
 */
export function fieldDirection(type: string | undefined, inputMode: string | undefined, dir: string | undefined): FieldDirection {
  if (dir === 'ltr' || dir === 'rtl' || dir === 'auto') {
    return { dir };
  }

  if ((type && LEFT_TO_RIGHT_TYPES.has(type)) || (inputMode && LEFT_TO_RIGHT_INPUT_MODES.has(inputMode))) {
    return { dir: 'ltr' };
  }

  if (type && NATIVE_LAYOUT_TYPES.has(type)) {
    return {};
  }

  return { className: 'bidi-auto' };
}

interface FieldShellProps {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}

export function FieldShell({ id, label, error, hint, required, className, children }: FieldShellProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-semibold text-ink">
        {label}
        {required ? (
          <span aria-hidden="true" className="ms-1 text-danger">
            *
          </span>
        ) : null}
      </label>
      {children}
      {hint && !error ? (
        <p id={`${id}-hint`} className="text-sm text-ink-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function describedBy(id: string, error?: string, hint?: string): string | undefined {
  if (error) return `${id}-error`;
  if (hint) return `${id}-hint`;
  return undefined;
}

interface SharedFieldProps {
  label: string;
  error?: string;
  hint?: string;
  containerClassName?: string;
}

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement>, SharedFieldProps {
  ref?: Ref<HTMLInputElement>;
}

export function TextField({ label, error, hint, containerClassName, className, id, required, ref, dir, ...rest }: TextFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const direction = fieldDirection(rest.type, rest.inputMode, dir);

  return (
    <FieldShell id={fieldId} label={label} error={error} hint={hint} required={required} className={containerClassName}>
      <input
        ref={ref}
        id={fieldId}
        dir={direction.dir}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fieldId, error, hint)}
        aria-required={required || undefined}
        className={cn(controlClasses, 'h-12', borderFor(Boolean(error)), direction.className, className)}
        {...rest}
      />
    </FieldShell>
  );
}

export interface TextAreaFieldProps extends TextareaHTMLAttributes<HTMLTextAreaElement>, SharedFieldProps {
  ref?: Ref<HTMLTextAreaElement>;
}

export function TextAreaField({ label, error, hint, containerClassName, className, id, required, rows = 4, ref, dir, ...rest }: TextAreaFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const direction = fieldDirection(undefined, undefined, dir);

  return (
    <FieldShell id={fieldId} label={label} error={error} hint={hint} required={required} className={containerClassName}>
      <textarea
        ref={ref}
        id={fieldId}
        rows={rows}
        dir={direction.dir}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fieldId, error, hint)}
        aria-required={required || undefined}
        className={cn(controlClasses, 'py-3 leading-8', borderFor(Boolean(error)), direction.className, className)}
        {...rest}
      />
    </FieldShell>
  );
}

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement>, SharedFieldProps {
  options: SelectOption[];
  placeholder?: string;
  ref?: Ref<HTMLSelectElement>;
}

export function SelectField({ label, error, hint, containerClassName, className, id, required, options, placeholder, ref, ...rest }: SelectFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const optionsKey = options.map((option) => option.value).join('|');

  return (
    <FieldShell id={fieldId} label={label} error={error} hint={hint} required={required} className={containerClassName}>
      <select
        key={optionsKey}
        ref={ref}
        id={fieldId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fieldId, error, hint)}
        aria-required={required || undefined}
        className={cn(controlClasses, 'h-12 pe-10', borderFor(Boolean(error)), className)}
        {...rest}
      >
        {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

export interface CheckboxFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  description?: string;
  ref?: Ref<HTMLInputElement>;
}

export function CheckboxField({ label, description, className, id, ref, ...rest }: CheckboxFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  return (
    <label htmlFor={fieldId} className={cn('flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-surface p-3 hover:border-primary/40', className)}>
      <input ref={ref} id={fieldId} type="checkbox" className="mt-1 size-5 shrink-0 accent-primary" {...rest} />
      <span className="flex flex-col">
        <span className="font-semibold text-ink">{label}</span>
        {description ? <span className="text-sm text-ink-muted">{description}</span> : null}
      </span>
    </label>
  );
}

export interface FilterToggleProps {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  tone?: 'light' | 'dark';
  className?: string;
}

/** A yes-or-no filter of a list, shaped like the selects it stands beside. */
export function FilterToggle({ label, checked, onCheckedChange, tone = 'light', className }: FilterToggleProps) {
  const id = useId();
  const dark = tone === 'dark';

  return (
    <label
      htmlFor={id}
      className={cn(
        'inline-flex h-11 cursor-pointer items-center gap-2.5 rounded-full border px-4 text-base font-semibold transition-colors',
        dark
          ? checked
            ? 'border-gold bg-gold/10 text-gold'
            : 'border-white/20 bg-deep-raised text-white hover:border-gold'
          : checked
            ? 'border-primary bg-mist text-primary'
            : 'border-line bg-surface text-ink hover:border-primary/40',
        className,
      )}
    >
      <input id={id} type="checkbox" className={cn('size-4 shrink-0', dark ? 'accent-gold' : 'accent-primary')} checked={checked} onChange={(event) => onCheckedChange(event.target.checked)} />
      {label}
    </label>
  );
}

export interface FilterSelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange' | 'value'> {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  /** The label of the choice that removes the filter. Leave it out for a filter that always has a value. */
  allLabel?: string;
  tone?: 'light' | 'dark';
}

export function FilterSelect({ label, value, onValueChange, options, allLabel, tone = 'light', className, ...rest }: FilterSelectProps) {
  const id = useId();

  return (
    <div className={cn('flex min-w-40 flex-col gap-1', className)}>
      <label htmlFor={id} className={cn('text-sm font-semibold', tone === 'dark' ? 'text-on-deep-muted' : 'text-ink-muted')}>
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        className={cn(
          'h-11 rounded-full border px-4 pe-9 text-base focus:outline-none focus:ring-3 focus:ring-gold/35',
          tone === 'dark' ? 'border-white/20 bg-deep-raised text-white' : 'border-line bg-surface text-ink hover:border-primary/40',
        )}
        {...rest}
      >
        {allLabel === undefined ? null : <option value="">{allLabel}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

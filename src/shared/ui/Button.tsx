import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { LinkProps } from 'react-router-dom';

import { cn } from '@/shared/utils/cn';

export type ButtonVariant = 'gold' | 'primary' | 'outline' | 'outlineLight' | 'ghost' | 'ghostLight' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

const variantClasses: Record<ButtonVariant, string> = {
  gold: 'bg-gold text-deep hover:bg-gold-strong hover:text-white shadow-sm',
  primary: 'bg-primary text-white hover:bg-primary-strong shadow-sm dark:bg-primary-soft dark:hover:bg-primary',
  outline: 'border border-primary/30 bg-surface text-primary hover:border-primary hover:bg-mist',
  outlineLight: 'border border-white/35 text-white hover:border-gold hover:bg-white/10',
  ghost: 'text-primary hover:bg-mist',
  ghostLight: 'text-white hover:bg-white/10',
  danger: 'bg-danger text-white hover:brightness-90 shadow-sm',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'min-h-9 px-4 text-sm gap-1.5',
  md: 'min-h-11 px-5 text-base gap-2',
  lg: 'min-h-13 px-7 text-lg gap-2.5',
};

export interface ButtonStyleOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
}

export function buttonClasses({ variant = 'primary', size = 'md', fullWidth = false, className }: ButtonStyleOptions = {}): string {
  return cn(
    'inline-flex items-center justify-center rounded-full font-semibold leading-tight transition-colors duration-150',
    'disabled:opacity-55 disabled:pointer-events-none',
    variantClasses[variant],
    sizeClasses[size],
    fullWidth && 'w-full',
    className,
  );
}

function Spinner() {
  return <span aria-hidden="true" className="size-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent" />;
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, ButtonStyleOptions {
  loading?: boolean;
  icon?: ReactNode;
}

export function Button({ variant, size, fullWidth, className, loading = false, icon, children, disabled, type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClasses({ variant, size, fullWidth, className })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Spinner /> : icon}
      {children}
    </button>
  );
}

export interface LinkButtonProps extends LinkProps, ButtonStyleOptions {
  icon?: ReactNode;
}

export function LinkButton({ variant, size, fullWidth, className, icon, children, ...rest }: LinkButtonProps) {
  return (
    <Link className={buttonClasses({ variant, size, fullWidth, className })} {...rest}>
      {icon}
      {children}
    </Link>
  );
}

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  tone?: 'light' | 'dark' | 'danger';
  children: ReactNode;
}

const iconToneClasses: Record<NonNullable<IconButtonProps['tone']>, string> = {
  light: 'text-primary hover:bg-mist',
  dark: 'text-white hover:bg-white/10',
  danger: 'text-danger hover:bg-danger-soft',
};

export function IconButton({ label, tone = 'light', className, children, type = 'button', ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex size-10 shrink-0 items-center justify-center rounded-full transition-colors disabled:opacity-50 disabled:pointer-events-none',
        iconToneClasses[tone],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

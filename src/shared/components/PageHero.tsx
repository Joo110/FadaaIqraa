import type { ReactNode } from 'react';

import { Breadcrumbs } from '@/shared/ui/Navigation';
import type { BreadcrumbItem } from '@/shared/ui/Navigation';
import { cn } from '@/shared/utils/cn';

export interface PageHeroProps {
  title: string;
  subtitle?: string | null;
  /**
   * The language of the title and the subtitle when they are content from the API and may differ from the language
   * of the interface. The text is marked with it and isolated, so its direction does not disturb the layout.
   */
  textLang?: string;
  eyebrow?: ReactNode;
  breadcrumbs?: BreadcrumbItem[];
  actions?: ReactNode;
  aside?: ReactNode;
  /** A picture shown as a band across the top of the hero, above the text, so nothing has to be read over it. */
  banner?: ReactNode;
  children?: ReactNode;
  className?: string;
}

export function PageHero({ title, subtitle, textLang, eyebrow, breadcrumbs, actions, aside, banner, children, className }: PageHeroProps) {
  return (
    <section className={cn('relative overflow-hidden bg-deep text-white', className)}>
      <div aria-hidden="true" className="pattern-gold absolute inset-0 opacity-20" />
      <div aria-hidden="true" className="absolute inset-0 bg-linear-to-b from-primary/40 to-transparent" />
      {banner ? <div className="relative">{banner}</div> : null}
      <div className="container-page relative flex flex-col gap-6 py-10 sm:py-14">
        {breadcrumbs ? <Breadcrumbs items={breadcrumbs} tone="dark" /> : null}
        <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 flex-col gap-4">
            {eyebrow ? <div className="flex flex-wrap items-center gap-2">{eyebrow}</div> : null}
            <h1 className="text-3xl font-bold sm:text-4xl lg:text-5xl">
              <bdi lang={textLang}>{title}</bdi>
            </h1>
            <div className="gold-rule" />
            {subtitle ? (
              <p className="max-w-3xl text-lg text-on-deep-muted sm:text-xl">
                <bdi lang={textLang}>{subtitle}</bdi>
              </p>
            ) : null}
            {actions ? <div className="flex flex-wrap items-center gap-3 pt-1">{actions}</div> : null}
          </div>
          {aside ? <div className="shrink-0">{aside}</div> : null}
        </div>
        {children}
      </div>
    </section>
  );
}

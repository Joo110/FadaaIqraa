import { cn } from '@/shared/utils/cn';

const GRID_COLUMNS = {
  3: 'md:grid-cols-2 xl:grid-cols-3',
  4: 'sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
} as const;

const RAIL_BREAKPOINT = {
  3: 'max-md:flex max-md:snap-x max-md:snap-mandatory max-md:gap-4 max-md:overflow-x-auto max-md:scrollbar-none max-md:pb-2 max-md:-mx-4 max-md:px-4 max-md:scroll-px-4 sm:max-md:-mx-6 sm:max-md:px-6 sm:max-md:scroll-px-6 md:grid md:gap-5',
  4: 'max-sm:flex max-sm:snap-x max-sm:snap-mandatory max-sm:gap-4 max-sm:overflow-x-auto max-sm:scrollbar-none max-sm:pb-2 max-sm:-mx-4 max-sm:px-4 max-sm:scroll-px-4 sm:grid sm:gap-5',
} as const;

const RAIL_ITEM = {
  3: 'max-md:w-[80%] max-md:max-w-96 max-md:shrink-0 max-md:snap-start',
  4: 'max-sm:w-[78%] max-sm:max-w-80 max-sm:shrink-0 max-sm:snap-start',
} as const;

export interface CardListOptions {
  rail?: boolean;
  columns?: 3 | 4;
  className?: string;
}

export function cardListClasses({ rail = false, columns = 4, className }: CardListOptions = {}): string {
  return cn(rail ? RAIL_BREAKPOINT[columns] : 'grid gap-5', GRID_COLUMNS[columns], className);
}

export function cardItemClasses({ rail = false, columns = 4 }: CardListOptions = {}): string | undefined {
  return rail ? RAIL_ITEM[columns] : undefined;
}

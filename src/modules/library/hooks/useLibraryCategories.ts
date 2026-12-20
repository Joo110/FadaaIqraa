import { useMemo } from 'react';

import { useContentCategories } from '@/modules/content';
import type { SelectOption } from '@/shared/ui';

export function useLibraryCategories(): SelectOption[] {
  const { data } = useContentCategories();

  return useMemo(
    () =>
      (data ?? [])
        .filter((category) => category.stationId === null && category.isActive)
        .map((category) => ({ value: category.id, label: category.name })),
    [data],
  );
}

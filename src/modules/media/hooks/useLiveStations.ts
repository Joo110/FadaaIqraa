import { useQuery } from '@tanstack/react-query';

import { stationService } from '@/modules/stations/services/stationService';
import { MAX_PAGE_SIZE } from '@/shared/api';

export function useLiveStations() {
  return useQuery({
    queryKey: ['stations', 'live'] as const,
    queryFn: async ({ signal }) => {
      const result = await stationService.list({ status: 'Live', pageSize: MAX_PAGE_SIZE }, signal);
      return result.items.filter((station) => station.hasLiveStream);
    },
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

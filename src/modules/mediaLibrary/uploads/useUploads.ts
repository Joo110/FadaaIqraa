import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useSyncExternalStore } from 'react';

import { mediaKeys } from '../hooks/useMediaLibrary';

import { uploadManager } from './uploadManager';
import type { UploadTaskView } from './uploadManager';

/** The uploads of this tab, as they stand now. */
export function useUploads(): readonly UploadTaskView[] {
  return useSyncExternalStore(uploadManager.subscribe, uploadManager.getSnapshot, uploadManager.getSnapshot);
}

/** One upload by its number, or `undefined` once it was taken off the list. */
export function useUpload(id: number | null): UploadTaskView | undefined {
  const tasks = useUploads();

  return id === null ? undefined : tasks.find((task) => task.id === id);
}

/**
 * Mounted once in the dashboard: reads the library again when an upload becomes a file, and asks before the tab is
 * closed while something is still on its way.
 */
export function useUploadEffects(): void {
  const queryClient = useQueryClient();
  const tasks = useUploads();
  const active = tasks.some((task) => task.phase === 'waiting' || task.phase === 'uploading' || task.phase === 'finishing');

  useEffect(
    () =>
      uploadManager.onFinished(() => {
        void queryClient.invalidateQueries({ queryKey: mediaKeys.root });
      }),
    [queryClient],
  );

  useEffect(() => {
    if (!active) {
      return undefined;
    }

    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };

    window.addEventListener('beforeunload', warn);

    return () => window.removeEventListener('beforeunload', warn);
  }, [active]);
}

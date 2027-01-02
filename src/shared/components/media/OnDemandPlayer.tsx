import { useMemo } from 'react';

import { isEmbeddedSource, resolveMediaSource } from './mediaSource';
import { PremiumPlayer } from './PremiumPlayer';
import type { PremiumPlayerProps } from './PremiumPlayer';
import { VideoPlayer } from './VideoPlayer';

export interface OnDemandPlayerProps extends Omit<PremiumPlayerProps, 'source'> {
  url: string | null | undefined;
  unavailableTitle?: string;
  unavailableDescription?: string;
}

/**
 * Plays a recorded video with the best player for where it is kept: the platform's own player for a stream or a
 * file, the provider's frame for a video kept on YouTube or Vimeo (which brings its own controls and leaves no room
 * for ours), and a notice when there is nothing to play.
 */
export function OnDemandPlayer({ url, unavailableTitle, unavailableDescription, ...player }: OnDemandPlayerProps) {
  const source = useMemo(() => resolveMediaSource(url), [url]);

  if (source && !isEmbeddedSource(source)) {
    return <PremiumPlayer source={source} {...player} />;
  }

  return <VideoPlayer url={url} title={player.title} poster={player.poster} unavailableTitle={unavailableTitle} unavailableDescription={unavailableDescription} onPlay={player.onPlay} />;
}

import { useTranslation } from 'react-i18next';

import { OnDemandPlayer } from '@/shared/components/media/OnDemandPlayer';
import { Dialog, DialogBody } from '@/shared/ui';

/** The trailer of a series, played in a dialog over its page. */
export function TrailerDialog({ url, title, poster, onClose }: { url: string; title: string; poster?: string | null; onClose: () => void }) {
  const { t } = useTranslation('media');

  return (
    <Dialog open onClose={onClose} title={t('series.trailerOf', { title })} size="xl">
      <DialogBody>
        <OnDemandPlayer url={url} title={t('series.trailerOf', { title })} poster={poster} autoPlay />
      </DialogBody>
    </Dialog>
  );
}

import { ExternalLink } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { DetailList } from '@/shared/components/admin/AdminPage';
import { FormNotice } from '@/shared/components/admin/FormSection';
import { TranslationBadges } from '@/shared/components/admin/TranslationBadges';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Badge, Button, Dialog, DialogBody, DialogFooter, LinkButton } from '@/shared/ui';
import { translatedLanguageCodes } from '@/shared/utils/translations';

import { PLATFORM_NAMES } from '../constants/platforms';
import type { AdminStation } from '../types/station.types';

export function StationStreamBadge({ station }: { station: Pick<AdminStation, 'liveStreamUrl'> }) {
  const { t } = useTranslation('admin');

  return station.liveStreamUrl ? <Badge tone="green">{t('stations.streamConfigured')}</Badge> : <Badge tone="amber">{t('stations.streamMissing')}</Badge>;
}

export function StationDetailsDialog({ station, onClose }: { station: AdminStation; onClose: () => void }) {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const missing = t('common:state.notProvided');

  return (
    <Dialog open onClose={onClose} title={station.name} description={station.specialization} size="lg">
      <DialogBody className="flex flex-col gap-6">
        {station.liveStreamUrl ? null : <FormNotice tone={station.status === 'Live' ? 'warning' : 'info'}>{t('stations.streamMissingNotice')}</FormNotice>}
        <DetailList
          items={[
            { label: t('common:fields.number'), value: format.number(station.number) },
            { label: t('common:fields.slug'), value: <span dir="ltr">{station.slug}</span> },
            { label: t('common:fields.nameAr'), value: <bdi lang="ar">{station.nameAr}</bdi> },
            { label: t('common:fields.specializationAr'), value: <bdi lang="ar">{station.specializationAr}</bdi> },
            { label: t('common:fields.category'), value: station.categoryName },
            { label: t('stations.parent'), value: station.parentName ? <bdi>{station.parentName}</bdi> : t('stations.parentNone') },
            ...(station.parentStationId ? [] : [{ label: t('stations.subchannels'), value: format.number(station.subchannelCount) }]),
            { label: t('common:translations.column'), value: <TranslationBadges codes={translatedLanguageCodes(station.translations)} source="ar" /> },
            { label: t('common:fields.status'), value: t(`common:enums.stationStatus.${station.status}`) },
            { label: t('common:fields.visibility'), value: station.isVisible ? t('common:fields.visible') : t('common:fields.hidden') },
            { label: t('stations.stream'), value: <StationStreamBadge station={station} /> },
            {
              label: t('common:fields.liveStreamUrl'),
              value: station.liveStreamUrl ? (
                <span dir="ltr" className="break-all">
                  {station.liveStreamUrl}
                </span>
              ) : (
                missing
              ),
            },
            { label: t('stations.contentCount'), value: format.number(station.contentCount) },
            { label: t('common:fields.displayOrder'), value: format.number(station.displayOrder) },
            { label: t('common:fields.createdAt'), value: format.dateTime(station.createdAt) },
            { label: t('common:fields.updatedAt'), value: station.updatedAt ? format.dateTime(station.updatedAt) : missing },
          ]}
        />
        <DetailList
          items={[
            { label: t('common:fields.descriptionAr'), value: station.descriptionAr ? <bdi lang="ar">{station.descriptionAr}</bdi> : missing },
          ]}
        />
        {station.links.length > 0 ? (
          <DetailList
            items={station.links.map((link) => ({
              label: link.platform === 'Website' ? t('stations.website') : PLATFORM_NAMES[link.platform],
              value: (
                <a href={link.url} target="_blank" rel="noopener noreferrer" dir="ltr" className="break-all font-semibold text-primary hover:underline">
                  {link.url}
                </a>
              ),
            }))}
          />
        ) : null}
      </DialogBody>
      <DialogFooter>
        {station.isVisible ? (
          <LinkButton to={`/stations/${station.slug}`} variant="outline" icon={<ExternalLink aria-hidden="true" className="size-4 rtl:-scale-x-100" />}>
            {t('stations.publicPage')}
          </LinkButton>
        ) : null}
        <Button variant="primary" onClick={onClose}>
          {t('common:actions.close')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

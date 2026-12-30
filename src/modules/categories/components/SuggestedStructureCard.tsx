import { ListTree } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { findLanguage } from '@/i18n/languages';
import { AdminCard } from '@/shared/components/admin/AdminPage';
import { FormNotice } from '@/shared/components/admin/FormSection';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Badge, Button, Dialog, DialogBody, DialogFooter } from '@/shared/ui';

import { useApplyStationStructure, useStationStructurePlan } from '../hooks/useStationStructure';

export function SuggestedStructureCard() {
  const { t, i18n } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  // The suggestion exists in Arabic and English only; languages written in Arabic script read the Arabic name.
  const readsArabic = findLanguage(i18n.language).arabicScript;
  const [open, setOpen] = useState(false);
  const plan = useStationStructurePlan();
  const apply = useApplyStationStructure();

  if (!plan || (plan.categoriesToCreate === 0 && plan.stationsToMove === 0)) {
    return null;
  }

  const summary = t('categories.structure.summary', { categories: format.number(plan.categoriesToCreate), stations: format.number(plan.stationsToMove) });

  return (
    <AdminCard
      title={t('categories.structure.title')}
      action={
        <Button variant="outline" size="sm" icon={<ListTree aria-hidden="true" className="size-4" />} onClick={() => setOpen(true)}>
          {t('categories.structure.review')}
        </Button>
      }
    >
      <p className="max-w-3xl text-base text-ink-muted">{t('categories.structure.intro')}</p>
      <p className="text-base font-semibold text-primary">{summary}</p>

      <Dialog
        open={open}
        onClose={() => {
          if (!apply.isPending) {
            setOpen(false);
          }
        }}
        title={t('categories.structure.title')}
        description={summary}
        size="lg"
      >
        <DialogBody className="flex flex-col gap-4">
          <ul className="flex flex-col gap-3">
            {plan.groups.map((group) => (
              <li key={group.suggestion.slug} className="rounded-2xl border border-line p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-bold text-primary">
                    <bdi>{readsArabic ? group.suggestion.nameAr : group.suggestion.nameEn}</bdi>
                  </h3>
                  {group.existing === null ? <Badge tone="gold">{t('categories.structure.added')}</Badge> : null}
                </div>
                {group.stations.length > 0 ? (
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {group.stations.map((station) => (
                      <li key={station.id} className="rounded-full bg-mist px-3 py-1 text-sm text-ink">
                        <bdi>{station.name}</bdi>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
          <FormNotice tone="info">{t('categories.structure.note')}</FormNotice>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={apply.isPending}>
            {t('common:actions.cancel')}
          </Button>
          <Button variant="primary" loading={apply.isPending} onClick={() => apply.mutate(plan, { onSuccess: () => setOpen(false) })}>
            {t('categories.structure.apply')}
          </Button>
        </DialogFooter>
      </Dialog>
    </AdminCard>
  );
}

import { Check, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useRegisteredLanguages } from '@/i18n/useLanguages';
import { useContentCategories } from '@/modules/content';
import { useStationOptions } from '@/modules/stations/hooks/useAdminStations';
import { Badge, Button, Dialog, DialogBody, DialogFooter, ErrorState, SelectField, Spinner } from '@/shared/ui';

import { useCreateFromTemplate, useHomeTemplates } from '../hooks/useAdminHome';
import type { AdminHomeRow, CreateFromTemplateRequest, HomeSectionTemplate } from '../types/home.types';

/** The order the groups are offered in: what most home pages want first. */
const GROUPS = ['discovery', 'live', 'library', 'documentary', 'audience', 'seasonal', 'personal', 'custom'] as const;

type Group = (typeof GROUPS)[number];

function isGroup(value: string): value is Group {
  return (GROUPS as readonly string[]).includes(value);
}

interface Choice {
  value: string;
  label: string;
}

/** A template that still needs one decision: which category, channel or language it is about. */
function useChoices(): Readonly<Record<'category' | 'station' | 'language', Choice[]>> {
  const categories = useContentCategories();
  const stations = useStationOptions();
  const languages = useRegisteredLanguages();

  return useMemo(
    () => ({
      category: (categories.data ?? []).map((category) => ({ value: category.id, label: category.name })),
      station: (stations.data ?? []).map((station) => ({ value: station.id, label: station.name })),
      language: languages.map((language) => ({ value: language.backendCode, label: language.nativeName })),
    }),
    [categories.data, stations.data, languages],
  );
}

function TemplateLine({
  template,
  choices,
  busy,
  onAdd,
}: {
  template: HomeSectionTemplate;
  choices: ReturnType<typeof useChoices>;
  busy: boolean;
  onAdd: (request: CreateFromTemplateRequest) => void;
}) {
  const { t } = useTranslation(['admin', 'common']);
  const [choice, setChoice] = useState('');
  const need = template.needs;
  const picks = need === 'category' || need === 'station' || need === 'language' ? need : null;

  const add = () => {
    onAdd({
      key: template.key,
      categoryId: picks === 'category' ? choice : null,
      stationId: picks === 'station' ? choice : null,
      contentLanguage: picks === 'language' ? choice : null,
    });
    setChoice('');
  };

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-line p-4 sm:flex-row sm:items-end">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <span dir="auto" className="text-lg font-bold text-primary">
          {template.title}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="neutral">{t(`home.rows.selections.${template.selection}`)}</Badge>
          {template.recommended ? <Badge tone="gold">{t('home.templates.recommended')}</Badge> : null}
          {template.alreadyAdded ? (
            <Badge tone="green" icon={<Check aria-hidden="true" className="size-4" />}>
              {t('home.templates.added')}
            </Badge>
          ) : null}
        </div>
        {need === 'items' ? <p className="text-sm text-ink-muted">{t('home.templates.needs.items')}</p> : null}
      </div>
      {picks ? (
        <SelectField
          label={t(`home.templates.needs.${picks}`)}
          placeholder={t('common:fields.choose')}
          options={choices[picks]}
          value={choice}
          onChange={(event) => setChoice(event.target.value)}
          containerClassName="sm:w-56"
        />
      ) : null}
      <Button
        variant="outline"
        icon={<Plus aria-hidden="true" className="size-5" />}
        aria-label={`${t('home.templates.add')}: ${template.title}`}
        disabled={busy || (picks !== null && choice === '')}
        onClick={add}
      >
        {t('home.templates.add')}
      </Button>
    </li>
  );
}

export interface SectionTemplatesDialogProps {
  /** The page the sections are added to; the home page when left out. */
  page?: string;
  onClose: () => void;
  /** The administrator wants a section of their own instead of a template. */
  onCustom: () => void;
  /** A section was made from a template that still needs its items chosen. */
  onNeedsItems: (row: AdminHomeRow) => void;
}

/**
 * The sections a home page is usually made of, ready to add: each comes with its rule, its card style and its title
 * in every language of the site. The dialog stays open so that several can be added in a row.
 */
export function SectionTemplatesDialog({ page = 'home', onClose, onCustom, onNeedsItems }: SectionTemplatesDialogProps) {
  const { t } = useTranslation(['admin', 'common']);
  const templates = useHomeTemplates();
  const create = useCreateFromTemplate();
  const choices = useChoices();

  const onHub = page !== 'home';

  const groups = useMemo(() => {
    // A themed page is the same for every visitor: the sections filled per person are for the home page only. What
    // the home page already has says nothing about another page, so nothing is marked as added there.
    const all = (templates.data ?? [])
      .filter((template) => !onHub || !template.isPersonal)
      .map((template) => (onHub ? { ...template, alreadyAdded: false, recommended: false } : template));

    // A group this interface does not know yet is listed with the last one instead of being left out.
    return GROUPS.map((group) => ({ group, items: all.filter((template) => template.group === group || (group === 'custom' && !isGroup(template.group))) })).filter(
      (entry) => entry.items.length > 0,
    );
  }, [templates.data, onHub]);

  const add = (request: CreateFromTemplateRequest, template: HomeSectionTemplate) =>
    create.mutate(
      onHub ? { ...request, page } : request,
      {
        onSuccess: (row) => {
          if (template.needs === 'items') {
            onNeedsItems(row);
          }
        },
      },
    );

  return (
    <Dialog open onClose={onClose} title={t('home.templates.title')} description={t('home.templates.hint')} size="lg">
      <DialogBody className="flex flex-col gap-6">
        <Button variant="outline" icon={<Plus aria-hidden="true" className="size-5" />} className="self-start" onClick={onCustom}>
          {t('home.templates.custom')}
        </Button>

        {templates.isError ? (
          <ErrorState error={templates.error} onRetry={() => void templates.refetch()} />
        ) : templates.isPending ? (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        ) : (
          groups.map((entry) => (
            <section key={entry.group} aria-label={t(`home.templates.groups.${entry.group}`)} className="flex flex-col gap-3">
              <h3 className="text-base font-bold text-ink">{t(`home.templates.groups.${entry.group}`)}</h3>
              <ul className="flex flex-col gap-3">
                {entry.items.map((template) => (
                  <TemplateLine key={template.key} template={template} choices={choices} busy={create.isPending} onAdd={(request) => add(request, template)} />
                ))}
              </ul>
            </section>
          ))
        )}
      </DialogBody>
      <DialogFooter>
        <Button variant="primary" onClick={onClose}>
          {t('common:actions.close')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

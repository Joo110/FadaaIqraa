import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { CONTENT_TYPES, isContentType } from '@/modules/content';
import type { ContentType } from '@/modules/content';
import { useAdminContentList } from '@/modules/content/hooks/useAdminContent';
import { useStationOptions } from '@/modules/stations/hooks/useAdminStations';
import { FormSection } from '@/shared/components/admin/FormSection';
import { TranslationsField } from '@/shared/components/admin/TranslationsEditor';
import { useServerFieldErrors } from '@/shared/hooks/useApiMutation';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { useTranslationFields } from '@/shared/hooks/useTranslationFields';
import { useValidationMessages, useValidationRules } from '@/shared/hooks/useValidationRules';
import { Badge, Button, CheckboxField, Dialog, DialogBody, DialogFooter, ErrorState, IconButton, SelectField, Spinner, TextField } from '@/shared/ui';
import { emptyToNull, fromDateInputValue, toDateInputValue } from '@/shared/utils/format';
import { toTranslationFormValues, toTranslationPayload, translationsSchema } from '@/shared/utils/translations';
import { FIELD_LIMITS } from '@/shared/utils/validation';

import { useSaveHomeRow } from '../hooks/useAdminHome';
import { HOME_ROW_MAX_ITEMS, HOME_ROW_SELECTIONS } from '../types/home.types';
import type { AdminHomeRow, AdminHomeRowItem, HomeRowSelection } from '../types/home.types';

import { endsAfterStart, ScheduleFields } from './ScheduleFields';

const SEARCH_RESULTS = 8;

interface ChosenItem {
  contentItemId: string;
  title: string;
  type: ContentType;
  isShown: boolean;
}

function toChosen(item: AdminHomeRowItem): ChosenItem {
  return { contentItemId: item.contentItemId, title: item.title, type: item.type, isShown: item.isShown };
}

function isSelection(value: string): value is HomeRowSelection {
  return (HOME_ROW_SELECTIONS as readonly string[]).includes(value);
}

/** The list of a row that is composed by hand: search the published content, add, order and remove. */
function ItemPicker({ items, onChange }: { items: ChosenItem[]; onChange: (items: ChosenItem[]) => void }) {
  const { t } = useTranslation(['admin', 'common']);
  const [search, setSearch] = useState('');
  const term = useDebouncedValue(search.trim(), 300);
  const results = useAdminContentList({ search: term || undefined, status: 'Published', sort: 'Latest', page: 1, pageSize: SEARCH_RESULTS });
  const chosenIds = new Set(items.map((item) => item.contentItemId));
  const full = items.length >= HOME_ROW_MAX_ITEMS;

  const move = (index: number, offset: -1 | 1) => {
    const target = index + offset;
    const moved = items[index];

    if (!moved || target < 0 || target >= items.length) {
      return;
    }

    const ordered = items.filter((_, position) => position !== index);

    ordered.splice(target, 0, moved);
    onChange(ordered);
  };

  return (
    <div className="flex flex-col gap-4 sm:col-span-2">
      <p className="text-sm text-ink-muted">{t('home.rows.itemsHint')}</p>

      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line p-4 text-center text-base text-ink-muted">{t('home.rows.noItems')}</p>
      ) : (
        <ol aria-label={t('home.rows.items')} className="flex flex-col gap-2">
          {items.map((item, index) => (
            <li key={item.contentItemId} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2">
              <span aria-hidden="true" className="w-6 shrink-0 text-center text-sm font-semibold text-ink-muted">
                {index + 1}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span dir="auto" className="truncate text-base font-semibold text-ink">
                  {item.title}
                </span>
                <span className="flex flex-wrap items-center gap-2">
                  <Badge tone="neutral">{t(`common:enums.contentType.${item.type}`)}</Badge>
                  {item.isShown ? null : <Badge tone="gold">{t('home.rows.notPublished')}</Badge>}
                </span>
              </span>
              <span className="flex shrink-0 items-center">
                <IconButton label={`${t('stations.moveUp')}: ${item.title}`} disabled={index === 0} onClick={() => move(index, -1)}>
                  <ArrowUp aria-hidden="true" className="size-5" />
                </IconButton>
                <IconButton label={`${t('stations.moveDown')}: ${item.title}`} disabled={index === items.length - 1} onClick={() => move(index, 1)}>
                  <ArrowDown aria-hidden="true" className="size-5" />
                </IconButton>
                <IconButton label={t('home.rows.removeItem', { title: item.title })} onClick={() => onChange(items.filter((candidate) => candidate.contentItemId !== item.contentItemId))}>
                  <Trash2 aria-hidden="true" className="size-5" />
                </IconButton>
              </span>
            </li>
          ))}
        </ol>
      )}

      <div className="flex flex-col gap-3 rounded-2xl bg-mist/60 p-4">
        <TextField label={t('home.rows.search')} type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
        {results.isPending ? (
          <div className="flex justify-center py-3">
            <Spinner />
          </div>
        ) : results.isError ? (
          <ErrorState error={results.error} onRetry={() => void results.refetch()} />
        ) : results.data.items.length === 0 ? (
          <p className="text-base text-ink-muted">{t('common:state.emptyFiltered')}</p>
        ) : (
          <ul aria-label={t('home.rows.search')} className="flex flex-col gap-2">
            {results.data.items.map((content) => {
              const added = chosenIds.has(content.id);

              return (
                <li key={content.id} className="flex items-center gap-3 rounded-xl bg-surface px-3 py-2">
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span dir="auto" className="truncate text-base text-ink">
                      {content.title}
                    </span>
                    <span>
                      <Badge tone="neutral">{t(`common:enums.contentType.${content.type}`)}</Badge>
                    </span>
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={added || full}
                    aria-label={added ? `${t('home.rows.added')}: ${content.title}` : t('home.rows.addItem', { title: content.title })}
                    icon={added ? undefined : <Plus aria-hidden="true" className="size-4" />}
                    onClick={() => onChange([...items, { contentItemId: content.id, title: content.title, type: content.type, isShown: true }])}
                  >
                    {added ? t('home.rows.added') : t('home.rows.addShort')}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

export function HomeRowDialog({ row, onClose }: { row: AdminHomeRow | null; onClose: () => void }) {
  const { t } = useTranslation(['admin', 'common']);
  const rules = useValidationRules();
  const messages = useValidationMessages();
  const translationFields = useTranslationFields().name;
  const applyFieldErrors = useServerFieldErrors();
  const stations = useStationOptions();
  const save = useSaveHomeRow();
  const [items, setItems] = useState<ChosenItem[]>(() => (row?.items ?? []).map(toChosen));

  const schema = useMemo(
    () =>
      z
        .object({
          titleAr: rules.requiredText(FIELD_LIMITS.name),
          translations: translationsSchema(translationFields, messages),
          selection: z.string(),
          contentType: z.string(),
          stationId: rules.optionalId(),
          itemCount: rules.positiveInt().max(HOME_ROW_MAX_ITEMS, t('home.rows.itemCountHint')),
          startsAt: z.string(),
          endsAt: z.string(),
          isActive: z.boolean(),
        })
        .refine((values) => endsAfterStart(values.startsAt, values.endsAt), { path: ['endsAt'], message: t('common:validation.endBeforeStart') }),
    [rules, messages, translationFields, t],
  );

  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      titleAr: row?.titleAr ?? '',
      translations: toTranslationFormValues(row?.translations, ['name'], 'ar'),
      selection: row?.selection ?? 'Latest',
      contentType: row?.contentType ?? '',
      stationId: row?.stationId ?? '',
      itemCount: row?.itemCount ?? 12,
      startsAt: toDateInputValue(row?.startsAt),
      endsAt: toDateInputValue(row?.endsAt),
      isActive: row?.isActive ?? true,
    },
  });

  const [titleAr, selectionValue] = useWatch({ control, name: ['titleAr', 'selection'] });
  const selection: HomeRowSelection = isSelection(selectionValue) ? selectionValue : 'Latest';
  const manual = selection === 'Manual';

  const onSubmit = handleSubmit((values) => {
    save.mutate(
      {
        id: row?.id ?? null,
        request: {
          titleAr: values.titleAr,
          selection,
          // What does not apply to the chosen way of filling the row is not sent as if it did.
          contentType: !manual && isContentType(values.contentType) ? values.contentType : null,
          stationId: manual ? null : emptyToNull(values.stationId),
          itemCount: values.itemCount,
          contentItemIds: manual ? items.map((item) => item.contentItemId) : [],
          startsAt: fromDateInputValue(values.startsAt),
          endsAt: fromDateInputValue(values.endsAt),
          isActive: values.isActive,
          translations: toTranslationPayload(values.translations, ['name']),
        },
      },
      { onSuccess: onClose, onError: (error) => applyFieldErrors(error, setError) },
    );
  });

  return (
    <Dialog open onClose={onClose} title={row ? t('home.rows.edit') : t('home.rows.add')} size="lg">
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex min-h-0 flex-1 flex-col">
        <DialogBody className="flex flex-col gap-8">
          <FormSection title={t('home.rows.title')}>
            <TextField label={t('common:fields.title')} required maxLength={FIELD_LIMITS.name} error={errors.titleAr?.message} containerClassName="sm:col-span-2" {...register('titleAr')} />
          </FormSection>

          <TranslationsField control={control} name="translations" fields={translationFields} sourceLanguageCode="ar" source={{ name: titleAr }} />

          <FormSection title={t('home.rows.content')}>
            <SelectField
              label={t('home.rows.selection')}
              options={HOME_ROW_SELECTIONS.map((value) => ({ value, label: t(`home.rows.selections.${value}`) }))}
              error={errors.selection?.message}
              containerClassName="sm:col-span-2"
              {...register('selection')}
            />
            {manual ? (
              <ItemPicker items={items} onChange={setItems} />
            ) : (
              <>
                <SelectField
                  label={t('home.rows.contentType')}
                  placeholder={t('home.rows.allTypes')}
                  options={CONTENT_TYPES.map((value) => ({ value, label: t(`common:enums.contentType.${value}`) }))}
                  error={errors.contentType?.message}
                  {...register('contentType')}
                />
                <SelectField
                  label={t('common:fields.station')}
                  placeholder={t('home.rows.allStations')}
                  options={(stations.data ?? []).map((station) => ({ value: station.id, label: station.name }))}
                  error={errors.stationId?.message}
                  {...register('stationId')}
                />
              </>
            )}
            <TextField
              label={t('home.rows.itemCount')}
              type="number"
              inputMode="numeric"
              min={1}
              max={HOME_ROW_MAX_ITEMS}
              required
              hint={t('home.rows.itemCountHint')}
              error={errors.itemCount?.message}
              {...register('itemCount', { valueAsNumber: true })}
            />
          </FormSection>

          <FormSection title={t('home.schedule.title')}>
            <ScheduleFields startsAt={register('startsAt')} endsAt={register('endsAt')} errors={errors} />
            <CheckboxField label={t('home.active')} description={t('home.rows.activeHint')} className="sm:col-span-2" {...register('isActive')} />
          </FormSection>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={save.isPending}>
            {t('common:actions.cancel')}
          </Button>
          <Button type="submit" variant="primary" loading={save.isPending}>
            {t('common:actions.save')}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

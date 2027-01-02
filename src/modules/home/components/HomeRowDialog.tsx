import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { useRegisteredLanguages } from '@/i18n/useLanguages';
import { AGE_GROUPS, CONTENT_TYPES, isContentType, RIGHTS_TYPES, useContentCategories } from '@/modules/content';
import type { ContentType } from '@/modules/content';
import { useAdminContentList } from '@/modules/content/hooks/useAdminContent';
import { usePodcastCategories } from '@/modules/podcasts/hooks/usePodcasts';
import { useStationOptions } from '@/modules/stations/hooks/useAdminStations';
import { FormNotice, FormSection } from '@/shared/components/admin/FormSection';
import { TargetLanguagesField } from '@/shared/components/admin/TargetLanguagesField';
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
import { CATEGORY_RULES, CONTENT_RULES, HOME_ROW_MAX_ITEMS, HOME_ROW_MAX_PERIOD_DAYS, HOME_ROW_SELECTIONS, HOME_ROW_STYLES, PERSONAL_RULES, SERIES_RULE } from '../types/home.types';
import type { AdminHomeRow, AdminHomeRowItem, HomeRowSelection, HomeRowStyle } from '../types/home.types';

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

function isStyle(value: string): value is HomeRowStyle {
  return (HOME_ROW_STYLES as readonly string[]).includes(value);
}

/** The choice that stands for "any child", next to the single age groups. */
const ANY_CHILD = 'children';
const DEFAULT_PERIOD_DAYS = 7;

/** A duration field holds whole minutes or nothing; the API counts seconds. */
function minutesToSeconds(value: string): number | null {
  const minutes = Number.parseInt(value, 10);

  return Number.isFinite(minutes) && minutes >= 0 ? minutes * 60 : null;
}

function secondsToMinutes(value: number | null | undefined): string {
  return value === null || value === undefined ? '' : String(Math.round(value / 60));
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

export interface HomeRowDialogProps {
  row: AdminHomeRow | null;
  /** The page a new section is placed on; the home page when left out. An existing section stays where it is. */
  page?: string;
  onClose: () => void;
}

export function HomeRowDialog({ row, page = 'home', onClose }: HomeRowDialogProps) {
  const { t } = useTranslation(['admin', 'common']);
  const rules = useValidationRules();
  const messages = useValidationMessages();
  const translationFields = useTranslationFields().name;
  const applyFieldErrors = useServerFieldErrors();
  const stations = useStationOptions();
  const categories = useContentCategories();
  const podcastCategories = usePodcastCategories();
  const languages = useRegisteredLanguages();
  const save = useSaveHomeRow();
  const [items, setItems] = useState<ChosenItem[]>(() => (row?.items ?? []).map(toChosen));
  const [targetLanguages, setTargetLanguages] = useState<string[]>(row?.targetLanguages ?? []);

  const schema = useMemo(
    () =>
      z
        .object({
          titleAr: rules.requiredText(FIELD_LIMITS.name),
          translations: translationsSchema(translationFields, messages),
          selection: z.string(),
          contentType: z.string(),
          stationId: rules.optionalId(),
          style: z.string(),
          categoryId: rules.optionalId(),
          contentLanguage: z.string(),
          age: z.string(),
          rightsType: z.string(),
          minMinutes: z.string().regex(/^\d{0,5}$/, messages.number),
          maxMinutes: z.string().regex(/^\d{0,5}$/, messages.number),
          periodDays: rules.positiveInt().max(HOME_ROW_MAX_PERIOD_DAYS, t('home.rows.periodHint')),
          podcastCategoryId: rules.optionalId(),
          itemCount: rules.positiveInt().max(HOME_ROW_MAX_ITEMS, t('home.rows.itemCountHint')),
          startsAt: z.string(),
          endsAt: z.string(),
          isActive: z.boolean(),
        })
        .refine((values) => endsAfterStart(values.startsAt, values.endsAt), { path: ['endsAt'], message: t('common:validation.endBeforeStart') })
        .refine((values) => values.minMinutes === '' || values.maxMinutes === '' || Number(values.maxMinutes) >= Number(values.minMinutes), {
          path: ['maxMinutes'],
          message: t('home.rows.durationOrder'),
        }),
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
      style: row?.style ?? 'Standard',
      categoryId: row?.categoryId ?? '',
      contentLanguage: row?.contentLanguage ?? '',
      age: row?.childrenOnly ? ANY_CHILD : (row?.ageGroup ?? ''),
      rightsType: row?.rightsType ?? '',
      minMinutes: secondsToMinutes(row?.minDurationSeconds),
      maxMinutes: secondsToMinutes(row?.maxDurationSeconds),
      periodDays: row?.periodDays ?? DEFAULT_PERIOD_DAYS,
      podcastCategoryId: row?.podcastCategoryId ?? '',
      itemCount: row?.itemCount ?? 12,
      startsAt: toDateInputValue(row?.startsAt),
      endsAt: toDateInputValue(row?.endsAt),
      isActive: row?.isActive ?? true,
    },
  });

  const [titleAr, selectionValue] = useWatch({ control, name: ['titleAr', 'selection'] });
  const selection: HomeRowSelection = isSelection(selectionValue) ? selectionValue : 'Latest';
  const manual = selection === 'Manual';
  // A section of series is narrowed by channel, category, language and age; the filters of single items do not apply to it.
  const ofSeries = selection === SERIES_RULE;
  const ofItems = CONTENT_RULES.includes(selection);
  const filtered = ofItems || ofSeries;
  const byCategory = CATEGORY_RULES.includes(selection);
  const personal = !manual && !filtered && !byCategory;
  // A themed page is the same for every visitor, so the rules that are filled per person are not offered on it.
  const onHub = (row?.page ?? page) !== 'home';
  const offeredRules = onHub ? HOME_ROW_SELECTIONS.filter((value) => !PERSONAL_RULES.includes(value)) : HOME_ROW_SELECTIONS;

  const onSubmit = handleSubmit((values) => {
    save.mutate(
      {
        id: row?.id ?? null,
        request: {
          titleAr: values.titleAr,
          selection,
          // What does not apply to the chosen way of filling the row is not sent as if it did.
          contentType: ofItems && isContentType(values.contentType) ? values.contentType : null,
          stationId: filtered ? emptyToNull(values.stationId) : null,
          style: ofSeries ? 'Poster' : byCategory || !isStyle(values.style) ? 'Standard' : values.style,
          categoryId: filtered ? emptyToNull(values.categoryId) : null,
          contentLanguage: filtered ? emptyToNull(values.contentLanguage) : null,
          ageGroup: filtered ? (AGE_GROUPS.find((group) => group === values.age) ?? null) : null,
          childrenOnly: filtered && values.age === ANY_CHILD,
          rightsType: ofItems ? (RIGHTS_TYPES.find((type) => type === values.rightsType) ?? null) : null,
          minDurationSeconds: ofItems ? minutesToSeconds(values.minMinutes) : null,
          maxDurationSeconds: ofItems ? minutesToSeconds(values.maxMinutes) : null,
          periodDays: selection === 'Trending' ? values.periodDays : null,
          podcastCategoryId: byCategory ? emptyToNull(values.podcastCategoryId) : null,
          targetLanguages,
          itemCount: values.itemCount,
          contentItemIds: manual ? items.map((item) => item.contentItemId) : [],
          startsAt: fromDateInputValue(values.startsAt),
          endsAt: fromDateInputValue(values.endsAt),
          isActive: values.isActive,
          // The home page is where a section goes when no page is named, so only a themed page is named.
          page: row || page === 'home' ? undefined : page,
          translations: toTranslationPayload(values.translations, ['name']),
        },
      },
      { onSuccess: onClose, onError: (error) => applyFieldErrors(error, setError) },
    );
  });

  return (
    <Dialog open onClose={onClose} title={row ? t('home.layout.editSection') : t('home.layout.addSection')} size="lg">
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex min-h-0 flex-1 flex-col">
        <DialogBody className="flex flex-col gap-8">
          <FormSection title={t('home.rows.sectionTitle')}>
            <TextField label={t('common:fields.title')} required maxLength={FIELD_LIMITS.name} error={errors.titleAr?.message} containerClassName="sm:col-span-2" {...register('titleAr')} />
          </FormSection>

          <TranslationsField control={control} name="translations" fields={translationFields} sourceLanguageCode="ar" source={{ name: titleAr }} />

          <FormSection title={t('home.rows.content')}>
            <SelectField
              label={t('home.rows.selection')}
              options={offeredRules.map((value) => ({ value, label: t(`home.rows.selections.${value}`) }))}
              error={errors.selection?.message}
              containerClassName="sm:col-span-2"
              {...register('selection')}
            />
            {manual ? <ItemPicker items={items} onChange={setItems} /> : null}
            {personal ? (
              <FormNotice tone="info" className="sm:col-span-2">
                {t('home.rows.personalHint')}
              </FormNotice>
            ) : null}
            {byCategory ? (
              <SelectField
                label={t('home.rows.podcastCategory')}
                placeholder={t('home.rows.allCategories')}
                options={(podcastCategories.data ?? []).map((category) => ({ value: category.id, label: category.name }))}
                error={errors.podcastCategoryId?.message}
                containerClassName="sm:col-span-2"
                {...register('podcastCategoryId')}
              />
            ) : ofSeries ? null : (
              <SelectField
                label={t('home.rows.style')}
                options={HOME_ROW_STYLES.map((value) => ({ value, label: t(`home.rows.styles.${value}`) }))}
                error={errors.style?.message}
                {...register('style')}
              />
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

          {filtered ? (
            <FormSection title={t('home.rows.filters')}>
              {ofItems ? (
                <SelectField
                  label={t('home.rows.contentType')}
                  placeholder={t('home.rows.allTypes')}
                  options={CONTENT_TYPES.map((value) => ({ value, label: t(`common:enums.contentType.${value}`) }))}
                  error={errors.contentType?.message}
                  {...register('contentType')}
                />
              ) : null}
              <SelectField
                label={t('common:fields.station')}
                placeholder={t('home.rows.allStations')}
                options={(stations.data ?? []).map((station) => ({ value: station.id, label: station.name }))}
                error={errors.stationId?.message}
                {...register('stationId')}
              />
              <SelectField
                label={t('common:fields.category')}
                placeholder={t('home.rows.allCategories')}
                options={(categories.data ?? []).map((category) => ({ value: category.id, label: category.name }))}
                error={errors.categoryId?.message}
                {...register('categoryId')}
              />
              <SelectField
                label={t('home.rows.contentLanguage')}
                placeholder={t('home.rows.allLanguages')}
                options={languages.map((language) => ({ value: language.backendCode, label: language.nativeName }))}
                error={errors.contentLanguage?.message}
                {...register('contentLanguage')}
              />
              <SelectField
                label={t('home.rows.age')}
                placeholder={t('home.rows.anyAge')}
                options={[{ value: ANY_CHILD, label: t('home.rows.children') }, ...AGE_GROUPS.map((value) => ({ value, label: t(`common:enums.ageGroup.${value}`) }))]}
                error={errors.age?.message}
                {...register('age')}
              />
              {ofItems ? (
                <>
                  <SelectField
                    label={t('home.rows.rights')}
                    placeholder={t('home.rows.anyRights')}
                    options={RIGHTS_TYPES.map((value) => ({ value, label: t(`common:enums.rightsType.${value}`) }))}
                    error={errors.rightsType?.message}
                    {...register('rightsType')}
                  />
                  <TextField label={t('home.rows.minDuration')} inputMode="numeric" dir="ltr" error={errors.minMinutes?.message} {...register('minMinutes')} />
                  <TextField label={t('home.rows.maxDuration')} inputMode="numeric" dir="ltr" error={errors.maxMinutes?.message} {...register('maxMinutes')} />
                </>
              ) : null}
              {selection === 'Trending' ? (
                <TextField
                  label={t('home.rows.periodDays')}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={HOME_ROW_MAX_PERIOD_DAYS}
                  required
                  hint={t('home.rows.periodHint')}
                  error={errors.periodDays?.message}
                  {...register('periodDays', { valueAsNumber: true })}
                />
              ) : null}
            </FormSection>
          ) : null}

          <FormSection title={t('home.schedule.title')}>
            <ScheduleFields startsAt={register('startsAt')} endsAt={register('endsAt')} errors={errors} />
            <CheckboxField label={t('home.active')} description={t('home.rows.activeHint')} className="sm:col-span-2" {...register('isActive')} />
          </FormSection>

          <FormSection title={t('home.audience.title')}>
            <TargetLanguagesField value={targetLanguages} onChange={setTargetLanguages} className="sm:col-span-2" />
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

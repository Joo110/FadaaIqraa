import { BellRing, Sparkles } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { useSelectableLanguages } from '@/i18n/useLanguages';
import { useContentCategories } from '@/modules/content/hooks/useContent';
import { CountrySelect, usePreferredCountry } from '@/modules/countries';
import { PageHero } from '@/shared/components/PageHero';
import { QueryState } from '@/shared/components/QueryState';
import { Seo } from '@/shared/components/Seo';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Button, CheckboxField, LinkButton } from '@/shared/ui';
import { cn } from '@/shared/utils/cn';

import { usePreferences, useSaveNotificationPreferences, useSaveRecommendationPreferences } from '../hooks/useMember';
import { NOTIFICATION_PREFERENCE_KEYS } from '../types/member.types';
import type { MemberPreferences, NotificationPreferences } from '../types/member.types';

function Card({ title, hint, icon, children }: { title: string; hint: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-6 rounded-3xl border border-line bg-surface p-5 shadow-card sm:p-8">
      <header className="flex items-start gap-3">
        <span className="mt-1 text-gold-strong">{icon}</span>
        <div className="flex flex-col gap-1">
          <h2 className="text-2xl font-bold text-primary">{title}</h2>
          <p className="text-base text-ink-muted">{hint}</p>
        </div>
      </header>
      {children}
    </section>
  );
}

interface ChoiceChipsProps {
  legend: string;
  hint: string;
  options: ReadonlyArray<{ value: string; label: string; lang?: string }>;
  chosen: readonly string[];
  max: number;
  onChange: (next: string[]) => void;
}

/** A set of choices as buttons that stay pressed. Once the most that can be chosen is reached, the rest wait. */
function ChoiceChips({ legend, hint, options, chosen, max, onChange }: ChoiceChipsProps) {
  const full = chosen.length >= max;

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="text-lg font-bold text-ink">{legend}</legend>
      <p className="text-base text-ink-muted">{hint}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const pressed = chosen.includes(option.value);

          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={pressed}
              disabled={!pressed && full}
              onClick={() => onChange(pressed ? chosen.filter((value) => value !== option.value) : [...chosen, option.value])}
              className={cn(
                'min-h-11 rounded-full border px-4 text-base font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50',
                pressed ? 'border-primary bg-primary text-white dark:bg-primary-soft' : 'border-line bg-surface text-ink hover:border-primary/50',
              )}
            >
              <bdi lang={option.lang}>{option.label}</bdi>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function RecommendationForm({ preferences }: { preferences: MemberPreferences }) {
  const { t } = useTranslation(['member', 'common']);
  const format = useFormatters();
  const languages = useSelectableLanguages();
  const categories = useContentCategories();
  const country = usePreferredCountry();
  const save = useSaveRecommendationPreferences();
  const [chosenLanguages, setLanguages] = useState(preferences.recommendations.languages);
  const [chosenTopics, setTopics] = useState(preferences.recommendations.categoryIds);
  const [useHistory, setUseHistory] = useState(preferences.recommendations.useHistory);

  // Topics are the categories that belong to no single channel; a platform that has none offers them all.
  const all = categories.data ?? [];
  const general = all.filter((category) => category.stationId === null);
  const topics = (general.length > 0 ? general : all).map((category) => ({ value: category.id, label: category.name }));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    save.mutate({ languages: chosenLanguages, categoryIds: chosenTopics, useHistory });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-8">
      <ChoiceChips
        legend={t('preferences.languages')}
        hint={t('preferences.languagesHint', { formatted: format.number(preferences.maxLanguages) })}
        options={languages.map((language) => ({ value: language.backendCode, label: language.nativeName, lang: language.code }))}
        chosen={chosenLanguages}
        max={preferences.maxLanguages}
        onChange={setLanguages}
      />
      {topics.length > 0 ? (
        <ChoiceChips
          legend={t('preferences.topics')}
          hint={t('preferences.topicsHint', { formatted: format.number(preferences.maxInterests) })}
          options={topics}
          chosen={chosenTopics}
          max={preferences.maxInterests}
          onChange={setTopics}
        />
      ) : null}
      <CountrySelect
        label={t('preferences.country')}
        hint={t('preferences.countryHint')}
        emptyLabel={t('preferences.noCountry')}
        value={country.code ?? ''}
        onChange={(event) => country.choose(event.target.value || null)}
        containerClassName="max-w-md"
      />
      <CheckboxField
        label={t('preferences.useHistory')}
        description={t('preferences.useHistoryHint')}
        checked={useHistory}
        onChange={(event) => setUseHistory(event.target.checked)}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="primary" loading={save.isPending}>
          {t('preferences.saveRecommendations')}
        </Button>
        <LinkButton to="/account/recommendations" variant="ghost">
          {t('preferences.seeRecommendations')}
        </LinkButton>
      </div>
    </form>
  );
}

function NotificationForm({ preferences }: { preferences: MemberPreferences }) {
  const { t } = useTranslation(['member', 'common']);
  const save = useSaveNotificationPreferences();
  const [values, setValues] = useState<NotificationPreferences>(preferences.notifications);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    save.mutate(values);
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 text-lg font-bold text-ink">{t('preferences.kinds')}</legend>
        <div className="grid gap-3 md:grid-cols-2">
          {NOTIFICATION_PREFERENCE_KEYS.map((key) => (
            <CheckboxField
              key={key}
              label={t(`preferences.notify.${key}.label`)}
              description={t(`preferences.notify.${key}.hint`)}
              checked={values[key]}
              onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.checked }))}
            />
          ))}
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 text-lg font-bold text-ink">{t('preferences.delivery')}</legend>
        <CheckboxField
          label={t('preferences.email.label')}
          description={preferences.emailAvailable ? t('preferences.email.hint') : t('preferences.email.unavailable')}
          checked={values.email && preferences.emailAvailable}
          disabled={!preferences.emailAvailable}
          onChange={(event) => setValues((current) => ({ ...current, email: event.target.checked }))}
        />
        <p className="text-base text-ink-muted">{t('preferences.inAppNote')}</p>
      </fieldset>
      <div>
        <Button type="submit" variant="primary" loading={save.isPending}>
          {t('preferences.saveNotifications')}
        </Button>
      </div>
    </form>
  );
}

/** What the member wants recommended and which notifications they want, each saved on its own. */
export function PreferencesPage() {
  const { t } = useTranslation(['member', 'navigation']);
  const preferences = usePreferences();

  return (
    <>
      <Seo title={t('preferences.title')} noIndex />
      <PageHero
        title={t('preferences.title')}
        subtitle={t('preferences.subtitle')}
        breadcrumbs={[{ label: t('navigation:account.profile'), to: '/account' }, { label: t('preferences.title') }]}
      />
      <div className="container-page flex max-w-5xl flex-col gap-8 py-10 sm:py-14">
        <QueryState query={preferences}>
          {(data) => (
            <>
              <Card title={t('preferences.recommendations')} hint={t('preferences.recommendationsHint')} icon={<Sparkles aria-hidden="true" className="size-7" />}>
                <RecommendationForm preferences={data} />
              </Card>
              <Card title={t('preferences.notifications')} hint={t('preferences.notificationsHint')} icon={<BellRing aria-hidden="true" className="size-7" />}>
                <NotificationForm preferences={data} />
              </Card>
            </>
          )}
        </QueryState>
      </div>
    </>
  );
}

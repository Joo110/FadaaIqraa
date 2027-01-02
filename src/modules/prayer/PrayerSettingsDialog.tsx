import { LocateFixed, MapPin, Play, Search, Square } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useCurrentLanguage } from '@/i18n/useLanguages';
import { usePreferredCountryCode } from '@/modules/countries/hooks/usePreferredCountry';
import { Button, CheckboxField, Dialog, DialogBody, SelectField, Spinner, TextField } from '@/shared/ui';

import { methodForCountry } from './calculation';
import type { City } from './locations';
import { citiesOfCountry, loadCities, searchCities } from './locations';
import { useCountryName, usePlaceLabel } from './placeLabel';
import { HIJRI_ADJUSTMENTS, METHOD_IDS } from './prayer.types';
import type { MethodId, PrayerPreferences } from './prayer.types';
import type { LocateOutcome, PrayerTimesState } from './usePrayerTimes';

type CityList = { status: 'loading' } | { status: 'ready'; cities: City[] } | { status: 'failed' };
type SoundNotice = 'blocked' | 'failed' | null;

function isMethod(value: string): value is MethodId {
  return (METHOD_IDS as readonly string[]).includes(value);
}

function adjustmentLabel(days: number): string {
  // A real minus sign, and the sign always shown, so the choices read as a scale around zero.
  return days === 0 ? '0' : days > 0 ? `+${days}` : `\u2212${Math.abs(days)}`;
}

export interface PrayerSettingsDialogProps {
  state: PrayerTimesState;
  onClose: () => void;
}

function CityChoices({ label, cities, arabic, countryName, onChoose }: { label: string; cities: City[]; arabic: boolean; countryName: (code: string) => string; onChoose: (city: City) => void }) {
  return (
    <ul aria-label={label} className="flex max-h-64 flex-col overflow-y-auto rounded-2xl border border-line">
      {cities.map((city) => (
        <li key={`${city.name}|${city.country}|${city.latitude}`} className="border-b border-line last:border-b-0">
          <button type="button" onClick={() => onChoose(city)} className="flex w-full items-center gap-3 px-4 py-2.5 text-start hover:bg-mist">
            <Search aria-hidden="true" className="size-4 shrink-0 text-ink-muted" />
            <span className="min-w-0 flex-1">
              <bdi className="font-semibold text-ink">{(arabic ? city.nameAr : null) ?? city.name}</bdi>
              {arabic && city.nameAr ? (
                <bdi dir="ltr" className="ms-2 text-sm text-ink-muted">
                  {city.name}
                </bdi>
              ) : null}
            </span>
            <span className="shrink-0 text-sm text-ink-muted">{countryName(city.country)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Where the times are for, how they are calculated, and whether a sound is played at prayer time. */
export function PrayerSettingsDialog({ state, onClose }: PrayerSettingsDialogProps) {
  const { t } = useTranslation('common');
  const { code } = useCurrentLanguage();
  const countryName = useCountryName();
  const placeLabel = usePlaceLabel();
  const { location, preferences } = state;
  const [list, setList] = useState<CityList>({ status: 'loading' });
  const [query, setQuery] = useState('');
  const [locateOutcome, setLocateOutcome] = useState<LocateOutcome | null>(null);
  const [soundNotice, setSoundNotice] = useState<SoundNotice>(null);

  useEffect(() => {
    let cancelled = false;

    loadCities()
      .then((cities) => {
        if (!cancelled) {
          setList({ status: 'ready', cities });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setList({ status: 'failed' });
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const results = useMemo(() => (list.status === 'ready' ? searchCities(list.cities, query, { countryName, limit: 20 }) : []), [list, query, countryName]);
  // The country the visitor chose on the site is a shortcut to its cities. The place itself is never changed for them.
  const preferredCountry = usePreferredCountryCode();
  const ownCities = useMemo(() => (list.status === 'ready' && preferredCountry ? citiesOfCountry(list.cities, preferredCountry) : []), [list, preferredCountry]);
  const automatic = methodForCountry(location?.country ?? '');

  const locate = () => {
    setLocateOutcome(null);
    void state.locate().then(setLocateOutcome);
  };

  const choose = (city: City) => {
    state.chooseCity(city);
    setQuery('');
    setLocateOutcome(null);
  };

  const testSound = () => {
    if (state.adhanPlaying) {
      state.stopAdhan();

      return;
    }

    setSoundNotice(null);
    void state.playAdhan().then((outcome) => setSoundNotice(outcome === 'playing' ? null : outcome));
  };

  const update = (patch: Partial<PrayerPreferences>) => state.updatePreferences(patch);

  return (
    <Dialog open onClose={onClose} title={t('prayer.dialog.title')} size="md">
      <DialogBody className="flex flex-col gap-8">
        <section aria-labelledby="prayer-place-title" className="flex flex-col gap-4">
          <h3 id="prayer-place-title" className="text-xl font-bold text-primary">
            {t('prayer.dialog.locationTitle')}
          </h3>
          <div className="flex flex-col gap-1 rounded-2xl bg-mist/70 p-4">
            <p className="flex items-center gap-2 text-lg font-bold text-ink">
              <MapPin aria-hidden="true" className="size-5 shrink-0 text-primary" />
              <span data-testid="prayer-current-place">{location ? placeLabel(location) : t('prayer.chooseCity')}</span>
            </p>
            {location ? <p className="text-sm text-ink-muted">{t(`prayer.dialog.source.${location.source}`)}</p> : null}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="outline" loading={state.locating} onClick={locate} icon={<LocateFixed aria-hidden="true" className="size-5" />}>
              {t('prayer.dialog.useDevice')}
            </Button>
            <p role="status" className="min-w-0 flex-1 text-sm font-semibold text-ink">
              {state.locating ? t('prayer.dialog.locating') : locateOutcome ? t(`prayer.dialog.locate.${locateOutcome}`) : null}
            </p>
          </div>
          <p className="text-sm text-ink-muted">{t('prayer.dialog.privacy')}</p>
          <div className="flex flex-col gap-2">
            <TextField
              type="search"
              label={t('prayer.dialog.search')}
              hint={t('prayer.dialog.searchHint')}
              value={query}
              autoComplete="off"
              onChange={(event) => setQuery(event.target.value)}
            />
            {list.status === 'loading' && query.trim().length >= 2 ? (
              <div className="flex justify-center py-3">
                <Spinner />
              </div>
            ) : null}
            {list.status === 'failed' ? (
              <p role="alert" className="text-sm font-semibold text-danger">
                {t('prayer.dialog.listFailed')}
              </p>
            ) : null}
            {list.status === 'ready' && query.trim().length >= 2 ? (
              results.length > 0 ? (
                <CityChoices label={t('prayer.dialog.results')} cities={results} arabic={code === 'ar'} countryName={countryName} onChoose={choose} />
              ) : (
                <p role="status" className="text-sm text-ink-muted">
                  {t('prayer.dialog.noResults')}
                </p>
              )
            ) : null}
            {list.status === 'ready' && query.trim().length < 2 && preferredCountry && ownCities.length > 0 ? (
              <div className="flex flex-col gap-2">
                <p className="text-sm font-semibold text-ink">{t('prayer.dialog.countryCities', { country: countryName(preferredCountry) })}</p>
                <CityChoices
                  label={t('prayer.dialog.countryCities', { country: countryName(preferredCountry) })}
                  cities={ownCities}
                  arabic={code === 'ar'}
                  countryName={countryName}
                  onChoose={choose}
                />
              </div>
            ) : null}
          </div>
        </section>

        <section aria-labelledby="prayer-method-title" className="flex flex-col gap-4">
          <h3 id="prayer-method-title" className="text-xl font-bold text-primary">
            {t('prayer.dialog.calculationTitle')}
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              label={t('prayer.dialog.method')}
              value={preferences.method}
              onChange={(event) => update({ method: isMethod(event.target.value) ? event.target.value : 'auto' })}
              options={[
                { value: 'auto', label: t('prayer.dialog.methodAuto', { method: t(`prayer.methods.${automatic}`) }) },
                ...METHOD_IDS.map((method) => ({ value: method, label: t(`prayer.methods.${method}`) })),
              ]}
              containerClassName="sm:col-span-2"
            />
            <SelectField
              label={t('prayer.dialog.asr')}
              value={preferences.asr}
              onChange={(event) => update({ asr: event.target.value === 'hanafi' ? 'hanafi' : 'standard' })}
              options={[
                { value: 'standard', label: t('prayer.dialog.asrStandard') },
                { value: 'hanafi', label: t('prayer.dialog.asrHanafi') },
              ]}
            />
            <SelectField
              label={t('prayer.dialog.hijri')}
              value={String(preferences.hijriAdjustment)}
              onChange={(event) => update({ hijriAdjustment: Number(event.target.value) })}
              options={HIJRI_ADJUSTMENTS.map((days) => ({ value: String(days), label: adjustmentLabel(days) }))}
            />
          </div>
          <p className="text-sm text-ink-muted">{t('prayer.dialog.note')}</p>
        </section>

        <section aria-labelledby="prayer-sound-title" className="flex flex-col gap-4">
          <h3 id="prayer-sound-title" className="text-xl font-bold text-primary">
            {t('prayer.dialog.soundTitle')}
          </h3>
          <CheckboxField label={t('prayer.dialog.adhan')} description={t('prayer.dialog.adhanHint')} checked={preferences.adhan} onChange={(event) => update({ adhan: event.target.checked, muted: false })} />
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="outline"
              onClick={testSound}
              icon={state.adhanPlaying ? <Square aria-hidden="true" className="size-4 fill-current" /> : <Play aria-hidden="true" className="size-4 rtl:-scale-x-100" />}
            >
              {t(state.adhanPlaying ? 'prayer.dialog.stopTest' : 'prayer.dialog.test')}
            </Button>
            <p role="status" className="min-w-0 flex-1 text-sm font-semibold text-danger">
              {soundNotice ? t(`prayer.dialog.sound.${soundNotice}`) : null}
            </p>
          </div>
          {state.hasRecording ? null : <p className="text-sm text-ink-muted">{t('prayer.dialog.toneNote')}</p>}
        </section>
      </DialogBody>
    </Dialog>
  );
}

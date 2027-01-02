import { RefreshCw } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';

import { useSelectableLanguages } from '@/i18n/useLanguages';
import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { useRebuildSearchIndex } from '@/modules/notifications/hooks/useNotifications';
import { toApiError } from '@/shared/api';
import { AdminCard, AdminPage } from '@/shared/components/admin/AdminPage';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Button, ErrorState, PageLoader, SelectField } from '@/shared/ui';
import { useToast } from '@/shared/ui/Toast';
import { emptyToNull } from '@/shared/utils/format';

import { SettingField, useSettingLabel, validateSetting } from '../components/SettingField';
import type { SettingProblem } from '../components/SettingField';
import { useAdminSettings, useUpdateSettings } from '../hooks/useAdminPlatform';
import type { Setting } from '../types/platform.types';

const KNOWN_GROUPS = ['platform', 'branding', 'contact', 'social', 'homepage', 'live', 'player', 'prayer', 'assistant', 'editorial', 'season'] as const;

type KnownGroup = (typeof KNOWN_GROUPS)[number];

function isKnownGroup(group: string): group is KnownGroup {
  return (KNOWN_GROUPS as readonly string[]).includes(group);
}

/** The settings that exist per language, one entry per base key (`platform.name`). */
interface LocalizedBase {
  baseKey: string;
  group: string;
  /** Any setting of the base, used to label it. */
  sample: Setting;
  languages: Set<string>;
}

/**
 * Lets an administrator add one of the per-language texts in a language that does not have it yet. The new field
 * appears with the other settings of its group and is stored with the next save.
 */
function AddLocalizedSetting({ bases, onAdd }: { bases: LocalizedBase[]; onAdd: (base: LocalizedBase, languageCode: string) => void }) {
  const { t } = useTranslation(['admin', 'common']);
  const labelOf = useSettingLabel();
  const languages = useSelectableLanguages();
  const [baseKey, setBaseKey] = useState(bases[0]?.baseKey ?? '');
  const [languageCode, setLanguageCode] = useState('');
  const base = bases.find((item) => item.baseKey === baseKey) ?? bases[0];

  if (!base) {
    return null;
  }

  const available = languages.filter((language) => !base.languages.has(language.backendCode));

  return (
    <AdminCard title={t('settings.localized.title')}>
      <p className="mb-4 text-base text-ink-muted">{t('settings.localized.description')}</p>
      <div className="grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto]">
        <SelectField
          label={t('settings.localized.text')}
          value={base.baseKey}
          onChange={(event) => {
            setBaseKey(event.target.value);
            setLanguageCode('');
          }}
          options={bases.map((item) => ({ value: item.baseKey, label: labelOf({ ...item.sample, key: item.baseKey, languageCode: null }) }))}
        />
        <SelectField
          label={t('common:fields.language')}
          value={languageCode}
          onChange={(event) => setLanguageCode(event.target.value)}
          placeholder={t('common:fields.choose')}
          hint={available.length === 0 ? t('settings.localized.allAdded') : undefined}
          disabled={available.length === 0}
          options={available.map((language) => ({ value: language.backendCode, label: `${language.nativeName} · ${language.name}` }))}
        />
        <Button
          variant="outline"
          disabled={!languageCode}
          onClick={() => {
            onAdd(base, languageCode);
            setLanguageCode('');
          }}
        >
          {t('settings.localized.add')}
        </Button>
      </div>
    </AdminCard>
  );
}

/** Work that is only needed after something was changed outside the application. */
function MaintenanceCard() {
  const { t } = useTranslation('admin');
  const format = useFormatters();
  const toast = useToast();
  const rebuild = useRebuildSearchIndex();

  return (
    <AdminCard title={t('settings.maintenance.title')}>
      <p className="text-base text-ink-muted">{t('settings.maintenance.searchHint')}</p>
      <div>
        <Button
          variant="outline"
          icon={<RefreshCw aria-hidden="true" className="size-5" />}
          loading={rebuild.isPending}
          onClick={() => rebuild.mutate(undefined, { onSuccess: (entries) => toast.success(t('settings.maintenance.rebuilt', { formatted: format.number(entries) })) })}
        >
          {t('settings.maintenance.rebuild')}
        </Button>
      </div>
    </AdminCard>
  );
}

function SettingsForm({ settings: stored }: { settings: Setting[] }) {
  const { t } = useTranslation(['admin', 'common']);
  const permissions = usePermissions();
  const canManage = permissions.has(PERMISSIONS.settingsManage);
  const update = useUpdateSettings();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [added, setAdded] = useState<Setting[]>([]);
  const [serverProblems, setServerProblems] = useState<Record<string, SettingProblem>>({});
  const [params] = useSearchParams();
  const wantedGroup = params.get('group')?.toLowerCase() ?? null;

  const scrollToGroup = useCallback((marker: HTMLSpanElement | null) => {
    marker?.parentElement?.scrollIntoView?.({ block: 'start' });
  }, []);

  // Texts added in a new language exist only here until they are saved; the API creates the setting on demand.
  const settings = useMemo(() => {
    const keys = new Set(stored.map((setting) => setting.key));
    return [...stored, ...added.filter((setting) => !keys.has(setting.key))];
  }, [stored, added]);

  const localizedBases = useMemo(() => {
    const map = new Map<string, LocalizedBase>();

    for (const setting of settings) {
      if (setting.baseKey) {
        const base = map.get(setting.baseKey) ?? { baseKey: setting.baseKey, group: setting.group, sample: setting, languages: new Set<string>() };

        if (setting.languageCode) {
          base.languages.add(setting.languageCode.toLowerCase());
        }

        map.set(setting.baseKey, base);
      }
    }

    return [...map.values()];
  }, [settings]);

  const groups = useMemo(() => {
    const map = new Map<string, Setting[]>();
    // The languages of one text stay together: every setting is filed under the position of its base key.
    const position = new Map<string, number>();

    settings.forEach((setting, index) => {
      const anchor = setting.baseKey ?? setting.key;

      if (!position.has(anchor)) {
        position.set(anchor, index);
      }
    });

    const ordered = settings
      .map((setting, index) => ({ setting, index, anchor: position.get(setting.baseKey ?? setting.key) ?? index }))
      .sort((left, right) => left.anchor - right.anchor || left.index - right.index);

    for (const { setting } of ordered) {
      const key = setting.group.toLowerCase();
      map.set(key, [...(map.get(key) ?? []), setting]);
    }

    return [...map.entries()];
  }, [settings]);

  const addLocalized = (base: LocalizedBase, languageCode: string) => {
    const key = `${base.baseKey}.${languageCode}`;

    setAdded((current) =>
      current.some((setting) => setting.key === key)
        ? current
        : [...current, { ...base.sample, key, value: null, baseKey: base.baseKey, languageCode, valueType: 'Text' }],
    );
  };

  const valueOf = (setting: Setting) => drafts[setting.key] ?? setting.value ?? '';
  const changed = settings.filter((setting) => setting.key in drafts && (emptyToNull(drafts[setting.key]) ?? null) !== (setting.value ?? null));
  const problems = new Map<string, SettingProblem>();

  for (const setting of settings) {
    const problem = validateSetting(setting, valueOf(setting)) ?? serverProblems[setting.key] ?? null;

    if (problem) {
      problems.set(setting.key, problem);
    }
  }

  const hasClientProblems = changed.some((setting) => validateSetting(setting, valueOf(setting)) !== null);

  const handleChange = (key: string, value: string) => {
    setDrafts((current) => ({ ...current, [key]: value }));
    setServerProblems((current) => {
      if (!(key in current)) {
        return current;
      }

      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const handleSave = () => {
    update.mutate(
      changed.map((setting) => ({ key: setting.key, value: emptyToNull(drafts[setting.key]) })),
      {
        onSuccess: () => {
          setDrafts({});
          setAdded([]);
          setServerProblems({});
        },
        onError: (error) => {
          const next: Record<string, SettingProblem> = {};

          for (const field of Object.keys(toApiError(error).fieldErrors)) {
            if (field.startsWith('settings.')) {
              next[field.slice('settings.'.length)] = 'server';
            }
          }

          setServerProblems(next);
        },
      },
    );
  };

  return (
    <div className="flex flex-col gap-6">
      {groups.map(([group, items]) => (
        <AdminCard key={group} title={isKnownGroup(group) ? t(`settings.groups.${group}`) : group} className={group === wantedGroup ? 'scroll-mt-24 ring-2 ring-gold/60' : undefined}>
          {/* A link from another page of the dashboard names the group it is about; the page opens on it. */}
          {group === wantedGroup ? <span ref={scrollToGroup} /> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            {items.map((setting) => (
              <SettingField
                key={setting.key}
                setting={setting}
                value={valueOf(setting)}
                problem={problems.get(setting.key) ?? null}
                disabled={!canManage}
                onChange={(value) => handleChange(setting.key, value)}
              />
            ))}
          </div>
        </AdminCard>
      ))}
      {canManage ? <AddLocalizedSetting bases={localizedBases} onAdd={addLocalized} /> : null}
      {canManage ? <MaintenanceCard /> : null}
      {canManage ? (
        <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface/95 p-4 shadow-raised backdrop-blur">
          <p className="text-base font-medium text-ink-muted">{t('settings.changedCount', { count: changed.length })}</p>
          <div className="flex gap-3">
            <Button
              variant="outline"
              disabled={(changed.length === 0 && added.length === 0) || update.isPending}
              onClick={() => {
                setDrafts({});
                setAdded([]);
              }}
            >
              {t('settings.discard')}
            </Button>
            <Button variant="primary" loading={update.isPending} disabled={changed.length === 0 || hasClientProblems} onClick={handleSave}>
              {t('common:actions.save')}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function AdminSettingsPage() {
  const { t } = useTranslation('admin');
  const settings = useAdminSettings();

  return (
    <AdminPage title={t('nav.settings')} description={t('settings.subtitle')}>
      {settings.isPending ? <PageLoader /> : settings.isError ? <ErrorState error={settings.error} onRetry={() => void settings.refetch()} /> : <SettingsForm settings={settings.data} />}
    </AdminPage>
  );
}

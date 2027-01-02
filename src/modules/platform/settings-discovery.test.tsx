import { renderHook, screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import arAdmin from '@/i18n/locales/ar/admin.json';
import arCommon from '@/i18n/locales/ar/common.json';
import { usePermissionLabels, useRoleLabel } from '@/modules/users/hooks/useAccessLabels';
import { createApiMock, finishApiMock, ok, renderApp, signInAs, users } from '@/test/harness';
import { mockMedia } from '@/test/mediaApi';

import { validateSetting } from './components/SettingField';
import type { Setting, SettingValueRequest } from './types/platform.types';

const S = arAdmin.settings;

function setting(key: string, value: string | null, group: string, valueType: Setting['valueType']): Setting {
  return { key, value, group, valueType, isPublic: false, description: key, baseKey: null, languageCode: null };
}

function card(title: string): HTMLElement {
  return screen.getByRole('heading', { level: 2, name: title }).closest('section') as HTMLElement;
}

describe('settings of the editorial workflow and of the seasons', () => {
  let mock: MockAdapter;
  let stored: Setting[];

  beforeEach(() => {
    mock = createApiMock();
    signInAs(mock, users.superAdmin);
    mockMedia(mock, []);
    stored = [
      setting('platform.website', 'https://fadaa.example', 'platform', 'Url'),
      setting('editorial.requireApproval', 'false', 'editorial', 'Boolean'),
      setting('season.ramadan.enabled', 'false', 'season', 'Boolean'),
      setting('season.ramadan.startsAt', null, 'season', 'Date'),
      setting('season.ramadan.endsAt', null, 'season', 'Date'),
    ];
    mock.onGet('/admin/settings').reply(() => [200, ok(stored)]);
    mock.onPut('/admin/settings').reply((config) => {
      const { settings } = JSON.parse(String(config.data)) as { settings: SettingValueRequest[] };

      stored = stored.map((entry) => ({ ...entry, value: settings.find((changed) => changed.key === entry.key)?.value ?? entry.value }));

      return [200, ok(stored)];
    });
  });

  afterEach(() => {
    mock.restore();
  });

  it('are named in the language of the interface and saved with the other settings', async () => {
    finishApiMock(mock);
    const { user } = renderApp('/admin/settings');

    await screen.findByRole('heading', { level: 2, name: S.groups.editorial });

    const editorial = within(card(S.groups.editorial));
    const season = within(card(S.groups.season));
    const starts = season.getByLabelText(S.labels.season_ramadan_startsAt);

    expect(editorial.getByRole('checkbox', { name: S.labels.editorial_requireApproval })).not.toBeChecked();
    expect(starts).toHaveAttribute('type', 'date');

    await user.click(editorial.getByRole('checkbox', { name: S.labels.editorial_requireApproval }));
    await user.click(season.getByRole('checkbox', { name: S.labels.season_ramadan_enabled }));
    await user.type(starts, '2027-02-08');
    await user.click(screen.getByRole('button', { name: arCommon.actions.save }));

    await waitFor(() => expect(mock.history.put.some((request) => request.url === '/admin/settings')).toBe(true));
    expect((JSON.parse(String(mock.history.put.find((request) => request.url === '/admin/settings')?.data)) as { settings: SettingValueRequest[] }).settings).toEqual([
      { key: 'editorial.requireApproval', value: 'true' },
      { key: 'season.ramadan.enabled', value: 'true' },
      { key: 'season.ramadan.startsAt', value: '2027-02-08' },
    ]);
  });

  it('open on the group a link of the dashboard names', async () => {
    finishApiMock(mock);
    renderApp('/admin/settings?group=season');

    await screen.findByRole('heading', { level: 2, name: S.groups.season });

    expect(card(S.groups.season).className).toContain('ring-2');
    expect(card(S.groups.editorial).className).not.toContain('ring-2');
  });

  it('take a day as year, month and day and nothing else', () => {
    const day = setting('season.ramadan.startsAt', null, 'season', 'Date');

    expect(validateSetting(day, '2027-02-08')).toBeNull();
    expect(validateSetting(day, '')).toBeNull();
    expect(validateSetting(day, '08/02/2027')).toBe('date');
    expect(validateSetting(day, 'next week')).toBe('date');
    expect(validateSetting(day, '2027-13-40')).toBe('date');
  });

  it('can rebuild the search index after data was changed outside the application', async () => {
    mock.onPost('/admin/search/rebuild').reply(200, ok(1234));
    finishApiMock(mock);
    const { user } = renderApp('/admin/settings');

    await screen.findByRole('heading', { level: 2, name: S.maintenance.title });
    await user.click(within(card(S.maintenance.title)).getByRole('button', { name: S.maintenance.rebuild }));

    expect(await screen.findByText(S.maintenance.rebuilt.replace('{{formatted}}', '1,234'))).toBeInTheDocument();
    expect(mock.history.post.some((request) => request.url === '/admin/search/rebuild')).toBe(true);
  });
});

describe('names of roles and permissions', () => {
  it('exist in the interface for every role and permission the platform defines', () => {
    const role = renderHook(() => useRoleLabel()).result.current;
    const { permissionLabel, groupLabel } = renderHook(() => usePermissionLabels()).result.current;

    expect(role('Reviewer')).toBe(arAdmin.roles.names.Reviewer);
    expect(role('Representative')).toBe(arAdmin.roles.names.Representative);
    expect(role('Custom role')).toBe('Custom role');
    expect(permissionLabel({ code: 'content.review', name: 'Approve content' })).toBe(arAdmin.roles.permissionNames.content_review);
    expect(permissionLabel({ code: 'notifications.send', name: 'Send' })).toBe(arAdmin.roles.permissionNames.notifications_send);
    expect(permissionLabel({ code: 'live.moderate', name: 'Moderate' })).toBe(arAdmin.roles.permissionNames.live_moderate);
    expect(permissionLabel({ code: 'people.verify', name: 'Verify' })).toBe(arAdmin.roles.permissionNames.people_verify);
    expect(permissionLabel({ code: 'future.permission', name: 'Something new' })).toBe('Something new');
    expect(groupLabel('Notifications')).toBe(arAdmin.roles.groups.Notifications);
    expect(groupLabel('Countries')).toBe(arAdmin.roles.groups.Countries);
  });
});

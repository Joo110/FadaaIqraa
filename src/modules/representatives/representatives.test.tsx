import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import arCommon from '@/i18n/locales/ar/common.json';
import arDirectory from '@/i18n/locales/ar/directory.json';
import arNavigation from '@/i18n/locales/ar/navigation.json';
import { PERMISSIONS } from '@/modules/authentication';
import type { CurrentUser } from '@/modules/authentication';
import { countriesFor, myApplication, myRepresentative, representative, representativeDetails, representativeState, submission } from '@/test/directoryApi';
import { createApiMock, fail, finishApiMock, ok, paged, renderApp, serverLanguages, signInAs, stations, users } from '@/test/harness';

const T = arDirectory.representatives;

/** A member the administration appointed: the one permission of the role, and nothing of the dashboard. */
const representativeUser: CurrentUser = { ...users.member, roles: ['Member', 'Representative'], permissions: [PERMISSIONS.representativesSubmit] };

function body<T>(mock: MockAdapter, method: 'post' | 'put', url: string): T {
  return JSON.parse(mock.history[method].filter((request) => request.url === url).at(-1)?.data as string) as T;
}

describe('representatives of the platform', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    mock.onGet('/countries').reply((config) => [200, ok(countriesFor(config, { ID: { representativeCount: 1 } }))]);
  });

  afterEach(() => {
    mock.restore();
  });

  it('lists the representatives with their country and invites others to apply', async () => {
    mock.onGet('/representatives').reply(200, ok(paged([representative('fatima', 'فاطمة الجاوية', { roleTitle: 'ممثلة فضاء إقرأ في إندونيسيا', city: 'جاكرتا', isVerified: true })], 1, 1, 24)));
    finishApiMock(mock);
    renderApp('/representatives');

    expect(await screen.findByRole('heading', { level: 1, name: T.title })).toBeInTheDocument();

    const card = (await screen.findByRole('link', { name: 'فاطمة الجاوية' })).closest('article') as HTMLElement;

    expect(screen.getByRole('link', { name: 'فاطمة الجاوية' })).toHaveAttribute('href', '/representatives/fatima');
    expect(within(card).getByText(arCommon.badges.representative)).toBeInTheDocument();
    expect(within(card).getByText(arCommon.badges.verified)).toBeInTheDocument();
    expect(within(card).getByText('ممثلة فضاء إقرأ في إندونيسيا')).toBeInTheDocument();
    expect(within(card).getByText('إندونيسيا')).toBeInTheDocument();
    expect(within(card).getByText('جاكرتا')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: T.applyCta })[0]).toHaveAttribute('href', '/representatives/apply');
  });

  it('shows a public profile with the countries covered, and a contact only when the API sends one', async () => {
    mock.onGet('/representatives/fatima').reply(200, ok(representativeDetails('fatima', 'فاطمة الجاوية', { bio: 'معلّمة قرآن', countryCodes: ['ID', 'EG'], responsibilities: 'تنسيق المحتوى المحلي', publicContact: null })));
    finishApiMock(mock);
    renderApp('/representatives/fatima');

    expect(await screen.findByRole('heading', { level: 1, name: 'فاطمة الجاوية' })).toBeInTheDocument();
    expect(screen.getByText('معلّمة قرآن')).toBeInTheDocument();
    expect(screen.getByText('تنسيق المحتوى المحلي')).toBeInTheDocument();

    const covered = screen.getByText(T.profile.countries, { selector: 'dt' }).parentElement as HTMLElement;

    await waitFor(() =>
      expect(
        within(covered)
          .getAllByRole('link')
          .map((link) => [link.textContent, link.getAttribute('href')]),
      ).toEqual([
        ['إندونيسيا', '/countries/indonesia'],
        ['مصر', '/countries/egypt'],
      ]),
    );
    // Nothing of the application is part of the public profile, and a contact that was not released is not shown.
    expect(screen.queryByText(T.profile.contact)).not.toBeInTheDocument();
    expect(screen.queryByText('member@example.test')).not.toBeInTheDocument();
    // No content was published, so the list of content is not asked for.
    expect(mock.history.get.map((request) => request.url)).not.toContain('/content');
  });

  it('asks a visitor to sign in before applying', async () => {
    finishApiMock(mock);
    const { router } = renderApp('/representatives/apply?country=ID');

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(router.state.location.search).toBe(`?returnUrl=${encodeURIComponent('/representatives/apply?country=ID')}`);
  });

  it('takes an application with the country the member came from and says what is private', async () => {
    signInAs(mock, users.member);
    mock.onGet('/me/representative').replyOnce(200, ok(representativeState()));
    mock.onPost('/me/representative/application').reply(200, ok(representativeState({ application: myApplication(), canApply: false })));
    mock.onGet('/me/representative').reply(200, ok(representativeState({ application: myApplication(), canApply: false })));
    finishApiMock(mock);
    const { user } = renderApp('/representatives/apply?country=ID');

    expect(await screen.findByRole('heading', { level: 1, name: T.apply.title })).toBeInTheDocument();
    expect(await screen.findByText(T.apply.privacy)).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: arCommon.fields.fullName })).toHaveValue(users.member.fullName);
    expect(screen.getByRole('textbox', { name: T.apply.email })).toHaveValue(users.member.email);
    await waitFor(() => expect(screen.getByRole('combobox', { name: arCommon.fields.country })).toHaveValue('ID'));

    // The reason for applying is the one answer the form cannot do without.
    await user.click(screen.getByRole('button', { name: T.apply.send }));
    expect(await screen.findByText(arCommon.validation.required)).toBeInTheDocument();
    expect(mock.history.post.filter((request) => request.url === '/me/representative/application')).toHaveLength(0);

    await user.type(screen.getByRole('textbox', { name: T.apply.motivation }), 'أريد أن أخدم بلدي');
    await user.type(screen.getByRole('textbox', { name: arCommon.fields.city }), 'جاكرتا');
    await user.click(screen.getByRole('checkbox', { name: 'Bahasa Indonesia' }));
    await user.click(screen.getByRole('button', { name: T.apply.send }));

    expect(await screen.findByText(T.apply.sent)).toBeInTheDocument();
    expect(body(mock, 'post', '/me/representative/application')).toEqual({
      fullName: users.member.fullName,
      countryCode: 'ID',
      city: 'جاكرتا',
      email: users.member.email,
      phoneNumber: null,
      languages: ['ar', 'id'],
      background: null,
      experience: null,
      motivation: 'أريد أن أخدم بلدي',
      contribution: null,
      documentsUrl: null,
    });

    // The form gives way to the state of the application.
    expect(await screen.findByText(T.apply.status.Pending)).toBeInTheDocument();
    expect(screen.getByText(T.apply.statusBody.Pending)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: T.apply.send })).not.toBeInTheDocument();
  });

  it('lets an applicant withdraw a waiting application after confirming', async () => {
    signInAs(mock, users.member);
    mock.onGet('/me/representative').replyOnce(200, ok(representativeState({ application: myApplication({ status: 'UnderReview' }), canApply: false })));
    mock.onDelete('/me/representative/application').reply(200, ok(representativeState()));
    mock.onGet('/me/representative').reply(200, ok(representativeState()));
    finishApiMock(mock);
    const { user } = renderApp('/representatives/apply');

    expect(await screen.findByText(T.apply.status.UnderReview)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: T.apply.withdraw }));

    const confirm = await screen.findByRole('dialog', { name: arCommon.confirm.actionTitle });

    expect(within(confirm).getByText(T.apply.withdrawConfirm)).toBeInTheDocument();
    await user.click(within(confirm).getByRole('button', { name: T.apply.withdraw }));

    expect(await screen.findByText(T.apply.withdrawn)).toBeInTheDocument();
    expect(mock.history.delete).toHaveLength(1);
    // With nothing waiting any more, the form is back.
    expect(await screen.findByRole('button', { name: T.apply.send })).toBeInTheDocument();
  });

  it('offers a new application after one that was not accepted, starting from what was written', async () => {
    signInAs(mock, users.member);
    mock.onGet('/me/representative').reply(200, ok(representativeState({ application: myApplication({ status: 'Rejected', reviewedAt: '2026-12-22T10:00:00Z' }), canApply: true })));
    finishApiMock(mock);
    renderApp('/representatives/apply');

    expect(await screen.findByText(T.apply.status.Rejected)).toBeInTheDocument();
    expect(screen.getByText(T.apply.statusBody.Rejected)).toBeInTheDocument();
    expect(await screen.findByRole('textbox', { name: T.apply.motivation })).toHaveValue('أريد أن أخدم بلدي');
    expect(screen.getByRole('textbox', { name: arCommon.fields.city })).toHaveValue('جاكرتا');
  });

  it('sends an approved member to the workspace instead of the form', async () => {
    signInAs(mock, representativeUser);
    mock.onGet('/me/representative').reply(200, ok(representativeState({ application: myApplication({ status: 'Approved' }), representative: myRepresentative(), canApply: false })));
    finishApiMock(mock);
    renderApp('/representatives/apply');

    expect(await screen.findByText(T.apply.status.Approved)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: T.apply.openWorkspace })).toHaveAttribute('href', '/account/representative');
    expect(screen.queryByRole('button', { name: T.apply.send })).not.toBeInTheDocument();
  });

  it('tells a member who is not a representative that the workspace is not theirs', async () => {
    signInAs(mock, users.member);
    mock.onGet('/me/representative').reply(200, ok(representativeState()));
    finishApiMock(mock);
    renderApp('/account/representative');

    expect(await screen.findByText(T.workspace.notRepresentative)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: T.applyCta })).toHaveAttribute('href', '/representatives/apply');
    expect(mock.history.get.map((request) => request.url)).not.toContain('/me/representative/submissions');
  });

  it('lets a representative write a draft for an assigned country and send it for review', async () => {
    signInAs(mock, representativeUser);
    mock.onGet('/me/representative').reply(200, ok(representativeState({ representative: myRepresentative(), canApply: false })));
    mock.onGet('/me/representative/submissions').replyOnce(200, ok(paged([], 0, 1, 12)));
    mock.onGet('/stations').reply(200, ok(paged(stations)));
    mock.onGet('/languages').reply(200, ok(serverLanguages));
    mock.onGet('/categories/content').reply(200, ok([]));
    mock.onPost('/me/representative/submissions').reply(201, ok(submission('draft-1', 'أخبار المسلمين في جاكرتا')));
    mock.onGet('/me/representative/submissions').reply(200, ok(paged([submission('draft-1', 'أخبار المسلمين في جاكرتا')], 1, 1, 12)));
    mock.onPost('/me/representative/submissions/draft-1/submit').reply(200, ok(submission('draft-1', 'أخبار المسلمين في جاكرتا', { status: 'InReview' })));
    finishApiMock(mock);
    const { user } = renderApp('/account/representative');

    expect(await screen.findByRole('heading', { level: 1, name: T.workspace.title })).toBeInTheDocument();
    expect(await screen.findByText(T.workspace.empty)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: T.workspace.new }));
    const dialog = await screen.findByRole('dialog', { name: T.workspace.new });

    // Only the countries the administration assigned can be chosen.
    const country = within(dialog).getByRole('combobox', { name: arCommon.fields.country });
    await waitFor(() => expect(within(country).getAllByRole('option').map((option) => option.textContent)).toEqual(['إندونيسيا', 'مصر']));
    expect(country).toHaveValue('ID');

    await user.type(within(dialog).getByRole('textbox', { name: arCommon.fields.title }), 'أخبار المسلمين في جاكرتا');
    await user.selectOptions(within(dialog).getByRole('combobox', { name: T.workspace.form.channel }), stations[0]?.id ?? '');
    await user.type(within(dialog).getByRole('textbox', { name: arCommon.fields.body }), 'نص المادة');
    await user.click(within(dialog).getByRole('button', { name: arCommon.actions.save }));

    expect(await screen.findByText(arCommon.feedback.saved)).toBeInTheDocument();
    expect(body(mock, 'post', '/me/representative/submissions')).toEqual({
      title: 'أخبار المسلمين في جاكرتا',
      type: 'Article',
      summary: null,
      body: 'نص المادة',
      countryCode: 'ID',
      stationId: stations[0]?.id,
      languageId: serverLanguages.find((language) => language.code === 'ar')?.id,
      categoryId: null,
      thumbnailUrl: null,
      mediaUrl: null,
      durationSeconds: null,
      startsAt: null,
      endsAt: null,
      location: null,
    });

    const draft = (await screen.findByRole('heading', { level: 3, name: 'أخبار المسلمين في جاكرتا' })).closest('article') as HTMLElement;

    expect(within(draft).getByText(T.workspace.status.Draft)).toBeInTheDocument();
    await user.click(within(draft).getByRole('button', { name: T.workspace.submit }));

    expect(await screen.findByText(T.workspace.statusChanged)).toBeInTheDocument();
    expect(mock.history.post.map((request) => request.url)).toContain('/me/representative/submissions/draft-1/submit');
  });

  it('locks what is under review, lets it be taken back, and links what was published', async () => {
    signInAs(mock, representativeUser);
    mock.onGet('/me/representative').reply(200, ok(representativeState({ representative: myRepresentative(), canApply: false })));
    mock
      .onGet('/me/representative/submissions')
      .reply(200, ok(paged([submission('waiting', 'مادة قيد المراجعة', { status: 'InReview' }), submission('live', 'مادة منشورة', { status: 'Published' })], 2, 1, 12)));
    mock.onPost('/me/representative/submissions/waiting/withdraw').reply(200, ok(submission('waiting', 'مادة قيد المراجعة')));
    finishApiMock(mock);
    const { user } = renderApp('/account/representative');

    const waiting = (await screen.findByRole('heading', { level: 3, name: 'مادة قيد المراجعة' })).closest('article') as HTMLElement;
    const published = screen.getByRole('heading', { level: 3, name: 'مادة منشورة' }).closest('article') as HTMLElement;

    expect(within(waiting).getByText(T.workspace.lockedHint)).toBeInTheDocument();
    expect(within(waiting).queryByRole('button', { name: arCommon.actions.edit })).not.toBeInTheDocument();
    expect(within(waiting).queryByRole('button', { name: arCommon.actions.delete })).not.toBeInTheDocument();
    expect(within(published).getByRole('link', { name: T.workspace.view })).toHaveAttribute('href', '/content/live');
    expect(within(published).queryByRole('button')).not.toBeInTheDocument();

    await user.click(within(waiting).getByRole('button', { name: T.workspace.withdraw }));

    expect(await screen.findByText(T.workspace.statusChanged)).toBeInTheDocument();
    expect(mock.history.post.map((request) => request.url)).toContain('/me/representative/submissions/waiting/withdraw');
  });

  it('shows the refusal of the API when a country is not one of the representative’s', async () => {
    signInAs(mock, representativeUser);
    mock.onGet('/me/representative').reply(200, ok(representativeState({ representative: myRepresentative(), canApply: false })));
    mock.onGet('/me/representative/submissions').reply(200, ok(paged([], 0, 1, 12)));
    mock.onGet('/stations').reply(200, ok(paged(stations)));
    mock.onGet('/languages').reply(200, ok(serverLanguages));
    mock.onGet('/categories/content').reply(200, ok([]));
    mock.onPost('/me/representative/submissions').reply(403, fail('country_not_assigned', 'The representative is not assigned to this country.'));
    finishApiMock(mock);
    const { user } = renderApp('/account/representative');

    await user.click(await screen.findByRole('button', { name: T.workspace.new }));
    const dialog = await screen.findByRole('dialog', { name: T.workspace.new });

    await user.type(within(dialog).getByRole('textbox', { name: arCommon.fields.title }), 'مادة');
    await user.selectOptions(within(dialog).getByRole('combobox', { name: T.workspace.form.channel }), stations[0]?.id ?? '');
    await waitFor(() => expect(within(dialog).getByRole('combobox', { name: arCommon.fields.language })).not.toHaveValue(''));
    await user.click(within(dialog).getByRole('button', { name: arCommon.actions.save }));

    expect(await screen.findByText(arCommon.errors.country_not_assigned)).toBeInTheDocument();
    // The draft stays on the screen so that nothing typed is lost.
    expect(screen.getByRole('dialog', { name: T.workspace.new })).toBeInTheDocument();
  });

  it('tells a suspended representative so and does not ask for the list it may no longer read', async () => {
    // A suspended representative has lost the role, and with it the permission.
    signInAs(mock, users.member);
    mock.onGet('/me/representative').reply(200, ok(representativeState({ representative: myRepresentative({ status: 'Suspended' }), canApply: false })));
    finishApiMock(mock);
    renderApp('/account/representative');

    expect(await screen.findByText(T.workspace.suspended)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: T.workspace.new })).not.toBeInTheDocument();
    expect(mock.history.get.map((request) => request.url)).not.toContain('/me/representative/submissions');
  });

  it('gives a representative the workspace in the account menu and nothing of the dashboard', async () => {
    signInAs(mock, representativeUser);
    mock.onGet('/content').reply(200, ok(paged([])));
    mock.onGet('/categories/content').reply(200, ok([]));
    mock.onGet('/stations').reply(200, ok(paged(stations)));
    finishApiMock(mock);
    const { user, router } = renderApp('/discover');

    await user.click(await screen.findByRole('button', { name: arCommon.a11y.userMenu }));

    expect(await screen.findByRole('menuitem', { name: arNavigation.account.representative })).toHaveAttribute('href', '/account/representative');
    expect(screen.queryByRole('menuitem', { name: arNavigation.account.admin })).not.toBeInTheDocument();

    // Knowing the address of the dashboard does not open it either.
    await router.navigate('/admin');

    expect(await screen.findByRole('heading', { name: arCommon.pages.forbiddenTitle })).toBeInTheDocument();
  });

  it('does not offer the workspace to an administrator, who holds every permission without being a representative', async () => {
    signInAs(mock, users.superAdmin);
    mock.onGet('/content').reply(200, ok(paged([])));
    mock.onGet('/categories/content').reply(200, ok([]));
    mock.onGet('/stations').reply(200, ok(paged(stations)));
    finishApiMock(mock);
    const { user } = renderApp('/discover');

    await user.click(await screen.findByRole('button', { name: arCommon.a11y.userMenu }));

    expect(await screen.findByRole('menuitem', { name: arNavigation.account.admin })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: arNavigation.account.representative })).not.toBeInTheDocument();
  });
});

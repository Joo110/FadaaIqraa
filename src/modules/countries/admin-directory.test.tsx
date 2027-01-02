import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import arAdmin from '@/i18n/locales/ar/admin.json';
import arCommon from '@/i18n/locales/ar/common.json';
import { PERMISSIONS } from '@/modules/authentication';
import type { CurrentUser } from '@/modules/authentication';
import { adminApplication, adminCountry, adminPerson, adminRepresentative, countriesFor } from '@/test/directoryApi';
import { createApiMock, fail, finishApiMock, ok, paged, renderApp, signInAs, users } from '@/test/harness';

const A = arAdmin;
const C = arCommon;

/** An editor of profiles who may not decide who is verified. */
const profileEditor: CurrentUser = {
  ...users.member,
  id: 'user-editor',
  roles: ['ContentManager'],
  permissions: [PERMISSIONS.dashboardView, PERMISSIONS.peopleView, PERMISSIONS.peopleManage, PERMISSIONS.countriesView],
};

function rowOf(text: string): HTMLElement {
  const row = within(screen.getByRole('table')).getByText(text).closest('tr');

  if (!row) {
    throw new Error(`No table row for ${text}`);
  }

  return row;
}

function sent<T>(mock: MockAdapter, method: 'post' | 'put', url: string): T {
  const request = mock.history[method].filter((entry) => entry.url === url).at(-1);

  return (request?.data ? JSON.parse(request.data as string) : undefined) as T;
}

describe('countries in the dashboard', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    signInAs(mock, users.superAdmin);
    mock.onGet('/countries').reply((config) => [200, ok(countriesFor(config))]);
    mock.onGet('/admin/countries').reply(200, ok(paged([adminCountry('EG', { isFeatured: true, contentCount: 3, channelCount: 1, translationLanguages: ['en', 'tr'] }), adminCountry('DE')], 2, 1, 25)));
  });

  afterEach(() => {
    mock.restore();
  });

  it('lists the countries with what uses them and offers deletion only where nothing does', async () => {
    finishApiMock(mock);
    renderApp('/admin/countries');

    expect(await screen.findByRole('heading', { level: 1, name: A.nav.countries })).toBeInTheDocument();
    await within(await screen.findByRole('table')).findByText('مصر');

    const egypt = rowOf('مصر');
    const germany = rowOf('ألمانيا');

    expect(within(egypt).getByText('Egypt')).toBeInTheDocument();
    expect(within(egypt).getByText('EG')).toBeInTheDocument();
    expect(within(egypt).getByText(C.fields.featured)).toBeInTheDocument();
    expect(within(egypt).getByText('المواد: 3 · القنوات: 1')).toBeInTheDocument();
    expect(within(germany).getByText(A.countries.unused)).toBeInTheDocument();
    // A country something points at can be hidden, not deleted.
    expect(within(egypt).queryByRole('button', { name: C.actions.delete })).not.toBeInTheDocument();
    expect(within(germany).getByRole('button', { name: C.actions.delete })).toBeInTheDocument();
    expect(within(egypt).getByRole('link', { name: A.countries.openPage })).toHaveAttribute('href', '/countries/egypt');
  });

  it('hides a country from its row without touching its translations', async () => {
    mock.onPut('/admin/countries/country-DE').reply(200, ok(adminCountry('DE', { isActive: false })));
    finishApiMock(mock);
    const { user } = renderApp('/admin/countries');

    await within(await screen.findByRole('table')).findByText('ألمانيا');
    await user.click(within(rowOf('ألمانيا')).getByRole('button', { name: C.actions.hide }));

    expect(await screen.findByText(C.feedback.saved)).toBeInTheDocument();
    const request = sent<Record<string, unknown>>(mock, 'put', '/admin/countries/country-DE');

    expect(request).toMatchObject({ nameAr: 'ألمانيا', nameEn: 'Germany', continent: 'Europe', isActive: false, isFeatured: false });
    // Without the list of translations the API keeps the ones it has.
    expect(request).not.toHaveProperty('translations');
    expect(request).not.toHaveProperty('code');
  });

  it('adds a territory only with a two-letter code and an English name', async () => {
    mock.onPost('/admin/countries').reply(201, ok(adminCountry('QZ', { nameAr: 'أرض الاختبار', nameEn: 'Test Land', slug: 'test-land' })));
    finishApiMock(mock);
    const { user } = renderApp('/admin/countries');

    await within(await screen.findByRole('table')).findByText('مصر');
    await user.click(screen.getByRole('button', { name: A.countries.add }));
    const dialog = await screen.findByRole('dialog', { name: A.countries.add });

    await user.type(within(dialog).getByRole('textbox', { name: /^الاسم بالعربية/ }), 'أرض الاختبار');
    await user.type(within(dialog).getByRole('textbox', { name: new RegExp(`^${A.countries.code}`) }), 'Q');
    await user.click(within(dialog).getByRole('button', { name: C.actions.save }));

    expect(await within(dialog).findByText(C.validation.countryCode)).toBeInTheDocument();
    expect(within(dialog).getByText(A.countries.englishNameRequired)).toBeInTheDocument();
    expect(mock.history.post.filter((entry) => entry.url === '/admin/countries')).toHaveLength(0);

    await user.type(within(dialog).getByRole('textbox', { name: new RegExp(`^${A.countries.code}`) }), 'z');
    // English is the first tab of the translations and is open from the start.
    await user.type(within(dialog).getByRole('textbox', { name: /^الاسم \(English\)/ }), 'Test Land');
    await user.click(within(dialog).getByRole('button', { name: C.actions.save }));

    expect(await screen.findByText(C.feedback.saved)).toBeInTheDocument();
    expect(sent(mock, 'post', '/admin/countries')).toEqual({
      code: 'QZ',
      slug: null,
      nameAr: 'أرض الاختبار',
      nameEn: 'Test Land',
      continent: 'Asia',
      isActive: true,
      isFeatured: false,
      displayOrder: 0,
      coverImageUrl: null,
      introAr: null,
      announcementAr: null,
      translations: [{ languageCode: 'en', name: 'Test Land', intro: null, announcement: null }],
    });
  });

  it('edits the page of a country with its translations and keeps the code fixed', async () => {
    mock.onGet('/admin/countries/country-EG').reply(
      200,
      ok(
        adminCountry('EG', {
          introAr: 'أرض الكنانة',
          translations: [
            { languageCode: 'en', name: 'Egypt', intro: 'Land of the Nile', announcement: null },
            { languageCode: 'tr', name: 'Mısır', intro: null, announcement: null },
          ],
        }),
      ),
    );
    mock.onPut('/admin/countries/country-EG').reply(200, ok(adminCountry('EG')));
    finishApiMock(mock);
    const { user } = renderApp('/admin/countries');

    await within(await screen.findByRole('table')).findByText('مصر');
    await user.click(within(rowOf('مصر')).getByRole('button', { name: C.actions.edit }));
    const dialog = await screen.findByRole('dialog', { name: A.countries.edit });

    const code = await within(dialog).findByRole('textbox', { name: new RegExp(`^${A.countries.code}`) });

    expect(code).toHaveValue('EG');
    expect(code).toHaveAttribute('readonly');
    expect(within(dialog).getByText(A.countries.codeFixed)).toBeInTheDocument();
    expect(within(dialog).getByRole('textbox', { name: A.countries.introAr })).toHaveValue('أرض الكنانة');
    expect(within(dialog).getByRole('textbox', { name: /^الاسم \(English\)/ })).toHaveValue('Egypt');

    await user.type(within(dialog).getByRole('textbox', { name: A.countries.announcementAr }), 'ملتقى القاهرة');
    await user.click(within(dialog).getByRole('button', { name: C.actions.save }));

    expect(await screen.findByText(C.feedback.saved)).toBeInTheDocument();
    const request = sent<Record<string, unknown>>(mock, 'put', '/admin/countries/country-EG');

    expect(request).toMatchObject({
      nameEn: 'Egypt',
      announcementAr: 'ملتقى القاهرة',
      translations: [
        { languageCode: 'en', name: 'Egypt', intro: 'Land of the Nile', announcement: null },
        { languageCode: 'tr', name: 'Mısır', intro: null, announcement: null },
      ],
    });
    expect(request).not.toHaveProperty('code');
  });

  it('explains why a country that is in use was not deleted', async () => {
    mock.onDelete('/admin/countries/country-DE').reply(409, fail('country_in_use', 'The country is still used.'));
    finishApiMock(mock);
    const { user } = renderApp('/admin/countries');

    await within(await screen.findByRole('table')).findByText('ألمانيا');
    await user.click(within(rowOf('ألمانيا')).getByRole('button', { name: C.actions.delete }));
    await user.click(within(await screen.findByRole('dialog', { name: C.confirm.deleteTitle })).getByRole('button', { name: C.actions.delete }));

    expect(await screen.findByText(C.errors.country_in_use)).toBeInTheDocument();
  });
});

describe('scholars and presenters in the dashboard', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    mock.onGet('/countries').reply((config) => [200, ok(countriesFor(config, { EG: { peopleCount: 1 } }))]);
    mock.onGet('/admin/people').reply(200, ok(paged([adminPerson('ahmad', 'الشيخ أحمد', { countryCode: 'EG', specializationAr: 'الفقه' }), adminPerson('omar', 'القارئ عمر', { type: 'Reciter', isVerified: true, isPublished: false })], 2, 1, 20)));
  });

  afterEach(() => {
    mock.restore();
  });

  it('verifies a profile as a step of its own, after a confirmation', async () => {
    signInAs(mock, users.superAdmin);
    mock.onPost('/admin/people/ahmad/verify').reply(200, ok(adminPerson('ahmad', 'الشيخ أحمد', { isVerified: true })));
    finishApiMock(mock);
    const { user } = renderApp('/admin/people');

    expect(await screen.findByRole('heading', { level: 1, name: A.nav.people })).toBeInTheDocument();
    await within(await screen.findByRole('table')).findByText('الشيخ أحمد');
    expect(screen.getByText(A.people.verifyHint)).toBeInTheDocument();

    const verified = rowOf('القارئ عمر');

    expect(within(verified).getByText(C.badges.verified)).toBeInTheDocument();
    expect(within(verified).getByText(A.people.unpublished)).toBeInTheDocument();
    // A profile the site does not show has no public page to open.
    expect(within(verified).queryByRole('link', { name: A.people.openProfile })).not.toBeInTheDocument();
    expect(within(verified).getByRole('button', { name: A.people.unverify })).toBeInTheDocument();

    await user.click(within(rowOf('الشيخ أحمد')).getByRole('button', { name: A.people.verify }));
    const confirm = await screen.findByRole('dialog', { name: C.confirm.actionTitle });

    expect(within(confirm).getByText(/توثيق ملف «الشيخ أحمد»/)).toBeInTheDocument();
    expect(mock.history.post).toHaveLength(1);
    await user.click(within(confirm).getByRole('button', { name: A.people.verify }));

    expect(await screen.findByText(C.feedback.saved)).toBeInTheDocument();
    expect(mock.history.post.map((entry) => entry.url)).toContain('/admin/people/ahmad/verify');
  });

  it('keeps verification away from an editor who does not hold that permission', async () => {
    signInAs(mock, profileEditor);
    finishApiMock(mock);
    renderApp('/admin/people');

    await within(await screen.findByRole('table')).findByText('الشيخ أحمد');

    expect(screen.getByText(A.people.verifyRestricted)).toBeInTheDocument();
    expect(within(rowOf('الشيخ أحمد')).queryByRole('button', { name: A.people.verify })).not.toBeInTheDocument();
    expect(within(rowOf('القارئ عمر')).queryByRole('button', { name: A.people.unverify })).not.toBeInTheDocument();
    // Editing the profile itself is what this editor is there for.
    expect(within(rowOf('الشيخ أحمد')).getByRole('button', { name: C.actions.edit })).toBeInTheDocument();
  });

  it('saves a profile without any say about verification', async () => {
    signInAs(mock, profileEditor);
    mock.onPost('/admin/people').reply(201, ok(adminPerson('new', 'الشيخة مريم')));
    finishApiMock(mock);
    const { user } = renderApp('/admin/people');

    await within(await screen.findByRole('table')).findByText('الشيخ أحمد');
    await user.click(screen.getByRole('button', { name: A.people.add }));
    const dialog = await screen.findByRole('dialog', { name: A.people.add });

    expect(within(dialog).getByText(A.people.verificationNotice)).toBeInTheDocument();
    expect(within(dialog).queryByRole('checkbox', { name: C.fields.verified })).not.toBeInTheDocument();

    await user.type(within(dialog).getByRole('textbox', { name: /^الاسم بالعربية/ }), 'الشيخة مريم');
    await user.selectOptions(within(dialog).getByRole('combobox', { name: new RegExp(`^${A.people.kind}`) }), 'Teacher');
    await waitFor(() => expect(within(within(dialog).getByRole('combobox', { name: C.fields.country })).getAllByRole('option').length).toBeGreaterThan(1));
    await user.selectOptions(within(dialog).getByRole('combobox', { name: C.fields.country }), 'EG');
    await user.click(within(dialog).getByRole('checkbox', { name: 'English' }));
    await user.click(within(dialog).getByRole('button', { name: C.actions.save }));

    expect(await screen.findByText(C.feedback.saved)).toBeInTheDocument();
    const request = sent<Record<string, unknown>>(mock, 'post', '/admin/people');

    expect(request).toEqual({
      nameAr: 'الشيخة مريم',
      slug: null,
      type: 'Teacher',
      specializationAr: null,
      bioAr: null,
      photoUrl: null,
      countryCode: 'EG',
      languages: ['ar', 'en'],
      isPublished: true,
      isFeatured: false,
      displayOrder: 0,
      translations: [],
    });
    expect(request).not.toHaveProperty('isVerified');
  });
});

describe('representatives in the dashboard', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    signInAs(mock, users.superAdmin);
    mock.onGet('/countries').reply((config) => [200, ok(countriesFor(config))]);
    mock.onGet('/admin/representatives/applications').reply(200, ok(paged([adminApplication()], 1, 1, 20)));
    mock.onGet('/admin/representatives').reply(200, ok(paged([adminRepresentative('fatima', 'فاطمة الجاوية', { countryCodes: ['ID', 'EG'], submissionCount: 3, pendingCount: 1, publishedCount: 2 })], 1, 1, 20)));
  });

  afterEach(() => {
    mock.restore();
  });

  it('approves an application with the countries to cover; the home country cannot be left out', async () => {
    mock.onPost('/admin/representatives/applications/application-1/approve').reply(200, ok(adminRepresentative('ahmad', 'أحمد الجاوي')));
    finishApiMock(mock);
    const { user } = renderApp('/admin/representatives');

    expect(await screen.findByRole('heading', { level: 1, name: A.nav.representatives })).toBeInTheDocument();
    await within(await screen.findByRole('table')).findByText('أحمد الجاوي');
    await user.click(within(rowOf('أحمد الجاوي')).getByRole('button', { name: A.representatives.reviewApplication }));
    const dialog = await screen.findByRole('dialog', { name: 'طلب أحمد الجاوي' });

    // What the applicant wrote is there for the reviewer, with a word about its privacy.
    expect(within(dialog).getByText(A.representatives.application.privacy)).toBeInTheDocument();
    expect(within(dialog).getByText('contact@example.test')).toBeInTheDocument();
    expect(within(dialog).getByText('أريد أن أخدم بلدي')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: A.representatives.application.approve }));
    expect(within(dialog).getByText(A.representatives.application.approveHint)).toBeInTheDocument();

    const covered = within(dialog).getByRole('list', { name: A.representatives.form.countries });

    await waitFor(() => expect(within(covered).getByText('إندونيسيا')).toBeInTheDocument());
    expect(within(covered).queryByRole('button')).not.toBeInTheDocument();

    await user.selectOptions(within(dialog).getByRole('combobox', { name: A.representatives.form.addCountry }), 'EG');
    expect(within(covered).getByRole('button', { name: 'إزالة مصر' })).toBeInTheDocument();
    await user.type(within(dialog).getByRole('textbox', { name: A.representatives.form.roleTitle }), 'ممثل فضاء إقرأ في إندونيسيا');
    await user.click(within(dialog).getByRole('button', { name: A.representatives.application.confirmApprove }));

    expect(await screen.findByText(C.feedback.saved)).toBeInTheDocument();
    expect(sent(mock, 'post', '/admin/representatives/applications/application-1/approve')).toEqual({
      note: null,
      roleTitle: 'ممثل فضاء إقرأ في إندونيسيا',
      countryCodes: ['ID', 'EG'],
    });
  });

  it('rejects an application with an internal note', async () => {
    mock.onPost('/admin/representatives/applications/application-1/reject').reply(200, ok(adminApplication({ status: 'Rejected' })));
    finishApiMock(mock);
    const { user } = renderApp('/admin/representatives');

    await within(await screen.findByRole('table')).findByText('أحمد الجاوي');
    await user.click(within(rowOf('أحمد الجاوي')).getByRole('button', { name: A.representatives.reviewApplication }));
    const dialog = await screen.findByRole('dialog', { name: 'طلب أحمد الجاوي' });

    await user.click(within(dialog).getByRole('button', { name: A.representatives.application.reject }));
    await user.type(within(dialog).getByRole('textbox', { name: A.representatives.application.note }), 'لا خبرة كافية');
    await user.click(within(dialog).getByRole('button', { name: A.representatives.application.confirmReject }));

    expect(await screen.findByText(C.feedback.saved)).toBeInTheDocument();
    expect(sent(mock, 'post', '/admin/representatives/applications/application-1/reject')).toEqual({ note: 'لا خبرة كافية' });
  });

  it('suspends a representative after a confirmation and links to what they sent', async () => {
    mock.onPost('/admin/representatives/fatima/suspend').reply(200, ok(adminRepresentative('fatima', 'فاطمة الجاوية', { status: 'Suspended' })));
    finishApiMock(mock);
    const { user } = renderApp('/admin/representatives?tab=representatives');

    await within(await screen.findByRole('table')).findByText('فاطمة الجاوية');
    const row = rowOf('فاطمة الجاوية');

    expect(row).toHaveTextContent('قيد المراجعة: 1 · منشورة: 2');
    expect(within(row).getByRole('link', { name: A.representatives.openSubmissions })).toHaveAttribute('href', '/admin/content?representative=fatima');

    await user.click(within(row).getByRole('button', { name: A.representatives.suspend }));
    const confirm = await screen.findByRole('dialog', { name: C.confirm.actionTitle });

    expect(within(confirm).getByText(/إيقاف «فاطمة الجاوية»/)).toBeInTheDocument();
    await user.click(within(confirm).getByRole('button', { name: A.representatives.suspend }));

    expect(await screen.findByText(C.feedback.saved)).toBeInTheDocument();
    expect(mock.history.post.map((entry) => entry.url)).toContain('/admin/representatives/fatima/suspend');
  });

  it('appoints a member by the address of the account, with the limited role spelled out', async () => {
    mock.onPost('/admin/representatives').reply(201, ok(adminRepresentative('new', 'عضو اختبار')));
    finishApiMock(mock);
    const { user } = renderApp('/admin/representatives?tab=representatives');

    await within(await screen.findByRole('table')).findByText('فاطمة الجاوية');
    await user.click(screen.getByRole('button', { name: A.representatives.appoint }));
    const dialog = await screen.findByRole('dialog', { name: A.representatives.appoint });

    expect(within(dialog).getByText(A.representatives.form.roleNotice)).toBeInTheDocument();

    await user.type(within(dialog).getByRole('textbox', { name: new RegExp(`^${A.representatives.form.userEmail}`) }), 'member@example.test');
    await user.type(within(dialog).getByRole('textbox', { name: new RegExp(`^${A.representatives.form.displayName}`) }), 'عضو اختبار');
    await waitFor(() => expect(within(within(dialog).getByRole('combobox', { name: new RegExp(`^${A.representatives.form.homeCountry}`) })).getAllByRole('option').length).toBeGreaterThan(1));
    await user.selectOptions(within(dialog).getByRole('combobox', { name: new RegExp(`^${A.representatives.form.homeCountry}`) }), 'TR');
    await user.selectOptions(within(dialog).getByRole('combobox', { name: A.representatives.form.addCountry }), 'DE');
    await user.click(within(dialog).getByRole('button', { name: C.actions.save }));

    expect(await screen.findByText(C.feedback.saved)).toBeInTheDocument();
    expect(sent(mock, 'post', '/admin/representatives')).toMatchObject({
      userEmail: 'member@example.test',
      displayName: 'عضو اختبار',
      countryCode: 'TR',
      // The home country is not repeated: the API always counts it in.
      countryCodes: ['DE'],
      showContact: false,
      isVerified: false,
    });
  });
});

import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { describe, expect, it } from 'vitest';

import { changeLanguage, i18n } from '@/i18n/config';

import { LocalizedName, TranslationBadges } from './admin/TranslationBadges';
import { AvailableLanguages, contentTextAttributes, TranslationFallbackNotice } from './ContentLanguage';

function renderWithI18n(ui: React.ReactNode) {
  return render(<I18nextProvider i18n={i18n}>{ui}</I18nextProvider>);
}

describe('content shown in a language other than the interface', () => {
  it('marks text with its own language and direction when the API names it', () => {
    expect(contentTextAttributes('ar')).toEqual({ lang: 'ar', dir: 'rtl' });
    expect(contentTextAttributes('en')).toEqual({ lang: 'en', dir: 'ltr' });
    expect(contentTextAttributes('zh-cn')).toEqual({ lang: 'zh-CN', dir: 'ltr' });
    expect(contentTextAttributes('ur')).toEqual({ lang: 'ur', dir: 'rtl' });
    // An unknown language is left to the browser, which reads the direction from the text itself.
    expect(contentTextAttributes('xx')).toEqual({ dir: 'auto' });
    expect(contentTextAttributes(null)).toEqual({ dir: 'auto' });
  });

  it('says nothing when the content is in the language of the interface', () => {
    renderWithI18n(<TranslationFallbackNotice languageCode="ar" />);
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });

  it('explains a missing translation in the language of the reader', async () => {
    await changeLanguage('en');
    const view = renderWithI18n(<TranslationFallbackNotice languageCode="ar" />);

    expect(screen.getByRole('note')).toHaveTextContent('This content has not been translated into your language yet, so it is shown in العربية.');

    view.unmount();
    await changeLanguage('zh-TW');
    renderWithI18n(<TranslationFallbackNotice languageCode="zh-cn" />);
    // Traditional Chinese readers get the Simplified text when that is all there is, and are told so.
    expect(screen.getByRole('note')).toHaveTextContent('简体中文');
  });

  it('compares with the code the API uses, so zh-CN content needs no notice in a zh-CN interface', async () => {
    await changeLanguage('zh-CN');
    renderWithI18n(<TranslationFallbackNotice languageCode="zh-cn" />);

    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });

  it('lists the languages a page exists in only when there is more than one', () => {
    const view = renderWithI18n(<AvailableLanguages codes={['ar']} />);
    expect(view.container).toBeEmptyDOMElement();
    view.unmount();

    renderWithI18n(<AvailableLanguages codes={['ar', 'en', 'UR', 'en']} />);
    expect(screen.getByText('متاح بهذه اللغات:')).toBeInTheDocument();
    expect(screen.getByText('English')).toHaveAttribute('lang', 'en');
    expect(screen.getByText('اردو')).toHaveAttribute('lang', 'ur');
    expect(screen.getAllByText(/العربية|English|اردو/)).toHaveLength(3);
  });
});

describe('translation overview in dashboard tables', () => {
  it('shows the original language first and each translation once', () => {
    renderWithI18n(<TranslationBadges codes={['en', 'FR', 'ar', 'en']} source="ar" />);

    const items = screen.getAllByRole('listitem').map((item) => item.textContent);
    expect(items).toEqual(['ar', 'en', 'fr']);
    expect(screen.getByTitle('العربية · الأصل')).toBeInTheDocument();
    expect(screen.getByTitle('Français')).toBeInTheDocument();
  });

  it('says so when there are no translations', () => {
    renderWithI18n(<TranslationBadges codes={[]} />);
    expect(screen.getByText('بلا ترجمات')).toBeInTheDocument();
  });

  it('shows the Arabic original under a translated name, and not twice when they are the same', () => {
    const view = renderWithI18n(<LocalizedName name="Iqraa History" original="إقرأ للتاريخ" />);
    expect(screen.getByText('Iqraa History')).toBeInTheDocument();
    expect(screen.getByText('إقرأ للتاريخ')).toHaveAttribute('lang', 'ar');
    view.unmount();

    renderWithI18n(<LocalizedName name="إقرأ للتاريخ" original="إقرأ للتاريخ" />);
    expect(screen.getAllByText('إقرأ للتاريخ')).toHaveLength(1);
  });
});

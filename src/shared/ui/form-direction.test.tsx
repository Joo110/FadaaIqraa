import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { describe, expect, it } from 'vitest';

import { changeLanguage, i18n } from '@/i18n/config';

import { fieldDirection, TextAreaField, TextField } from './FormControls';
import { SearchInput } from './SearchInput';

describe('direction of form controls', () => {
  it('lets free text follow what is typed, in any interface language', () => {
    expect(fieldDirection('text', undefined, undefined)).toEqual({ className: 'bidi-auto' });
    expect(fieldDirection(undefined, undefined, undefined)).toEqual({ className: 'bidi-auto' });
    expect(fieldDirection('search', undefined, undefined)).toEqual({ className: 'bidi-auto' });
  });

  it('keeps addresses, numbers and passwords left to right', () => {
    for (const type of ['email', 'url', 'tel', 'number', 'password']) {
      expect(fieldDirection(type, undefined, undefined), type).toEqual({ dir: 'ltr' });
    }

    expect(fieldDirection('text', 'numeric', undefined)).toEqual({ dir: 'ltr' });
    expect(fieldDirection('text', 'email', undefined)).toEqual({ dir: 'ltr' });
  });

  it('leaves the pickers of the browser to follow the page', () => {
    for (const type of ['date', 'datetime-local', 'time', 'file', 'color', 'checkbox', 'radio', 'range']) {
      expect(fieldDirection(type, undefined, undefined), type).toEqual({});
    }
  });

  it('never overrides a direction the form asked for', () => {
    expect(fieldDirection('text', undefined, 'ltr')).toEqual({ dir: 'ltr' });
    expect(fieldDirection('text', undefined, 'rtl')).toEqual({ dir: 'rtl' });
    expect(fieldDirection('email', undefined, 'rtl')).toEqual({ dir: 'rtl' });
    expect(fieldDirection('text', undefined, 'auto')).toEqual({ dir: 'auto' });
  });

  it('renders inputs and textareas with the right direction handling', () => {
    render(
      <>
        <TextField label="Title" />
        <TextField label="Email" type="email" />
        <TextField label="Slug" dir="ltr" />
        <TextField label="Urdu name" lang="ur" dir="rtl" />
        <TextField label="Starts at" type="datetime-local" />
        <TextAreaField label="Body" />
        <TextAreaField label="French body" lang="fr" dir="ltr" />
      </>,
    );

    // Free text has no dir attribute: an empty field then follows the page, and typed text its own direction.
    expect(screen.getByLabelText('Title')).not.toHaveAttribute('dir');
    expect(screen.getByLabelText('Title')).toHaveClass('bidi-auto');
    expect(screen.getByLabelText('Body')).not.toHaveAttribute('dir');
    expect(screen.getByLabelText('Body')).toHaveClass('bidi-auto');

    expect(screen.getByLabelText('Email')).toHaveAttribute('dir', 'ltr');
    expect(screen.getByLabelText('Email')).not.toHaveClass('bidi-auto');
    expect(screen.getByLabelText('Slug')).toHaveAttribute('dir', 'ltr');

    expect(screen.getByLabelText('Urdu name')).toHaveAttribute('dir', 'rtl');
    expect(screen.getByLabelText('Urdu name')).toHaveAttribute('lang', 'ur');
    expect(screen.getByLabelText('French body')).toHaveAttribute('dir', 'ltr');
    expect(screen.getByLabelText('French body')).toHaveAttribute('lang', 'fr');

    expect(screen.getByLabelText('Starts at')).not.toHaveAttribute('dir');
    expect(screen.getByLabelText('Starts at')).not.toHaveClass('bidi-auto');
  });

  it('accepts Arabic, English and mixed text in the same field without changing it', async () => {
    const user = userEvent.setup();
    render(
      <>
        <TextField label="Title" />
        <TextAreaField label="Body" />
      </>,
    );

    const mixed = 'برنامج Iqraa Live يبدأ الساعة 9:30 على example.org';
    await user.type(screen.getByLabelText('Title'), mixed);
    expect(screen.getByLabelText('Title')).toHaveValue(mixed);

    await user.type(screen.getByLabelText('Body'), 'السطر الأول{Enter}Second line{Enter}第三行 123');
    expect(screen.getByLabelText('Body')).toHaveValue('السطر الأول\nSecond line\n第三行 123');
  });

  it('keeps the search field free to follow its text in a left-to-right interface as well', async () => {
    await changeLanguage('en');

    render(
      <I18nextProvider i18n={i18n}>
        <SearchInput label="Search" value="" onSearch={() => undefined} />
      </I18nextProvider>,
    );

    const field = screen.getByLabelText('Search');
    expect(field).toHaveClass('bidi-auto');
    expect(field).not.toHaveAttribute('dir');
  });
});

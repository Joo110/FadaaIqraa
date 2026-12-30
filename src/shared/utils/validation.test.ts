import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { isHttpUrl } from './url';
import { createRules, FIELD_LIMITS, isStrongPassword, LANGUAGE_CODE_PATTERN, LATIN_SLUG_PATTERN, ROLE_NAME_PATTERN, toNullableNumber } from './validation';

const messages = {
  required: 'required',
  email: 'email',
  url: 'url',
  link: 'link',
  slug: 'slug',
  password: 'password',
  number: 'number',
  maxLength: (max: number) => `max:${max}`,
  minValue: (min: number) => `min:${min}`,
};

const rules = createRules(messages);

function firstIssue(schema: z.ZodType, value: unknown): string | null {
  const result = schema.safeParse(value);
  return result.success ? null : (result.error.issues[0]?.message ?? null);
}

describe('form validation rules', () => {
  it('requires text and trims surrounding spaces', () => {
    expect(firstIssue(rules.requiredText(10), '   ')).toBe('required');
    expect(rules.requiredText(10).parse('  قناة  ')).toBe('قناة');
    expect(firstIssue(rules.requiredText(3), 'abcd')).toBe('max:3');
  });

  it('accepts only absolute http or https links', () => {
    expect(firstIssue(rules.optionalUrl(), '')).toBeNull();
    expect(firstIssue(rules.optionalUrl(), 'https://example.test/stream.m3u8')).toBeNull();
    expect(firstIssue(rules.optionalUrl(), 'ftp://example.test/file')).toBe('url');
    expect(firstIssue(rules.optionalUrl(), 'javascript:alert(1)')).toBe('url');
    expect(firstIssue(rules.requiredUrl(), '')).toBe('required');
    expect(isHttpUrl('/relative/path')).toBe(false);
  });

  it('leaves the optional address of content and courses to the API, which keeps letters of any script', () => {
    expect(firstIssue(rules.optionalSlug(), '')).toBeNull();
    expect(firstIssue(rules.optionalSlug(), 'tajweed-rules')).toBeNull();
    expect(firstIssue(rules.optionalSlug(), 'دورة-التحقق-2026')).toBeNull();
    expect(firstIssue(rules.optionalSlug(), 'Tajweed Rules')).toBeNull();
    expect(rules.optionalSlug().parse('  مقالة-عن-التجويد  ')).toBe('مقالة-عن-التجويد');
    expect(firstIssue(rules.optionalSlug(), 'a'.repeat(FIELD_LIMITS.slug + 1))).toBe(`max:${FIELD_LIMITS.slug}`);
    expect(firstIssue(rules.slug(), 'دورة-التحقق')).toBe('slug');
  });

  it('matches the backend slug, role name and language code patterns', () => {
    expect(firstIssue(rules.slug(), 'quran-kareem')).toBeNull();
    expect(firstIssue(rules.slug(), 'Quran_Kareem')).toBe('slug');
    expect(firstIssue(rules.slug(), 'quran--kareem')).toBe('slug');
    expect(LATIN_SLUG_PATTERN.test('a-1-b')).toBe(true);
    expect(ROLE_NAME_PATTERN.test('Content Manager')).toBe(true);
    expect(ROLE_NAME_PATTERN.test('1Manager')).toBe(false);
    expect(LANGUAGE_CODE_PATTERN.test('zh-Hans')).toBe(true);
    expect(LANGUAGE_CODE_PATTERN.test('arabic')).toBe(false);
  });

  it('enforces the password policy of the backend', () => {
    expect(isStrongPassword('Abcdef1!')).toBe(true);
    expect(isStrongPassword('abcdef1!')).toBe(false);
    expect(isStrongPassword('ABCDEF1!')).toBe(false);
    expect(isStrongPassword('Abcdefg!')).toBe(false);
    expect(isStrongPassword('Abcdefg1')).toBe(false);
    expect(isStrongPassword('Ab1!')).toBe(false);
    expect(isStrongPassword(`Aa1!${'x'.repeat(FIELD_LIMITS.passwordMax)}`)).toBe(false);
    expect(firstIssue(rules.password(), 'weak')).toBe('password');
    expect(firstIssue(rules.password(), '')).toBe('required');
  });

  it('validates numbers and keeps empty optional numbers as null', () => {
    expect(firstIssue(rules.positiveInt(), 0)).toBe('min:1');
    expect(firstIssue(rules.positiveInt(), Number.NaN)).toBe('number');
    expect(firstIssue(rules.nonNegativeInt(), 1.5)).toBe('number');
    expect(firstIssue(rules.nonNegativeInt(), 0)).toBeNull();
    expect(firstIssue(rules.optionalNonNegativeInt(), null)).toBeNull();
    expect(toNullableNumber('')).toBeNull();
    expect(toNullableNumber('12')).toBe(12);
  });

  it('validates email addresses', () => {
    expect(firstIssue(rules.email(), 'member@example.test')).toBeNull();
    expect(firstIssue(rules.email(), 'member@')).toBe('email');
    expect(firstIssue(rules.email(), '')).toBe('required');
  });
});

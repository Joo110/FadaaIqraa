import { z } from 'zod';

import { isHttpUrl, isLink } from './url';

export const LATIN_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const ROLE_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9 _-]*$/;
/** A BCP 47 language tag as the API accepts it: a language, optionally followed by script, region or variant subtags. */
export const LANGUAGE_CODE_PATTERN = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;

export const FIELD_LIMITS = {
  name: 200,
  title: 300,
  slug: 200,
  summary: 1000,
  description: 4000,
  url: 1000,
  email: 256,
  personName: 150,
  phone: 32,
  short: 100,
  languageCode: 10,
  reference: 300,
  keywords: 500,
  reason: 1000,
  passwordMin: 8,
  passwordMax: 128,
  announcement: 500,
  countryName: 120,
  /** The longest answer of a representative application and the longest text of a representative profile. */
  profileText: 2000,
} as const;

export interface ValidationMessages {
  required: string;
  email: string;
  url: string;
  link: string;
  slug: string;
  password: string;
  number: string;
  maxLength: (max: number) => string;
  minValue: (min: number) => string;
}

export function isStrongPassword(value: string): boolean {
  return (
    value.length >= FIELD_LIMITS.passwordMin &&
    value.length <= FIELD_LIMITS.passwordMax &&
    /\p{Lu}/u.test(value) &&
    /\p{Ll}/u.test(value) &&
    /\d/.test(value) &&
    /[^\p{L}\p{N}]/u.test(value)
  );
}

export function toNullableNumber(value: unknown): number | null {
  if (value === '' || value === null || value === undefined) {
    return null;
  }

  return Number(value);
}

export function createRules(messages: ValidationMessages) {
  const text = (max: number) => z.string().trim().max(max, messages.maxLength(max));

  return {
    requiredText: (max: number) => z.string().trim().min(1, messages.required).max(max, messages.maxLength(max)),
    optionalText: text,
    requiredRaw: (max: number) => z.string().min(1, messages.required).max(max, messages.maxLength(max)),
    optionalUrl: () => text(FIELD_LIMITS.url).refine((value) => value === '' || isHttpUrl(value), messages.url),
    /** A page of this site (`/stations/…`) or a web address. */
    optionalLink: () => text(FIELD_LIMITS.url).refine((value) => value === '' || isLink(value), messages.link),
    requiredUrl: () => text(FIELD_LIMITS.url).min(1, messages.required).refine(isHttpUrl, messages.url),
    slug: () => text(FIELD_LIMITS.slug).min(1, messages.required).regex(LATIN_SLUG_PATTERN, messages.slug),
    /**
     * The optional address of content and courses. The API builds it from the title when it is left empty and
     * normalises whatever is typed: letters and digits of any script are kept, everything else becomes a hyphen. An
     * Arabic title therefore gives an Arabic address, so this must not be limited to Latin letters the way the fixed
     * addresses of stations, academies and categories are.
     */
    optionalSlug: () => text(FIELD_LIMITS.slug),
    email: () => text(FIELD_LIMITS.email).min(1, messages.required).email(messages.email),
    /** An address that may be left empty, as on a form where an answer by email is offered but not required. */
    optionalEmail: () => text(FIELD_LIMITS.email).refine((value) => value === '' || z.string().email().safeParse(value).success, messages.email),
    password: () => z.string().min(1, messages.required).refine(isStrongPassword, messages.password),
    requiredId: () => z.string().min(1, messages.required),
    optionalId: () => z.string(),
    positiveInt: () => z.number({ error: messages.number }).int(messages.number).min(1, messages.minValue(1)),
    nonNegativeInt: () => z.number({ error: messages.number }).int(messages.number).min(0, messages.minValue(0)),
    optionalNonNegativeInt: () => z.number({ error: messages.number }).int(messages.number).min(0, messages.minValue(0)).nullable(),
  };
}

export type ValidationRules = ReturnType<typeof createRules>;

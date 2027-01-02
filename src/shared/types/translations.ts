/**
 * A translation of an entity as the API sends and accepts it: the language and the translated fields.
 * The source text of an entity stays in its own fields; every other language is one entry in `translations`.
 */
export type Translation<TField extends string> = { languageCode: string } & Partial<Record<TField, string | null>>;

export type ProfileTranslation = Translation<'name' | 'specialization' | 'description'>;
export type CategoryTranslation = Translation<'name' | 'description'>;
export type NameTranslation = Translation<'name'>;
export type ContentTranslation = Translation<'title' | 'summary' | 'body' | 'metaTitle' | 'metaDescription' | 'metaKeywords'>;
export type CourseTranslation = Translation<'title' | 'summary' | 'description'>;
export type ModuleTranslation = Translation<'title' | 'description'>;
export type LessonTranslation = Translation<'title' | 'summary' | 'body'>;
export type QuestionTranslation = Translation<'subject' | 'body' | 'answerBody' | 'answerReferences'>;
export type CountryTranslation = Translation<'name' | 'intro' | 'announcement'>;

/** The same entry inside a form: every field is a string, empty when nothing has been typed. */
export type TranslationFormValue<TField extends string> = { languageCode: string } & Record<TField, string>;

/** One translatable field of an entity, as the translation editor shows it. */
export interface TranslationFieldSpec<TField extends string = string> {
  name: TField;
  label: string;
  maxLength: number;
  /** The field a translation cannot do without (a name or a title). Required as soon as the translation has any text. */
  primary?: boolean;
  multiline?: boolean;
  rows?: number;
}

export type TranslationStatus = 'complete' | 'partial' | 'empty';

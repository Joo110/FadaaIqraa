import { useTranslation } from 'react-i18next';

import { LanguageChoiceField } from '@/shared/components/LanguageChoiceField';

export interface TargetLanguagesFieldProps {
  /** The codes of the chosen languages, as the API knows them. Empty means everyone. */
  value: readonly string[];
  onChange: (value: string[]) => void;
  className?: string;
}

/**
 * The interface languages something is shown to. Nothing ticked means every language, which is what most things
 * want; ticking languages limits it to visitors who read the site in one of them.
 */
export function TargetLanguagesField({ value, onChange, className }: TargetLanguagesFieldProps) {
  const { t } = useTranslation('admin');

  return <LanguageChoiceField legend={t('home.audience.languages')} hint={t('home.audience.languagesHint')} value={value} onChange={onChange} className={className} />;
}

import { ChevronRight, CircleHelp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { contentTextAttributes } from '@/shared/components/ContentLanguage';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Badge } from '@/shared/ui/Badge';
import { cardItemClasses, cardListClasses } from '@/shared/ui/cardList';

import type { PublishedQuestion } from '../types/question.types';

export function QuestionCard({ question }: { question: PublishedQuestion }) {
  const { t } = useTranslation('questions');
  const format = useFormatters();
  const category = question.categoryName ?? '';
  const text = contentTextAttributes(question.displayLanguageCode || question.languageCode);

  return (
    <article className="relative flex h-full flex-col gap-3 rounded-2xl border border-line bg-surface p-5 shadow-card transition-shadow hover:shadow-raised">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex size-10 items-center justify-center rounded-full bg-mist text-primary">
          <CircleHelp aria-hidden="true" className="size-5" />
        </span>
        {category ? <Badge tone="gold">{category}</Badge> : null}
      </div>
      <h3 {...text} className="text-xl font-bold leading-9 text-primary">
        <Link to={`/questions/${question.id}`} className="after:absolute after:inset-0 after:rounded-2xl">
          {question.subject}
        </Link>
      </h3>
      <p {...text} className="line-clamp-3 text-base text-ink-muted">
        {question.answerBody}
      </p>
      <div className="mt-auto flex items-center justify-between gap-3 pt-2 text-sm font-medium text-ink-muted">
        <span>{format.date(question.answeredAt)}</span>
        <span className="inline-flex items-center gap-1 font-bold text-primary">
          {t('readAnswer')}
          <ChevronRight aria-hidden="true" className="size-4 rtl:rotate-180" />
        </span>
      </div>
    </article>
  );
}

export function QuestionGrid({ questions, rail = false }: { questions: PublishedQuestion[]; rail?: boolean }) {
  return (
    <ul className={cardListClasses({ rail, columns: 3 })}>
      {questions.map((question) => (
        <li key={question.id} className={cardItemClasses({ rail, columns: 3 })}>
          <QuestionCard question={question} />
        </li>
      ))}
    </ul>
  );
}

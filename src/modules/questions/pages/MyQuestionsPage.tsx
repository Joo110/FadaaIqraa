import { MessageCirclePlus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PageHero } from '@/shared/components/PageHero';
import { QueryState } from '@/shared/components/QueryState';
import { Seo } from '@/shared/components/Seo';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Badge, EmptyState, LinkButton, Pagination } from '@/shared/ui';
import type { BadgeTone } from '@/shared/ui';

import { useMyQuestions } from '../hooks/useQuestions';
import type { MyQuestion, QuestionStatus } from '../types/question.types';

export const QUESTION_STATUS_TONES: Record<QuestionStatus, BadgeTone> = {
  Pending: 'amber',
  UnderReview: 'gold',
  Answered: 'green',
  Published: 'green',
  Rejected: 'red',
};

function MyQuestionCard({ question }: { question: MyQuestion }) {
  const { t } = useTranslation(['questions', 'common']);
  const format = useFormatters();
  const category = question.categoryName ?? '';

  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 dir="auto" className="text-xl font-bold leading-9 text-primary">
          {question.subject}
        </h2>
        <Badge tone={QUESTION_STATUS_TONES[question.status]}>{t(`common:enums.questionStatus.${question.status}`)}</Badge>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium text-ink-muted">
        <span>
          {t('mine.submittedAt')}: {format.date(question.createdAt)}
        </span>
        {category ? <span>{category}</span> : null}
      </div>
      <p dir="auto" className="whitespace-pre-line text-base text-ink">
        {question.body}
      </p>
      {question.status === 'Rejected' && question.rejectionReason ? (
        <div className="rounded-xl border border-danger/30 bg-danger-soft p-4">
          <h3 className="mb-1 text-base font-bold text-danger">{t('mine.rejectionReason')}</h3>
          <p dir="auto" className="text-base text-ink">
            {question.rejectionReason}
          </p>
        </div>
      ) : null}
      {question.answer ? (
        <div className="rounded-xl border border-gold/50 bg-mist/50 p-4">
          <h3 className="mb-2 text-base font-bold text-primary">
            {t('answer')} · {format.date(question.answer.answeredAt)}
          </h3>
          <p dir="auto" className="prose-reading">
            {question.answer.body}
          </p>
          {question.answer.references ? (
            <p dir="auto" className="mt-3 whitespace-pre-line border-t border-line pt-3 text-sm text-ink-muted">
              {question.answer.references}
            </p>
          ) : null}
        </div>
      ) : question.status !== 'Rejected' ? (
        <p className="text-base text-ink-muted">{t('mine.awaiting')}</p>
      ) : null}
    </article>
  );
}

export function MyQuestionsPage() {
  const { t } = useTranslation(['questions', 'navigation']);
  const [page, setPage] = useState(1);
  const questions = useMyQuestions(page);

  return (
    <>
      <Seo title={t('mine.title')} noIndex />
      <PageHero
        title={t('mine.title')}
        subtitle={t('mine.subtitle')}
        breadcrumbs={[{ label: t('navigation:account.profile'), to: '/account' }, { label: t('mine.title') }]}
        actions={
          <LinkButton to="/questions/ask" variant="gold" icon={<MessageCirclePlus aria-hidden="true" className="size-5" />}>
            {t('ask')}
          </LinkButton>
        }
      />
      <div className="container-page max-w-5xl py-10 sm:py-14">
        <QueryState
          query={questions}
          isEmpty={(data) => data.items.length === 0}
          empty={
            <EmptyState
              title={t('mine.empty')}
              action={
                <LinkButton to="/questions/ask" variant="primary">
                  {t('ask')}
                </LinkButton>
              }
            />
          }
        >
          {(data) => (
            <div className="flex flex-col gap-8">
              <ul className="flex flex-col gap-5">
                {data.items.map((question) => (
                  <li key={question.id}>
                    <MyQuestionCard question={question} />
                  </li>
                ))}
              </ul>
              <Pagination page={data.page} totalPages={data.totalPages} totalCount={data.totalCount} onPageChange={setPage} />
            </div>
          )}
        </QueryState>
      </div>
    </>
  );
}

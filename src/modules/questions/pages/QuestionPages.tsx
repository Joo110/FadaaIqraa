import { BookOpenCheck, MessageCirclePlus, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';

import { contentTextAttributes, TranslationFallbackNotice } from '@/shared/components/ContentLanguage';
import { PageHero } from '@/shared/components/PageHero';
import { QueryState } from '@/shared/components/QueryState';
import { Seo } from '@/shared/components/Seo';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { useListParams } from '@/shared/hooks/useListParams';
import { questionData } from '@/shared/seo/structuredData';
import { usePageIdentity } from '@/shared/seo/usePageIdentity';
import { Badge, EmptyState, FilterSelect, LinkButton, Pagination, SearchInput, Skeleton } from '@/shared/ui';

import { QuestionGrid } from '../components/QuestionCard';
import { usePublishedQuestion, usePublishedQuestions, useQuestionCategories } from '../hooks/useQuestions';
import type { PublishedQuestion } from '../types/question.types';

const FILTER_KEYS = ['q', 'category'] as const;

export function QuestionsPage() {
  const { t } = useTranslation(['questions', 'navigation', 'common']);
  const { filters, page, hasFilters, setFilter, setPage } = useListParams(FILTER_KEYS);
  const categories = useQuestionCategories();
  const questions = usePublishedQuestions({ search: filters.q || undefined, categorySlug: filters.category || undefined, page, pageSize: 12 });

  return (
    <>
      <Seo title={t('title')} description={t('subtitle')} />
      <PageHero
        title={t('title')}
        subtitle={t('subtitle')}
        breadcrumbs={[{ label: t('navigation:main.home'), to: '/' }, { label: t('navigation:main.questions') }]}
        actions={
          <LinkButton to="/questions/ask" variant="gold" size="lg" icon={<MessageCirclePlus aria-hidden="true" className="size-5" />}>
            {t('ask')}
          </LinkButton>
        }
      >
        <p className="flex max-w-3xl items-start gap-3 rounded-2xl border border-gold/30 bg-white/5 px-4 py-3 text-base text-on-deep-muted">
          <ShieldCheck aria-hidden="true" className="mt-1 size-5 shrink-0 text-gold" />
          {t('principle')}
        </p>
      </PageHero>
      <div className="bg-mist/40">
        <div className="container-page flex flex-col gap-6 py-10 sm:py-14">
          <div className="flex flex-col gap-4 md:flex-row md:items-end">
            <SearchInput value={filters.q} onSearch={(value) => setFilter('q', value)} label={t('searchLabel')} className="md:max-w-xl" />
            <FilterSelect
              label={t('common:fields.category')}
              value={filters.category}
              onValueChange={(value) => setFilter('category', value)}
              allLabel={t('common:fields.all')}
              options={(categories.data ?? []).map((category) => ({ value: category.slug, label: category.name }))}
            />
          </div>
          <section aria-label={t('archiveLabel')} aria-busy={questions.isFetching}>
            <QueryState
              query={questions}
              skeleton={
                <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {Array.from({ length: 6 }, (_, index) => (
                    <Skeleton key={index} className="h-56" />
                  ))}
                </div>
              }
              isEmpty={(data) => data.items.length === 0}
              empty={<EmptyState title={hasFilters ? t('common:state.emptyFiltered') : t('empty')} />}
            >
              {(data) => (
                <div className="flex flex-col gap-8">
                  <QuestionGrid questions={data.items} />
                  <Pagination page={data.page} totalPages={data.totalPages} totalCount={data.totalCount} onPageChange={setPage} />
                </div>
              )}
            </QueryState>
          </section>
        </div>
      </div>
    </>
  );
}

function QuestionView({ question }: { question: PublishedQuestion }) {
  const { t } = useTranslation(['questions', 'navigation', 'common']);
  const format = useFormatters();
  const category = question.categoryName ?? '';
  const shownLanguage = question.displayLanguageCode || question.languageCode;
  const text = contentTextAttributes(shownLanguage);
  const identity = usePageIdentity();

  return (
    <>
      <Seo
        title={question.subject}
        description={question.answerBody}
        type="article"
        structuredData={questionData({
          subject: question.subject,
          body: question.body,
          answer: question.answerBody,
          url: identity.url,
          publishedAt: question.publishedAt,
          answeredAt: question.answeredAt,
        })}
      />
      <PageHero
        title={question.subject}
        textLang={text.lang}
        breadcrumbs={[
          { label: t('navigation:main.home'), to: '/' },
          { label: t('navigation:main.questions'), to: '/questions' },
          { label: question.subject },
        ]}
        eyebrow={
          <>
            {category ? <Badge tone="onDeep">{category}</Badge> : null}
            <Badge tone="onDeep">{`${t('answeredAt')}: ${format.date(question.answeredAt)}`}</Badge>
          </>
        }
      />
      <div className="container-page flex max-w-5xl flex-col gap-8 py-10 sm:py-14">
        <TranslationFallbackNotice languageCode={shownLanguage} />
        <section className="rounded-3xl border border-line bg-mist/50 p-6 sm:p-8">
          <h2 className="mb-3 text-xl font-bold text-primary">{t('question')}</h2>
          <p {...text} className="prose-reading">
            {question.body}
          </p>
        </section>
        <section className="rounded-3xl border border-gold/50 bg-surface p-6 shadow-card sm:p-8">
          <h2 className="mb-3 flex items-center gap-2 text-xl font-bold text-primary">
            <BookOpenCheck aria-hidden="true" className="size-6 text-gold-strong" />
            {t('answer')}
          </h2>
          <div {...text} className="prose-reading">
            {question.answerBody}
          </div>
          {question.answerReferences ? (
            <div className="mt-6 border-t border-line pt-4">
              <h3 className="mb-2 text-base font-bold text-ink-muted">{t('common:fields.references')}</h3>
              <p {...text} className="whitespace-pre-line text-base text-ink-muted">
                {question.answerReferences}
              </p>
            </div>
          ) : null}
        </section>
        <div>
          <LinkButton to="/questions" variant="outline">
            {t('common:actions.back')}
          </LinkButton>
        </div>
      </div>
    </>
  );
}

export function QuestionDetailsPage() {
  const { id } = useParams();
  const query = usePublishedQuestion(id);

  return <QueryState detail query={query}>{(question) => <QuestionView question={question} />}</QueryState>;
}

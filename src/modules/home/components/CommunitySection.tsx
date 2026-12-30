import { CalendarDays, CircleHelp, MessageCirclePlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { ContentGrid, useContentList } from '@/modules/content';
import { QuestionGrid } from '@/modules/questions/components/QuestionCard';
import { usePublishedQuestions } from '@/modules/questions/hooks/useQuestions';
import { CardGridSkeleton, LinkButton, SectionHeading } from '@/shared/ui';

function EventsBlock() {
  const { t } = useTranslation(['home', 'common']);
  const events = useContentList({ type: 'Event', sort: 'Latest', pageSize: 4 });

  if (events.isError) {
    return null;
  }

  return (
    <div className="flex flex-col gap-6">
      <SectionHeading
        icon={<CalendarDays aria-hidden="true" className="size-8" />}
        title={t('events.title')}
        action={{ label: t('common:actions.viewAll'), to: '/events' }}
      />
      {events.isPending ? (
        <CardGridSkeleton count={4} />
      ) : events.data.items.length > 0 ? (
        <ContentGrid items={events.data.items} rail />
      ) : (
        <p className="rounded-2xl border border-dashed border-primary/25 bg-surface/60 px-5 py-4 text-lg text-ink-muted">{t('events.empty')}</p>
      )}
    </div>
  );
}

function QuestionsBlock() {
  const { t } = useTranslation(['home', 'questions', 'common']);
  const questions = usePublishedQuestions({ pageSize: 3 });

  return (
    <div className="flex flex-col gap-6">
      <SectionHeading
        icon={<CircleHelp aria-hidden="true" className="size-8" />}
        title={t('questions.title')}
        subtitle={t('questions.subtitle')}
        action={{ label: t('common:actions.viewAll'), to: '/questions' }}
      />
      {questions.isPending ? (
        <CardGridSkeleton count={3} className="xl:grid-cols-3" />
      ) : questions.isSuccess && questions.data.items.length > 0 ? (
        <QuestionGrid questions={questions.data.items} rail />
      ) : (
        <p className="rounded-2xl border border-dashed border-primary/25 bg-surface/60 px-5 py-4 text-lg text-ink-muted">{t('questions.empty')}</p>
      )}
      <div>
        <LinkButton to="/questions/ask" variant="primary" size="lg" icon={<MessageCirclePlus aria-hidden="true" className="size-5" />}>
          {t('questions:ask')}
        </LinkButton>
      </div>
    </div>
  );
}

export function CommunitySection() {
  return (
    <section className="bg-mist/60 py-12 sm:py-16">
      <div className="container-page flex flex-col gap-14">
        <EventsBlock />
        <QuestionsBlock />
      </div>
    </section>
  );
}
